package main

import (
	"bytes"
	_ "embed"
	"fmt"
	"image/jpeg"
	"strings"
	"syscall"
	"unsafe"
)

//go:embed desk.jpg
var desk []byte

const (
	width  = 860
	height = 518
	photo  = 300
	paper  = 0x171918
	bone   = 0xf3ecda
	gold   = 0xf1ab62
	gray   = 0xb0b0a4
	faint  = 0x94998e
	line   = 0x41433d
)

type rect struct{ L, T, R, B int32 }
type wc struct {
	Style                              uint32
	WndProc                            uintptr
	Extra, WindowExtra                 int32
	Instance, Icon, Cursor, Background uintptr
	Menu, Class                        *uint16
}
type message struct {
	H       uintptr
	Msg     uint32
	W, L    uintptr
	Time    uint32
	X, Y    int32
	Private uint32
}
type paint struct {
	DC              uintptr
	Erase           int32
	R               rect
	Restore, Update int32
	Data            [32]byte
}
type info struct {
	Size               uint32
	W, H               int32
	Planes, Bits       uint16
	Compression, Image uint32
	XP, YP             int32
	Used, Important    uint32
}
type fileDialog struct {
	Size                           uint32
	Owner, Instance                uintptr
	Filter, Custom                 *uint16
	MaxCustom, Index               uint32
	File                           *uint16
	Max                            uint32
	Short                          *uint16
	ShortMax                       uint32
	Dir, Title                     *uint16
	Flags                          uint32
	Offset, Ext                    uint16
	Default                        *uint16
	Data, Hook, Template, Reserved uintptr
	M, Extra                       uint32
}

var (
	dc               uintptr
	pixels           []uint32
	fonts            = map[[2]int]uintptr{}
	windowW, windowH = width, height
)

func (w *window) pick() string {
	path := make([]uint16, 32768)
	filter := append(syscall.StringToUTF16("失频 Windows 压缩包或第一个分卷"), syscall.StringToUTF16("*.zip;*.zip.001")...)
	filter = append(filter, 0)
	d := fileDialog{Owner: w.handle, Filter: &filter[0], Index: 1, File: &path[0], Max: uint32(len(path)), Title: wchar("选择完整 ZIP 或 .zip.001"), Flags: 0x80000 | 0x1000 | 0x800 | 8 | 4}
	d.Size = uint32(unsafe.Sizeof(d))
	ok, _, _ := syscall.NewLazyDLL("comdlg32.dll").NewProc("GetOpenFileNameW").Call(uintptr(unsafe.Pointer(&d)))
	if ok == 0 {
		return ""
	}
	return syscall.UTF16ToString(path)
}
func col(rgb int) uintptr { return uintptr(((rgb & 255) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 255)) }
func destroy(h uintptr)   { gdi.NewProc("DeleteObject").Call(h) }
func box(x, y, r, b, c int) {
	if r <= x || b <= y {
		return
	}
	p := rect{int32(x), int32(y), int32(r), int32(b)}
	brush, _, _ := gdi.NewProc("CreateSolidBrush").Call(col(c))
	user.NewProc("FillRect").Call(dc, uintptr(unsafe.Pointer(&p)), brush)
	destroy(brush)
}
func font(size, weight int) uintptr {
	k := [2]int{size, weight}
	if fonts[k] == 0 {
		f, _, _ := gdi.NewProc("CreateFontW").Call(uintptr(-size), 0, 0, 0, uintptr(weight), 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(wchar("Microsoft YaHei UI"))))
		fonts[k] = f
	}
	return fonts[k]
}
func text(s string, x, y, r, h, size, weight, c int, flags uintptr) int {
	if s == "" {
		return 0
	}
	p := rect{int32(x), int32(y), int32(r), int32(y + h)}
	gdi.NewProc("SetTextColor").Call(dc, col(c))
	gdi.NewProc("SelectObject").Call(dc, font(size, weight))
	txt := wchar(s)
	n, _, _ := user.NewProc("DrawTextW").Call(dc, uintptr(unsafe.Pointer(txt)), ^uintptr(0), uintptr(unsafe.Pointer(&p)), flags|0x800)
	return int(n)
}
func label(s string, x, y, r, size, weight, c int) {
	text(s, x, y, r, size+12, size, weight, c, 0x8020)
}
func imagePanel() {
	if pixels == nil {
		img, err := jpeg.Decode(bytes.NewReader(desk))
		if err != nil {
			return
		}
		bounds := img.Bounds()
		pixels = make([]uint32, photo*height)
		// The right side of the actual title camera contains the receiver and clock.
		for y := 0; y < height; y++ {
			for x := 0; x < photo; x++ {
				c := img.At((705+x*900/height)*bounds.Dx()/1600, y*bounds.Dy()/height)
				r, g, b, _ := c.RGBA()
				f := uint32(min(230, 115+y*2, 50+(height-y)*2))
				pixels[y*photo+x] = (r*f>>16)<<16 | (g*f>>16)<<8 | (b * f >> 16)
			}
		}
	}
	header := info{Size: 40, W: photo, H: -height, Planes: 1, Bits: 32}
	gdi.NewProc("SetDIBitsToDevice").Call(dc, 0, 0, photo, height, 0, 0, 0, height, uintptr(unsafe.Pointer(&pixels[0])), uintptr(unsafe.Pointer(&header)), 0)
}

var buttons = [3]rect{{330, 442, 460, 489}, {476, 442, 629, 489}, {645, 442, 829, 489}}

func (w *window) draw() {
	var ps paint
	ctx, _, _ := user.NewProc("BeginPaint").Call(w.handle, uintptr(unsafe.Pointer(&ps)))
	defer user.NewProc("EndPaint").Call(w.handle, uintptr(unsafe.Pointer(&ps)))
	buf, _, _ := gdi.NewProc("CreateCompatibleDC").Call(ctx)
	dc = buf
	bmp, _, _ := gdi.NewProc("CreateCompatibleBitmap").Call(ctx, width, height)
	prev, _, _ := gdi.NewProc("SelectObject").Call(dc, bmp)
	gdi.NewProc("SetBkMode").Call(dc, 1)
	box(0, 0, width, height, paper)
	imagePanel()
	box(24, 28, 54, 31, gold)
	label("失 频", 22, 39, 261, 47, 600, bone)
	label("D E A D   A I R", 26, 104, 272, 17, 600, bone)
	label("本机版本", 25, 438, 280, 15, 400, 0xd8d3c2)
	label(current.Label, 24, 459, 284, 20, 600, bone)
	label("发 行 通 知", 333, 29, 506, 15, 600, gold)
	text("WINDOWS  /  64 位", 510, 29, 828, 24, 14, 400, faint, 0x22)
	label(w.caption, 331, 59, 830, 31, 600, bone)
	box(332, 117, 828, 118, line)
	v := current.Version
	if w.local != nil {
		v = w.local.Version
	} else if w.next != nil {
		v = w.next.Version
	}
	label("更新公告", 332, 138, 482, 19, 600, bone)
	text(v.Label, 474, 139, 828, 26, 16, 500, gold, 0x8022)
	// Keep long notices readable without covering the progress bar.
	body := strings.ReplaceAll(v.Notes, "\r\n", "\n")
	h := text(body, 333, 0, 804, 6000, 17, 400, gray, 0x410)
	w.scroll = min(max(w.scroll, 0), max(0, h-153))
	saved, _, _ := gdi.NewProc("SaveDC").Call(dc)
	gdi.NewProc("IntersectClipRect").Call(dc, 330, 177, 818, 330)
	text(body, 333, 177-w.scroll, 804, h+8, 17, 400, 0xd3d2c7, 0x10)
	gdi.NewProc("RestoreDC").Call(dc, saved)
	if h > 153 {
		box(823, 177, 826, 330, line)
		thumb := max(15, 153*153/h)
		pos := 177 + (153-thumb)*w.scroll/(h-153)
		box(823, pos, 826, pos+thumb, gold)
	}
	box(332, 356, 828, 360, line)
	if w.total > 0 {
		box(332, 356, 332+int(496*w.done/w.total), 360, gold)
	}
	if w.checking || (w.busy && w.total == 0) {
		box(332, 356, 392, 360, gold)
	}
	label(w.status, 332, 372, 824, 16, 500, bone)
	hint := "来源   GitHub Releases     ·     gjy945 / DeadAir"
	if s := proxyRoute(); s != "" {
		hint += "     ·     " + s
	}
	if bundledPatch != nil {
		hint = "来源   本地离线补丁"
	} else if w.local != nil {
		hint = "来源   本地玩家包     ·     已验证发行签名"
	}
	if w.transfer != "" {
		hint = w.transfer
	}
	if w.total > 0 {
		text(fmt.Sprintf("%.1f%%", 100*float64(w.done)/float64(w.total)), 748, 401, 827, 25, 14, 600, gold, 0x22)
	}
	label(hint, 332, 401, 744, 14, 400, faint)
	for i, s := range w.actions() {
		if s == "" {
			continue
		}
		a := buttons[i]
		x, y, r, b := int(a.L), int(a.T), int(a.R), int(a.B)
		fg := gray
		over := w.hover == i
		if i == 2 {
			bg := gold
			if over {
				bg = 0xffc789
			}
			if w.commit {
				bg = 0xb69a76
			}
			box(x, y, r, b, bg)
			fg = 0x171916
		} else if over || w.focus == i {
			box(x, y, r, b, 0x30332e)
			fg = bone
		}
		text(s, x, y, r, b-y, 17, 600, fg, 0x25)
		if w.focus == i {
			box(x+20, b-5, r-20, b-3, fg)
		}
	}
	gdi.NewProc("SetStretchBltMode").Call(ctx, 4)
	gdi.NewProc("StretchBlt").Call(ctx, 0, 0, uintptr(windowW), uintptr(windowH), dc, 0, 0, width, height, 0xcc0020)
	gdi.NewProc("SelectObject").Call(dc, prev)
	destroy(bmp)
	gdi.NewProc("DeleteDC").Call(buf)
}
func (w *window) redraw() { user.NewProc("InvalidateRect").Call(w.handle, 0, 0) }
func (w *window) hit(lp uintptr) int {
	x, y := int(int16(lp))*width/windowW, int(int16(lp>>16))*height/windowH
	for i, b := range buttons {
		if x >= int(b.L) && x < int(b.R) && y >= int(b.T) && y < int(b.B) && w.actions()[i] != "" {
			return i
		}
	}
	return -1
}
func wndProc(hwnd, msg, wp, lp uintptr) uintptr {
	w := &app
	switch msg {
	case 0x0f:
		if w.handle != 0 {
			w.draw()
			return 0
		}
	case 0x14:
		return 1
	case 0x10:
		if w.busy {
			if !w.commit {
				w.cancel()
			}
			return 0
		}
		quit()
		return 0
	case 2:
		user.NewProc("PostQuitMessage").Call(0)
		return 0
	case 0x113:
		changed := false
		for i := 0; i < 96; i++ {
			select {
			case f := <-updates:
				f()
				changed = true
			default:
				i = 96
			}
		}
		if changed {
			w.redraw()
		}
		return 0
	case 0x200:
		h := w.hit(lp)
		if h != w.hover {
			w.hover = h
			w.redraw()
		}
		if h >= 0 {
			cur, _, _ := user.NewProc("LoadCursorW").Call(0, 32649)
			user.NewProc("SetCursor").Call(cur)
		}
		return 0
	case 0x202:
		w.activate(w.hit(lp))
		return 0
	case 0x20a:
		w.scroll -= int(int16(wp>>16)) * 54 / 120
		w.redraw()
		return 0
	case 0x100:
		switch wp {
		case 9, 39, 37:
			step := 1
			if wp == 37 {
				step = 2
			}
			for i := 0; i < 3; i++ {
				w.focus = (w.focus + step) % 3
				if w.actions()[w.focus] != "" {
					break
				}
			}
			w.redraw()
		case 13, 32:
			if lp&(1<<30) == 0 {
				w.activate(w.focus)
			}
		case 27:
			user.NewProc("PostMessageW").Call(hwnd, 0x10, 0, 0)
		case 0x74:
			if !w.busy {
				w.check(false)
			}
		case 33, 38:
			w.scroll -= 76
			w.redraw()
		case 34, 40:
			w.scroll += 76
			w.redraw()
		}
		return 0
	}
	z, _, _ := user.NewProc("DefWindowProcW").Call(hwnd, msg, wp, lp)
	return z
}
func (w *window) show(auto bool) {
	w.hover = -1
	w.focus = 2
	user.NewProc("SetProcessDPIAware").Call()
	mod, _, _ := kern.NewProc("GetModuleHandleW").Call(0)
	icon, _, _ := user.NewProc("LoadIconW").Call(mod, 101)
	arrow, _, _ := user.NewProc("LoadCursorW").Call(0, 32512)
	class := wc{Style: 3, Instance: mod, Icon: icon, Cursor: arrow, Class: wchar("DeadAirRelease"), WndProc: syscall.NewCallback(wndProc)}
	if ok, _, _ := user.NewProc("RegisterClassW").Call(uintptr(unsafe.Pointer(&class))); ok == 0 {
		alert("无法打开更新窗口。")
		return
	}
	sw, _, _ := user.NewProc("GetSystemMetrics").Call(0)
	sh, _, _ := user.NewProc("GetSystemMetrics").Call(1)
	dpi := 96
	if f := user.NewProc("GetDpiForSystem"); f.Find() == nil {
		if n, _, _ := f.Call(); n >= 96 {
			dpi = int(n)
		}
	}
	scale := min(dpi, 96*(int(sw)-28)/width, 96*(int(sh)-84)/height)
	scale = max(60, scale)
	windowW = width * scale / 96
	windowH = height * scale / 96
	style := uintptr(0xca0000)
	r := rect{R: int32(windowW), B: int32(windowH)}
	user.NewProc("AdjustWindowRect").Call(uintptr(unsafe.Pointer(&r)), style, 0)
	ww, hh := uintptr(r.R-r.L), uintptr(r.B-r.T)
	hwnd, _, _ := user.NewProc("CreateWindowExW").Call(0, uintptr(unsafe.Pointer(class.Class)), uintptr(unsafe.Pointer(wchar("失频   /   Dead Air"))), style, (sw-ww)/2, (sh-hh)/2, ww, hh, 0, 0, mod, 0)
	if hwnd == 0 {
		alert("无法打开启动窗口，请双击 DeadAir-UE.exe。")
		return
	}
	w.handle = hwnd
	if f := syscall.NewLazyDLL("dwmapi.dll").NewProc("DwmSetWindowAttribute"); f.Find() == nil {
		yes := uint32(1)
		f.Call(hwnd, 20, uintptr(unsafe.Pointer(&yes)), 4)
	}
	w.check(auto)
	user.NewProc("SetTimer").Call(hwnd, 1, 80, 0)
	user.NewProc("ShowWindow").Call(hwnd, 5)
	var m message
	p := &m
	for {
		r, _, _ := user.NewProc("GetMessageW").Call(uintptr(unsafe.Pointer(p)), 0, 0, 0)
		if int32(r) <= 0 {
			break
		}
		user.NewProc("TranslateMessage").Call(uintptr(unsafe.Pointer(p)))
		user.NewProc("DispatchMessageW").Call(uintptr(unsafe.Pointer(p)))
	}
	if w.cancel != nil {
		w.cancel()
	}
	for _, f := range fonts {
		destroy(f)
	}
}
