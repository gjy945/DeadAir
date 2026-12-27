# 失频 · UE5 开发版

仓库根目录的客户端保留原有 30 关。这个 UE 5.7.4 工程已接入 Level 0 黄厅和 Level 1 宜居区的单人路线。黄厅接通线路后从暗墙后进入仓库，仓库卷闸后暂时结束。其余 28 关、实体追猎、完整装备和多人功能仍在迁移清单中。两关尚未做熟练玩家计时。

## 本地运行

Linux 需要 [Epic 预编译引擎](https://www.unrealengine.com/linux)。Windows 使用同版本编辑器和 Visual Studio 2022 的 C++ 游戏开发组件。设置 UE_ROOT 为含有 Engine 子目录的安装目录。安装 Python 3.11、bpy 4.3.0 和 FFmpeg，或通过 FFMPEG 指定可执行文件。

在本目录运行以下命令。第一步需要能导入 bpy 的 Python，之后可以使用系统 Python。生成的中间文件、引擎资产和本地截图都不进 Git。

```sh
export UE_ROOT="$HOME/UnrealEngine/5.7.4"
python3.11 Tools/prepare.py
python3 Tests/preflight.py
python3 Tools/build.py --check
python3 Tools/build.py --launch
```

- 预处理从仓库中已授权的原件生成约 56 MB 的 Saved/Transfer。预检使用 g++ 和 C++20，检查贴图、原始文件哈希、模型结构、音频通道、接线状态和行车路线。
- 首次构建编译 DeadAirEditor，在无渲染模式下导入模型和声音、创建材质、生成两张地图。需要渲染时可加 `--render-import`。引擎默认使用三个并行编译任务，可通过 `--jobs` 修改。
- 修改生成脚本、素材或修复残缺的地图后，关闭编辑器并运行 `python3 Tools/build.py --regenerate --check`。这个参数把旧的 Content/Generated 和 Content/Imported 连同导入标记移到 Saved/ImportBackups，再重新生成。手工编辑请先另存到其他目录。
- `--check` 在 UE 游戏进程里检查出生点、实际物理碰撞、坡道、交互射线和两处出口开闭前后的可达性。它以 25 cm 步长在碰撞体上搜索可站立位置，不能代替真人全程游玩。
- `--stills` 以 1600×900 启动三个离屏游戏进程，分别截取主菜单、黄厅和仓库，检查 Saved/Screenshots 下的 Title、Hall 和 Warehouse。该验证需要可用的图形驱动。
- Windows 可用 `py Tools/build.py --engine "C:\Program Files\Epic Games\UE_5.7" --package` 生成开发包。附带根目录的 CREDITS.md 和素材授权。Windows 打包和运行仍需验证。

## 操作

主菜单用上下键选择，回车确认。画面设置用左右键调节纹理、阴影、反射、全局光照、渲染比例、帧率上限和垂直同步。初始渲染比例为 100%，关闭动态模糊和跑步起伏。键位设置支持前后左右、跑、蹲、跳、交互和双侧探头。Esc 退出改键或返回。游戏内按 Esc 暂停。

黄厅留意电话、录音机附近的照明和墙后铃声。仓库断电时，黄灯与行车提供庇护。走直轨需要处理接触靴故障，走北轨可以提前放下接钩。坡道通往手动制动台。出口只在行车停稳后开放。

## 实测边界与出处

Linux 下使用 UE 5.7.4、AMD RADV Renoir 和 Vulkan SM5 渲染。设备缺少 VK_EXT_mesh_shader，不能在此机确认 SM6 画面。1600×900 开场静态截图期间，Vulkan 设备分配日志中的峰值为黄厅 2170.38 MB、仓库 2280.38 MB。这是编辑器游戏进程的分配记录，不能据此推算独显实际占用或持续帧率。关卡切换、追击、联网状态和 Windows 4 GB 独显测试待做。

[素材授权清单](../../CREDITS.md)列出了原件及作者。墙纸来自 ShareTextures，地毯和吊顶来自 ambientCG，地毯磨损、混凝土、砖面、钢板和扫描道具来自 Poly Haven。声音使用项目已收录的录音，包括 rubberduck 与 congusbongus 的采样。参考作品仅用于研究空间提示和节奏，场景路线、接线与行车机制为本作设计。详见[重构清单](Route.md)。
