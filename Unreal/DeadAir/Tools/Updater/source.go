package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

const repo = "https://github.com/gjy945/DeadAir/releases"
const feed = "https://api.github.com/repos/gjy945/DeadAir/releases?per_page=30"

var client = &http.Client{
	Timeout: 4 * time.Minute,
	CheckRedirect: func(req *http.Request, via []*http.Request) error {
		h := strings.ToLower(req.URL.Hostname())
		if len(via) > 7 || req.URL.Scheme != "https" || req.URL.User != nil ||
			!(h == "github.com" || h == "api.github.com" || strings.HasSuffix(h, ".githubusercontent.com")) {
			return errors.New("下载地址不属于 GitHub")
		}
		return nil
	},
}

func request(ctx context.Context, url, span string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "DeadAir-Windows-Player/1")
	req.Header.Set("Accept-Encoding", "identity")
	if span != "" {
		req.Header.Set("Range", span)
	}
	return client.Do(req)
}
func fetchJSON(ctx context.Context, url string) ([]byte, error) {
	res, e := request(ctx, url, "")
	if e != nil {
		return nil, e
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GitHub HTTP %d", res.StatusCode)
	}
	return limited(res.Body, maxCatalog)
}
func latest(ctx context.Context) (*Release, error) {
	data, err := fetchJSON(ctx, feed)
	var items []struct {
		Tag_Name string
		Draft    bool
		Assets   []struct{ Name string }
	}
	if err != nil || json.Unmarshal(data, &items) != nil {
		// A public stable release can still be available when the API rate limit is reached.
		raw, e := fetchJSON(ctx, repo+"/latest/download/"+asset)
		if e != nil {
			return nil, errors.New("暂时连不上 GitHub，可离线进入游戏或导入完整包")
		}
		var r Release
		if e = unpack(raw, &r); e != nil {
			return nil, e
		}
		return &r, r.verify(r.Tag)
	}
	for _, item := range items {
		if item.Draft || !validTag.MatchString(item.Tag_Name) {
			continue
		}
		for _, file := range item.Assets {
			if file.Name != asset {
				continue
			}
			raw, e := fetchJSON(ctx, repo+"/download/"+item.Tag_Name+"/"+asset)
			if e != nil {
				return nil, errors.New("没能下载更新公告，请稍后再试")
			}
			var r Release
			if e = unpack(raw, &r); e != nil {
				return nil, e
			}
			if e = r.verify(item.Tag_Name); e != nil {
				return nil, e
			}
			return &r, nil
		}
	}
	return nil, errors.New("尚未找到已发布的 Windows 更新，可继续玩当前版")
}

type report func(string)
type readPiece func(i int, p []byte, offset int64) (int, error)
type volumes struct {
	ends []int64
	read readPiece
}

func (v *volumes) size() int64 { return v.ends[len(v.ends)-1] }
func (v *volumes) add(n int64) {
	if len(v.ends) > 0 {
		n += v.size()
	}
	v.ends = append(v.ends, n)
}
func (v *volumes) ReadAt(p []byte, off int64) (int, error) {
	if off < 0 {
		return 0, errors.New("分卷位置不正确")
	}
	n := 0
	for len(p) > 0 {
		i := sort.Search(len(v.ends), func(i int) bool { return off < v.ends[i] })
		if i == len(v.ends) {
			return n, io.EOF
		}
		start := int64(0)
		if i > 0 {
			start = v.ends[i-1]
		}
		size := min(int64(len(p)), v.ends[i]-off)
		r, err := v.read(i, p[:size], off-start)
		n += r
		off += int64(r)
		p = p[r:]
		if err != nil {
			return n, err
		}
		if r == 0 {
			return n, io.ErrNoProgress
		}
	}
	return n, nil
}
func offline(name string) (*Package, error) {
	v := &volumes{}
	split := strings.HasSuffix(strings.ToLower(name), ".zip.001")
	if !split && !strings.HasSuffix(strings.ToLower(name), ".zip") {
		return nil, errors.New("请选择完整 ZIP 或第一个分卷 .zip.001")
	}
	part := func(i int) string {
		if !split {
			return name
		}
		return name[:len(name)-3] + fmt.Sprintf("%03d", i+1)
	}
	for i := 0; i < 999; i++ {
		info, e := os.Lstat(part(i))
		if i > 0 && os.IsNotExist(e) {
			break
		}
		if e != nil {
			return nil, e
		}
		if !info.Mode().IsRegular() || info.Size() <= 0 {
			return nil, errors.New("空分卷或文件类型不正确")
		}
		v.add(info.Size())
		if !split {
			break
		}
	}
	v.read = func(i int, p []byte, at int64) (int, error) {
		f, e := os.Open(part(i))
		if e != nil {
			return 0, e
		}
		defer f.Close()
		return f.ReadAt(p, at)
	}
	return readPackage(v, v.size(), nil)
}

type transfer struct {
	ctx        context.Context
	cache      string
	r          *Release
	report     report
	url        map[int]string
	data       []byte
	last       string
	downloaded int64
}

func (t *transfer) read(i int, p []byte, at int64) (int, error) {
	if err := t.ctx.Err(); err != nil {
		return 0, err
	}
	part := t.r.Parts[i]
	start := at / blockSize * blockSize
	sum := part.Blocks[at/blockSize]
	if sum != t.last {
		size := min(blockSize, part.Size-start)
		data, err := t.load(i, start, size, sum)
		if err != nil {
			return 0, err
		}
		t.data = data
		t.last = sum
	}
	return copy(p, t.data[at-start:]), nil
}
func (t *transfer) load(i int, start, size int64, sum string) ([]byte, error) {
	name := filepath.Join(t.cache, sum)
	if info, e := os.Lstat(name); e == nil && info.Mode().IsRegular() && info.Size() == size {
		if b, e := os.ReadFile(name); e == nil && sha(b) == sum {
			return b, nil
		}
	}
	var err error
	for tries := 0; tries < 3; tries++ {
		if tries > 0 {
			delete(t.url, i)
			select {
			case <-t.ctx.Done():
				return nil, t.ctx.Err()
			case <-time.After(time.Duration(tries) * time.Second):
			}
		}
		t.report(fmt.Sprintf("正在下载第 %d / %d 卷   ·   本次已接收 %.1f MB", i+1, len(t.r.Parts), float64(t.downloaded)/1e6))
		var b []byte
		b, err = t.download(i, start, size, sum, name+".part")
		if err == nil {
			if err = os.Rename(name+".part", name); err != nil {
				return nil, err
			}
			return b, nil
		}
		if t.ctx.Err() != nil {
			return nil, t.ctx.Err()
		}
	}
	return nil, fmt.Errorf("第 %d 卷下载中断，已保存进度。%w", i+1, err)
}
func (t *transfer) download(i int, start, size int64, sum, name string) ([]byte, error) {
	url := t.url[i]
	if url == "" {
		url = fmt.Sprintf("%s/download/%s/%s.%03d", repo, t.r.Tag, zipName, i+1)
	}
	var b bytes.Buffer
	if info, e := os.Lstat(name); e == nil {
		if !info.Mode().IsRegular() {
			return nil, errors.New("缓存路径不可用")
		}
		if info.Size() <= size {
			existing, e := os.ReadFile(name)
			if e != nil {
				return nil, e
			}
			b.Write(existing)
		} else if e = os.Remove(name); e != nil {
			return nil, e
		}
	}
	before := int64(b.Len())
	if before < size {
		begin, end := start+before, start+size-1
		res, e := request(t.ctx, url, fmt.Sprintf("bytes=%d-%d", begin, end))
		if e != nil {
			return nil, errors.New("无法连接文件服务器")
		}
		defer res.Body.Close()
		span := fmt.Sprintf("bytes %d-%d/%d", begin, end, t.r.Parts[i].Size)
		if !(res.StatusCode == 206 && res.Header.Get("Content-Range") == span) &&
			!(res.StatusCode == 200 && begin == 0 && size == t.r.Parts[i].Size) {
			return nil, fmt.Errorf("服务器未返回请求的片段，HTTP %d", res.StatusCode)
		}
		t.url[i] = res.Request.URL.String()
		f, e := os.OpenFile(name, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0600)
		if e != nil {
			return nil, e
		}
		n, e := io.CopyN(io.MultiWriter(f, &b), res.Body, size-before)
		closed := f.Close()
		t.downloaded += n
		if e != nil {
			return nil, errors.New("连接中断或本地空间不足")
		}
		if closed != nil {
			return nil, closed
		}
	}
	if sha(b.Bytes()) != sum {
		os.Remove(name)
		return nil, errors.New("文件校验失败")
	}
	return b.Bytes(), nil
}
func online(ctx context.Context, root string, r *Release, notice report) (*Package, error) {
	if e := r.verify(r.Tag); e != nil {
		return nil, e
	}
	cache, err := safeDir(root, filepath.Join(workspace, "cache", strconv.FormatInt(r.Serial, 10)))
	if err != nil {
		return nil, err
	}
	t := &transfer{ctx: ctx, cache: cache, r: r, report: notice, url: map[int]string{}}
	v := &volumes{read: t.read}
	for _, p := range r.Parts {
		v.add(p.Size)
	}
	return readPackage(v, v.size(), r)
}
