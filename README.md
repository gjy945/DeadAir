# 失频 · Dead Air

使用 Unreal Engine 5.7.4 开发的第一人称合作恐怖游戏。三十个层级从市话局的值班电话开始，最后在录音室决定母带的去向。支持单人和最多四人局域网合作。

**只想玩游戏**的队友拿到打包好的 Windows 文件夹后，完整解压，双击其中的 `DeadAir.exe`。不要单独复制 exe。只有负责打包的人需要安装引擎、编译工具并拉取源码。

## Windows 首次克隆

已克隆好仓库的玩家可直接跳到下方的“后续更新”。首次克隆需要 Git 和 Python 3.11。请为仓库和工作区预留至少 12 GiB，安装引擎和构建另需空间。在存放游戏的上级目录打开 CMD，先下载脚本。命令会先请求 GitHub API，失败后自动换用 GitHub 原始文件地址。

```bat
curl.exe -fL --connect-timeout 8 --max-time 30 -H "Accept: application/vnd.github.raw+json" "https://api.github.com/repos/gjy945/DeadAir/contents/.github/Download-UE5.py?ref=main" -o Download-UE5.py || curl.exe -fL --connect-timeout 8 --max-time 30 --retry 2 https://raw.githubusercontent.com/gjy945/DeadAir/main/.github/Download-UE5.py -o Download-UE5.py
```

等命令结束，出现新的提示符后再单独执行下面这行。只有 `py` 命令的电脑用 `py -3.11` 替换 `python`。

```bat
python -u Download-UE5.py --batch 6
```

[下载脚本](.github/Download-UE5.py)会调用 `git clone`，默认创建跟踪 `origin/main` 的 `DeadAir-UE5-New`。先收到约 100 KiB 的文件清单，出现 `Pending objects` 后开始分批下载。素材齐了才会写出游戏文件。单批超过 10 秒会显示等待时间。HTTP 传输连续 45 秒低于 100 字节/秒时，Git 会停止这次传输，脚本对失败的素材批次减量重试。若最终中断，只重跑上面的 Python 命令，已完成的批次会保留。看到 `Ready` 就能进入工程。

如果旧脚本提示 `is not the expected repository`，请保留 `DeadAir-UE5-New`。在同一上级目录重新下载脚本再继续。新版会检查仓库记录的原始地址，兼容 Git 的 `insteadOf` 地址改写。

如果两个脚本下载地址都连不上，但可以访问 GitHub 仓库，首次克隆时还可以只用 Git 获取脚本。逐行执行，上一条成功后再继续。已经开始下载的目录请直接恢复原来的脚本，不要重复克隆。

```bat
git -c http.version=HTTP/1.1 clone --depth 1 --single-branch --branch main --filter=blob:none --no-checkout https://github.com/gjy945/DeadAir.git DeadAir-UE5-New
git -C DeadAir-UE5-New -c http.version=HTTP/1.1 show HEAD:.github/Download-UE5.py > Download-UE5.py
python -u Download-UE5.py --batch 6
```

## 后续更新

保留 `.git` 目录。在上级目录的 CMD 运行下面一行即可获取新提交，无需重新下载整个工程。

```bat
git -C DeadAir-UE5-New pull --ff-only
```

如果换过目录名，请相应替换命令里的 `DeadAir-UE5-New`。更新源码后需重新打包，已有的游戏程序才会包含这次改动。

## Windows 打包

1. 拉取或解压完整仓库。打开 [Epic Games 启动器](https://www.unrealengine.com/download)，在「虚幻引擎 → 库」点引擎版本旁的加号，选择 Windows 版 **5.7.4**。只打 Windows 包时可跳过其他目标平台、调试符号、模板和示例。安装选项显示所需磁盘空间。另装 [Visual Studio 2022 17.14 的「使用 C++ 的游戏开发」工作负载](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine?application_version=5.7)，包含 MSVC v143 和 Windows SDK，以及 [64 位 Python 3.11](https://www.python.org/downloads/release/python-3119/)。首次打包需要联网下载缺少的素材处理工具。
2. 双击 [Build-Windows.cmd](Unreal/DeadAir/Build-Windows.cmd)。首次构建会准备模型、声音与地图。若已在其他盘安装引擎，可将环境变量 `UE_ROOT` 指向包含 `Engine` 的安装目录。
3. 成功后会打开 `Unreal\DeadAir\Saved\Builds\Windows`。双击其中的 `DeadAir.exe` 开始游戏。发给队友时请复制整个 Windows 文件夹。

如遇启动问题，在工程目录打开命令提示符，运行 `Build-Windows.cmd --check`。完整日志位于 `Unreal\DeadAir\Saved\Logs\Build-Windows.log`。目录不可写时查看 `%TEMP%\DeadAir-Build-Windows.log`。

## 工程

[UE5 工程文件](Unreal/DeadAir/DeadAir.uproject) · [操作、联机与构建](Unreal/DeadAir/README.md) · [关卡路线，含剧透](Unreal/DeadAir/Route.md) · [实机画面与性能记录](Unreal/DeadAir/LookReview.md) · [素材授权](CREDITS.md)

原始素材放在 `Unreal/DeadAir/SourceAssets` 和 `Unreal/DeadAir/Scans`。转换文件、引擎缓存、生成的地图与可执行文件在本地构建，不随源码分发。
