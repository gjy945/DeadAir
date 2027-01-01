# 失频 · Dead Air

使用 Unreal Engine 5.7.4 开发的第一人称合作恐怖游戏。三十个层级从市话局的值班电话开始，最后在录音室决定母带的去向。支持单人和最多四人局域网合作。

**只想玩游戏**的队友拿到打包好的 Windows 文件夹后，完整解压，双击其中的 `DeadAir.exe`。不要单独复制 exe。只有负责打包的人需要安装引擎、编译工具并拉取源码。

## Windows 首次克隆

已克隆好仓库的玩家可直接跳到下方的“后续更新”。首次克隆需要 Git 和 Python 3.11。在存放游戏的上级目录打开 CMD，运行下面两行。脚本会调用 `git clone` 建立跟踪 `origin/main` 的本地 `main` 分支，再分批获取素材。请为仓库和工作区预留至少 12 GiB，安装引擎和构建另需空间。

```bat
curl.exe -fL --retry 3 https://raw.githubusercontent.com/gjy945/DeadAir/main/.github/Download-UE5.py -o Download-UE5.py
py -3.11 Download-UE5.py
```

[下载脚本](.github/Download-UE5.py)默认创建 `DeadAir-UE5-New`，文件取齐后才会显示在目录里。遇到 `unexpected disconnect` 或 `bad pack header`，重新运行第二行即可保留已完成的批次。网络不稳时可以用 `py -3.11 Download-UE5.py --batch 6`。看到 `Ready` 就能进入工程。

如果旧脚本刚接收完约 100 KiB 就提示 `is not the expected repository`，请保留 `DeadAir-UE5-New`。在同一上级目录重新运行上面两行，先更新脚本再继续。新版会检查仓库记录的原始地址，兼容 Git 的 `insteadOf` 地址改写。电脑上只有 `python` 命令时，用 `python Download-UE5.py --batch 6`。

想自己执行 `git clone` 时，可以在**首次运行脚本前**先执行下面一行。然后在同一个上级目录运行上面两行，脚本会接着下载。已经开始分批下载就跳过这一步。

```bat
git -c http.version=HTTP/1.1 clone --depth 1 --single-branch --branch main --filter=blob:none --no-checkout https://github.com/gjy945/DeadAir.git DeadAir-UE5-New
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
