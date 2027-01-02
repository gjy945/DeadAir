package main

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

func safeDir(root, rel string) (string, error) {
	if !filepath.IsLocal(rel) {
		return "", errors.New("目录不在游戏文件夹中")
	}
	cur := root
	for _, part := range strings.Split(filepath.Clean(rel), string(os.PathSeparator)) {
		if part == "." {
			continue
		}
		cur = filepath.Join(cur, part)
		info, e := os.Lstat(cur)
		if os.IsNotExist(e) {
			if e = os.Mkdir(cur, 0755); e != nil {
				return "", e
			}
			info, e = os.Lstat(cur)
		}
		if e != nil {
			return "", e
		}
		if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
			return "", errors.New("更新目录包含链接")
		}
	}
	return cur, nil
}
func checkedPath(root, rel string) (string, error) {
	if rel != installed && !safeName(rel) {
		return "", errors.New("安装路径无效")
	}
	file := filepath.FromSlash(rel)
	parent, e := safeDir(root, filepath.Dir(file))
	if e != nil {
		return "", e
	}
	dest := filepath.Join(parent, filepath.Base(file))
	info, e := os.Lstat(dest)
	if os.IsNotExist(e) {
		return dest, nil
	}
	if e != nil {
		return "", e
	}
	if !info.Mode().IsRegular() {
		return "", fmt.Errorf("不能更新链接或目录 %s", rel)
	}
	return dest, nil
}
func copyFile(src, dst string) error {
	f, e := os.Open(src)
	if e != nil {
		return e
	}
	defer f.Close()
	out, e := os.OpenFile(dst, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0755)
	if e != nil {
		return e
	}
	_, e = io.Copy(out, f)
	if e == nil {
		e = out.Sync()
	}
	closeErr := out.Close()
	if e != nil {
		os.Remove(dst)
		return e
	}
	return closeErr
}
func saveFile(name string, b []byte) error {
	tmp, e := os.CreateTemp(filepath.Dir(name), ".saving-*")
	if e != nil {
		return e
	}
	defer os.Remove(tmp.Name())
	_, e = tmp.Write(b)
	if e == nil {
		e = tmp.Sync()
	}
	if closeErr := tmp.Close(); e == nil {
		e = closeErr
	}
	if e != nil {
		return e
	}
	return os.Rename(tmp.Name(), name)
}
func matches(name string, f Entry) bool {
	info, err := os.Lstat(name)
	if err != nil || !info.Mode().IsRegular() || info.Size() != f.Size {
		return false
	}
	src, err := os.Open(name)
	if err != nil {
		return false
	}
	defer src.Close()
	sum := sha256.New()
	_, err = io.Copy(sum, src)
	return err == nil && hex.EncodeToString(sum.Sum(nil)) == f.SHA256
}
func extract(ctx context.Context, pkg *Package, f Entry, src, dst string, progress func(int64)) error {
	z := pkg.FilesByName[f.Name]
	if z == nil {
		return errors.New("压缩包缺少文件")
	}
	out, err := os.CreateTemp(filepath.Dir(dst), ".writing-*")
	if err != nil {
		return err
	}
	defer os.Remove(out.Name())
	defer out.Close()
	sum := sha256.New()
	w := io.MultiWriter(out, sum)
	if len(f.Blocks) == 0 {
		stream, e := z.Open()
		if e != nil {
			return e
		}
		defer stream.Close()
		bytesLeft := f.Size
		for bytesLeft > 0 {
			if e = ctx.Err(); e != nil {
				return e
			}
			n, e := io.CopyN(w, stream, min(bytesLeft, blockSize))
			if e != nil {
				return e
			}
			progress(n)
			bytesLeft -= n
		}
		if n, e := stream.Read(make([]byte, 1)); n != 0 || e != io.EOF {
			return errors.New("解压后的内容不完整")
		}
	} else {
		if z.Method != zip.Store {
			return errors.New("资源分块格式不正确")
		}
		at, e := z.DataOffset()
		if e != nil {
			return e
		}
		previous, e := os.Open(src)
		if e == nil {
			defer previous.Close()
		}
		buf := make([]byte, blockSize)
		for i, want := range f.Blocks {
			if e = ctx.Err(); e != nil {
				return e
			}
			offset := int64(i) * blockSize
			b := buf[:min(blockSize, f.Size-offset)]
			saved := false
			if previous != nil {
				n, err := previous.ReadAt(b, offset)
				saved = err == nil && n == len(b) && sha(b) == want
			}
			if !saved {
				if _, e = pkg.source.ReadAt(b, at+offset); e != nil {
					return e
				}
				if sha(b) != want {
					return fmt.Errorf("资源块校验失败 %s", f.Name)
				}
			}
			if _, e = w.Write(b); e != nil {
				return e
			}
			progress(int64(len(b)))
		}
	}
	if hex.EncodeToString(sum.Sum(nil)) != f.SHA256 {
		return fmt.Errorf("文件校验失败 %s", f.Name)
	}
	if err = out.Sync(); err != nil {
		return err
	}
	if err = out.Close(); err != nil {
		return err
	}
	return os.Rename(out.Name(), dst)
}

type change struct {
	Name        string
	Had, Remove bool
}
type journal struct {
	Old, New []byte
	Changes  []change
}

func indexOf(c *Catalog) map[string]Entry {
	files := make(map[string]Entry, len(c.Files))
	for _, f := range c.Files {
		files[strings.ToLower(f.Name)] = f
	}
	return files
}
func restore(root string) error {
	work, err := safeDir(root, workspace)
	if err != nil {
		return err
	}
	pending := filepath.Join(work, "pending.json")
	f, err := os.Open(pending)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	var j journal
	err = json.NewDecoder(io.LimitReader(f, 5*maxCatalog)).Decode(&j)
	f.Close()
	if err != nil {
		return err
	}
	old, err := catalog(j.Old)
	if err != nil {
		return err
	}
	next, err := catalog(j.New)
	if err != nil {
		return err
	}
	prev, after := indexOf(old), indexOf(next)
	backup, err := safeDir(work, "backup")
	if err != nil {
		return err
	}
	for i := len(j.Changes) - 1; i >= 0; i-- {
		c := j.Changes[i]
		k := strings.ToLower(c.Name)
		if c.Name != installed && prev[k].Name != c.Name && after[k].Name != c.Name {
			return errors.New("回退记录不匹配")
		}
		dest, e := checkedPath(root, c.Name)
		if e != nil {
			return e
		}
		if c.Had {
			from, e := checkedPath(backup, c.Name)
			if e != nil {
				return e
			}
			info, e := os.Stat(from)
			if os.IsNotExist(e) {
				continue
			} // Already rolled back before interruption.
			if e != nil {
				return e
			}
			if existing, err := os.Stat(dest); err == nil && os.SameFile(info, existing) {
				continue
			}
			if e = os.Rename(from, dest); e != nil {
				return e
			}
		} else if after[k].Name == c.Name && matches(dest, after[k]) {
			if e = os.Remove(dest); e != nil {
				return e
			}
		}
	}
	if err = os.Remove(pending); err != nil {
		return err
	}
	os.RemoveAll(backup)
	return nil
}
func commit(root, work, staged string, j journal, replace func(string, string) error) error {
	backup, err := safeDir(work, "backup")
	if err != nil {
		return err
	}
	if err = os.RemoveAll(backup); err != nil {
		return err
	}
	if err = os.Mkdir(backup, 0700); err != nil {
		return err
	}
	for _, op := range j.Changes {
		if !op.Had {
			continue
		}
		src, e := checkedPath(root, op.Name)
		if e != nil {
			return e
		}
		dest, e := checkedPath(backup, op.Name)
		if e != nil {
			return e
		}
		if e = os.Link(src, dest); e != nil {
			if e = copyFile(src, dest); e != nil {
				return e
			}
		}
	}
	raw, err := json.Marshal(j)
	if err != nil {
		return err
	}
	pending := filepath.Join(work, "pending.json")
	if err = saveFile(pending, raw); err != nil {
		return err
	}
	for _, op := range j.Changes {
		dest := filepath.Join(root, filepath.FromSlash(op.Name))
		if op.Remove {
			err = os.Remove(dest)
		} else {
			err = replace(filepath.Join(staged, filepath.FromSlash(op.Name)), dest)
		}
		if err != nil {
			break
		}
	}
	if err == nil {
		err = os.Remove(pending)
	}
	if err != nil {
		if fail := restore(root); fail != nil {
			return fmt.Errorf("文件被占用。请关闭游戏，重新打开检查更新以恢复原版。%w", fail)
		}
		return fmt.Errorf("已恢复原版，请关闭游戏后再试。%w", err)
	}
	os.RemoveAll(backup)
	os.RemoveAll(staged)
	os.RemoveAll(filepath.Join(work, "cache"))
	return nil
}

type progress func(text string, done, total int64)

func apply(ctx context.Context, root string, pkg *Package, notify progress, replace func(string, string) error) (bool, error) {
	return applyAfter(ctx, root, pkg, notify, replace, nil)
}

// A running game may keep reading old assets until every replacement is staged.
// Only the menu caller supplies a handoff. Never request exit during a download.
func applyAfter(ctx context.Context, root string, pkg *Package, notify progress, replace func(string, string) error, handoff func() error) (bool, error) {
	raw, err := readSmall(filepath.Join(root, installed))
	if err != nil {
		return false, err
	}
	old, err := catalog(raw)
	if err != nil {
		return false, err
	}
	if pkg.Serial <= old.Serial {
		return false, errors.New("本机已经是这个版本或更新的版本")
	}
	work, err := safeDir(root, workspace)
	if err != nil {
		return false, err
	}
	if _, e := os.Lstat(filepath.Join(work, "pending.json")); !os.IsNotExist(e) {
		return false, errors.New("上次更新尚未恢复")
	}
	staged, err := safeDir(work, "next")
	if err != nil {
		return false, err
	}
	prev, after := indexOf(old), indexOf(pkg.Catalog)
	var need []Entry
	var done, total int64
	restart := false
	j := journal{Old: raw, New: pkg.raw}
	for _, entry := range pkg.Files {
		if err = ctx.Err(); err != nil {
			return false, err
		}
		name := entry.Name
		dst, e := checkedPath(root, name)
		if e != nil {
			return false, e
		}
		before, known := prev[strings.ToLower(name)]
		info, e := os.Lstat(dst)
		if e != nil && !os.IsNotExist(e) {
			return false, e
		}
		if known && before.Name != name {
			return false, errors.New("文件名仅改变了大小写，请用完整包更新")
		}
		if info != nil && !known {
			// An official rescue script may have been downloaded before it shipped.
			if name == "Start-4GB.cmd" && matches(dst, entry) {
				continue
			}
			return false, fmt.Errorf("请先移走同名个人文件 %s", name)
		}
		if known && info != nil && info.Size() == entry.Size && before.SHA256 == entry.SHA256 {
			continue
		}
		if pkg.FilesByName[name] == nil {
			return false, fmt.Errorf("本机文件不完整，请用完整包恢复 %s", name)
		}
		if ext := strings.ToLower(filepath.Ext(name)); ext == ".exe" || ext == ".dll" {
			restart = true
		}
		need = append(need, entry)
		total += entry.Size
		j.Changes = append(j.Changes, change{name, info != nil, false})
	}
	for _, entry := range old.Files {
		if _, ok := after[strings.ToLower(entry.Name)]; ok {
			continue
		}
		dst, e := checkedPath(root, entry.Name)
		if e != nil {
			return false, e
		}
		if _, e = os.Lstat(dst); os.IsNotExist(e) {
			continue
		}
		if !matches(dst, entry) {
			return false, fmt.Errorf("旧文件已在本机修改，请移走后再试 %s", entry.Name)
		}
		j.Changes = append(j.Changes, change{entry.Name, true, true})
	}
	for _, entry := range need {
		if err = ctx.Err(); err != nil {
			return false, err
		}
		label := "正在准备 " + filepath.Base(entry.Name)
		dst, e := checkedPath(staged, entry.Name)
		if e != nil {
			return false, e
		}
		if matches(dst, entry) {
			done += entry.Size
			notify(label, done, total)
			continue
		}
		notify(label, done, total)
		err = extract(ctx, pkg, entry, filepath.Join(root, filepath.FromSlash(entry.Name)), dst, func(n int64) { done += n; notify(label, done, total) })
		if err != nil {
			return false, err
		}
	}
	if err = ctx.Err(); err != nil {
		return false, err
	}
	if err = saveFile(filepath.Join(staged, installed), pkg.raw); err != nil {
		return false, err
	}
	j.Changes = append(j.Changes, change{installed, true, false})
	if handoff != nil {
		if err = ctx.Err(); err != nil {
			return false, err
		}
		notify("校验通过，正在等待游戏退出…", done, total)
		if err = handoff(); err != nil {
			return false, err
		}
	}
	notify("校验通过，正在替换文件…", done, total)
	return restart, commit(root, work, staged, j, replace)
}
