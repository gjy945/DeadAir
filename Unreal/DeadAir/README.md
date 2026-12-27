# 失频 · UE5 开发版

仓库根目录保留原有 30 关。UE 5.7.4 工程已接通 Level 0 黄厅、Level 1 宜居区和 Level 35 停车楼的单人流程。三关从黄厅电话开始，经过仓库吊篮，暂时在停车楼的供电间结束。泳池、岩洞和雾夜街道是画面验证场景，不计入通关数。其他关卡、完整背包和多人功能尚在迁移，三关还没有熟练玩家计时。

## 本地运行

Linux 需要 [Epic 预编译引擎](https://www.unrealengine.com/linux)。Windows 使用同版本编辑器和 Visual Studio 2022 的 C++ 游戏开发组件。设置 UE_ROOT 为含有 Engine 子目录的安装目录。安装 Python 3.11、bpy 4.3.0 和 FFmpeg，或通过 FFMPEG 指定可执行文件。

在本目录运行以下命令。第一步需要能导入 bpy 的 Python，之后可以使用系统 Python。生成的中间文件、引擎资产和本地截图都不进 Git。

```sh
export UE_ROOT="$HOME/UnrealEngine/5.7.4"
python3.11 Tools/prepare.py
python3 Tests/preflight.py
python3 Tools/build.py --regenerate --check
python3 Tools/build.py --launch
```

- 预处理从仓库原件生成 Saved/Transfer。独立预检使用 g++ 和 C++20，检查来源摘要、几何、动作、音频、接线分支、断电避险、车辆与道闸分支和成像参数。
- 首次构建编译 DeadAirEditor，默认无渲染导入。需要渲染时可加 `--render-import`。引擎默认使用三个并行编译任务，可通过 `--jobs` 修改。
- 更换导入素材后重新执行 prepare。更改生成脚本、成像参数或材质后，关闭编辑器并用 `--regenerate` 重建。旧的 Content/Generated、Content/Imported 和导入标记会移到 Saved/ImportBackups。手工编辑请另存到其他目录。平时运行只需 `--launch`。
- `--check` 在 UE 游戏进程中检查后处理、雾、出生点、视线和碰撞。三关检查交互射线、手电开关、追猎、上下坡和出口前后可达性。停车楼会检查两个方向的汽车冲撞和横向闪避。可单独用 `--transfer` 运行连续换关与持灯状态检查，`--check` 已包含此项。三张画质验证图检查出生偏移和前方六米的视线。
- `--stills` 拍主菜单、黄厅、仓库和停车楼。`--encounters` 拍线影、守库人和手持灯。`--looks` 拍三处光照测试景。使用 `--only` 可单独选择。详见[成像参数与回归记录](LookReview.md)。
- Windows 可用 `py Tools/build.py --engine "C:\Program Files\Epic Games\UE_5.7" --package` 生成开发包。发行时需要附带根目录的 CREDITS.md 和素材授权。Windows 打包和运行仍需验证。

## 操作

主菜单用上下键选择，回车确认。画面设置用左右键调节纹理、阴影、反射、全局光照、渲染比例、帧率上限和垂直同步。初始渲染比例为 100%。关闭镜头暗角、动态模糊和跑步起伏。按键设置可更换移动、冲刺、下蹲、跳跃、交互、探头、持灯和灯开关的按键。Esc 退出改键或返回。游戏内按 Esc 暂停。

- 靠近巡检灯，按 F 拾取。按 1 收起或拿出，右键开关。换关时保留持灯和开关状态。转身仅带动手腕，跑动不摆镜头。
- 黄厅里留意来电、录音机边上的灯和墙后铃声。线影会追查响起的分机。绕开它的视线后还要离开最后一次露面的位置。
- 仓库断电时，琥珀色应急灯和行车灯可以避开守库人。直轨和北侧支线各有不同的处理方式。坡道通往手动制动台。

## 素材和改编

[素材授权清单](../../CREDITS.md)列出了原件及作者。墙纸来自 ShareTextures，地毯和吊顶来自 ambientCG，岩壁、地坪、混凝土、金属和设备来自 Poly Haven。街道、植被、拱门和检修管线采用 Tevy 等来源的现成模型。声音沿用项目中已授权的录音。关卡路线、接线和行车机制为本作设计。详见[重构清单](Route.md)。
- 车库从露天屋顶往下走。注意残车里的票、坡底的线圈和道闸边的灯。听见发动机打火，先看哪辆车的灯亮了。别贴着车尾走，倒车也会撞人。
