package main

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func must(t *testing.T, e error) {
	t.Helper()
	if e != nil {
		t.Fatal(e)
	}
}
func read(t *testing.T, file string) []byte {
	t.Helper()
	b, e := os.ReadFile(file)
	must(t, e)
	return b
}
func silent(string, int64, int64) {}

func TestRejectUnsafePaths(t *testing.T) {
	for _, name := range []string{"", "../test", "Engine/../../test", "C:/Bad", "DeadAir/Saved/a", "Engine\\test", "x:stream", ".DeadAir-update/file", "file. ", "DeadAir.update", "/absolute"} {
		if safeName(name) {
			t.Fatalf("accepted %q", name)
		}
	}
	var b bytes.Buffer
	w := zip.NewWriter(&b)
	_, e := w.Create("DeadAir/../nested.txt")
	must(t, e)
	must(t, w.Close())
	if _, e := readPackage(bytes.NewReader(b.Bytes()), int64(b.Len()), nil); e == nil {
		t.Fatal("accepted ZIP escape")
	}
	dir := t.TempDir()
	if os.Symlink(t.TempDir(), filepath.Join(dir, "redirect")) == nil {
		if _, e := checkedPath(dir, "redirect/Paks/a.pak"); e == nil {
			t.Fatal("followed external directory")
		}
	}
	for _, url := range []string{"http://github.com/game", "https://github.com.untrusted.invalid/asset", "https://github.com@external.invalid/file"} {
		req, e := http.NewRequest("GET", url, nil)
		must(t, e)
		if client.CheckRedirect(req, nil) == nil {
			t.Fatal("accepted redirect", url)
		}
	}
}

type roundTrip func(*http.Request) *http.Response

func (fn roundTrip) RoundTrip(req *http.Request) (*http.Response, error) { return fn(req), nil }
func serve(t *testing.T, fn roundTrip) {
	saved := client.Transport
	client.Transport = fn
	t.Cleanup(func() { client.Transport = saved })
}
func reply(req *http.Request, body []byte, status int, span string) *http.Response {
	r := &http.Response{StatusCode: status, Body: io.NopCloser(bytes.NewReader(body)), Request: req, Header: make(http.Header)}
	if span != "" {
		r.Header.Set("Content-Range", span)
	}
	return r
}
func TestPartialTransfer(t *testing.T) {
	data := []byte("first second")
	path := filepath.Join(t.TempDir(), "persist.part")
	seq := 0
	serve(t, func(req *http.Request) *http.Response {
		seq++
		switch seq {
		case 1:
			return reply(req, data[:5], 206, "bytes 0-11/12")
		case 2:
			if req.Header.Get("Range") != "bytes=5-11" {
				t.Fatal("failed to resume")
			}
			return reply(req, data[5:], 206, "bytes 5-11/12")
		case 3:
			return reply(req, data, 206, "bytes 8-19/20")
		default:
			return reply(req, bytes.Repeat([]byte("!"), 12), 206, "bytes 0-11/12")
		}
	})
	tx := transfer{ctx: t.Context(), url: map[int]string{}, r: &Release{Parts: []Part{{Size: 12}}}}
	get := func() error { _, e := tx.download(0, 0, 12, sha(data), path); return e }
	if get() == nil || !bytes.Equal(read(t, path), data[:5]) {
		t.Fatal("lost interrupted bytes")
	}
	must(t, get())
	if !bytes.Equal(read(t, path), data) || tx.downloaded != 12 {
		t.Fatal("wrong resumed data")
	}
	must(t, os.Remove(path))
	if get() == nil {
		t.Fatal("bad Content-Range")
	}
	if get() == nil {
		t.Fatal("accepted incorrect hash")
	}
	if _, e := os.Stat(path); !os.IsNotExist(e) {
		t.Fatal("damaged partial file retained")
	}
}

// The Python suite builds the ZIP and release metadata using a throwaway key.
// Keep this test independent of the production key and public GitHub state.
func TestPlayerPackages(t *testing.T) {
	home := os.Getenv("DA_TEST_DIR")
	if home == "" {
		t.Skip("run Tests/updates.py for signed archive interoperability")
	}
	key := trustedKey
	trustedKey = string(read(t, filepath.Join(home, "source", "channel.pub")))
	t.Cleanup(func() { trustedKey = key })
	fresh := func(t *testing.T) string {
		root := t.TempDir()
		must(t, os.CopyFS(root, os.DirFS(filepath.Join(home, "base", "DeadAir"))))
		must(t, os.MkdirAll(filepath.Join(root, "DeadAir", "Saved"), 0755))
		must(t, os.WriteFile(filepath.Join(root, "DeadAir", "Saved", "progress"), []byte("saved"), 0600))
		return root
	}
	verify := func(t *testing.T, root string, serial int64) {
		t.Helper()
		c, e := catalog(read(t, filepath.Join(root, installed)))
		must(t, e)
		if c.Serial != serial {
			t.Fatalf("found version %d, want %d", c.Serial, serial)
		}
		for _, f := range c.Files {
			if !matches(filepath.Join(root, f.Name), f) {
				t.Fatalf("bad file %s", f.Name)
			}
		}
		if string(read(t, filepath.Join(root, "DeadAir", "Saved", "progress"))) != "saved" {
			t.Fatal("save was lost")
		}
		obsolete := "new.txt"
		if serial > 1 {
			obsolete = "old.txt"
		}
		if _, e := os.Stat(filepath.Join(root, "Notices", obsolete)); !os.IsNotExist(e) {
			t.Fatal("stale file", obsolete)
		}
	}
	parts := filepath.Join(home, "2", "parts")
	pkg, e := offline(filepath.Join(parts, zipName+".001"))
	must(t, e)
	t.Run("signed offline delta reuses only matching signed files", func(t *testing.T) {
		root := fresh(t)
		prior, e := catalog(read(t, filepath.Join(root, installed)))
		must(t, e)
		data := read(t, filepath.Join(home, "2", "delta.zip"))
		if _, err := readPackage(bytes.NewReader(data), int64(len(data)), nil); err == nil {
			t.Fatal("accepted incomplete full package")
		}
		delta, e := readPatch(data, prior)
		must(t, e)
		if delta.FilesByName[boot] != nil {
			t.Fatal("unchanged file was bundled")
		}
		_, e = apply(t.Context(), root, delta, silent, os.Rename)
		must(t, e)
		verify(t, root, 2)
		root = fresh(t)
		must(t, os.Remove(filepath.Join(root, boot)))
		if _, e = apply(t.Context(), root, delta, silent, os.Rename); e == nil {
			t.Fatal("missing installed file ignored")
		}
		for i, f := range prior.Files {
			if f.Name == boot {
				prior.Files[i].SHA256 = sha([]byte("different"))
			}
		}
		if _, e = readPatch(data, prior); e == nil {
			t.Fatal("accepted wrong base")
		}
	})
	t.Run("signed prerelease via fallback channels", func(t *testing.T) {
		raw := read(t, filepath.Join(parts, asset))
		for _, blockedAPI := range []bool{true, false} {
			serve(t, func(req *http.Request) *http.Response {
				switch req.URL.String() {
				case feed:
					if blockedAPI {
						return reply(req, nil, 403, "")
					}
					return reply(req, []byte("[{\"tag_name\":\"test-2\",\"assets\":[{\"name\":\"Update-Windows.json\",\"id\":321}]}]"), 200, "")
				case repo + ".atom":
					return reply(req, []byte("<feed><entry><link href=\""+repo+"/tag/linux-only\"/></entry><entry><link href=\""+repo+"/tag/test-2\"/></entry></feed>"), 200, "")
				case repo + "/download/linux-only/" + asset:
					return reply(req, nil, 404, "")
				case repo + "/download/test-2/" + asset:
					if !blockedAPI {
						return reply(req, nil, 503, "")
					}
				case assetAPI + "321":
					if blockedAPI || req.Header.Get("Accept") != "application/octet-stream" {
						t.Fatal("incorrect API fallback")
					}
				default:
					t.Fatal("unexpected endpoint", req.URL)
				}
				return reply(req, raw, 200, "")
			})
			next, e := latest(t.Context())
			must(t, e)
			if next.Tag != "test-2" || next.Serial != 2 {
				t.Fatal("wrong version")
			}
		}
	})
	t.Run("title grants exit only after staging", func(t *testing.T) {
		root := fresh(t)
		refused := errors.New("player entered a room")
		calls := 0
		handoff := func() error {
			calls++
			verify(t, root, 1)
			staged := filepath.Join(root, workspace, "next")
			for _, entry := range pkg.Files {
				if !matches(filepath.Join(root, entry.Name), entry) && !matches(filepath.Join(staged, entry.Name), entry) {
					t.Fatal("asked game to quit before verification", entry.Name)
				}
			}
			if calls == 1 {
				return refused
			}
			return nil
		}
		ctx, cancel := context.WithCancel(t.Context())
		cancel()
		if _, e := applyAfter(ctx, root, pkg, silent, os.Rename, handoff); !errors.Is(e, context.Canceled) || calls != 0 {
			t.Fatal("cancelled check asked game to quit")
		}
		if _, e := applyAfter(t.Context(), root, pkg, silent, os.Rename, handoff); !errors.Is(e, refused) {
			t.Fatal("continued after refusal", e)
		}
		verify(t, root, 1)
		_, e := applyAfter(t.Context(), root, pkg, silent, os.Rename, handoff)
		must(t, e)
		if calls != 2 {
			t.Fatal("missing title handoff")
		}
		verify(t, root, 2)
	})
	t.Run("split ZIP then executable update", func(t *testing.T) {
		root := fresh(t)
		restart, e := apply(t.Context(), root, pkg, silent, os.Rename)
		must(t, e)
		if restart {
			t.Fatal("restarted after content-only changes")
		}
		verify(t, root, 2)
		code, e := offline(filepath.Join(home, "3", zipName))
		must(t, e)
		restart, e = apply(t.Context(), root, code, silent, os.Rename)
		must(t, e)
		if !restart {
			t.Fatal("executable upgrade did not request restart")
		}
		if _, e = apply(t.Context(), root, pkg, silent, os.Rename); e == nil {
			t.Fatal("downgrade accepted")
		}
		verify(t, root, 3)
	})
	t.Run("rollback and interrupted recovery", func(t *testing.T) {
		for _, abrupt := range []bool{false, true} {
			root := fresh(t)
			interrupted := errors.New("simulated power loss")
			steps := 0
			replace := func(src, dest string) error {
				steps++
				if filepath.Base(dest) == installed {
					if abrupt {
						panic(interrupted)
					}
					return os.ErrPermission
				}
				return os.Rename(src, dest)
			}
			func() {
				if abrupt {
					defer func() {
						if recover() != interrupted {
							t.Fatal("did not reach interruption")
						}
					}()
				}
				if _, e := apply(t.Context(), root, pkg, silent, replace); e == nil || !errors.Is(e, os.ErrPermission) {
					t.Fatalf("expected replacement error, got %v", e)
				}
			}()
			if steps < 3 {
				t.Fatal("did not reach commit")
			}
			if !abrupt {
				verify(t, root, 1)
			}
			must(t, restore(root))
			must(t, restore(root))
			verify(t, root, 1)
			_, e := apply(t.Context(), root, pkg, silent, os.Rename)
			must(t, e)
			verify(t, root, 2)
		}
	})
	t.Run("cancel and retry", func(t *testing.T) {
		root := fresh(t)
		ctx, cancel := context.WithCancel(t.Context())
		defer cancel()
		_, e := apply(ctx, root, pkg, func(_ string, n, total int64) {
			if n >= blockSize {
				cancel()
			}
		}, os.Rename)
		if !errors.Is(e, context.Canceled) {
			t.Fatal(e)
		}
		verify(t, root, 1)
		_, e = apply(t.Context(), root, pkg, silent, os.Rename)
		must(t, e)
		verify(t, root, 2)
	})
	t.Run("reject corruption", func(t *testing.T) {
		root := fresh(t)
		raw := bytes.Clone(pkg.raw)
		raw[len(raw)/2] ^= 1
		if _, e := catalog(raw); e == nil {
			t.Fatal("tampered catalog")
		}
		data := read(t, filepath.Join(home, "2", zipName))
		data[bytes.Index(data, bytes.Repeat([]byte("x"), 4096))+int(3*blockSize)] ^= 1
		bad, e := readPackage(bytes.NewReader(data), int64(len(data)), nil)
		must(t, e)
		if _, e := apply(t.Context(), root, bad, silent, os.Rename); e == nil {
			t.Fatal("accepted modified data")
		}
		verify(t, root, 1)
		must(t, os.WriteFile(filepath.Join(root, "Notices", "new.txt"), []byte("mine"), 0600))
		if _, e := apply(t.Context(), root, pkg, silent, os.Rename); e == nil {
			t.Fatal("overwrote unrelated file")
		}
	})
	t.Run("online signed update skips unchanged blocks", func(t *testing.T) {
		root := fresh(t)
		var received, total int64
		serve(t, func(req *http.Request) *http.Response {
			url := req.URL.String()
			if url == feed {
				return reply(req, []byte("[{\"tag_name\":\"ignore\",\"draft\":true,\"assets\":[{\"name\":\"Update-Windows.json\"}]},{\"tag_name\":\"test-2\",\"assets\":[{\"name\":\"Update-Windows.json\"}]}]"), 200, "")
			}
			file, ok := strings.CutPrefix(url, repo+"/download/test-2/")
			if !ok || !filepath.IsLocal(file) {
				t.Fatal(url)
			}
			data := read(t, filepath.Join(parts, file))
			if file == asset {
				return reply(req, data, 200, "")
			}
			var a, b int64
			_, e := fmt.Sscanf(req.Header.Get("Range"), "bytes=%d-%d", &a, &b)
			must(t, e)
			received += b - a + 1
			return reply(req, data[a:b+1], 206, fmt.Sprintf("bytes %d-%d/%d", a, b, len(data)))
		})
		r, e := latest(t.Context())
		must(t, e)
		if r.verify("test-1") == nil {
			t.Fatal("accepted wrong tag")
		}
		for _, part := range r.Parts {
			total += part.Size
		}
		remote, e := online(t.Context(), root, r, func(string) {})
		must(t, e)
		_, e = apply(t.Context(), root, remote, silent, os.Rename)
		must(t, e)
		if received <= 0 || received > total-blockSize {
			t.Fatalf("no incremental saving %d of %d", received, total)
		}
		t.Logf("received %d of %d ZIP bytes", received, total)
		verify(t, root, 2)
	})
}
