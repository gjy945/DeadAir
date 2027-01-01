# 失频 · Dead Air

使用 Unreal Engine 5.7.4 开发的第一人称合作恐怖游戏。三十个层级从市话局的值班电话开始，最后在录音室决定母带的去向。支持单人和最多四人局域网合作。

## Windows 首次下载

已经有仓库时，切到 `main` 后运行 `git pull --ff-only origin main`。首次下载如果出现 `unexpected disconnect` 或 `bad pack header`，可以在上级目录的 CMD 分批拉取。需要 Git 和 Python 3.11。

```bat
curl.exe -fL --retry 3 https://raw.githubusercontent.com/gjy945/DeadAir/main/.github/Download-UE5.py -o Download-UE5.py
py -3.11 Download-UE5.py
```

[下载脚本](.github/Download-UE5.py)默认创建 `DeadAir-UE5-New`。也能接着下载用 `--filter=blob:none --no-checkout` 建立的同名空工作区。文件全部取齐才会显示在目录里。网络中断后重新运行第二行，已完成的批次会保留。网络不稳时可以用 `py -3.11 Download-UE5.py --batch 6`。需要换目录时把新目录名放在脚本名后面。脚本只下载首次检出所需的版本，完成后可正常使用 Git 更新。

## Windows 打包

1. 拉取或解压完整仓库，安装 Windows 版 UE 5.7.4、Visual Studio 2022 的 C++ 游戏开发组件和 64 位 Python 3.11。
2. 双击 [Build-Windows.cmd](Unreal/DeadAir/Build-Windows.cmd)。首次构建会准备模型、声音与地图。若已在其他盘安装引擎，可将环境变量 `UE_ROOT` 指向包含 `Engine` 的安装目录。
3. 成功后会打开 `Unreal\DeadAir\Saved\Builds\Windows`。双击其中的 `DeadAir.exe` 开始游戏。发给队友时请复制整个 Windows 文件夹。

如遇启动问题，在工程目录打开命令提示符，运行 `Build-Windows.cmd --check`。完整日志位于 `Unreal\DeadAir\Saved\Logs\Build-Windows.log`。目录不可写时查看 `%TEMP%\DeadAir-Build-Windows.log`。

## 工程

[UE5 工程文件](Unreal/DeadAir/DeadAir.uproject) · [操作、联机与构建](Unreal/DeadAir/README.md) · [关卡路线，含剧透](Unreal/DeadAir/Route.md) · [实机画面与性能记录](Unreal/DeadAir/LookReview.md) · [素材授权](CREDITS.md)

原始素材放在 `Unreal/DeadAir/SourceAssets` 和 `Unreal/DeadAir/Scans`。转换文件、引擎缓存、生成的地图与可执行文件在本地构建，不随源码分发。
