package main

import (
	"context"
	"net/http"
	"net/url"
	"path/filepath"
	"syscall"
	"unsafe"
)

func init() {
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.Proxy = playerProxy(windowsSettings)
	tr.OnProxyConnectResponse = func(_ context.Context, _ *url.URL, _ *http.Request, res *http.Response) error {
		if res.StatusCode == http.StatusProxyAuthRequired {
			return httpStatus(res.StatusCode)
		}
		return nil
	}
	client.Transport = tr
}

type ieConfig struct {
	autoDetect          int32
	pac, server, bypass *uint16
}
type proxyInfo struct {
	access         uint32
	server, bypass *uint16
}
type pacOptions struct {
	flags, detect            uint32
	script                   *uint16
	reserved                 uintptr
	reservedFlags, autoLogin uint32
}

// WinHTTP allocates all output strings with GlobalAlloc.
func takeString(p *uint16) string {
	if p == nil {
		return ""
	}
	defer kern.NewProc("GlobalFree").Call(uintptr(unsafe.Pointer(p)))
	n := 0
	for *(*uint16)(unsafe.Add(unsafe.Pointer(p), 2*n)) != 0 {
		n++
	}
	return syscall.UTF16ToString(unsafe.Slice(p, n))
}

func loadWinHTTP() *syscall.LazyDLL {
	var buf [32768]uint16
	n, _, _ := kern.NewProc("GetSystemDirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	if n == 0 || n >= uintptr(len(buf)) {
		return nil
	}
	return syscall.NewLazyDLL(filepath.Join(syscall.UTF16ToString(buf[:n]), "winhttp.dll"))
}

var winhttp = loadWinHTTP()

// Some proxy clients only update Internet Settings, leaving WinHTTP's
// per-connection configuration empty. Ignore stale servers when disabled.
func manualSettings() (systemSettings, error) {
	var key syscall.Handle
	if syscall.RegOpenKeyEx(syscall.HKEY_CURRENT_USER, wchar("Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings"), 0, syscall.KEY_QUERY_VALUE, &key) != nil {
		return systemSettings{}, nil
	}
	defer syscall.RegCloseKey(key)
	var enabled, kind uint32
	n := uint32(4)
	if syscall.RegQueryValueEx(key, wchar("ProxyEnable"), nil, &kind, (*byte)(unsafe.Pointer(&enabled)), &n) != nil || kind != syscall.REG_DWORD || enabled == 0 {
		return systemSettings{}, nil
	}
	read := func(name string) (string, error) {
		var buf [16384]uint16
		size := uint32(unsafe.Sizeof(buf))
		e := syscall.RegQueryValueEx(key, wchar(name), nil, &kind, (*byte)(unsafe.Pointer(&buf[0])), &size)
		if e == syscall.ERROR_FILE_NOT_FOUND {
			return "", nil
		}
		if e != nil || kind != syscall.REG_SZ || size%2 != 0 || size > uint32(unsafe.Sizeof(buf)) {
			return "", badProxy
		}
		return syscall.UTF16ToString(buf[:size/2]), nil
	}
	server, e := read("ProxyServer")
	if e != nil || server == "" {
		return systemSettings{}, badProxy
	}
	bypass, e := read("ProxyOverride")
	return systemSettings{server, bypass}, e
}

// Re-read the current account on retry. Never change WinHTTP or Internet
// settings, perform autodiscovery on the LAN, or send credentials to a PAC host.
func windowsSettings(u *url.URL) (systemSettings, error) {
	var cfg ieConfig
	if winhttp == nil || winhttp.Load() != nil {
		return manualSettings()
	}
	ok, _, _ := winhttp.NewProc("WinHttpGetIEProxyConfigForCurrentUser").Call(uintptr(unsafe.Pointer(&cfg)))
	if ok == 0 {
		return manualSettings()
	}
	settings := systemSettings{takeString(cfg.server), takeString(cfg.bypass)}
	script := takeString(cfg.pac)
	if script == "" && settings.server == "" {
		return manualSettings()
	}
	if script == "" {
		return settings, nil
	}
	session, _, _ := winhttp.NewProc("WinHttpOpen").Call(uintptr(unsafe.Pointer(wchar("DeadAir-Windows-Player/2"))), 1, 0, 0, 0)
	if session != 0 {
		defer winhttp.NewProc("WinHttpCloseHandle").Call(session)
		winhttp.NewProc("WinHttpSetTimeouts").Call(session, 2000, 2000, 2000, 2000)
		opts := pacOptions{flags: 2, script: wchar(script)}
		var info proxyInfo
		// Restrict the PAC input to the origin, excluding signed asset URLs.
		origin := u.Scheme + "://" + u.Host + "/"
		ok, _, _ = winhttp.NewProc("WinHttpGetProxyForUrl").Call(session, uintptr(unsafe.Pointer(wchar(origin))), uintptr(unsafe.Pointer(&opts)), uintptr(unsafe.Pointer(&info)))
		if ok != 0 {
			return systemSettings{takeString(info.server), takeString(info.bypass)}, nil
		}
	}
	if settings.server != "" {
		return settings, nil
	}
	return systemSettings{}, badProxy
}
