# Windows 发行包

发布机负责构建、签名和分卷。玩家电脑只需完整解压游戏。窗口图片来自[游戏的联机菜单](../../Review/room-LocalRoom.webp)，程序图标使用工程内的 Application.ico。

## 制作与校验

1. 使用 UE 5.9 完成 Cook、Stage、运行库检查和三十关逐关启动测试。先按[工程说明](../../../../README.md#windows-打包)制作普通 ZIP，确认打包完成。为普通 ZIP 选用单独的备份位置，下一步会在同一目录生成发行 ZIP。
2. 发行机需要 Python 3.11 或更高版本、cryptography 40 以上、Go 1.25 以上，以及 llvm-rc 和 llvm-cvtres，或兼容的 windres。运行 `python3 -B Tests/updates.py`。测试会使用临时密钥、模拟的游戏目录和本地 HTTP 响应，不会连接发行服务。
3. 从 Unreal/DeadAir 目录运行下列命令。示例中的环境变量由发布机提供。版本序号必须严格递增，标签必须与即将发布的 Release 一致。公告为 UTF-8 纯文本。请用全新的分卷目录。

```sh
python3 -B Tools/release_updates.py \
  --stage Saved/StagedBuilds/Windows --extras Saved/Builds/Windows \
  --key "$RELEASE_KEY" --serial "$SERIAL" --tag "$TAG" \
  --label "$VERSION" --notes "$NOTES" --out "$VOLUMES"
```

密钥文件为原始 32 字节 Ed25519 私钥，保存在仓库外，只有发行账户可读写。工具会核对它与 `channel.pub` 是否匹配。私钥不得放入源码、游戏、日志或 Release。签名仅用于验证失频的更新，和 Windows 的 Authenticode 证书相互独立。

4. 发行 ZIP 包含游戏、运行库、许可、两个更新入口、原版 UE 启动程序和签名目录。解压到干净文件夹，验证 `DeadAir.exe`、`检查更新.exe` 和离线入口。到旧版本的测试副本里导入第一卷，确认存档、键位和启动参数保留。
5. 在 GitHub 创建草稿，把分卷目录中的全部文件原名上传。核对文件数量、大小和 SHA-256 后公开发布。若向已有 Release 添加 Windows 版，最后上传 `Update-Windows.json`。已经发布的序号和分卷不要复用或覆盖。若需修复，生成更高序号的新版本。

## 玩家端行为

启动器查找 gjy945/DeadAir 最近 30 个公开 Release 中带 Windows 签名清单的版本，包含公开试玩版，跳过草稿。GitHub API 不可用时会尝试最新正式版的同名附件。自动检查最多等待 5 秒，手动检查最多等待 18 秒。不会读取 GitHub 用户凭据。

清单限定平台、版本、发行标签和每个分卷的校验值。在线与离线更新都先检查包内签名，拒绝降级、包外路径和覆盖同名个人文件。在线下载按需读取 8 MiB 片段。未改变的文件直接保留。对未二次压缩的大型 PAK 和 UCAS，安装器还会核对相同偏移处的旧资源块并优先复用。实际流量取决于资源布局和改动范围，资源整体重排可能接近完整包。临时目录需要容纳下载缓存和重建的文件。

替换前先备份并写入恢复记录。下载可以暂停，替换过程中请勿强行关机。若中途退出，下次启动会尝试回退。更新器不修改 Saved。资源在启动 UE 前切换，涉及 EXE 或 DLL 时重新启动入口并保留参数。运行中的联机对局不会被更新器主动结束。
