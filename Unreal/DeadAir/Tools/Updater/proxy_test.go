package main

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"testing"
	"time"
)

func TestPlayerProxy(t *testing.T) {
	for _, key := range []string{"HTTPS_PROXY", "ALL_PROXY", "NO_PROXY"} {
		t.Setenv(key, "")
		t.Setenv(strings.ToLower(key), "")
	}
	cfg := systemSettings{"http=proxy.invalid:8080;https=127.0.0.1:7890", "<local>;*.example.org;api.github.com:80"}
	fn := playerProxy(func(*url.URL) (systemSettings, error) { return cfg, nil })
	check := func(address, want, mode string) {
		t.Helper()
		r, e := http.NewRequest("GET", address, nil)
		must(t, e)
		u, e := fn(r)
		must(t, e)
		got := ""
		if u != nil {
			got = u.String()
		}
		if got != want || proxyRoute() != mode {
			t.Fatalf("%s proxy %q, route %s", address, got, proxyRoute())
		}
	}
	check(feed, "http://127.0.0.1:7890", "系统代理")
	check("https://cdn.example.org/a", "", "直连")
	cfg = systemSettings{"socks5://127.0.0.1:7891", "github.com;api.github.com"}
	check(feed, "", "直连")
	check("https://release-assets.githubusercontent.com/x", "socks5://127.0.0.1:7891", "系统代理")
	cfg = systemSettings{"localhost:1080", ""}
	check(repo, "http://localhost:1080", "系统代理")
	t.Setenv("ALL_PROXY", "http://localhost:7892")
	check(repo, "http://localhost:7892", "环境代理")
	t.Setenv("NO_PROXY", ".github.com,localhost")
	check(feed, "", "直连")
	for _, raw := range []string{"https=;", "bad://host", "https://proxy:bad", "http://host/path"} {
		if _, err := serverURL(raw, "https"); err == nil {
			t.Fatal("invalid proxy accepted", raw)
		}
	}
	if strings.Contains(connectionError(errors.New("https://user:password@host")).Error(), "password") {
		t.Fatal("leaked raw error")
	}
}

func TestFeedFallbackSafety(t *testing.T) {
	data := []byte("<feed><entry><link href=\"https://external.invalid/playtest-1\"/></entry>" +
		"<entry><link href=\"" + repo + "/tag/../outside\"/></entry><entry><link href=\"" + repo + "/tag/playtest-2\"/></entry></feed>")
	if tags := atomTags(data); len(tags) != 1 || tags[0] != "playtest-2" {
		t.Fatal(tags)
	}
	count := 0
	serve(t, func(req *http.Request) *http.Response {
		count++
		switch req.URL.String() {
		case feed:
			return reply(req, nil, 429, "")
		case repo + ".atom":
			return reply(req, data, 200, "")
		case repo + "/download/playtest-2/" + asset:
			return reply(req, []byte("unsigned"), 200, "")
		default:
			t.Fatal("unexpected fallback after invalid signature")
		}
		return nil
	})
	if _, e := latest(t.Context()); e == nil || !strings.Contains(e.Error(), "签名") || count != 3 {
		t.Fatal("unsigned fallback", count, e)
	}
}

func TestSlowFeedLeavesTimeForAtom(t *testing.T) {
	var remaining bool
	serve(t, func(req *http.Request) *http.Response {
		if req.URL.String() == feed {
			<-req.Context().Done()
		} else if req.URL.String() == repo+".atom" {
			remaining = req.Context().Err() == nil
		}
		return reply(req, nil, 503, "")
	})
	ctx, cancel := context.WithTimeout(t.Context(), 300*time.Millisecond)
	defer cancel()
	if _, err := latest(ctx); err == nil || !remaining {
		t.Fatal("fallback route did not run", err)
	}
}
