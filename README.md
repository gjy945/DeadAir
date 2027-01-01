# 失频 · Dead Air

使用 Unreal Engine 5.7.4 开发的第一人称合作恐怖游戏。三十个层级从市话局的值班电话开始，最后在录音室决定母带的去向。支持单人和最多四人局域网合作。

## Windows 打包

1. 拉取或解压完整仓库，安装 Windows 版 UE 5.7.4、Visual Studio 2022 的 C++ 游戏开发组件和 64 位 Python 3.11。
2. 双击 [Build-Windows.cmd](Unreal/DeadAir/Build-Windows.cmd)。首次构建会准备模型、声音与地图。若已在其他盘安装引擎，可将环境变量 `UE_ROOT` 指向包含 `Engine` 的安装目录。
3. 成功后会打开 `Unreal\DeadAir\Saved\Builds\Windows`。双击其中的 `DeadAir.exe` 开始游戏。发给队友时请复制整个 Windows 文件夹。

如遇启动问题，在工程目录打开命令提示符，运行 `Build-Windows.cmd --check`。完整日志位于 `Unreal\DeadAir\Saved\Logs\Build-Windows.log`。目录不可写时查看 `%TEMP%\DeadAir-Build-Windows.log`。

## 工程

[UE5 工程文件](Unreal/DeadAir/DeadAir.uproject) · [操作、联机与构建](Unreal/DeadAir/README.md) · [关卡路线，含剧透](Unreal/DeadAir/Route.md) · [实机画面与性能记录](Unreal/DeadAir/LookReview.md) · [素材授权](CREDITS.md)

原始素材放在 `Unreal/DeadAir/SourceAssets` 和 `Unreal/DeadAir/Scans`。转换文件、引擎缓存、生成的地图与可执行文件在本地构建，不随源码分发。
