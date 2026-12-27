# 失频 · UE5 迁移分支

这是独立的 UE5 C++ 工程。现有可运行客户端仍在仓库根目录。此处的 Level 0 为首个单人开发样板，尚未在 Unreal Editor 中编译、导入或试玩，不包含后续二十九关、敌人、联机或原版全套装备。关卡编号及下一阶段设计见[重构清单](Route.md)。

## 本地构建

以 UE 5.7 的 API 为目标，其他版本需随编译结果适配。下载 [Epic 官方 Linux 预编译包](https://www.unrealengine.com/en-US/linux)，解压到含 Engine 目录的路径。Windows 从 Epic Games Launcher 安装对应引擎和 Visual Studio 2022 C++ 游戏开发组件。两个平台使用同一份源素材，分别在本机打包。

1. 在本目录执行 `python Tools/prepare.py`。使用 Python 3.11 和 bpy 4.3.0，FFmpeg 在 PATH 或由环境变量 FFMPEG 指定。转换会从仓库的 public 目录读取 GLB、扫描材质与音效。原件不会被改写。运行生成约 32 MB 的 Saved/Transfer，文件不提交。
2. Linux 执行 `python3 Tests/preflight.py`。检查原件校验和、嵌入贴图、模型、音频通道、设备可达性和两条接线路径。需要 g++ 支持 C++20。此检查不加载 UE。
3. 运行 `python Tools/build.py --engine "/path/to/UE_5.7" --launch`。首次构建由编辑器执行 Content/Python/build_hall.py，创建材质、光源、道具与关卡。生成的资源在 Content/Imported 和 Content/Generated 中，手工编辑前请在内容浏览器另存。脚本不会自动覆盖 L000。若首次导入失败，检查 Saved/Logs 后在编辑器内移走残缺的关卡，再运行。
4. 在 Windows 上使用 `py Tools/build.py --engine "C:\Program Files\Epic Games\UE_5.7" --package` 生成本机开发包。查看 Saved/Builds，发行时附上仓库根目录的 CREDITS.md 及模型授权。此步骤尚未在 Windows 测试。

## 操作与限制

菜单使用方向键、Enter、Esc。画面提供材质、阴影、反射、全局光照、渲染比例、帧率上限和垂直同步。首次采用电影档与 100% 渲染比例，允许玩家手动调节。禁用动态模糊和跑步起伏。当前原生样板支持十项键盘绑定。首次进入接线厅，找响铃位置，留意坏灯和录音机。退出样板可重播。

正在使用的外部资产均来自[项目授权清单](../../CREDITS.md)。模型为 Poly Haven 扫描件。墙纸来自 ShareTextures 的 Wallpaper 6，地毯、吊顶及金属来自 ambientCG。铃声和继电器采样来自 rubberduck，脚步来自 congusbongus，按 CC BY 3.0 标注。导入前合并静态网格、统一支点并将音频转换为单声道 PCM。没有提取其他游戏的素材。

没有 UE5 编辑器的环境只能验证素材、数学连通性与纯 C++ 接线逻辑。还需核对 GLB 正面、物理碰撞、灯光曝光、中文字体、键盘重绑、空间声场、场景过渡和打包。原版在 Chromium 的帧率与显存记录不可当作 UE5 的性能。
