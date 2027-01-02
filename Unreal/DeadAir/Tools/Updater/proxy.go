package main

import (
	"errors"
	"net"
	"net/http"
	"net/url"
	"os"
	"path"
	"strings"
	"sync/atomic"
)

type systemSettings struct{ server, bypass string }
type lookupProxy func(*url.URL) (systemSettings, error)

var route atomic.Value
var badProxy = errors.New("代理配置不可用，请检查 Windows 代理设置")

func proxyRoute() string {
	s, _ := route.Load().(string)
	return s
}

func envValue(key string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return os.Getenv(strings.ToLower(key))
}

// Explicit process settings take precedence. Resolve redirects separately since
// github.com and the asset CDN can have different system proxy rules.
func playerProxy(system lookupProxy) func(*http.Request) (*url.URL, error) {
	return func(req *http.Request) (*url.URL, error) {
		var proxy *url.URL
		var err error
		label := "环境代理"
		switch {
		case envValue("HTTPS_PROXY") != "":
			proxy, err = http.ProxyFromEnvironment(req)
		case skipProxy(req.URL, envValue("NO_PROXY"), true):
		case envValue("ALL_PROXY") != "":
			proxy, err = serverURL(envValue("ALL_PROXY"), req.URL.Scheme)
		default:
			label = "系统代理"
			var settings systemSettings
			settings, err = system(req.URL)
			if err == nil && !skipProxy(req.URL, settings.bypass, false) {
				proxy, err = serverURL(settings.server, req.URL.Scheme)
			}
		}
		if err != nil {
			route.Store(label + "异常")
			return nil, badProxy
		}
		if proxy == nil {
			label = "直连"
		}
		route.Store(label)
		return proxy, nil
	}
}

func skipProxy(u *url.URL, rules string, env bool) bool {
	host := strings.ToLower(u.Hostname())
	for rule := range strings.FieldsSeq(strings.NewReplacer(";", " ", ",", " ").Replace(strings.ToLower(rules))) {
		if rule == "<local>" && !strings.Contains(host, ".") {
			return true
		}
		if pattern, port, e := net.SplitHostPort(rule); e == nil {
			target := u.Port()
			if target == "" && u.Scheme == "https" {
				target = "443"
			}
			if port != target {
				continue
			}
			rule = pattern
		}
		if env && strings.HasSuffix(host, "."+strings.TrimPrefix(rule, ".")) {
			return true
		}
		if ok, _ := path.Match(rule, host); ok {
			return true
		}
	}
	return false
}

// Windows stores either a single CONNECT endpoint or protocol-specific
// entries, e.g. "http=proxy:8080;https=127.0.0.1:7890".
func serverURL(raw, scheme string) (*url.URL, error) {
	var selected string
	for field := range strings.FieldsSeq(strings.ReplaceAll(raw, ";", " ")) {
		if key, value, ok := strings.Cut(field, "="); ok && !strings.Contains(key, "://") {
			if strings.EqualFold(key, scheme) {
				if value == "" {
					return nil, badProxy
				}
				selected = value
				break
			}
		} else if selected == "" {
			selected = field
		}
	}
	if selected == "" || strings.EqualFold(selected, "DIRECT") {
		return nil, nil
	}
	if !strings.Contains(selected, "://") {
		selected = "http://" + selected
	}
	u, e := url.Parse(selected)
	if e != nil || u.Hostname() == "" || u.RawQuery != "" || u.Fragment != "" || (u.Path != "" && u.Path != "/") {
		return nil, badProxy
	}
	switch u.Scheme {
	case "http", "https", "socks5", "socks5h":
		return u, nil
	}
	return nil, badProxy
}
