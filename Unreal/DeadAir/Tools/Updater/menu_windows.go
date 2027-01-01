package main

import (
	"errors"
	"io"
	"os"
	"os/exec"
	"strconv"
	"syscall"
	"time"
)

// The menu owns this short-lived process, the private installer survives it.
// The exit code is only a request. UE can refuse if the player has left the title.
const readyToRestart = 42

func menuSession(runner string) error {
	cmd := exec.Command(runner, "menu", strconv.Itoa(os.Getppid()))
	cmd.Dir = root
	signal, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	defer signal.Close()
	if err = cmd.Start(); err != nil {
		return err
	}
	var code [1]byte
	if _, err = io.ReadFull(signal, code[:]); err == nil && code[0] == readyToRestart {
		_ = cmd.Process.Release()
		os.Exit(readyToRestart)
	}
	return cmd.Wait()
}

func waitForTitle(pid string) (syscall.Handle, error) {
	id, err := strconv.ParseUint(pid, 10, 32)
	if err != nil || id == 0 {
		return 0, errors.New("无法识别游戏进程")
	}
	// SYNCHRONIZE grants wait access only. The updater cannot terminate the game.
	return syscall.OpenProcess(syscall.SYNCHRONIZE, false, uint32(id))
}

func releaseTitle(game syscall.Handle) error {
	status, err := syscall.WaitForSingleObject(game, 0)
	if err != nil {
		return err
	}
	if status == syscall.WAIT_TIMEOUT {
		if _, err = os.Stdout.Write([]byte{readyToRestart}); err != nil {
			return errors.New("未收到主菜单响应，请先退出游戏，再从游戏文件夹继续更新")
		}
		status, err = syscall.WaitForSingleObject(game, 45000)
	}
	if err != nil || status != syscall.WAIT_OBJECT_0 {
		return errors.New("游戏仍在运行。请先退出游戏，再从游戏文件夹继续更新")
	}
	for i := 0; i < 20; i++ {
		if available() {
			return nil
		}
		time.Sleep(150 * time.Millisecond)
	}
	return errors.New("游戏文件仍被占用，请关闭其他游戏窗口后再试")
}
