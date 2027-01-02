package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"time"
	"unsafe"
)

var (
	user         = syscall.NewLazyDLL("user32.dll")
	kern         = syscall.NewLazyDLL("kernel32.dll")
	gdi          = syscall.NewLazyDLL("gdi32.dll")
	mutex        uintptr
	root         string
	args         []string
	current      *Catalog
	app          window
	bundledPatch []byte
)

func wchar(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(strings.ReplaceAll(s, "\x00", ""))
	return p
}
func alert(s string) {
	user.NewProc("MessageBoxW").Call(app.handle, uintptr(unsafe.Pointer(wchar(s))), uintptr(unsafe.Pointer(wchar("失频  /  Dead Air"))), 0x10)
}
func start(exe string, argv ...string) error {
	cmd := exec.Command(exe, argv...)
	cmd.Dir = root
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}
func enterGame() {
	if app.closing {
		return
	}
	if app.title != 0 {
		quit()
		return
	}
	if err := start(filepath.Join(root, boot), args...); err != nil {
		alert("无法启动游戏。请完整解压游戏文件夹，再检查运行库。\n" + err.Error())
		return
	}
	quit()
}
func available() bool {
	file := filepath.Join(root, "DeadAir", "Binaries", "Win64", "DeadAir.exe")
	handle, err := syscall.CreateFile(wchar(file), syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, nil, syscall.OPEN_EXISTING, 0, 0)
	if err != nil {
		return false
	}
	syscall.CloseHandle(handle)
	return true
}
func main() {
	runtime.LockOSThread()
	path, err := os.Executable()
	if err != nil {
		alert(err.Error())
		return
	}
	root = filepath.Dir(path)
	args = os.Args[1:]
	// Run the installer from a private copy. Neither entry EXE is locked when the new pair is committed.
	if !strings.EqualFold(filepath.Base(root), workspace) || !strings.HasPrefix(filepath.Base(path), "session-") {
		if len(args) > 0 && args[0] == "--da-restarted" {
			args = args[1:]
			enterGame()
			return
		}
		manual := strings.EqualFold(filepath.Base(path), ticker) || bundledPatch != nil
		if len(args) > 0 && args[0] == "--da-check" {
			manual = true
			args = args[1:]
		}
		if bundledPatch != nil {
			if _, e := os.Stat(filepath.Join(root, installed)); e != nil {
				alert("请把离线补丁放到解压好的游戏文件夹，和 DeadAir.exe 放在一起。")
				return
			}
			args = nil
		}
		mode := "auto"
		if manual {
			mode = "manual"
		}
		work, err := safeDir(root, workspace)
		if err == nil {
			runner := filepath.Join(work, fmt.Sprintf("session-%d-%d.exe", os.Getpid(), time.Now().UnixNano()))
			if err = copyFile(path, runner); err == nil {
				if manual && len(args) == 1 && args[0] == "--da-menu" {
					err = menuSession(runner)
				} else {
					err = start(runner, append([]string{mode}, args...)...)
				}
			}
		}
		if err != nil {
			if manual {
				alert("无法写入更新目录，请移到可写的游戏文件夹。\n" + err.Error())
			} else {
				enterGame()
			}
		}
		return
	}
	if len(args) < 1 {
		return
	}
	auto := args[0] == "auto"
	fromTitle := args[0] == "menu"
	args = args[1:]
	work := root
	root = filepath.Dir(work)
	key := "Local\\DeadAir-Update-" + sha([]byte(strings.ToLower(filepath.Clean(root))))
	var last error
	mutex, _, last = kern.NewProc("CreateMutexW").Call(0, 0, uintptr(unsafe.Pointer(wchar(key))))
	if mutex == 0 || last == syscall.Errno(183) {
		alert("更新窗口已经打开，请在原窗口继续。")
		return
	}
	defer unlock()
	if fromTitle {
		if len(args) != 1 {
			return
		}
		if _, e := os.Lstat(filepath.Join(work, "pending.json")); !os.IsNotExist(e) {
			alert("请先退出游戏，再打开文件夹里的「检查更新」恢复原版。")
			return
		}
		app.title, err = waitForTitle(args[0])
		if err != nil {
			alert("找不到正在运行的游戏，请从游戏文件夹继续更新。")
			return
		}
		defer syscall.CloseHandle(app.title)
		args = nil
	}
	files, _ := os.ReadDir(work)
	for _, f := range files {
		if strings.HasPrefix(f.Name(), "session-") && strings.HasSuffix(f.Name(), ".exe") && f.Name() != filepath.Base(path) && f.Type().IsRegular() {
			os.Remove(filepath.Join(work, f.Name()))
		}
	}
	if err = restore(root); err != nil {
		alert("上次更新未完成，请关闭游戏后再打开此程序。\n" + err.Error())
		return
	}
	raw, err := readSmall(filepath.Join(root, installed))
	if err == nil {
		current, err = catalog(raw)
	}
	if err != nil {
		alert("版本记录损坏，请重新解压完整玩家包。\n" + err.Error())
		return
	}
	app.show(auto)
}
func unlock() {
	if mutex != 0 {
		syscall.CloseHandle(syscall.Handle(mutex))
		mutex = 0
	}
}
func quit() {
	app.closing = true
	if app.handle != 0 {
		user.NewProc("DestroyWindow").Call(app.handle)
	}
}

type window struct {
	handle                          uintptr
	title                           syscall.Handle
	next                            *Release
	local                           *Package
	busy, commit, checking, closing bool
	caption, status, transfer       string
	scroll, hover, focus            int
	done, total                     int64
	cancel                          context.CancelFunc
	generation                      int
}

var updates = make(chan func(), 96)

func (w *window) post(fn func()) {
	updates <- fn
}
func (w *window) check(auto bool) {
	if w.busy {
		return
	}
	if bundledPatch != nil {
		w.local = nil
		p, err := readPatch(bundledPatch, current)
		switch {
		case err != nil:
			w.caption = "补丁不可用"
			w.status = err.Error()
		case p.Serial <= current.Serial:
			w.caption = "无需更新"
			w.status = "已安装这个版本或更新的版本。"
		default:
			w.local = p
			w.caption = "已验证离线补丁"
			w.status = "安装时无需联网。请先退出游戏。"
		}
		w.redraw()
		return
	}
	if w.cancel != nil {
		w.cancel()
	}
	duration := 35 * time.Second
	if auto {
		duration = 5 * time.Second
	}
	ctx, cancel := context.WithTimeout(context.Background(), duration)
	w.cancel = cancel
	w.checking = true
	w.next = nil
	w.local = nil
	w.scroll = 0
	w.generation++
	id := w.generation
	w.caption = "正在检查更新"
	w.status = "正在联系 GitHub Releases…"
	w.done = 0
	w.total = 0
	w.transfer = ""
	w.redraw()
	go func() {
		r, e := latest(ctx)
		cancel()
		w.post(func() {
			if w.generation != id {
				return
			}
			w.checking = false
			if e != nil || r.Serial <= current.Serial {
				if auto {
					enterGame()
					return
				}
				if e == nil {
					w.caption = "已是最新版本"
					w.status = "无需下载，可以直接进入游戏。"
				} else {
					w.caption = "当前版本可以游玩"
					w.status = e.Error()
				}
			} else {
				w.next = r
				w.caption = "有可用更新"
				w.status = "将复用本机未更改的资源。"
			}
			w.redraw()
		})
	}()
}
func (w *window) importFile(name string) {
	if name == "" {
		return
	}
	w.generation++
	id := w.generation
	if w.cancel != nil {
		w.cancel()
	}
	w.checking = true
	w.caption = "正在读取离线包"
	w.status = filepath.Base(name)
	w.next = nil
	w.local = nil
	w.transfer = ""
	w.redraw()
	go func() {
		pkg, err := offline(name)
		w.post(func() {
			if w.generation != id {
				return
			}
			w.checking = false
			w.scroll = 0
			if err != nil {
				w.caption = "离线包不可用"
				w.status = "请检查签名、ZIP 和全部分卷。"
				alert(err.Error())
			} else if pkg.Serial <= current.Serial {
				w.caption = "无需更新"
				w.status = "选中的版本与本机相同或更早。"
			} else {
				w.local = pkg
				w.caption = "已验证离线包"
				w.status = "从本地安装，无需联网。"
			}
			w.redraw()
		})
	}()
}
func (w *window) install() {
	if w.busy || (w.local == nil && w.next == nil) {
		return
	}
	if w.title == 0 && !available() {
		alert("请先关闭游戏，并确认文件夹可写。")
		return
	}
	ctx, cancel := context.WithCancel(context.Background())
	w.cancel = cancel
	w.busy = true
	w.commit = false
	w.caption = "正在更新"
	w.done = 0
	w.total = 0
	w.status = "正在读取资源清单…"
	w.transfer = ""
	w.redraw()
	local, next := w.local, w.next
	title := w.title
	go func() {
		defer cancel()
		var err error
		if local == nil {
			local, err = online(ctx, root, next, func(s string) { w.post(func() { w.transfer = s }) })
		}
		restart := false
		var handoff func() error
		if title != 0 {
			handoff = func() error {
				if e := ctx.Err(); e != nil {
					return e
				}
				return releaseTitle(title)
			}
		}
		if err == nil {
			restart, err = applyAfter(ctx, root, local, func(s string, n, total int64) {
				w.post(func() {
					w.done = n
					w.total = total
					w.status = s
					if strings.HasPrefix(s, "校验通过") {
						w.commit = true
						w.transfer = ""
					}
				})
			}, os.Rename, handoff)
		}
		w.post(func() {
			if title != 0 {
				if status, e := syscall.WaitForSingleObject(title, 0); e == nil && status == syscall.WAIT_OBJECT_0 {
					w.title = 0
				}
			}
			w.busy = false
			w.transfer = ""
			w.commit = false
			if err != nil {
				if _, e := os.Stat(filepath.Join(root, workspace, "pending.json")); e == nil {
					alert(err.Error())
					quit()
					return
				}
				if errors.Is(err, context.Canceled) {
					w.caption = "下载已暂停"
					w.status = "下次继续时会复用已校验的内容。"
				} else {
					w.caption = "更新未完成"
					w.status = "仍可进入原版本。"
					alert(err.Error())
				}
				w.redraw()
				return
			}
			current = local.Catalog
			w.next = nil
			w.local = nil
			if bundledPatch != nil {
				w.caption = "更新完成"
				w.status = "关闭窗口后，可用原来的方式启动游戏。"
				w.done, w.total = 0, 0
				w.redraw()
				return
			}
			if restart {
				w.caption = "更新完成，正在重启"
				w.redraw()
				unlock()
				if e := start(filepath.Join(root, "DeadAir.exe"), append([]string{"--da-restarted"}, args...)...); e == nil {
					quit()
					return
				}
			}
			enterGame()
		})
	}()
}
func (w *window) actions() [3]string {
	if w.busy {
		if w.commit {
			return [3]string{"", "", "正在安装"}
		}
		return [3]string{"", "", "暂停更新"}
	}
	if bundledPatch != nil {
		if w.local != nil {
			return [3]string{"", "取消", "安装更新"}
		}
		return [3]string{"", "", "关闭"}
	}
	if w.title != 0 {
		if w.checking {
			return [3]string{"", "", "返回游戏"}
		}
		if w.next != nil || w.local != nil {
			return [3]string{"导入离线包", "返回游戏", "更新并重启"}
		}
		return [3]string{"导入离线包", "重新检查", "返回游戏"}
	}
	if w.checking {
		return [3]string{"", "", "直接进入"}
	}
	if w.next != nil || w.local != nil {
		return [3]string{"导入离线包", "稍后再说", "更新并启动"}
	}
	return [3]string{"导入离线包", "重新检查", "进入游戏"}
}
func (w *window) activate(i int) {
	if w.closing || i < 0 || i >= 3 || w.actions()[i] == "" {
		return
	}
	if w.busy {
		if !w.commit {
			w.cancel()
		}
		return
	}
	if bundledPatch != nil {
		if i == 2 && w.local != nil {
			w.install()
		} else {
			quit()
		}
		return
	}
	switch i {
	case 0:
		w.importFile(w.pick())
	case 1:
		if w.next != nil || w.local != nil {
			enterGame()
		} else {
			w.check(false)
		}
	case 2:
		if w.next != nil || w.local != nil {
			w.install()
		} else {
			enterGame()
		}
	}
}
