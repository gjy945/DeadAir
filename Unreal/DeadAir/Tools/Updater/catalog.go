package main

import (
	"archive/zip"
	"bytes"
	"crypto/ed25519"
	"crypto/sha256"
	_ "embed"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"strings"
)

const (
	channel    = "gjy945/DeadAir/windows-x64/ue59/v1"
	installed  = "DeadAir.update"
	asset      = "Update-Windows.json"
	zipName    = "DeadAir-Windows-x64.zip"
	boot       = "DeadAir-UE.exe"
	ticker     = "检查更新.exe"
	workspace  = ".DeadAir-update"
	blockSize  = int64(8 << 20)
	maxCatalog = int64(12 << 20)
)

//go:embed channel.pub
var trustedKey string

type Envelope struct{ Data, Signature []byte }
type Version struct {
	Channel           string
	Serial            int64
	Tag, Label, Notes string
}
type Entry struct {
	Name   string
	Size   int64
	SHA256 string
	Blocks []string
}
type Catalog struct {
	Version
	Files []Entry
}
type Part struct {
	Size   int64
	Blocks []string
}
type Release struct {
	Version
	CatalogSHA256 string
	Parts         []Part
	apiFiles      map[string]int64 // Untrusted transport hints, never used for version or integrity checks.
}

var validTag = regexp.MustCompile("^[A-Za-z0-9][A-Za-z0-9_.-]{0,126}$")
var digestFormat = regexp.MustCompile("^[a-f0-9]{64}$")

func (v Version) valid() bool {
	return v.Channel == channel && v.Serial > 0 && validTag.MatchString(v.Tag) &&
		len(v.Label) > 0 && len(v.Label) <= 100 && len(v.Notes) <= 32000 &&
		!strings.ContainsRune(v.Notes+v.Label, 0)
}
func (r *Release) verify(tag string) error {
	if !r.valid() || r.Tag != tag || len(r.Parts) < 1 || len(r.Parts) > 999 || !digestFormat.MatchString(r.CatalogSHA256) {
		return errors.New("版本或下载清单不正确")
	}
	var total int64
	for _, v := range r.Parts {
		if v.Size <= 0 || v.Size >= 1<<31 || int64(len(v.Blocks)) != (v.Size+blockSize-1)/blockSize {
			return errors.New("分卷长度异常")
		}
		for _, s := range v.Blocks {
			if !digestFormat.MatchString(s) {
				return errors.New("分卷校验值异常")
			}
		}
		total += v.Size
	}
	if total > 128<<30 {
		return errors.New("安装包过大")
	}
	return nil
}
func unpack(data []byte, dst any) error {
	var env Envelope
	pub, err := base64.StdEncoding.DecodeString(strings.TrimSpace(trustedKey))
	if err != nil || len(pub) != ed25519.PublicKeySize || int64(len(data)) > maxCatalog ||
		json.Unmarshal(data, &env) != nil || !ed25519.Verify(pub, env.Data, env.Signature) {
		return errors.New("更新签名无效，已停止安装")
	}
	return json.Unmarshal(env.Data, dst)
}
func sha(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}
func safeName(s string) bool {
	if s == "" || s == "." || !filepath.IsLocal(s) || s != path.Clean(s) || len(s) > 480 ||
		strings.ContainsAny(s, "\\:\x00\r\n*?<>|\"") {
		return false
	}
	for _, p := range strings.Split(strings.ToLower(s), "/") {
		if p == "" || strings.HasSuffix(p, ".") || strings.HasSuffix(p, " ") || p == "saved" || p == ".git" || p == strings.ToLower(workspace) {
			return false
		}
	}
	return !strings.EqualFold(s, installed)
}
func catalog(raw []byte) (*Catalog, error) {
	var c Catalog
	if err := unpack(raw, &c); err != nil {
		return nil, err
	}
	if !c.valid() || len(c.Files) > 50000 {
		return nil, errors.New("版本与 Windows 客户端不匹配")
	}
	used := map[string]bool{}
	var size int64
	for _, f := range c.Files {
		k := strings.ToLower(f.Name)
		if !safeName(f.Name) || used[k] || f.Size < 0 || f.Size > 128<<30 || !digestFormat.MatchString(f.SHA256) {
			return nil, fmt.Errorf("文件记录有误 %q", f.Name)
		}
		used[k] = true
		size += f.Size
		if len(f.Blocks) > 0 {
			if int64(len(f.Blocks)) != (f.Size+blockSize-1)/blockSize {
				return nil, errors.New("文件块数量不匹配")
			}
			for _, s := range f.Blocks {
				if !digestFormat.MatchString(s) {
					return nil, errors.New("文件校验值格式有误")
				}
			}
		}
	}
	for _, s := range []string{"DeadAir.exe", ticker, boot, "DeadAir/Binaries/Win64/DeadAir.exe"} {
		if !used[strings.ToLower(s)] {
			return nil, fmt.Errorf("缺少 %s", s)
		}
	}
	if size > 160<<30 {
		return nil, errors.New("安装内容过大")
	}
	return &c, nil
}
func limited(src io.Reader, limit int64) ([]byte, error) {
	data, err := io.ReadAll(io.LimitReader(src, limit+1))
	if err == nil && int64(len(data)) > limit {
		return nil, errors.New("清单过大")
	}
	return data, err
}
func readSmall(name string) ([]byte, error) {
	f, err := os.Open(name)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return limited(f, maxCatalog)
}

type Package struct {
	*Catalog
	raw         []byte
	FilesByName map[string]*zip.File
	source      io.ReaderAt
}

func readPackage(r io.ReaderAt, size int64, release *Release) (*Package, error) {
	return parsePackage(r, size, release, nil)
}

// Only the dedicated offline installer may omit files. Each omission must be
// identical in both signed catalogs. applyAfter also checks presence on disk.
func readPatch(data []byte, base *Catalog) (*Package, error) {
	if base == nil {
		return nil, errors.New("请把补丁放在 DeadAir.exe 旁边")
	}
	return parsePackage(bytes.NewReader(data), int64(len(data)), nil, indexOf(base))
}
func parsePackage(r io.ReaderAt, size int64, release *Release, prior map[string]Entry) (*Package, error) {
	z, err := zip.NewReader(r, size)
	if err != nil {
		return nil, err
	}
	entries := map[string]*zip.File{}
	for _, f := range z.File {
		name, ok := strings.CutPrefix(f.Name, "DeadAir/")
		if !ok || entries[name] != nil || !f.Mode().IsRegular() || (name != installed && !safeName(name)) {
			return nil, errors.New("压缩包路径或文件类型异常")
		}
		entries[name] = f
	}
	m := entries[installed]
	if m == nil {
		return nil, errors.New("请选择带有签名版本记录的失频 Windows 玩家包")
	}
	f, err := m.Open()
	if err != nil {
		return nil, err
	}
	raw, err := limited(f, maxCatalog)
	f.Close()
	if err != nil {
		return nil, err
	}
	c, err := catalog(raw)
	if err != nil {
		return nil, err
	}
	if release != nil && (c.Version != release.Version || sha(raw) != release.CatalogSHA256) {
		return nil, errors.New("下载的包与公告版本不一致")
	}
	expected := 1
	for _, entry := range c.Files {
		a := entries[entry.Name]
		if a == nil && prior != nil {
			f, ok := prior[strings.ToLower(entry.Name)]
			if !ok || f.Name != entry.Name || f.SHA256 != entry.SHA256 || f.Size != entry.Size {
				return nil, errors.New("补丁与本机版本不匹配，请使用完整包")
			}
			continue
		}
		expected++
		if a == nil || a.UncompressedSize64 != uint64(entry.Size) || (len(entry.Blocks) > 0 && a.Method != zip.Store) {
			return nil, fmt.Errorf("缺少完整文件 %s", entry.Name)
		}
	}
	if len(entries) != expected {
		return nil, errors.New("安装文件数量不正确")
	}
	return &Package{c, raw, entries, r}, nil
}
