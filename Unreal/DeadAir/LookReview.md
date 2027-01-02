# 失频 · 画面回归

当前开发版使用 UE 5.9。先看[发电站排汽](#ue-59-试玩版-09--发电站排汽)、[停车楼的新版道闸](#ue-59-试玩版-08--压线放行)、[仓库北线](#ue-59-试玩版-07--灯下换轨)和[黄厅侧路](#ue-59-试玩版-06--接起第一通电话)。下方 UE 5.7 的机位和数据留作历史对照。

## 三十关实机速查

先点各关的「前」「后」看同一机位，再看右侧的分机位统计和玩法验证。每关的机位数包含新加的细节镜头，统计只取这轮精修后的画面。共 334 处，记录了 19,440 帧。

UE 5.7.4，Linux Vulkan，AMD Renoir 核显。每处固定为 1600 × 900 原生分辨率，保留 Lumen 间接光、反射、体积雾和最高档阴影。前 12 关每处取 48 帧，其余每处 64 帧。各关分批采样，有些同时运行无画面的逻辑测试。这里的 FPS 取各机位中位数，两列 P95 各取这一关机位里的最高值，可能出自不同机位。详见[实玩记录](#队内通讯与实玩记录)，实玩时会另外统计 1% 低帧和超时帧。

**这台核显没有达到稳帧目标。** 纹理池在这些样本中没有超额。纹理与 Vulkan 分配两列是峰值，统计有重叠，不能相加。核显使用共享内存，尚无 Windows 4 GB 独显实测数据。

| 顺序 | 关卡 | 同机位 | 机位数 | FPS | 帧 P95 ms | GPU P95 ms | 纹理 MiB | Vulkan MB | 记录 |
|---:|---|---|---:|---:|---:|---:|---:|---:|---|
| 1 | Level 0 黄厅 | [前](Review/exchange-Hall-before.webp) · [后](Review/exchange-Hall-after.webp) | 8 | 4.84 | 253.4 | 250.9 | 1615.9 | 2307.4 | [帧数据](Review/exchange-benchmark.csv) · [验证](#黄厅单独复测) |
| 2 | Level 1 宜居区 | [前](Review/gantry-Warehouse-before.webp) · [后](Review/gantry-Warehouse-after.webp) | 8 | 4.70 | 237.7 | 236.3 | 1686.4 | 2426.4 | [帧数据](Review/gantry-benchmark.csv) · [验证](#仓库玩法回归) |
| 3 | Level 35 停车楼 | [前](Review/callpoint-Deck-before.webp) · [后](Review/callpoint-Deck-after.webp) | 8 | 4.48 | 248.0 | 243.9 | 1713.3 | 2601.4 | [帧数据](Review/callpoint-benchmark.csv) · [验证](Review/callpoint-check.txt) |
| 4 | Level 3 发电站 | [前](Review/busbar-Gallery-before.webp) · [后](Review/busbar-Gallery-after.webp) | 7 | 4.53 | 226.7 | 223.3 | 1785.0 | 2698.4 | [帧数据](Review/busbar-benchmark.csv) · [验证](Review/busbar-check.txt) |
| 5 | Level 69 苦难之路 | [前](Review/cutting-Drive-before.webp) · [后](Review/cutting-Drive-after.webp) | 11 | 4.67 | 253.0 | 252.9 | 1831.5 | 2682.4 | [帧数据](Review/cutting-benchmark.csv) · [验证](Review/cutting-check.txt) |
| 6 | Level 9 郊区 | [前](Review/verge-Verge-before.webp) · [后](Review/verge-Verge-after.webp) | 8 | 4.47 | 258.9 | 254.1 | 1821.3 | 2714.4 | [帧数据](Review/verge-benchmark.csv) · [验证](Review/verge-check.txt) |
| 7 | Level 10 麦田 | [前](Review/furrow-Mill-before.webp) · [后](Review/furrow-Mill-after.webp) | 10 | 4.15 | 293.6 | 295.3 | 1949.0 | 2721.4 | [帧数据](Review/furrow-benchmark.csv) · [验证](Review/furrow-check.txt) |
| 8 | Level 94 动画镇 | [前](Review/toytown-Dusk-before.webp) · [后](Review/toytown-Dusk-after.webp) | 11 | 4.33 | 277.9 | 273.4 | 1937.5 | 2604.4 | [帧数据](Review/toytown-benchmark.csv) · [验证](Review/toytown-check.txt) |
| 9 | Level 74 舞台惊魂 | [前](Review/footlights-Stalls-before.webp) · [后](Review/footlights-Stalls-after.webp) | 11 | 3.71 | 330.3 | 324.1 | 1973.9 | 2834.4 | [帧数据](Review/footlights-benchmark.csv) · [验证](Review/footlights-check.txt) |
| 10 | Level 5 恐怖旅馆 | [前](Review/porter-Foyer-before.webp) · [后](Review/porter-Foyer-after.webp) | 14 | 4.56 | 270.0 | 266.6 | 1804.3 | 2462.4 | [帧数据](Review/porter-benchmark.csv) · [验证](Review/porter-check.txt) |
| 11 | Level 54 螺旋楼梯间 | [前](Review/ballast-Below-before.webp) · [后](Review/ballast-Below-after.webp) | 11 | 4.52 | 274.8 | 270.7 | 1834.8 | 2590.4 | [帧数据](Review/ballast-benchmark.csv) · [验证](Review/ballast-check.txt) |
| 12 | Level 109 霓虹医院 | [前](Review/orderly-NightShift-before.webp) · [后](Review/orderly-NightShift-after.webp) | 14 | 4.36 | 276.6 | 273.7 | 1893.6 | 2722.8 | [帧数据](Review/orderly-benchmark.csv) · [验证](Review/orderly-check.txt) |
| 13 | Level 11 无垠城市 | [前](Review/city-RoadIsland.webp) · [后](Review/dispatch-RoadIsland-after.webp) | 6 | 4.47 | 445.4 | 273.1 | 1937.5 | 2607.4 | [帧数据](Review/dispatch-benchmark.csv) · [验证](Review/dispatch-check.txt) |
| 14 | Level 34 下水道 | [前](Review/culvert-LowArch.webp) · [后](Review/outfall-LowArch-after.webp) | 12 | 4.52 | 244.4 | 238.1 | 1862.6 | 2620.4 | [帧数据](Review/outfall-benchmark.csv) · [验证](Review/outfall-check.txt) |
| 15 | Level 2 废弃公共带 | [前](Review/utility-GantryView.webp) · [后](Review/feedline-GantryView-after.webp) | 12 | 4.57 | 257.3 | 260.1 | 1763.1 | 2462.4 | [帧数据](Review/feedline-benchmark.csv) · [验证](Review/feedline-check.txt) |
| 16 | Level 4 废弃办公室 | [前](Review/office-Reception.webp) · [后](Review/contactdesk-Reception-after.webp) | 13 | 4.50 | 267.1 | 263.8 | 1813.0 | 2584.8 | [帧数据](Review/contactdesk-benchmark.csv) · [验证](Review/contactdesk-check.txt) |
| 17 | Level 36 永恒机场 | [前](Review/airport-ClaimHall.webp) · [后](Review/concourse-ClaimHall-after.webp) | 14 | 4.30 | 301.6 | 287.3 | 1942.6 | 2626.8 | [帧数据](Review/concourse-benchmark.csv) · [验证](Review/concourse-check.txt) |
| 18 | Level 46 阿拉伯沙漠 | [前](Review/desert-RoseCamp.webp) · [后](Review/wadi-RoseCamp-after.webp) | 11 | 4.55 | 302.0 | 292.4 | 1903.8 | 2614.7 | [帧数据](Review/wadi-benchmark.csv) · [验证](Review/wadi-check.txt) |
| 19 | Level 93 顶峰 | [前](Review/summit-TreeLine.webp) · [后](Review/whiteout-TreeLine-after.webp) | 10 | 4.72 | 268.6 | 266.9 | 1933.3 | 2621.8 | [帧数据](Review/whiteout-benchmark.csv) · [验证](Review/whiteout-check.txt) |
| 20 | Level 63 宁静 | [前](Review/aerie-StillAir.webp) · [后](Review/stillness-StillAir-after.webp) | 11 | 4.59 | 281.4 | 283.2 | 1722.8 | 2314.4 | [帧数据](Review/stillness-benchmark.csv) · [验证](Review/stillness-check.txt) |
| 21 | Level 188 百窗庭 | [前](Review/court-AtriumRain.webp) · [后](Review/sickbay-AtriumRain-after.webp) | 12 | 4.46 | 297.7 | 294.5 | 2032.4 | 2823.4 | [帧数据](Review/sickbay-benchmark.csv) · [验证](Review/sickbay-check.txt) |
| 22 | Level 48 日落海岸 | [前](Review/strand-SaltGlass.webp) · [后](Review/shallows-SaltGlass-after.webp) | 12 | 5.00 | 269.1 | 269.9 | 1883.3 | 2513.9 | [帧数据](Review/shallows-benchmark.csv) · [验证](Review/shallows-check.txt) |
| 23 | Level 97 灯塔 | [前](Review/beacon-SignalHill.webp) · [后](Review/keeper-SignalHill-after.webp) | 9 | 4.43 | 280.8 | 275.8 | 1757.4 | 2623.8 | [帧数据](Review/keeper-benchmark.csv) · [验证](Review/keeper-check.txt) |
| 24 | Level 7 沉没 | [前](Review/dive-Wreck.webp) · [后](Review/hadal-Wreck-after.webp) | 12 | 4.33 | 304.2 | 292.8 | 1960.3 | 2682.7 | [帧数据](Review/hadal-benchmark.csv) · [验证](Review/hadal-check.txt) |
| 25 | Level 8 岩洞 | [前](Review/karst-SlateSpan.webp) · [后](Review/fissure-SlateSpan-after.webp) | 14 | 3.97 | 586.2 | 342.0 | 1953.8 | 2882.5 | [帧数据](Review/fissure-benchmark.csv) · [验证](Review/fissure-check.txt) |
| 26 | Level 23 石化花园 | [前](Review/garden-PollenDock.webp) · [后](Review/crown-PollenDock-after.webp) | 13 | 3.84 | 337.9 | 322.5 | 2076.0 | 2928.2 | [帧数据](Review/crown-benchmark.csv) · [验证](Review/crown-check.txt) |
| 27 | Level 27 岩体泉 | [前](Review/thermal-SilverPrint.webp) · [后](Review/caldera-SilverPrint-after.webp) | 13 | 4.26 | 306.6 | 302.8 | 1913.3 | 2836.5 | [帧数据](Review/caldera-benchmark.csv) · [验证](Review/caldera-check.txt) |
| 28 | Level 37 崇高（泳池） | [前](Review/bath-KickOff.webp) · [后](Review/glaze-KickOff-after.webp) | 13 | 3.98 | 320.8 | 308.6 | 1784.4 | 2678.4 | [帧数据](Review/glaze-benchmark.csv) · [验证](Review/glaze-check.txt) |
| 29 | Level 115 衰败档案库 | [前](Review/archive-IndexHall.webp) · [后](Review/folio-IndexHall-after.webp) | 13 | 4.25 | 287.3 | 279.5 | 1893.3 | 2593.4 | [帧数据](Review/folio-benchmark.csv) · [验证](Review/folio-check.txt) |
| 30 | Level 6 熄灯之时 | [前](Review/echo-ReturnWave.webp) · [后](Review/quiet-ReturnWave-after.webp) | 13 | 4.78 | 294.5 | 289.9 | 1717.8 | 2431.4 | [帧数据](Review/quiet-benchmark.csv) · [验证](Review/quiet-check.txt) |

## 画面预览与剧院织物

[画面设置](Review/desk-PictureMenu.webp)可以在当前场景试调。按住空格看全景，F 保存，Esc 撤销。初始仍为电影档，均衡和流畅由玩家自己选。菜单数值取自实际界面帧间隔，不能据此预测追逐或联机时的帧率。引擎内已测过临时改动、取消、保存以及换关前还原。Windows 独显的显存读数还需要真机检查。

剧院的六张织物贴图过去只有一级，最后一排椅子也要采样完整大图。现在把七组共 21 张平铺贴图交给 UE 生成多级纹理，每个轴向上对齐到二的幂。色图与遮罩用 DXT1，法线用 BC5。原始照片和场景的贴图坐标保留，引擎重采样和压缩后的像素有变化。界面和底片不参与这次转换。

在 AMD Renoir 核显上用 Linux UE 5.7.4、Vulkan、1600 × 900、电影档、原生 100% 对比 Level 74 的两个固定机位。每个机位测 56 帧。BasePass 为 UE GPU 统计中间 50 帧的中位耗时，最后一列只统计第 84 帧剧院这六张图的常驻用量。

| 机位 | 平均 FPS 前 → 后 | 帧时间 P95 毫秒 | BasePass 毫秒 | 六张贴图 MiB |
|---|---:|---:|---:|---:|
| Stalls · 观众席后排 | 3.31 → 3.86 | 318.60 → 277.01 | 48.59 → 5.57 | 99 → 2.63 |
| Applause · 侧面近景 | 3.35 → 4.09 | 320.24 → 257.86 | 55.63 → 4.36 | 99 → 7.88 |

基线采集时后台在做本机克隆。首轮修改后恰逢编译和 Git 整理对象，两处只测得 2.89 和 3.02 FPS，表中采用编译结束并暂停后台整理后的复测。整帧变化还受其他负载影响。近景全场纹理统计从 1839.90 到 1849.96 MiB，不能用六张图的差额推算整机显存节省量。尚未验证 Windows 4 GB 独显的持续帧率。

## 导入贴图共享

同一个模型的不同部件有时会各自导入一份相同的贴图。编辑器核对源图、各级像素和纹理设置后，给 662 个材质和材质实例改了 2,381 处引用。原图保留，分辨率、压缩设置、光照与画质档位都没改。

在 Linux Development 包里，资源容器从 6,571.83 MiB 减到 5,835.03 MiB，减少 **736.80 MiB（11.21%）**。新旧两包的导入资源都有 3,045 种不同的大块数据，按数据摘要和字节数比对全部相符。这个数字只算成品包的资源容器，Git 仓库里没有删图。

在同一台核显电脑上，用 Vulkan SM5、最高档、1600 × 900，对照主菜单及九处关卡入口。10 个机位的常驻贴图平均从 198.93 降到 193.97 MiB。公路少了 33.64 MiB，医院和沙漠分别多了 6.42 和 5.76 MiB。贴图会按需加载，单帧采样只能说明当时的占用。这里没有测出 Windows 独显的显存峰值或持续帧率。

[各机位数据](Review/shared-textures.csv) · [比对方法、运行环境及限制](Review/shared-textures.txt)

## 独立包与启动检查

[构建和换关记录](Review/distribution-check.txt) · [成品包检查方法](README.md#检查打包后的游戏) · [四人过池的落脚点](Review/raft-check.txt)

共享贴图前的 Linux Development 独立包已从磁盘读回中文字体和 6,676 个游戏资源。354 个地图和运行时引用均有对应条目，94 份许可与署名文件和仓库原件逐字节相同。用启动脚本进入黄厅后，另外为每一关启动新进程，30 关都加载了预期地图。这轮逐关检查使用 `NullRHI`，没有渲染或播放声音。

黄厅、剧场、泳池和终章另用 Vulkan SM5 离屏启动，进关和运行期间没有报错。每个进程在引擎关闭后都报告了 23 笔未释放分配，共 12,589,232 字节。短测无法判断长时间换关是否会累积。

在独立包的 Level 6 入口静止采样，最高档、原生 1600 × 900、关闭声音，共 49.191 秒、240 帧，平均 **4.88 FPS**，239 帧超过 100 毫秒。两段记录中，GPU 的 P95 分别为 208.5 和 209.4 毫秒，游戏线程分别为 2.9 和 2.6 毫秒。该场景在本机主要受核显限制。数据只覆盖入口，不能代表整关或 Windows 独显表现。[实测摘要](Review/distribution-live-linux.txt) · [分段数据](Review/distribution-live-linux.csv)

前几次记录里有两条没有用例名的 `Condition failed`。打开详细日志后定位到 UE 的 `FStructuredLogFormatTest`。中文环境下，空工程和失频会出现相同的两条错误。仅对照进程指定 `-culture=en` 后，这个测试通过了。保留游戏的中文设置和原始错误记录。

## 画面基准

七套预设在每张地图上各使用一个全局后处理体积，均明确覆盖镜头暗角为 **0**，关闭运动模糊和镜头光斑。场景的明暗随墙、灯和遮挡变化。自动曝光限制在下表中心值的 ±0.17 EV，亮暗适应速度分别为 1 和 0.48。高光阈值 1.24，胶片 Toe 0.51，焦点 4.25 米，光圈 f/11。每个镜头单次采样做微弱几何畸变。走路与冲刺不改变相机高度或俯仰角。

| 类型 | 间接光 | 环境贴图强度 | EV100 | 对比度 | 饱和度 | 颗粒 | 色散 | 泛光 | 白平衡 K | 雾密度 | 体积雾距离 m |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 黄厅 | 0.68 | 0.72 | 3.26 | 1.09 | 0.84 | 0.105 | 0.19 | 0.18 | 6380 | 0.014 | 48 |
| 水体 | 0.58 | 0.52 | 2.72 | 1.14 | 0.83 | 0.100 | 0.20 | 0.21 | 6170 | 0.023 | 64 |
| 工业 | 0.50 | 0.42 | 0.47 | 1.11 | 0.80 | 0.125 | 0.23 | 0.25 | 6100 | 0.037 | 57 |
| 岩洞 | 0.19 | 1.46 | 0.35 | 1.16 | 0.79 | 0.145 | 0.25 | 0.18 | 5900 | 0.046 | 70 |
| 雾夜 | 0.48 | 0.56 | 0.80 | 1.12 | 0.82 | 0.130 | 0.25 | 0.31 | 5840 | 0.078 | 128 |
| 常昼 | 0.73 | 0.48 | 3.33 | 1.11 | 0.83 | 0.092 | 0.16 | 0.19 | 6030 | 0.019 | 155 |
| 石化花园 | 0.19 | 1.46 | 0.35 | 1.16 | 0.79 | 0.145 | 0.25 | 0.18 | 5900 | 0.028 | 70 |

间接光和环境贴图的单位不同。夜景使用 Dikhololo Night 实拍 HDR 环境，麦田改用阴天 HDR，并单独压低天空环境色。体积雾的计算距离不裁掉远处建筑。[预设源表](Source/DeadAir/FilmLook.h)和[层号分配](Content/Python/film.py)分开维护。三十个层号都有预设归属，只有实际生成并检查过的地图计入复查。

## 材质和光源

| 表面 | 粗糙度 | 法线混合 | 变化尺度 |
|---|---|---|---|
| 墙纸、地毯、吊顶 | 0.78–0.92 | 0.23–0.47 | 6.84–8.20 m |
| 干混凝土、砖面 | 0.75–0.91 | 0.37–0.56 | 7.20–8.90 m |
| 工业地坪、柏油 | 0.25–0.65 | 0.43–0.57 | 6.85–8.30 m |
| 城市人行道 | 0.35–0.62 | 0.71 | 6.65 m |
| 下水道砖拱 | 0.33–0.65 | 0.74 | 5.61 m |
| 检修台面 | 0.25–0.62 | 0.67 | 4.80 m |
| 河床淤泥 | 0.27–0.56 | 0.52 | 5.28 m |
| 瓷砖、湿岩 | 0.27–0.64 | 0.27–0.74 | 5.28–6.40 m |
| 工业设备漆面 | 0.25–0.65 | 沿用扫描法线 | 局部 UV 附着灰尘 |
| 猎犬 | 0.40–0.75 | 原模型法线和毛发遮罩 | 躯干与短毛分材质，保留毛发裁切边缘 |
| 线影、守库人 | 0.55–0.79、0.45–0.78 | 原始骨骼网格法线贴图 | 前者读取粗糙度贴图，后者按凹陷改变湿润程度 |

- 黄厅的灯管带遮光格，电话引线通向顶槽。墙根按世界坐标渐变，潮痕跨越拼接处。地毯的镜面反射强度为 0.105。
- 仓库的高窗和栏片切割横向冷光，行车和避险区保留暖光。配电带、排水沟、软管和检修台沿着使用点布置。断电时只关闭市电灯组。
- 泳池的两组波纹以不同方向移动。表面粗糙度 0.123，折射参数 1.029。水边 19 cm 内加深颜色，水位上下 12 cm 内压暗瓷砖和环境遮蔽。水面本身不参与碰撞。
- 岩洞使用 Rock Face 03 的真实位移采样，岩壁共 212704 个三角面。用网格表面做洞穴碰撞，避免凸包封死通道。雾夜靠路灯、停车带、绿化和楼群分出前中远景。
- 手电默认采用 386 lm 中心光束和 44 lm 广角散射，两束同轴并投射阴影。Level 34 低拱近处容易过曝，改用 196 lm 和 28 lm。近墙时先检测到灯头的有效距离。按键立刻生效，握姿和收起动作随后完成。实体不使用自发光贴图。

## 复测方法

关闭编辑器，在本目录用同一批次的生成资产运行下列命令。画质测试机位固定，测试期间冻结追猎推进以免把死亡黑屏误当成场景。关卡碰撞与追猎另行通过 `--check` 运行。

```sh
python3 Tests/preflight.py
python3 Tools/build.py --regenerate --check
python3 Tools/build.py --stills --encounters --looks --highest --frames 64
python3 Tools/review.py
```

FFmpeg 转换整帧灰度并生成 Saved/Review/five-looks.png。旁边的 report.json 记录直方图、角落亮度、帧时间和显存相关计数。四角依次为左上、右上、左下、右下，各占宽高的 15%。提前将同名基线 PNG 放进 Saved/LookBefore 可得到同机位对比。也可传入 `--baseline` 和 `--out` 分开保存多组对照。

## 12 月 27 日首次实测

2026 年 12 月 27 日，AMD Renoir 核显，Linux RADV Vulkan SM5，UE 5.7.4 编辑器游戏进程离屏，1600×900，原生 100%，最高档。等待着色器编译结束后预热 48 帧，每机位记录 64 个游戏循环间隔。表中的近黑占比是整帧亮度 0 到 5 的像素比例。对照图从关暗角前到关暗角并调整反射和手电后，仓库实体的位置也有变化。

| 机位 | 近黑占比调整前 → 后 | FPS | 中位 ms | P95 ms | GPU P95 ms | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| 黄厅 | 36.71% → 1.27% | 4.56 | 218.09 | 237.11 | 220.28 | 1554.05 | 2162.38 |
| 泳池 | 18.58% → 1.82% | 4.37 | 228.47 | 232.54 | 227.68 | 1562.70 | 2261.38 |
| 仓库 | 12.65% → 3.59% | 4.12 | 241.44 | 257.56 | 245.99 | 1631.95 | 2417.38 |
| 岩洞 | 69.85% → 10.88% | 4.30 | 231.47 | 236.54 | 219.01 | 1566.94 | 2276.38 |
| 雾夜街道 | 23.71% → 2.03% | 4.36 | 228.07 | 241.53 | 210.77 | 1587.93 | 2297.38 |
| 线影 | 0.65% | 4.47 | 221.70 | 238.36 | 203.86 | 1574.45 | 2171.38 |
| 守库人 | 3.76% | 4.21 | 234.88 | 254.85 | 217.79 | 1567.52 | 2289.38 |
| 持灯仓库 | 3.12% | 3.98 | 248.06 | 262.93 | 235.24 | 1675.25 | 2417.38 |

另测持灯仓库 1920×1080 原生最高画质，共 130 个间隔。平均 2.79 FPS，1% low 2.40 FPS，中位帧时间 350.58 ms，P95 395.41 ms，GPU P95 371.01 ms。纹理计数峰值 1929.27 MiB，Vulkan 分配峰值 2671.12 MB。

所有机位的 GI 和反射方法均为 1，体积雾为 1，阴影档位为 4。GPU 时间由 UE RHI 的 32 位计时器换算。渲染接口的纹理分配与 Vulkan 分配器峰值互有重叠，不可相加。固定机位下，流送纹理分配未超出 3000 MiB 的池。纹理驻留量和资源分配量不能直接代表 Windows 独显的显存占用。

按材质和 16 米范围对静态建筑做实例化，黄厅少用 1111 个独立 Actor，仓库少用 114 个。交互对象、熄灯组、移动吊篮仍各自控制。两关的 14 处机关、两把灯的拾取与切换、开门前后可达性都通过。两条实体巡逻路线分别检查 9 段和 6 段，追猎模拟步长对应 30、60、144 Hz。三张测试景的镜头位置与前方六米无遮挡检查均通过。

**本机没有通过稳帧验收。** 还需要在目标 Windows 4 GB 独显上跑完整追逐、换关与多人路线，记录持续帧率、1% low、瞬时峰值与实际显存驻留。此处的短样本不用于承诺目标机器性能。

## 实机图

- [关闭暗角和调整暗部前后](Review/five-changes.webp)，左旧右新。从上到下为黄厅、泳池、仓库、岩洞和雾夜街道。
- [画面与灰度](Review/five-looks.webp)，左侧为游戏原色，右侧为同帧灰度。
- [线影、守库人与手灯](Review/subjects.webp)，左侧为各自改造前机位，右侧为当前结果。

## Level 35 停车楼

六层停车楼仍在同一张地图里。屋面边缘保留无光空间，低层靠反射光辨认立柱、车影和闸杆。地坪保留原车位标线，加入轮迹、分缝和排水沟附近的潮斑。墙、梁底和立柱改用浇筑混凝土贴图，按 3.54 米投射，楼层之间错开纹理。地面粗糙度限制在 0.205 至 0.89，干燥梁底从 0.71 起。每层的柱子有不同颜色的旧漆和楼层号。74 套灯架共用黄厅的实物灯具，一楼 14 套随闸机断电和复电，停电时外壳留在原处。

[报警器待机](Review/callpoint-BellReady.webp) · [拉杆转动](Review/callpoint-BellPull.webp) · [车停后亮绿灯](Review/callpoint-BellClear.webp) · [素材与作者](Scans/CallPoint/sources.json)

### 同机位实拍

下表每个数值从左到右分别是改造前和改造后。UE 5.7.4，Linux，AMD Radeon Graphics（RADV Renoir 核显），原生 1600×900，100% 渲染比例，最高档，Lumen 全局光照与反射、体积雾、四级阴影。每个机位单独启动游戏，预热 48 帧后记录 48 个间隔。改造前后都关闭暗角与运动模糊。

| 机位 | 画面 | FPS | 1% low | P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 三楼车道 | [原图](Review/callpoint-Deck-before.webp) · [改后](Review/callpoint-Deck-after.webp) | 4.16 → 4.12 | 4.07 → 3.86 | 244.02 → 248.0 | 1665.6 → 1703.73 | 2481.38 → 2481.38 |
| 屋顶残车 | [原图](Review/callpoint-Roof-before.webp) · [改后](Review/callpoint-Roof-after.webp) | 5.49 → 5.47 | 5.18 → 5.38 | 186.15 → 185.65 | 1580.24 → 1607.75 | 2329.38 → 2353.38 |
| 冲撞前亮灯 | [原图](Review/callpoint-Charge-before.webp) · [改后](Review/callpoint-Charge-after.webp) | 4.24 → 4.2 | 4.13 → 3.97 | 239.7 → 241.73 | 1673.2 → 1713.34 | 2465.38 → 2473.38 |
| 四楼坡道 | [原图](Review/callpoint-ParkRamp-before.webp) · [改后](Review/callpoint-ParkRamp-after.webp) | 4.4 → 4.36 | 4.32 → 4.19 | 230.99 → 235.92 | 1623.11 → 1647.24 | 2441.38 → 2440.38 |
| 三楼绞盘 | [原图](Review/callpoint-WinchBay-before.webp) · [改后](Review/callpoint-WinchBay-after.webp) | 4.65 → 4.64 | 4.58 → 4.56 | 217.78 → 218.42 | 1608.42 → 1681.29 | 2481.38 → 2601.38 |
| 二楼换闸 | [原图](Review/callpoint-Changeover-before.webp) · [改后](Review/callpoint-Changeover-after.webp) | 4.66 → 4.59 | 4.39 → 4.27 | 220.09 → 220.73 | 1622.32 → 1708.83 | 2441.38 → 2568.38 |
| 一楼收费机 | [原图](Review/callpoint-PayGate-before.webp) · [改后](Review/callpoint-PayGate-after.webp) | 4.48 → 4.43 | 4.07 → 4.14 | 226.41 → 232.56 | 1628.3 → 1684.28 | 2457.38 → 2457.38 |
| 同一位置断电 | [原图](Review/callpoint-GateDark-before.webp) · [改后](Review/callpoint-GateDark-after.webp) | 4.61 → 4.54 | 4.52 → 4.44 | 219.93 → 223.55 | 1611.79 → 1667.78 | 2457.38 → 2457.38 |

[16 组原始记录](Review/callpoint-benchmark.csv)中，八个机位帧率变化的中位数为 -0.04 FPS，纹理用量变化的中位数为 +48.06 MiB。改后游戏线程 P95 为 3.30 至 4.07 毫秒，GPU P95 为 182.10 至 243.88 毫秒。采样期间没有纹理池超额。Vulkan 分配峰值和独显的实际显存驻留是两个指标。这里没有 Windows 4 GB 独显的稳帧结论。

### 玩法和重载

[单关、双人及换关日志](Review/callpoint-check.txt) · [楼层字形来源](Scans/CallPoint/stencil.json)

- 48 组供电、路径与抬杆，8 组车辆方向与时间步长，8 组引车测试通过。检查了隔层、偏离车道、鸣铃时已启动、冷却中重复拉铃和反向冲撞。
- UE 从屋顶按 25 厘米间距检查六层可达区域。六辆车都沿各自车道行驶超过 21 米，四轮滚动。留在原地会被撞，预警后横移 2.2 米可以躲开。按一次交互键就转开视角 140°，一楼仍只有一辆车响应，二楼重复拉铃不会重置倒计时。
- 重新打开编辑器，检查拉杆碰撞、活动铰链、原始颜色与法线和粗糙度贴图。检查两路供电、两个闸杆、停电时的占位和复电后通路。
- 同机双进程加 35 至 55 毫秒模拟延迟和 1% 丢包。队友在二楼拉铃，两端都检查一楼车辆前移、拉杆转角、车灯、停车和抬杆。真人熟练用时、跨机及蒲公英待测。

单人连续换关另用游戏进程验证。30 张地图均核对进场存档和补给，确认从档案库带出的母带保留至终章。旧版 64 帧记录的[屋顶](Review/park-Roof.webp)、[车道](Review/park-Deck.webp)和[亮灯](Review/park-Charge.webp)另存，未混入上表。

从 UE 工程目录复测，用 `python3 Tools/build.py --benchmark --frames 48 --only Deck Roof Charge ParkRamp WinchBay Changeover PayGate GateDark` 拍八个机位。报警器用 `--only BellReady BellPull BellClear`。双人用 `python3 Tests/crew.py --parking --lag`。

## Level 3 发电站

进门先看到柴油机，穿过低矮的设备间才看见高处的天车和检修桥。桥下有两条管线接进风道。蓝白电光照在出故障的瓷套上，入口的三个拉闸各有一组对应的瓷环。拉错时红灯亮，开关自己弹回。天车开过去能引走巡逻中的猎犬，追人的猎犬会继续追。

[风道短路](Review/busbar-ShortCircuit.webp) · [支路配电盘](Review/busbar-TripBoard.webp) · [天车过桥](Review/busbar-RunCrane.webp) · [同步箱开门](Review/busbar-OpenContacts.webp)

[设备原件](Scans/Switchroom/sources.json)来自 Poly Haven 的 7 套 CC0 模型。12 个独立部件保留原始顶点、UV 和材质槽。几何和 33 张内嵌贴图分开导入，复用的柜门、弯头和风口不另存纹理。冷启动会逐个核对设备的颜色、法线和混合通道。27 批共 557 处静态细节，另有 19 个单独部件和 11 盏局部灯。电机沿吊轨运行，箱门绕铰链转，拉闸、水阀和表针都使用游戏中的状态。

[墙地扫描](Scans/Mill/sources.json)包含 4K 烧结砖和破损地面、2K 防滑板和旧漆。砖墙每 3 米重复一幅，墙根有返潮，旧漆腰线跨墙角连续。地坪走道粗糙度 0.37 至 0.92，风道口和变压器座附近根据扫描纹理保留湿痕。桥面钢板的花纹按 50 厘米铺设，避开踏步区的边缘氧化更多。

### 同机位实拍

UE 5.7.4，Linux，Vulkan，Renoir 核显。最高档，1600 × 900 原生分辨率，开启 Lumen 全局光照、反射、体积雾和四级阴影。禁用镜头暗角和运动模糊。每个机位重新启动进程，预热后记录 48 帧。数值从左到右为改造前和改造后。

| 机位 | 实拍 | FPS | 1% low | P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 变压器间 | [原图](Review/busbar-Power-before.webp) · [改后](Review/busbar-Power-after.webp) | 4.53 → 4.51 | 4.23 → 4.32 | 224.96 → 226.65 | 1582.73 → 1717.71 | 2297.38 → 2434.38 |
| 检修桥 | [原图](Review/busbar-Gallery-before.webp) · [改后](Review/busbar-Gallery-after.webp) | 4.56 → 4.53 | 4.2 → 4.46 | 223.31 → 223.19 | 1579.27 → 1726.46 | 2289.38 → 2418.38 |
| 带电风道 | [原图](Review/busbar-Duct-before.webp) · [改后](Review/busbar-Duct-after.webp) | 4.63 → 4.54 | 4.43 → 4.49 | 220.33 → 221.99 | 1579.39 → 1751.39 | 2297.38 → 2434.38 |
| 柴油机 | [原图](Review/busbar-Starter-before.webp) · [改后](Review/busbar-Starter-after.webp) | 4.5 → 4.53 | 4.21 → 4.36 | 225.32 → 222.71 | 1603.23 → 1695.09 | 2288.38 → 2417.38 |
| 同步箱 | [原图](Review/busbar-Contacts-before.webp) · [改后](Review/busbar-Contacts-after.webp) | 4.85 → 4.84 | 4.75 → 4.76 | 209.18 → 209.47 | 1574.47 → 1724.98 | 2285.38 → 2434.38 |
| 储罐和压力表 | [原图](Review/busbar-Valve-before.webp) · [改后](Review/busbar-Valve-after.webp) | 4.76 → 4.79 | 4.3 → 4.7 | 213.61 → 211.39 | 1595.52 → 1761.04 | 2297.38 → 2555.38 |
| 猎犬 | [原图](Review/busbar-Hound-before.webp) · [改后](Review/busbar-Hound-after.webp) | 4.49 → 4.53 | 4.4 → 3.58 | 225.25 → 223.27 | 1625.13 → 1785.05 | 2457.38 → 2698.38 |

[原始采样汇总](Review/busbar-benchmark.csv)保留 GPU、游戏线程、渲染线程、纹理池和明暗分布。七个机位的帧时间 P95 差值中位数为 -0.12 毫秒。改后 GPU P95 为 207.92 至 223.28 毫秒，游戏线程 P95 为 4.19 至 4.72 毫秒。材质流送均未超池。Vulkan 分配值含共享内存，无法从这组数值判断 Windows 4 GB 独显是否能稳帧。

### 玩法与碰撞回归

- [回归记录](Review/busbar-check.txt)包括真实地图碰撞、支路误操作和复位、同步箱开合、天车往返、下层泄压及出口。关闸时车不能交互，闸板升起后能走到车旁。按一次交互后移开视角不影响动作。
- 旧坡道以钢板中心对齐，踏面边缘少了约 3 厘米。猎犬在 60 和 144 Hz 能踩进空隙。现以踏面定位坡顶，平台两侧各压住 1 厘米。检修桥前的风管移到桥下，单独检查无碰撞的装饰也不会挡住桥面。猎犬在 30、60、144 Hz 各往返一次，每步检查碰撞和位移，六次均能绕过防火墙找到声源。
- 同机两个 UE 进程使用 UDP 回环，两端各模拟 35–55 毫秒延迟和 1% 丢包。队友切断故障支路、调动天车，房主打开同步箱合闸，双方核对天车位置、箱盖与闸板。角色由脚本操作，未测异地网络或熟练玩家通关时间。

## Level 69 苦难之路

### 雨夜会车与出口电话

[路面和挡墙](Scans/Cutting/sources.json)用 Poly Haven 的旧沥青、破损路面、预制墙和湿苔墙。车辙两侧有粗骨料，积水处的粗糙度降到 0.115–0.198。混凝土接缝按墙段排，水流沿着接缝落到墙脚。护栏和反光钉保留原件的划痕和金属度。[玻璃水滴](Scans/Windscreen/sources.json)取自 TextureCan。雨刷沿自己在挡风玻璃上的轨迹刮出一块扇形，视野两端还挂着水。

[涉水](Review/cutting-Spray.webp) · [雨刷](Review/cutting-Brush.webp) · [迎面远光](Review/cutting-DoubleBeam.webp) · [错车](Review/cutting-CounterSteer.webp) · [行车采样](Review/cutting-RoadRun.webp) · [出口电话](Review/cutting-Hotline.webp)

[逐机位数据](Review/cutting-benchmark.csv)和[测试摘录](Review/cutting-check.txt)。本轮各取 48 帧，Linux Renoir 核显、Vulkan、1600 × 900、原生分辨率，开启 Lumen 全局光照、反射、体积雾和最高档阴影。比较用的旧版也是同样的设置。此前的 64 帧记录留在下方。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 高架 | [前](Review/cutting-Drive-before.webp) / [后](Review/cutting-Drive-after.webp) | 4.98 → 4.59 | 202.81 → 222.73 | 200.49 → 221.54 | 1645.01 → 1806.99 | 2290.38 → 2420.38 |
| 路牌 | [前](Review/cutting-Exit-before.webp) / [后](Review/cutting-Exit-after.webp) | 5.37 → 5.03 | 187.95 → 212.27 | 186.69 → 211.92 | 1643.91 → 1803.34 | 2290.38 → 2419.38 |
| 隧道 | [前](Review/cutting-Bore-before.webp) / [后](Review/cutting-Bore-after.webp) | 4.8 → 4.7 | 209.38 → 218.54 | 207.75 → 217.31 | 1625.75 → 1811.99 | 2161.38 → 2418.38 |
| 下车 | [前](Review/cutting-Layby-before.webp) / [后](Review/cutting-Layby-after.webp) | 4.93 → 4.81 | 204.25 → 208.74 | 202.85 → 210.07 | 1645.36 → 1831.55 | 2425.38 → 2682.38 |
| 笑魇 | [前](Review/cutting-Passenger-before.webp) / [后](Review/cutting-Passenger-after.webp) | 4.94 → 4.68 | 203.75 → 216.76 | 202.38 → 216.43 | 1651.35 → 1813.8 | 2290.38 → 2420.38 |

五个机位帧率的中位数从 4.94 变为 4.7 FPS。帧时间 P95 的逐机位变化中位数为 +13.01 毫秒。新版游戏线程 P95 为 4.12–4.85 毫秒。另取一次行驶、雨刷和避让的连续画面，均值 4.47 FPS，GPU P95 为 240.04 毫秒。所有采样的纹理池超额为零。采样期间有后台测试，数据只作回归参考。核显最高档仍不流畅，分配器还包含共享及预留内存，Windows 4 GB 独显需要另测。

1. 迎面两辆故障车和三辆行驶车辆分别测碰撞。来车不受玩家车速控制。每条路线都核对车灯、轮毂和车体的相对位置，穿过弯道后验证双向转向与停车带回正。12 次定速脚本从点火到熄火用时 555.1–600.4 秒，真人通关时长未测。
2. 30 张地图分别启动、连续换关、物品传递和三张光照测试图通过。最后单独将电话和台灯从推车扶手高度下移至 80.1 厘米的台面，重载检查三组设备。复测三处出口的下车路径、封闭边界、电话接听与切关。
3. 四个本机 UE 进程各设置 35–55 毫秒延迟和 1% 丢包。四人座位不重复，频率相同，房主和乘客都核对近光让车，四人抵达郊区。玩法测试关闭渲染和声音，尚未验证四部电脑或蒲公英网络。

在 UE 工程目录复测时使用以下命令。

```sh
python3 Tools/build.py --benchmark --frames 48 --only Drive Exit Bore Layby Passenger Spray Brush DoubleBeam CounterSteer Hotline RoadRun
python3 Tests/crew.py --convoy --lag
```

### 上一轮样片

挡风玻璃、方向盘和雨刷共用车身坐标。驾驶舱按收音机频率、时钟和车速实时绘制仪表。路边混凝土和柏油来自 Poly Haven 的扫描。车头灯缩窄远光锥，调低过曝的白斑，保留反光钉和雾中的轮廓。修改了 glTF 材质在实例化网格上的编译设置。运行时如果材质退回默认棋盘格，截图检查会失败。

在 Linux Renoir 核显上用 Vulkan 测试，1600 × 900，原生 100%，阴影最高档，启用 Lumen 和体积雾，暗角为零。每个机位 64 帧，复测参数为 `--highest --only Drive Exit Bore Layby Passenger --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [高架桥](Review/road-Drive.webp) | 32.66% | 5.00 | 4.95 | 201.60 | 200.27 | 1639.91 | 2290.38 |
| [收音机与路牌](Review/road-Exit.webp) | 37.37% | 5.38 | 5.32 | 187.24 | 185.86 | 1638.81 | 2282.38 |
| [隧道](Review/road-Bore.webp) | 26.37% | 4.80 | 4.76 | 209.74 | 207.91 | 1616.65 | 2161.38 |
| [熄火后步行](Review/road-Layby.webp) | 16.71% | 4.94 | 4.86 | 203.53 | 203.41 | 1639.26 | 2417.38 |
| [笑魇](Review/road-Passenger.webp) | 23.14% | 4.82 | 4.48 | 211.73 | 210.53 | 1645.39 | 2282.38 |

驾驶舱遮住了下半幅大部分地面。近黑像素包含方向盘和仪表台。五个机位亮度 250–255 占比在 0 到 0.02% 之间，材质流送未超池。截图时固定车身与实体位置，不能代表高速行驶、转向和追逐时的帧率。核显的 Vulkan 分配包含共享内存。Windows 4 GB 独显仍需真机测试。

- 从空导入目录重建后，五张游戏地图、三张光照试验地图和一次完整的五关连续换关通过。手电上车时收起，下车恢复原先的装备和灯光状态。
- 在游戏进程内按坐标检查了 565 段路面、3369 段护栏、279 段隧道衬砌、三个路牌和三个洞口。三个频率各自从点火开到熄火，下车后每条通路采样到 9846 个可站位置。检查了电话的视线、尾门封闭、错误电话拒绝交互和实际按键接听。
- 独立 C++ 测试按 5、30、60、144 Hz 行驶三条路线。从点火到熄火共 555.1 到 600.4 秒。程序按巡航速度选车道，在水前制动，不包含下车步行时间。额外验证了擦身避让、远光引敌、停驶追车、玻璃挂水、雨刷、错过出口和检查点。这些时间不代表玩家通关用时。

## Level 9 郊区

### 午夜门廊 · 2027 年 1 月 1 日

站在二楼，窗框两侧各有一盏路灯。哪边先黑，哪边就有信号。下楼时有两种声音要听。头顶扑翅越来越急，可以关灯，或者蹲下等它掠过去。门铃能把飞蛾引开，也会把猎犬招到门口。按过铃就得离开，等最后一声过去再录。

[飞蛾俯冲](Review/verge-FlyBy.webp) · [门灯亮起](Review/verge-DoorLight.webp) · [扫描出处和校验值](Scans/Verge/sources.json)

- 路面的湿度跟着车轮和排水沟走。屋顶压上旧瓦，窗框和门板按各自的方向铺木纹，玻璃保留原来的材质。街角能看见冷光照到的树梢，门灯只照亮台阶附近。保留无暗角镜头。
- 三只飞蛾有独立的振翅节奏，身体、前后翅共 15 件。领头的一只会锁定街心的手电光，习惯追着灯走。关早了，它会在原地找光。关晚了，得自己让开。每次更新加五个 16 位值传递位置、朝向和状态，命中由房主决定。
- 六扇门保持原来的开合时间，一次按键就能松手转身。测试时西侧垃圾桶挡住了猎犬拐弯，往院内挪过后重新检查了 12 段巡逻和两条绕路。按铃的测试角色也会撤到楼上。站在门口听完整段录音有被抓住的风险。

[逐机位记录](Review/verge-benchmark.csv) · [碰撞、双人、换关记录](Review/verge-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影。每个机位测 48 帧。前后对比用相同机位和设置，测试期间有其他检查在运行。另两张飞蛾图使用预设遭遇位置，未纳入六个机位的比较。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 隧道出口 | [前](Review/verge-Verge-before.webp) / [后](Review/verge-Verge-after.webp) | 5.03 → 4.36 | 207.19 → 246.86 | 205.63 → 235.88 | 1611.85 → 1765.61 | 2447.38 → 2577.38 |
| 临街门廊 | [前](Review/verge-Twin-before.webp) / [后](Review/verge-Twin-after.webp) | 5.25 → 4.34 | 201.02 → 249.3 | 196.69 → 247.49 | 1612.23 → 1768.34 | 2456.38 → 2594.38 |
| 二楼窗边 | [前](Review/verge-Attic-before.webp) / [后](Review/verge-Attic-after.webp) | 4.49 → 4.19 | 246.65 → 258.89 | 235.38 → 254.14 | 1668.25 → 1821.34 | 2464.38 → 2714.38 |
| 卧室录音机 | [前](Review/verge-TapeDeck-before.webp) / [后](Review/verge-TapeDeck-after.webp) | 4.7 → 4.85 | 239.17 → 231.8 | 227.17 → 231.31 | 1640.22 → 1802.55 | 2456.38 → 2714.38 |
| 翻板车库 | [前](Review/verge-Garage-before.webp) / [后](Review/verge-Garage-after.webp) | 4.82 → 4.75 | 238.35 → 231.54 | 241.21 → 226.42 | 1578.95 → 1772.68 | 2311.38 → 2570.38 |
| 猎犬 | [前](Review/verge-StreetHound-before.webp) / [后](Review/verge-StreetHound-after.webp) | 4.3 → 4.18 | 253.27 → 251.13 | 254.62 → 244.94 | 1630.51 → 1785.46 | 2457.38 → 2579.38 |

六个机位的帧率中位数从 4.76 降到 4.35，灰度 0–5 的像素占比中位数从 9.29% 降到 4.14%。最暗的机位仍有 21.01% 落在这个范围。当前最高画质在这块核显上不流畅。纹理池未超预算，分配器的峰值也没有涵盖桌面及驱动等其他显存开销。Windows 4 GB 独显和连续游玩时间待实测。

复查可运行 `Tests/crew.py --porch --lag` 和加上 `--alarm` 的版本。两次都由两个本机进程以 UDP 连接，模拟单向 35–55 毫秒延迟、1% 丢包。脚本设置测试站位，交互通过按键、射线和实际网络路径触发。用 `Tools/build.py --benchmark --frames 48 --only Verge Twin Attic TapeDeck Garage StreetHound FlyBy DoorLight` 重新取景。一次早期采样进程在猎犬机位启动时异常退出，完整重跑八个机位成功，仍需留意启动稳定性。

### 上一轮样片

午夜街道有三处住宅、六扇能从两侧开启的门、两组相反的断电顺序和一间可进出的翻板车库。房屋沿用 Tevy 的楼板模数与铰链，室内摆放 Poly Haven 的家具。路灯的发光材质跟随照明同步切换。改宽了二楼的窗洞，移走挡住灯头的树，把附近路灯移出两处主要光斑，降低电视在玻璃上的反光。

2026 年 12 月 28 日在 Linux Renoir 核显上用 Vulkan 测试。UE 5.7.4 编辑器游戏进程离屏，1600 × 900、原生 100%、Lumen、体积雾、最高阴影、无暗角。每个固定机位记录 64 帧。复查参数为 `--highest --only Verge Twin Attic TapeDeck Garage StreetHound --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [隧道出口](Review/street-Verge.webp) | 1.83% | 5.13 | 5.01 | 196.22 | 194.66 | 1607.40 | 2439.38 |
| [临街门廊](Review/street-Twin.webp) | 19.87% | 5.35 | 5.11 | 188.82 | 188.26 | 1607.15 | 2447.38 |
| [二楼看灯](Review/street-Attic.webp) | 15.97% | 4.68 | 4.59 | 215.19 | 213.87 | 1661.36 | 2456.38 |
| [卧室录音机](Review/street-TapeDeck.webp) | 2.60% | 5.09 | 5.05 | 197.65 | 196.18 | 1635.15 | 2447.38 |
| [车库](Review/street-Garage.webp) | 31.31% | 5.21 | 5.16 | 193.12 | 191.37 | 1573.87 | 2303.38 |
| [路灯下的猎犬](Review/street-StreetHound.webp) | 0.78% | 4.70 | 4.54 | 214.10 | 213.58 | 1627.55 | 2440.38 |

本机六个机位均未超出 3000 MiB 的贴图流送预算。分配峰值包含共享内存，不能直接换算成独显占用。尚未在 Windows 4 GB 独显上跑动、追逐或记录切关峰值。

- 六关单独启动，另测三张光照试验图。再从黄厅连续换关，带着点亮的手电抵达郊区，走到麦田入口。引擎内检查用实际交互射线和地图碰撞，测试程序会把角色移到已检查的可站位置。没有做整局真人计时。
- 逐扇门检查按一次交互后立即转头、开门净宽、关门避让和重新开启。楼梯用角色移动组件实走，从一层上到二层再下楼。两层地板相差 280 厘米。窗前同一站位能操作电视并看见两盏灯。
- 单关和连续换关分别走不同方向和警铃路线。验证错误录音会中断，开车库之前到不了压板，跳过压板不触发，踩中后才能穿过木栅栏。独立 C++ 测试覆盖两种信号方向、两种警铃状态和 5、30、60、144 Hz 共 16 种组合。
- 猎犬巡逻经过 12 个路点，其中 4 段需要绕开障碍。引擎测试覆盖背后盲区、墙体遮挡、暗处开灯、短暂对视、两次有效闪光、冲刺速度上限和失去视线后的搜索。程序检查与玩家实战体验分开记录。

## Level 10 麦田

### 田埂边的出水管 · 2027 年 1 月 1 日

谷仓的积水开始退，另一边的手轮还能转一次。拧开后，麦田南边会先响一声，再从管口冲出一股浑水。只要土浪还在找声音，跑在田里的同伴就有机会脱身。已经在脚底拱起来的土包不会转向。

[管口和水波](Review/furrow-RunoffValve.webp) · [风泵的传动装置](Review/furrow-Thresher.webp) · [逆光麦穗](Review/furrow-Awn.webp) · [照片扫描和授权](Scans/Furrow/sources.json)

- 运货的空地上剩下捆好的麦秸。车辙两侧的泥、湿亮的轮印和田垄共用一套坐标。硬路面在耕种区以外，省掉三次垄沟贴图采样。宽板、镀锌铁皮和锈蚀只出现在各自的材料上。
- 坡下的薄雾接住了斜阳。风吹动麦穗，贴近根部的秆几乎不动。土浪经过时，麦子从中心向两侧倒伏。在南岸挪开四片挡住管口的麦子，留出泥路和有碎石的浅滩。
- 低水位水槽负责排水，高侧手轮是给同伴争取时间的选择。两只手轮和槽体都能按一次交互。水流的延迟、波纹和剩余水压共用计时。状态打包进原有字段的五个空位，重复按不会让水压回满。

[逐机位数据](Review/furrow-benchmark.csv) · [重载、单关、双人和全程检查记录](Review/furrow-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每个机位采样 48 帧。七个对比机位另有三张新特写，整理岸边泥地和芦苇后重拍管口，清理装卸区后重拍谷仓门外两个机位。测试期间有其他检查在运行。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 田间路 | [前](Review/furrow-Furrow-before.webp) / [后](Review/furrow-Furrow-after.webp) | 4.57 → 3.7 | 224.62 → 293.64 | 223.51 → 295.26 | 1673.01 → 1784.35 | 2317.38 → 2577.38 |
| 风泵 | [前](Review/furrow-Mill-before.webp) / [后](Review/furrow-Mill-after.webp) | 5.17 → 4.78 | 209.94 → 222.0 | 209.27 → 215.62 | 1677.46 → 1789.39 | 2317.38 → 2585.38 |
| 工具棚 | [前](Review/furrow-PumpHouse-before.webp) / [后](Review/furrow-PumpHouse-after.webp) | 4.41 → 4.05 | 232.9 → 267.67 | 231.48 → 263.86 | 1710.47 → 1832.81 | 2453.38 → 2712.38 |
| 谷仓外 | [前](Review/furrow-Granary-before.webp) / [后](Review/furrow-Granary-after.webp) | 5.07 → 4.82 | 199.31 → 209.09 | 200.01 → 208.41 | 1708.26 → 1821.61 | 2325.38 → 2585.38 |
| 谷仓开门 | [前](Review/furrow-Opened-before.webp) / [后](Review/furrow-Opened-after.webp) | 5.05 → 4.8 | 199.31 → 211.04 | 197.63 → 209.96 | 1708.62 → 1821.96 | 2325.38 → 2593.38 |
| 放映机 | [前](Review/furrow-Silver-before.webp) / [后](Review/furrow-Silver-after.webp) | 4.22 → 4.26 | 252.4 → 246.68 | 247.43 → 244.57 | 1813.57 → 1948.99 | 2589.38 → 2721.38 |
| 土浪 | [前](Review/furrow-Soil-before.webp) / [后](Review/furrow-Soil-after.webp) | 4.11 → 3.77 | 246.71 → 279.27 | 245.69 → 278.3 | 1672.1 → 1788.42 | 2317.38 → 2577.38 |

七个机位的帧率中位数从 4.57 变为 4.26。GPU P95 中位数从 223.51 毫秒变为 244.57 毫秒。运行时纹理池未报超额，本机最高画质依然不流畅。Vulkan 分配峰值不含操作系统、桌面和部分驱动占用。无法据此推算 Windows 4 GB 独显的帧率。

可用 `Tests/crew.py --mill --lag` 检查双人放水和进入动画镇，`Tests/crew.py --soil --lag` 检查阵亡、观战和团灭重开。两项都运行两个本机 UE 进程，模拟单向 35–55 毫秒延迟及 1% 丢包，脚本安排站位。全程检查用 `Tools/build.py --check`，调整岸边和装卸区后均单独验证了 Level 10。真人通关时长与跨机器网络仍需实测。

### 上一轮样片

入口的两盏壁灯分别照着工具棚和谷仓。麦浪随风向改变，松土会跟着地下的震动隆起。谷仓的两张图使用相同机位，对照排水前后的门缝、侧灯、坡道和内部遮挡。室内的放映机有独立的供片盘与收片盘。银幕升起后，能看到下一关的微缩住宅。

2026 年 12 月 28 日，Linux Renoir 核显、Vulkan、UE 5.7.4 编辑器游戏进程离屏，1600 × 900、原生 100%、Lumen、体积雾、最高阴影、无暗角。每个固定机位记录 64 帧。复测参数为 `--highest --only Furrow Mill PumpHouse Granary Opened Silver Soil --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [麦田入口](Review/farm-Furrow.webp) | 0.00% | 4.66 | 4.55 | 219.01 | 218.02 | 1667.74 | 2317.38 |
| [风泵](Review/farm-Mill.webp) | 0.00% | 5.26 | 5.19 | 191.61 | 190.63 | 1672.39 | 2317.38 |
| [工具棚](Review/farm-PumpHouse.webp) | 0.15% | 4.47 | 4.36 | 224.99 | 223.54 | 1705.39 | 2453.38 |
| [谷仓关门](Review/farm-Granary.webp) | 0.01% | 5.08 | 5.04 | 197.98 | 196.63 | 1703.18 | 2325.38 |
| [谷仓排水后](Review/farm-Opened.webp) | 0.01% | 5.06 | 5.03 | 198.56 | 197.64 | 1703.54 | 2325.38 |
| [放映机和小镇](Review/farm-Silver.webp) | 0.03% | 4.42 | 4.34 | 227.56 | 226.29 | 1808.45 | 2581.38 |
| [松土中的追踪](Review/farm-Soil.webp) | 0.05% | 4.30 | 4.26 | 233.48 | 232.02 | 1667.03 | 2309.38 |

本机七个机位均未超出 3000 MiB 纹理流送预算。Vulkan 分配值含共享内存。还需用 Windows 4 GB 独显在实际跑动、追踪和换关时复测帧率和显存。

- 七关分别启动，另测三张光照试验图。在同一游戏进程从黄厅一路切换到麦田，确认玩家在郊区关掉手电后，换关时仍拿着已关闭的手电。自动测试用角色胶囊检查落脚点，将角色移动到已验证的站位后再用视线操作。未做真人通关计时。
- 引擎内两次检查工具棚和谷仓。入口关闭时两处均无法进入。工具棚开启后能取传动带，尚不能进谷仓。排水后才可走上谷仓坡道。检查按键后立即移开视线、门口防夹、胶片干燥、三台录音机和升幕后的出口。
- 独立 C++ 检查覆盖 5、30、60、144 Hz 下的 96 组风向、水槽和声轨组合、12 组地下追踪和 4 组丢失振动后的回落。重新布置了门边灯具，修正谷仓右门初始角度和放映机底座悬空。

## Level 94 动画镇

### 只剩一颗闪光泡 · 2027 年 1 月 1 日

夜里从卧室看出去，木偶已经拐上了坡。等它走到门外，守在三脚架旁的同伴按下快门。木偶停在刚迈出的一步上，街头安静了四秒。闪光泡熄灭以后，它会接着找人。

[闪光泡](Review/toytown-Bulb.webp) · [卧室](Review/toytown-Cottage.webp) · [集市](Review/toytown-MarketStalls.webp) · [扫描照片来源](Scans/Toytown/sources.json)

- 街面、草坡和摊位前的湿地按照路面磨损逐渐过渡。城墙砖、屋顶石板、墙纸和木地板使用各自的纹理比例。新增 36 件陈设和 3,052 株草。琴房书架移出了琴身。两间屋子各有局部光源，夜里在街上能辨认门窗和坡顶。
- 拍过城楼的相机每晚有一颗闪光泡。木偶离相机超过 14.2 米或躲在关着的门后，按快门会保留灯泡。照到才定格 4.2 秒，暂停脚步，保留追逐目标和最后看见人的位置。绕开木偶也能直接过关。定格余时和灯泡状态使用原有同步字段的四个空位。

[逐机位数据](Review/toytown-benchmark.csv) · [重载、单关、双人和全程检查记录](Review/toytown-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每个机位采样 48 帧。八组同机位对照，另有三张特写。采样期间另有自动检查运行，两轮负载有差异。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 喷泉 | [前](Review/toytown-Green-before.webp) / [后](Review/toytown-Green-after.webp) | 3.88 → 3.71 | 273.65 → 277.85 | 272.96 → 273.43 | 1666.97 → 1773.44 | 2346.38 → 2355.38 |
| 琴房 | [前](Review/toytown-Pianola-before.webp) / [后](Review/toytown-Pianola-after.webp) | 4.42 → 4.42 | 234.32 → 236.6 | 232.67 → 232.73 | 1770.33 → 1937.55 | 2466.38 → 2604.38 |
| 水塔 | [前](Review/toytown-Belfry-before.webp) / [后](Review/toytown-Belfry-after.webp) | 4.48 → 4.36 | 242.1 → 240.39 | 236.88 → 235.19 | 1734.65 → 1841.17 | 2473.38 → 2483.38 |
| 夜幕 | [前](Review/toytown-Dusk-before.webp) / [后](Review/toytown-Dusk-after.webp) | 4.62 → 4.33 | 218.8 → 236.54 | 217.94 → 235.29 | 1734.65 → 1866.18 | 2473.38 → 2483.38 |
| 游乐场 | [前](Review/toytown-Fair-before.webp) / [后](Review/toytown-Fair-after.webp) | 5.54 → 5.37 | 182.0 → 192.33 | 181.25 → 191.34 | 1691.01 → 1850.66 | 2353.38 → 2475.38 |
| 王座 | [前](Review/toytown-Throne-before.webp) / [后](Review/toytown-Throne-after.webp) | 5.0 → 4.74 | 203.47 → 234.16 | 201.68 → 229.01 | 1712.24 → 1872.45 | 2464.38 → 2587.38 |
| 木偶 | [前](Review/toytown-Wooden-before.webp) / [后](Review/toytown-Wooden-after.webp) | 4.11 → 3.85 | 244.3 → 276.77 | 243.2 → 271.2 | 1731.81 → 1834.77 | 2473.38 → 2483.38 |
| 机械犬 | [前](Review/toytown-Sentinel-before.webp) / [后](Review/toytown-Sentinel-after.webp) | 4.97 → 4.79 | 202.66 → 214.93 | 201.72 → 213.42 | 1694.25 → 1793.61 | 2368.38 → 2362.38 |

八个机位的帧率中位数从 4.55 变为 4.39。GPU P95 中位数从 225.31 毫秒变为 233.96 毫秒。纹理池未报超额。核显实测仍然不流畅。Vulkan 分配峰值包含共享内存，无法据此判断 4 GB 独显的表现。

双人检查用本机两份 UE 进程，模拟双方各 35–55 毫秒发包延迟和 1% 丢包，核对进屋、快门、定格、木偶视线、引钟、升幕和进入剧场。自动测试会把角色放到交互位置，未测异地网络或真人通关时间。

### 上一轮样片

街口能同时看到小镇、坡顶的镜子和浮城。取景架后面的两张图使用同一机位。入夜后水塔的灯仍是暖色，城门和路边各有独立光源。日夜两张 HDR 之间的过渡和音乐淡出共用同一个时钟。山坡由草皮、苔藓、石板与岩地扫描材质混合，脚下的路面直接按世界位置取样。旋转木马和摩天轮上有八种漆色原本只取贴图上的一个点。重新展开纹理坐标后，漆面共用 Metal Plate 02 的颜色、粗糙度、法线和遮蔽贴图。漆层与黄铜的基础金属度分别为 0.09 和 0.64，裸露的金属为 0.81。

2026 年 12 月 28 日，Linux Renoir 核显、Vulkan、UE 5.7.4 编辑器游戏进程离屏，1600 × 900、原生 100%、Lumen、体积雾、最高阴影、无暗角。每个固定机位记录 64 帧。复测参数为 `--highest --only Green Pianola Belfry Dusk Fair Throne Wooden Sentinel --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [小镇街口](Review/town-Green.webp) | 0.06% | 3.97 | 3.33 | 254.95 | 251.95 | 1661.90 | 2337.38 |
| [琴房](Review/town-Pianola.webp) | 0.00% | 4.58 | 4.44 | 222.14 | 220.00 | 1765.21 | 2465.38 |
| [拍摄后](Review/town-Belfry.webp) | 0.35% | 4.60 | 4.18 | 221.26 | 218.17 | 1729.58 | 2472.38 |
| [夜里同一机位](Review/town-Dusk.webp) | 7.17% | 4.60 | 4.52 | 219.46 | 217.35 | 1729.56 | 2472.38 |
| [浮城游乐场](Review/town-Fair.webp) | 0.21% | 5.42 | 5.23 | 187.99 | 185.17 | 1685.92 | 2344.38 |
| [王座和幕布](Review/town-Throne.webp) | 1.12% | 4.86 | 4.76 | 208.62 | 206.09 | 1707.43 | 2455.38 |
| [夜间木偶](Review/town-Wooden.webp) | 12.11% | 4.08 | 3.57 | 248.84 | 246.41 | 1726.72 | 2464.38 |
| [机械犬](Review/town-Sentinel.webp) | 0.13% | 4.86 | 4.70 | 208.95 | 206.08 | 1688.92 | 2359.38 |

[同机位漆面对照](Review/town-paint.webp)左侧为原材质，右侧为重铺纹理后的材质。上排看木马的黄铜边和吊杆，下排看座舱的侧板。引擎测试检查了转盘上六个漆面材质槽，确认转盘在 2.1 秒内旋转 44.1 度，拉下刹车后保持当前位置。

本机八个固定机位都在 3000 MiB 的纹理流送预算内。Vulkan 分配峰值含共享内存。Windows 4 GB 独显的整段帧率、换关峰值、多人模式和熟练玩家通关时间未测。

- 单独检查八关和三张光照试验图，另在同一 UE 游戏进程从黄厅切换至动画镇。关掉的手电跨越麦田保留到动画镇。交互测试会把角色放在可达的操作位置，按下交互键后立即移开视线。屋顶和玻璃桥的两段路使用角色移动组件连续走完。
- 两次实测夜间木偶的正面与背面视野、隔墙丢失目标、最后位置搜寻和返回巡逻。检查躯干、下颌、双臂与双腿是否随角色主体移动。另测钟声中断机械犬追击、街口和桥头重试、幕布升起前后舞台可达性。
- 独立检查在 5、30、60 和 144 Hz 覆盖 48 组日夜、底片方向、反光镜角度、机械犬警戒和视线组合。动态曝光在实际跑动时是否自然，还需在目标机器上复测。

## Level 74 舞台惊魂

观众入座后才换上三种衣料和面罩。仅凭场景依赖打包时，这四种材质会被漏掉。现在打包和游戏读取同一份[材质清单](Source/DeadAir/TheatreWardrobe.h)。复测时逐个检查观众的服装和面罩，再与 [UE 输出的资源清单](Review/distribution-check.txt)核对。

### 混进观众席 · 2027 年 1 月 1 日

左廊的开场开关落下，池座两侧的细脚灯跟着掌声变亮。熄灯蹲在灯旁，看着演员谢幕，可以等替身从走道上经过。同伴能趁这段时间去锁追光。如果替身目睹你躲进人群，它还会走到原来的位置，贴近就会识破。

[细脚灯](Review/footlights-GhostLight.webp) · [观众席](Review/footlights-DressCircle.webp) · [衣帽寄存](Review/footlights-SideGallery.webp) · [扫描素材和授权](Scans/Footlights/sources.json)

- 二十排座椅、八扇侧门、两道楼梯以及升降台维持原来的尺寸。观众撤掉气罐、软管、腰包与滤芯，换成深红、烟褐、蓝黑三种面料。保留衣褶和眼部的原模型纹理。72 名观众仍然只用三个鼓掌时钟，三名演员各自鞠躬。
- 木饰板绕着门洞走，拼花木地板在走道磨得更亮，绒面幕布跟着布景和台车移动。台下旧砖沿用动画镇的墙砖扫描。两侧过道分别摆放行李、衣架和听戏用的收音机。初拍时灯泡把自己投成大圆斑，修正后灯架和行人照常投影。台口竖板和地板各自投射纹理。
- 掌声与灯光共用舞台时钟。潜伏只影响替身的视线，无法抹掉追击记忆。服务端分开核对每个活人的位置、朝向、速度、灯光和蹲姿，只向当事人发送反馈。单人和多人都能直接通过，潜伏属于可选战术。

[逐机位数据](Review/footlights-benchmark.csv) · [场景、交互、联机和全流程检查记录](Review/footlights-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每机位 48 帧。八组同机位复拍和三张补充视角。采样期间有其他自动检查运行，两轮负载有差异。全程串关检查在最后一次降低四盏顶灯亮度前启动，单关和双人检查在调光后重跑。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 池座 | [前](Review/footlights-Stalls-before.webp) / [后](Review/footlights-Stalls-after.webp) | 3.7 → 3.26 | 273.86 → 330.3 | 273.71 → 324.11 | 1680.71 → 1852.93 | 2570.45 → 2722.45 |
| 左廊 | [前](Review/footlights-Aisle-before.webp) / [后](Review/footlights-Aisle-after.webp) | 4.72 → 4.3 | 213.39 → 242.02 | 212.21 → 239.73 | 1628.89 → 1923.97 | 2433.45 → 2690.45 |
| 鞠躬 | [前](Review/footlights-Bow-before.webp) / [后](Review/footlights-Bow-after.webp) | 4.0 → 3.65 | 251.96 → 310.44 | 251.01 → 305.93 | 1687.64 → 1885.56 | 2561.45 → 2689.45 |
| 换景车 | [前](Review/footlights-Flies-before.webp) / [后](Review/footlights-Flies-after.webp) | 3.99 → 3.78 | 252.35 → 270.45 | 251.14 → 269.02 | 1693.83 → 1906.13 | 2553.45 → 2705.45 |
| 台下 | [前](Review/footlights-Understage-before.webp) / [后](Review/footlights-Understage-after.webp) | 4.6 → 4.36 | 218.79 → 233.64 | 217.92 → 231.9 | 1690.32 → 1899.06 | 2561.45 → 2690.45 |
| 电话 | [前](Review/footlights-Landing-before.webp) / [后](Review/footlights-Landing-after.webp) | 4.58 → 4.5 | 220.14 → 224.97 | 218.7 → 224.27 | 1668.89 → 1877.25 | 2561.45 → 2690.45 |
| 替身 | [前](Review/footlights-Mask-before.webp) / [后](Review/footlights-Mask-after.webp) | 3.97 → 3.6 | 253.35 → 280.15 | 252.01 → 278.94 | 1705.43 → 1973.91 | 2450.45 → 2834.45 |
| 观众 | [前](Review/footlights-Applause-before.webp) / [后](Review/footlights-Applause-after.webp) | 3.78 → 3.44 | 268.16 → 294.25 | 266.51 → 292.47 | 1655.15 → 1831.57 | 2442.45 → 2730.45 |

八个机位的帧率中位数从 4.00 变为 3.71。GPU P95 中位数从 251.07 毫秒变为 273.98 毫秒。纹理池未报超额。核显仍然不流畅。Vulkan 分配峰值包含共享内存，4 GB 独显需要在 Windows 实机测量。

两个 UE 进程通过本机 UDP 收发，双方各模拟 35–55 毫秒发包延迟和 1% 丢包。客机锁住追光后立即转身，按蹲键混进观众席，再起身给换景车让路，乘舞台升降台进入旅馆。自动操作会预置站位，未计入真人探索时间，未验证外部网络。

### 上一轮样片

舞台上方的灯架、幕布、座椅和旅馆的护墙、地毯与天花板来自 Tevy。舞台用 Old Planks 02 的颜色、粗糙度、法线与遮蔽，木纹按世界位置对齐，基础粗糙度范围为 0.38–0.64，法线强度为 0.59。演员身后只用低处的暖光擦亮布褶，留出轮廓。观众席四盏灯从开场前的 3180 lm 降到 730 lm，散场后降到 140 lm。追光从扫台的 355 lm 提至定住时的 553 lm。工作灯亮起后为 3550 lm，台板能否下降取决于灯与台板之间的实际遮挡。

2026 年 12 月 28 日，Linux Renoir 核显、Vulkan、UE 5.7.4 编辑器游戏进程离屏，1600 × 900、原生 100%、Lumen、体积雾、最高阴影、无暗角。每个固定机位记录 64 帧。复测参数为 `--highest --only Stalls Aisle Bow Flies Understage Landing Mask Applause --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [观众席](Review/stage-Stalls.webp) | 21.57% | 4.05 | 3.95 | 250.99 | 250.00 | 1642.26 | 2441.45 |
| [侧廊](Review/stage-Aisle.webp) | 0.45% | 4.81 | 4.70 | 212.24 | 210.48 | 1581.31 | 2297.45 |
| [谢幕](Review/stage-Bow.webp) | 3.01% | 4.23 | 4.19 | 237.84 | 236.39 | 1648.12 | 2433.45 |
| [换景车与工作灯](Review/stage-Flies.webp) | 3.94% | 4.23 | 4.18 | 237.56 | 236.04 | 1655.13 | 2417.45 |
| [台下](Review/stage-Understage.webp) | 8.15% | 4.62 | 4.54 | 217.59 | 216.48 | 1651.50 | 2425.45 |
| [旅馆过道](Review/stage-Landing.webp) | 0.22% | 4.68 | 4.65 | 214.96 | 213.35 | 1629.81 | 2425.45 |
| [替身](Review/stage-Mask.webp) | 21.69% | 4.24 | 4.16 | 236.98 | 235.96 | 1656.03 | 2442.45 |
| [鼓掌的观众](Review/stage-Applause.webp) | 11.52% | 4.32 | 3.87 | 235.20 | 234.00 | 1616.27 | 2434.45 |


[谢幕同机位对照](Review/stage-backdrop.webp)左边为调整前的截图，画框中留着厂商的尺寸样纸。右边撤掉画框，改由灯光扫过幕布。两张图都来自游戏摄像机，使用相同曝光设置。

[观众席补光对照](Review/stage-bounce.webp)左边是原先的顶棚，右边给横梁与座椅补了五处漫反射光。补光不产生镜面高光和雾中光束。灰度 0 至 5 的像素在画面上方五分之一中由 67.00% 降到 37.33%，全画面由 31.40% 降到 21.57%。该机位前后各测 64 帧，平均帧率从 4.10 变为 4.05 FPS。

本机八个机位均未超出配置的 3000 MiB 纹理流送预算。纹理、Vulkan 分配峰值与整机独显占用的统计范围各不相同。此处包含共享内存，尚未测量 Windows 4 GB 独显上的跑动、切关和多人表现。

- 在 UE 游戏进程中逐关检查九关和三张试验图，再用单个进程从黄厅连续切换到剧场，检查旅馆电话的交互。自动检查会将玩家放到交互位置，单独走两边的台阶并乘升降台下降 3.5 米。玩家按键后立刻转头，追光仍锁在按下时的位置。尚未记录真人通关用时。
- 20 排共 400 张座椅。72 名观众共享三组鼓掌动作，三名演员独立谢幕。测试时逐个读取头部骨骼高度，正常两人均为 273.6 厘米，慢半拍的一人为 302.1 厘米。替身单独追踪，巡逻检查走过 11 段路，绕过两处障碍。
- 分别在有掌声和静场时用同一位置的跑动验证听觉。替身仍可通过正面视线发现玩家。另以 5、30、60、144 Hz 组合三种演员位置与零到两次误判，覆盖 36 组掌声、追光、换景车阻挡和升降台用例。

## Level 5 恐怖旅馆

### 布草房的水箱 · 2027 年 1 月 1 日

错过直达梯会在半层停下。把布草房的阀轮拧开，能看见对面栈道上涌出一股冷雾。一个人可以沿布草斜槽滑到楼下，赶在水箱见底前过去。两个人可以分乘电梯，等同伴到达锅炉旁再放水。

[布草房阀轮](Review/porter-Rinse.webp) · [栈道](Review/porter-ColdWater.webp) · [雾中的巢蛾](Review/porter-InSpray.webp) · [寄存台](Review/porter-CheckIn.webp) · [素材与授权](Scans/Porter/sources.json)

- 旅馆增设了木墙裙、石材镶边、门边压条和走道地毯。墙布按导入后的实际尺寸生成多级纹理。锅炉房用氧化钢、砖和潮湿水泥。核对 27 种表面、29 件新增物件、10 盏灯与三个喷口，客房、电梯和检修阀仍然可以使用。
- 观察了[旅馆实机流程](https://smart-thomas.com/entry/2023/07/11/095522)和[锅炉房路线说明](https://www.escape-backrooms.wiki/maps/escape-the-backrooms-moth-maze-map)中灯光、噪声与追逐的关系。这里把电梯的错层、斜槽和一次性冷雾连成一条可选路线，原有的引蛾、排风和绕行依旧可用。
- 三处喷口按场景深度截断雾体，蒸汽从阀门一侧切到另一侧。视线穿过雾层超过 1.02 米才算挡住。冲刺、亮灯、贴身或刚惊动巢蛾时仍有危险。雾不会清空它的追逐记忆。水箱剩余时间和用尽状态由房主同步。

[逐机位数据](Review/porter-benchmark.csv) · [场景、交互、联机和全流程检查记录](Review/porter-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每机位 48 帧。十组同机位复拍和四张补充视角。采样期间另有自动检查，负载不完全相同。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 门厅 | [前](Review/porter-Foyer-before.webp) / [后](Review/porter-Foyer-after.webp) | 4.36 → 4.07 | 233.32 → 269.96 | 231.44 → 266.58 | 1665.6 → 1763.83 | 2318.38 → 2318.38 |
| 客房走廊 | [前](Review/porter-Guest-before.webp) / [后](Review/porter-Guest-after.webp) | 4.55 → 4.47 | 230.35 → 243.71 | 223.39 → 238.82 | 1688.81 → 1789.8 | 2326.38 → 2326.38 |
| 套房 | [前](Review/porter-Suite-before.webp) / [后](Review/porter-Suite-after.webp) | 4.8 → 4.55 | 210.34 → 236.6 | 209.68 → 238.66 | 1672.14 → 1769.68 | 2334.38 → 2326.38 |
| 贝弗利厅 | [前](Review/porter-Beverly-before.webp) / [后](Review/porter-Beverly-after.webp) | 4.38 → 4.22 | 232.19 → 251.88 | 230.8 → 248.81 | 1664.26 → 1750.22 | 2318.38 → 2318.38 |
| 电梯 | [前](Review/porter-Lift-before.webp) / [后](Review/porter-Lift-after.webp) | 4.77 → 4.43 | 211.19 → 240.93 | 210.01 → 233.85 | 1604.74 → 1712.9 | 2190.38 → 2319.38 |
| 洗衣房 | [前](Review/porter-Linen-before.webp) / [后](Review/porter-Linen-after.webp) | 5.11 → 4.93 | 197.16 → 211.22 | 195.79 → 208.89 | 1619.6 → 1709.65 | 2314.38 → 2330.38 |
| 锅炉间 | [前](Review/porter-Furnace-before.webp) / [后](Review/porter-Furnace-after.webp) | 4.72 → 4.66 | 222.42 → 221.08 | 221.97 → 220.02 | 1644.92 → 1692.35 | 2318.38 → 2318.38 |
| 消防梯 | [前](Review/porter-Stairwell-before.webp) / [后](Review/porter-Stairwell-after.webp) | 5.01 → 4.84 | 200.58 → 217.33 | 199.61 → 212.13 | 1632.0 → 1704.36 | 2293.38 → 2293.38 |
| 飞蛾 | [前](Review/porter-Scout-before.webp) / [后](Review/porter-Scout-after.webp) | 4.51 → 4.35 | 224.86 → 244.69 | 223.75 → 241.32 | 1680.46 → 1771.77 | 2318.38 → 2462.38 |
| 巢蛾 | [前](Review/porter-Nest-before.webp) / [后](Review/porter-Nest-after.webp) | 4.89 → 4.68 | 208.15 → 220.97 | 208.06 → 220.34 | 1689.87 → 1793.48 | 2309.38 → 2437.38 |

十个机位的帧率中位数从 4.74 变为 4.51。GPU P95 中位数从 215.99 毫秒变为 236.25 毫秒。纹理池未报超额。核显仍然不流畅。Vulkan 分配峰值包含共享内存，4 GB 独显需要在 Windows 实机测量。

两个 UE 进程通过本机 UDP 收发，双方各模拟 35–55 毫秒发包延迟和 1% 丢包。第一轮，客机在半层开阀，房主在雾里实际向前走过两米，再交接排风。第二轮，两人同乘，房主接触蒸汽死亡，客机独自沿消防梯进入 Level 54。自动操作会预置站位，未计入真人探索时间，未验证外部网络。

### 上一轮样片

前台和贝弗利厅用六米高的石柱、格栅吊顶、拱窗与拼花地面，客房走廊降为 3.48 米。客房红墙纸的粗糙度为 0.77–0.89，法线混合为 0.48。房内地毯为 0.81–0.92 和 0.58。吊灯为 3250 lm，旁边的台灯为 2120 lm。引开雄蛾要改变现场光源，也可以用手电照亮灯罩。两只飞蛾共用原件。每只保留 62,521 个躯干三角面和四片各 3,456 个三角面的翅膀，前后翅错相转动。

2026 年 12 月 28 日，Linux AMD Renoir 核显，UE 5.7.4 编辑器游戏进程，Vulkan 离屏，1600 × 900，原生 100%，Lumen 全局光照和反射，体积雾，最高阴影，暗角关闭。每机位预热后记录 64 帧。复测参数为 `--highest --only Foyer Guest Suite Beverly Lift Linen Furnace Stairwell Scout Nest --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [前台](Review/hotel-Foyer.webp) | 2.47% | 4.50 | 4.43 | 224.73 | 223.68 | 1604.87 | 2182.38 |
| [客房走廊](Review/hotel-Guest.webp) | 0.02% | 4.79 | 4.60 | 213.00 | 211.62 | 1628.47 | 2190.38 |
| [调律师的房间](Review/hotel-Suite.webp) | 4.19% | 4.90 | 4.56 | 207.22 | 206.07 | 1630.99 | 2198.38 |
| [贝弗利厅](Review/hotel-Beverly.webp) | 3.07% | 4.45 | 4.36 | 228.61 | 227.17 | 1616.62 | 2190.38 |
| [电梯](Review/hotel-Lift.webp) | 3.74% | 4.81 | 4.74 | 210.23 | 208.86 | 1557.29 | 2190.38 |
| [布草间](Review/hotel-Linen.webp) | 11.79% | 5.10 | 4.71 | 198.77 | 197.53 | 1580.52 | 2190.38 |
| [锅炉房](Review/hotel-Furnace.webp) | 12.08% | 4.77 | 4.48 | 215.26 | 211.79 | 1605.84 | 2182.38 |
| [消防梯](Review/hotel-Stairwell.webp) | 3.37% | 4.95 | 4.83 | 206.25 | 205.27 | 1592.92 | 2157.38 |
| [牌桌上的雄蛾](Review/hotel-Scout.webp) | 9.13% | 4.67 | 4.55 | 217.59 | 216.36 | 1632.79 | 2190.38 |
| [守巢的雌蛾](Review/hotel-Nest.webp) | 3.64% | 4.92 | 4.83 | 204.61 | 203.52 | 1649.38 | 2309.38 |

[调律师客房同机位对比](Review/hotel-Suite-pair.webp)左图床边漏出场景外的空白。右图封住客房两头，接好踢脚线，床头相框使用桌上相片的海岸图。两张图的曝光和机位相同。

[锅炉房同机位对比](Review/hotel-Furnace-pair.webp)把穿过通道的管线移到侧墙，在设备边补了成组的吊灯和反射光。灰度 0–5 的全画面占比由 30.71% 变为 12.08%。蒸汽、排气声与灼伤共用一套时序。

[消防梯同机位对比](Review/hotel-Stairwell-pair.webp)侧灯沿着踏步投光，护栏下方的补光不产生镜面反射。近黑面积由 18.50% 变为 3.37%。轿厢内的顶板、按钮和灯跟着站立面一起下行。

十个固定机位平均帧率范围为 4.45–5.10 FPS，核显未达到流畅运行要求。纹理分配峰值为 1649.38 MiB，采样期间流送纹理未超出 3000 MiB 的池预算。Vulkan 分配包含共享内存，和纹理统计存在重叠。Windows 4 GB 独显的实际显存驻留、移动和多人帧率均未测。

- 5、30、60、144 Hz 下组合三位住客、两种电梯顺序、两部实际乘坐的轿厢和两种引蛾方法，共 96 组。另查关门途中退出、重复按键、灯光诱饵失效、泄压、搜索与回巢。
- UE 逐图检查十关和三张试验图，再从黄厅连续换关至旅馆。交互点通过角色碰撞体检测和视线检测选取，按交互后立即转开。单关乘直达梯下降 6.2 米。连续换关走误停路线，轿厢下降 3 米，沿斜槽再下 3.2 米。两条路线都用角色移动组件走上消防梯。其余交互点之间由脚本放置角色，未测真人通关时长。
- 单关检查中，锅炉挡住视线后，雌蛾飞至最后看到玩家的位置，搜索 4.2 秒再回巢。触碰后玩家从下层重试，飞蛾留在原处。随后测诱饵，直线距离 22.35 米，实际飞行 25.37 米，到距灯 37.5 厘米处结束检查。逐步验证速度上限和通道碰撞。

## Level 54 螺旋楼梯间

### 抬头看水位 · 2027 年 1 月 1 日

从吊桥能看见鲑鱼在空中迎着潮水缓缓转身。鱼背升到高处的那一刻，系锚的绳子绷紧，旁边泛起蓝光。松手的时机决定了锚会带走排水塞，还是只发出一声巨响。

[井里的空游鱼](Review/ballast-SkyFish.webp) · [绳盘](Review/ballast-Cleat.webp) · [水井下游](Review/ballast-HeadWater.webp) · [扫描表面](Scans/Ballast/sources.json) · [鲑鱼模型](Scans/Shoal/sources.json)

- [Level 54 档案](https://backrooms-wiki.wikidot.com/level-54)和[中文译文](https://backrooms-wiki-cn.wikidot.com/level-54)中的浅蓝霉墙、旧楼梯和空游鱼是这次的依据。[参考游戏的楼梯章节](https://steamcommunity.com/sharedfiles/filedetails/?id=3546940540)主要借鉴了从高处观察落点的节奏。这里的潮水、闸门与锚绳联动是《失频》的玩法。
- 按实物尺度铺设蓝漆板和风化木，井壁的湿痕往下加深。磨损、法线和粗糙度分开采样。拆下六张平面反光片，调低栏杆斑驳程度。旁通改成能转动的绿阀轮，绞车的配重保留。底层墙砖和防滑地面提前引入病区的色调。
- 三条鱼共用 Mint 的大西洋鲑鱼模型，保留每条 18,994 个三角面和原始三张纹理。尾鳍的弯曲从鳃边传到鱼尾。鲑鱼不参与碰撞。房主判定放锚时机，客户端用同步时钟在两帧之间更新游姿。绳盘与绞车之间的九段缆绳随潮涨落，放锚后随绳盘收走。蓝光只在桥落稳、水位还能下降且没有人工接管时出现。

[逐机位数据](Review/ballast-benchmark.csv) · [场景、交互、联机和全流程检查记录](Review/ballast-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每机位 48 帧。八组同机位复拍和三张补充视角。采样期间另有自动检查，负载不完全相同。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 下楼 | [前](Review/ballast-Descent-before.webp) / [后](Review/ballast-Descent-after.webp) | 4.51 → 4.2 | 224.45 → 257.16 | 222.71 → 257.13 | 1659.15 → 1728.63 | 2317.38 → 2317.38 |
| 海窗 | [前](Review/ballast-Seaward-before.webp) / [后](Review/ballast-Seaward-after.webp) | 4.72 → 4.81 | 215.94 → 216.48 | 215.1 → 214.46 | 1675.87 → 1784.45 | 2429.38 → 2557.38 |
| 绞车 | [前](Review/ballast-Hoist-before.webp) / [后](Review/ballast-Hoist-after.webp) | 4.73 → 4.68 | 215.03 → 229.19 | 212.97 → 225.48 | 1676.75 → 1797.29 | 2309.38 → 2437.38 |
| 吊桥 | [前](Review/ballast-Trestle-before.webp) / [后](Review/ballast-Trestle-after.webp) | 4.66 → 4.45 | 216.67 → 233.79 | 215.06 → 229.36 | 1705.96 → 1810.56 | 2446.38 → 2582.38 |
| 泵房 | [前](Review/ballast-Bilge-before.webp) / [后](Review/ballast-Bilge-after.webp) | 4.59 → 4.52 | 223.18 → 237.6 | 221.69 → 232.76 | 1716.77 → 1825.69 | 2437.38 → 2565.38 |
| 急诊 | [前](Review/ballast-Infirmary-before.webp) / [后](Review/ballast-Infirmary-after.webp) | 4.6 → 4.63 | 220.53 → 230.54 | 218.66 → 222.71 | 1717.11 → 1782.73 | 2309.38 → 2437.38 |
| 坡道 | [前](Review/ballast-Sounding-before.webp) / [后](Review/ballast-Sounding-after.webp) | 4.64 → 4.56 | 216.72 → 233.43 | 215.42 → 230.6 | 1696.05 → 1786.64 | 2437.38 → 2565.38 |
| 井口 | [前](Review/ballast-Below-before.webp) / [后](Review/ballast-Below-after.webp) | 4.29 → 4.16 | 235.56 → 252.61 | 234.03 → 247.86 | 1736.99 → 1834.8 | 2461.38 → 2590.38 |

八个机位的帧率中位数从 4.62 变为 4.54。GPU P95 中位数从 217.04 毫秒变为 229.98 毫秒。纹理池未报超额。核显仍然不流畅。Vulkan 分配峰值包含共享内存，4 GB 独显需要在 Windows 实机测量。

两个 UE 进程通过本机 UDP 收发，双方各模拟 35–55 毫秒发包延迟和 1% 丢包。两人协作制动。第一轮由客机在浪头放锚，第二轮在低潮落锚，再分头操作旁通和水泵。两人都要看见同一水位、闸门开启，并进入 Level 109。自动操作会预置站位，未计入真人探索时间，未验证外部网络。

### 上一轮样片

木梯、风灯、系缆绳、吊桥、推床等采用 13 件 Tevy 的 CC0 模型，来源与文件校验值见 [Tide 清单](Scans/Tide/sources.json)。踏板保留橡木梯原件的几何细节，表面用 Poly Haven 的旧木板扫描。粗糙度范围为梯面 0.34–0.63、平台 0.33–0.65、旧木漆 0.47–0.65、剥落墙面 0.76–0.91。海窗和室内环境照明共用 Secluded Beach 全景。雾、曝光与镜头采用 Works 预设。光线从窗缝、灯笼和井中蓝球进入，平台反光不额外产生镜面高光。

2026 年 12 月 28 日，Linux AMD Renoir 核显，UE 5.7.4 编辑器游戏进程，Vulkan 离屏，1600 × 900，原生 100%，Lumen 全局光照与反射、体积雾、最高阴影，镜头暗角和动态模糊关闭。每机位预热后记录 64 帧。复测参数为 `--highest --only Descent Seaward Hoist Trestle Bilge Infirmary Sounding Below --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [上层木梯](Review/tide-Descent.webp) | 0.44% | 4.56 | 4.46 | 222.60 | 221.33 | 1613.49 | 2189.38 |
| [海窗](Review/tide-Seaward.webp) | 1.03% | 4.86 | 4.78 | 207.48 | 205.81 | 1625.84 | 2293.38 |
| [绞车](Review/tide-Hoist.webp) | 3.08% | 4.78 | 4.38 | 210.69 | 210.22 | 1628.22 | 2181.38 |
| [吊桥](Review/tide-Trestle.webp) | 23.68% | 4.73 | 4.61 | 213.35 | 212.60 | 1667.93 | 2318.38 |
| [水位阀](Review/tide-Bilge.webp) | 0.11% | 4.64 | 4.58 | 217.14 | 216.42 | 1678.22 | 2429.38 |
| [急诊入口](Review/tide-Infirmary.webp) | 1.50% | 4.64 | 4.60 | 217.13 | 215.65 | 1680.37 | 2309.38 |
| [外圈楼梯猎犬](Review/tide-Sounding.webp) | 0.76% | 4.69 | 4.64 | 214.45 | 213.41 | 1657.58 | 2301.38 |
| [斜桥猎犬](Review/tide-Below.webp) | 0.05% | 4.36 | 4.28 | 231.81 | 230.21 | 1698.52 | 2325.38 |

[上层木梯同机位对照](Review/tide-Descent-pair.webp)左侧为调整前，右侧为调整后的实机帧。近黑像素占比由 51.57% 变为 0.44%。

[海窗房调整前后，构图略有变化](Review/tide-Seaward-pair.webp)左侧为调整前，右侧为调整后的实机帧。近黑像素占比由 2.86% 变为 1.03%。

[斜桥猎犬同机位对照](Review/tide-Below-pair.webp)左侧为调整前，右侧为调整后的实机帧。近黑像素占比由 44.19% 变为 0.05%。

[急诊入口同机位对照](Review/tide-Infirmary-pair.webp)中，原先推床、轮椅的部件转轴被重复应用，车轮悬空。导出前清除动画父节点的额外变换，按落地位置重新定原点。预检逐件检查模型最低点。

[吊桥同机位对照](Review/tide-Trestle-pair.webp)中，原先的装饰横梁不参与碰撞，角色能通过，镜头却会钻入木头。现在入口已让出净空。行走测试每三帧检查一次角色腰部到头顶的线段是否穿过装饰梁。入口右侧和脚下仍有较深的局部阴影，整帧近黑占比为 23.68%，没有开启镜头暗角。

外圈机位曾拍到空楼梯，原位置复拍时猎犬再次出现，尚未单独定位首次漏拍的原因。角色生成与定点拍摄后会立即更新骨骼和包围盒。截图脚本检查头骨的屏幕坐标、相机视线和模型上屏时间，外圈与斜桥均已复拍并人工核图。两处均为游戏内固定机位的摆位检查，运动中的追击另由下面的寻路测试覆盖。

八个固定机位为 4.36–4.86 FPS，核显未达到流畅要求。纹理分配峰值为 1698.52 MiB，采样期间没有流送纹理池超预算。Vulkan 分配可能包含共享内存，与纹理统计有重叠。Windows 4 GB 独显帧率、显存驻留和多人性能未测。

- 独立逻辑测试覆盖 5、30、60、144 Hz，两扇海窗、三处水位区间、是否开旁通以及排水过量后的补救，共 96 组。两阀同时开着不能通过，错过配重后可直接再试。
- UE 单关检查和连续换关检查分别走一扇海窗。按交互键后立即转开。角色移动组件在两次检查中均走过八个下行段并双向通过斜桥，全段保持着地。升降桥和防汛门关闭时阻断路线。其余机关间由脚本放置角色，未测真人通关时长。
- 初次寻路沿外圈走了 22.99 米。把斜桥两端挤占入口的栏杆端头退到转角外，再按坡度留出脚底碰撞余量，实测跨井路径 17.95 米。猎犬在 30、60、144 Hz 下从高处追到低处，每步验证速度与碰撞。另查隔层遮挡、背向视野、短时丢失、搜索后离开、两次对准头部的手电闪光和不搬动猎犬的重试。

## Level 109 霓虹医院

### 电话响在走廊另一头 · 2027 年 1 月 1 日

过了急诊入口，先听哪边在响。过去按下电话，声音落在玩家身边，字幕却说另一头响了。现在通话的两端各有一盏灯，接收端随铃声呼吸。借这十几秒能绕过肢团，或者等它进屋后从对面合上两扇门。

[去电](Review/orderly-Callback.webp) · [接听室](Review/orderly-Isolation.webp) · [床边](Review/orderly-BedRail.webp) · [扫描表面](Scans/Orderly/sources.json)

- [Level 109 档案](https://backrooms-wiki.wikidot.com/level-109)中有留观病区、药房和没有科室标记的门，里面的实体不会主动开门。[肢团](https://backrooms-wiki.wikidot.com/entity-5)在近距离伸手。保留关门隔断的规则。两端电话、推床和底片是《失频》的玩法。
- 水磨石与釉面长砖使用 4K 表面，墙漆、金属、织物、橡胶和室外地面按尺度分开。二十个开关安装在原有面板上，整块底板仍能按。药瓶、搪瓷器皿、相册和壁灯共十件，推床和门轨上不放杂物。病区、药房和坡道的局部光分开。
- 响铃用接收室坐标，门关严时不能呼叫。接起听筒会中止响铃。发起侧再按一次会尝试关闭接收室的两扇门。有队友或肢团占着门轨时暂缓，关门中途挡住会重新打开。房主判定响铃、开闭和碰撞。客户端沿用原有病区状态包。

[逐机位数据](Review/orderly-benchmark.csv) · [场景、交互、联机和全流程检查记录](Review/orderly-check.txt)

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每机位 48 帧。十一组同机位复拍和三张补充视角。采样期间另有自动检查，负载不完全相同。两间电话房的顶灯后来加上了投影，隔离门样片的肢团也落到了巡逻地面。去电、接听室两张为单独复拍，未计入前后机位的中位数。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 接诊 | [前](Review/orderly-Admit-before.webp) / [后](Review/orderly-Admit-after.webp) | 4.35 → 3.93 | 236.96 → 276.63 | 234.23 → 273.73 | 1719.8 → 1893.62 | 2458.75 → 2579.75 |
| 点滴 | [前](Review/orderly-Infusion-before.webp) / [后](Review/orderly-Infusion-after.webp) | 4.53 → 4.4 | 224.26 → 235.32 | 223.31 → 233.04 | 1759.07 → 1807.53 | 2578.75 → 2713.75 |
| 夜班 | [前](Review/orderly-NightShift-before.webp) / [后](Review/orderly-NightShift-after.webp) | 4.4 → 4.32 | 261.51 → 242.44 | 230.5 → 238.57 | 1740.92 → 1797.27 | 2587.75 → 2578.75 |
| 灯箱 | [前](Review/orderly-Lightbox-before.webp) / [后](Review/orderly-Lightbox-after.webp) | 4.85 → 4.92 | 229.16 → 213.58 | 228.97 → 210.86 | 1736.25 → 1834.93 | 2586.75 → 2714.75 |
| 药房 | [前](Review/orderly-Dispensary-before.webp) / [后](Review/orderly-Dispensary-after.webp) | 4.46 → 4.45 | 250.8 → 236.94 | 249.24 → 235.02 | 1740.63 → 1869.23 | 2595.75 → 2722.75 |
| 红线 | [前](Review/orderly-RedLine-before.webp) / [后](Review/orderly-RedLine-after.webp) | 4.38 → 4.18 | 250.26 → 249.63 | 250.08 → 251.97 | 1745.97 → 1837.44 | 2586.75 → 2713.75 |
| 坡道 | [前](Review/orderly-Ramp-before.webp) / [后](Review/orderly-Ramp-after.webp) | 4.4 → 4.26 | 251.18 → 251.76 | 249.79 → 246.16 | 1681.51 → 1761.72 | 2578.75 → 2577.75 |
| 车道 | [前](Review/orderly-MotorCourt-before.webp) / [后](Review/orderly-MotorCourt-after.webp) | 4.58 → 4.11 | 220.3 → 253.64 | 219.68 → 252.4 | 1692.24 → 1681.16 | 2442.75 → 2441.75 |
| 站台 | [前](Review/orderly-BusStop-before.webp) / [后](Review/orderly-BusStop-after.webp) | 4.8 → 4.39 | 217.82 → 258.11 | 213.92 → 249.65 | 1615.81 → 1627.01 | 2194.75 → 2193.75 |
| 门槛 | [前](Review/orderly-Threshold-before.webp) / [后](Review/orderly-Threshold-after.webp) | 4.39 → 4.07 | 243.89 → 268.17 | 241.59 → 269.21 | 1748.05 → 1835.29 | 2570.75 → 2698.75 |
| 肢团 | [前](Review/orderly-Reach-before.webp) / [后](Review/orderly-Reach-after.webp) | 4.29 → 4.13 | 261.44 → 270.57 | 258.49 → 262.89 | 1740.01 → 1844.79 | 2579.75 → 2706.75 |

十一个机位的帧率中位数从 4.40 变为 4.26。GPU P95 中位数从 234.23 毫秒变为 249.65 毫秒。纹理池未报超额。核显仍然不流畅。Vulkan 分配峰值包含共享内存，4 GB 独显需要在 Windows 实机测量。

两个 UE 进程通过本机 UDP 收发，双方各模拟 35–55 毫秒发包延迟和 1% 丢包。第一轮由客机呼叫、房主挡住门轨，房主走开后再合门。双方接着核对底片、推床和卷帘，一起进入 Level 11。第二轮单独验证肢团出手后，另一人闯进攻击范围会被击中。自动操作会预置站位，未计入真人探索时间，未验证外部网络。

### 上一轮样片

[24 组 Tevy 原件](Scans/Ward/sources.json)拆分成 32 件 UE 道具。墙上和灯箱里用了两张带授权的 X 光片，见[署名](../../CREDITS.md#ue5--level-109-霓虹医院)。四种表面采用 Poly Haven 的原始色彩、法线和粗糙度贴图，粗糙度范围为旧地胶 0.29–0.59、上墙灰泥 0.77–0.91、下墙釉砖 0.28–0.57、吸声顶板 0.77–0.90。使用 Works 预设，室内灯管和暖色壁灯分开布置。阅片灯的补光不产生镜面反射。

2026 年 12 月 28 日，Linux AMD Renoir 核显，UE 5.7.4 编辑器游戏进程，Vulkan 离屏。1600 × 900，原生 100%，Lumen 全局光照与反射、体积雾和最高阴影。暗角与动态模糊关闭。每个机位预热后采 64 帧。复测参数为 `--highest --only Admit Infusion NightShift Lightbox Dispensary RedLine Threshold Reach Ramp MotorCourt BusStop --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [留观室](Review/ward-Admit.webp) | 0.33% | 4.44 | 2.91 | 227.34 | 225.88 | 1695.06 | 2450.75 |
| [滴管与床卡](Review/ward-Infusion.webp) | 2.51% | 4.53 | 4.14 | 227.55 | 226.96 | 1741.92 | 2578.75 |
| [病区走廊](Review/ward-NightShift.webp) | 1.68% | 4.58 | 2.94 | 220.56 | 219.47 | 1690.40 | 2442.75 |
| [阅片灯](Review/ward-Lightbox.webp) | 1.05% | 5.22 | 5.15 | 192.43 | 191.56 | 1669.38 | 2443.75 |
| [化验室](Review/ward-Dispensary.webp) | 1.61% | 4.85 | 4.72 | 208.02 | 207.28 | 1698.79 | 2451.75 |
| [三角分机](Review/ward-RedLine.webp) | 2.62% | 4.68 | 4.24 | 217.38 | 216.49 | 1717.38 | 2577.75 |
| [门内肢团](Review/ward-Threshold.webp) | 3.28% | 4.62 | 4.42 | 218.53 | 218.21 | 1707.40 | 2562.75 |
| [伸手瞬间](Review/ward-Reach.webp) | 1.87% | 4.57 | 4.46 | 220.23 | 218.94 | 1692.07 | 2578.75 |
| [下行车道](Review/ward-Ramp.webp) | 3.03% | 4.77 | 4.71 | 211.72 | 210.07 | 1673.43 | 2450.75 |
| [救护车](Review/ward-MotorCourt.webp) | 14.89% | 4.59 | 4.48 | 219.31 | 218.13 | 1673.88 | 2442.75 |
| [公交站](Review/ward-BusStop.webp) | 5.90% | 4.88 | 4.83 | 206.54 | 205.07 | 1609.89 | 2185.75 |

[留观室](Review/ward-Admit-pair.webp)、[阅片灯](Review/ward-Lightbox-pair.webp)和[分机室](Review/ward-RedLine-pair.webp)左右为同机位前后两版。左侧为 960 × 540 排查图，右侧从 1600 × 900 等比缩小。仅用于检查摆设、材质与可读性。左图灯箱中心反光盖住定位标记，分机上方一组灯脱离墙面。现已换成漫射补光、可移动的实拍底片、固定手部影像和单独安装的壁灯。病房接上床头线槽、插座、监护器和器械车。

[门口](Review/ward-Threshold-pair.webp)与[伸手动作](Review/ward-Reach-pair.webp)为调姿前后的固定机位，镜头位置也有调整。最初导入时模型背对攻击方向。现在绑定朝向与斜坡转身使用同一朝向，伸到最远时实测左手食指相对前向从 −246.12 厘米改到 +246.12 厘米。触发距离 243.84 厘米。接触瞬间的手部位置、遮挡和命中由游戏进程另测。

[公交站同机位对照](Review/ward-BusStop-pair.webp)两侧均从 1600 × 900 实机截图等比缩小。原先雨水箅子连同 35.5 厘米深的井体凸出路面，改为按井体深度和缩放比例下沉，箅面距柏油不到一厘米。重新布置站前标线，避开路灯中心照在树冠上的过亮区域。

11 个机位测得 4.44–5.22 FPS。纹理分配最高 1741.92 MiB，采样时纹理池未超预算。核显没有达到流畅要求。Vulkan 分配峰值可能包括共享内存且与纹理统计重叠。固定机位未测连续奔跑、换关峰值或真人通关用时，不能替代 Windows 4 GB 独显与多人实测。

- 独立逻辑测试覆盖 384 组病床、线路、角度、横移量和刷新速率组合，另查 40 次关门遇阻、推床阻挡与 20 组攻击时序。
- UE 单关与连续换关分别测试三角和十字分机。由出生点逐步探测可走区域，经角色视线选中目标，按下交互键后立即移开视线。验证四张床卡、十组双向门、二十个门侧开关、两边铃声、灯箱操作、推床往返、两道闸门以及街口电话。移动组件在两次回归中都上下走过坡道，落差 2.64 米，全程着地。各机关间用脚本放置角色。
- 直达门关闭后，肢团无法看穿门扇或自行开门。相邻化验室的两扇门打开时，测得绕行路径 31.06 米。30、60、144 Hz 下，正常经过、背后盲区、强光激惹、脚步激惹、追击、侧闪、关门挡手、搜索离开均通过。
- 十二张单人地图和三张光照测试图均通过独立检查。同一游戏进程中从 Level 0 连续切换到 Level 109，保留手电携带和开关状态，这次医院回归在院外车站结束。

## Level 11 无垠城市

### 让车停下来 · 2027 年 1 月 1 日

狗在靠近车站的那条斑马线等车流的空当。另一处路口有两只旧拉手，站在任意一边都可以叫停四条车道。刚驶过停车线的车会走完这一圈。等最后一辆车也停下，路口才给行人放行。无需先解决报亭的改线单，也不必两边各拉一下。

[路口拉手](Review/dispatch-Refuge.webp) · [四条车道](Review/dispatch-Standstill.webp) · [八组现场材质](Scans/Crosswalk/sources.json)

- 按[中文档案](https://backrooms-wiki-cn.wikidot.com/level-11)保留常昼、黄线、不可靠的信号灯和平静的猎犬。有人请求停车时才由实际车位接管指示灯。车身、车轮、过街预判、碰撞和联机位置取同一份行车时间。每条车道先减速，再停稳，最后重新加速。房主把请求的时间放进原有交通状态包，队友不需要逐帧接收车辆的坐标。
- 路面和人行道使用 4K 实拍，车道线与沥青共用骨料起伏，按轮距留下擦痕。站台、路缘、隧道和检修井用六组 2K 材质补充磨损。路灯透镜、纸票、车内铃绳和改线图保留原来的颜色。检修井周围有局部潮痕，井盖保留铸铁纹理，阀门和井口各有侧光。
- [检查记录](Review/dispatch-check.txt)包含过街时机、车辆碰撞、猎犬、双人乘车和整条路线。[逐机位数据](Review/dispatch-benchmark.csv)中旧样本取自 2026 年 12 月 28 日随工程保存的[原记录](Review/city-benchmark.csv)，旧图直接链接原件。旧版没有记录的列留空。旧图亮暗占比按归档 WebP 计算，新图按原始 PNG 计算。

UE 5.7.4，Linux Renoir 核显，Vulkan 离屏，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，无暗角。每机位 64 帧。两次采样的系统负载与日期不同，数值用于检查变化幅度。全程回归和街道远景使用单独编译的工程副本。检查近景时发现灯杆偏离灯头原点 22.3 厘米，随后把两个开关移到杆上。工作目录重新导入，复拍拉手，重做单关和双人过街检查。最终比对两份工程的 C++ 源码和场景脚本。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 斑马线 | [原](Review/city-RoadIsland.webp) / [本轮](Review/dispatch-RoadIsland-after.webp) | 4.77 → 4.35 | 211.21 → 250.89 | 210.52 → 250.63 | 1749.9 → 1905.73 | 2344.38 → 2480.38 |
| 换乘站 | [原](Review/city-Interchange.webp) / [本轮](Review/dispatch-Interchange-after.webp) | 4.93 → 4.54 | 204.57 → 263.57 | 203.48 → 260.86 | 1773.59 → 1926.63 | 2352.38 → 2487.38 |
| 泵房 | [原](Review/city-Runoff.webp) / [本轮](Review/dispatch-Runoff-after.webp) | 5.18 → 4.49 | 195.07 → 311.72 | 193.68 → 273.06 | 1760.24 → 1909.27 | 2344.38 → 2480.38 |
| 井盖 | [原](Review/city-BelowGrade.webp) / [本轮](Review/dispatch-BelowGrade-after.webp) | 5.43 → 5.05 | 185.52 → 201.44 | 184.74 → 199.8 | 1749.22 → 1937.51 | 2344.38 → 2607.38 |

过街检查由 UE 角色移动组件以每秒 2.98 米步行，走过约 20.22 米，包含两侧路缘。全程逐帧检查车身碰撞和放行状态，最后核对四辆车恢复行驶的位置。

四个机位的帧率中位数从 5.05 变为 4.52。GPU P95 中位数从 198.58 毫秒变为 255.75 毫秒。纹理池未报超额。Vulkan 分配峰值包含共享内存。核显仍然不流畅，Windows 4 GB 独显需要单独实测。

两个本机 UE 进程经 UDP 通信，双方各模拟 35–55 毫秒发包延迟和 1% 丢包。第一轮由客机拉下开关，双方核对四台车辆的停位，随后两人一起乘车并进入 Level 34。第二轮检查撞车后幸存者能继续取票。脚本预置交互站位，未验证外部网络和真人游玩时长。

### 上一轮样片

[29 件 Tevy 原件](Scans/City/sources.json)拆分出 38 件 UE 网格。公交车保留内饰、四片滑门和独立车轮。15 件与原版同源、同内容，直接引用项目已有文件。人行道使用 Poly Haven 的 Concrete Pavement 02，保留原有分辨率、法线和粗糙度。天空和环境反射分别来自 Farm Field PureSky 和 Rooftop Day。对应常昼预设，室外平行光 69 lux，太阳高度角 42°。泵房的暖色灯和车内的顶灯单独布置。模型、材质、录音和层级设定的来源见[署名](../../CREDITS.md#ue5--level-11-无垠城市)。

2026 年 12 月 28 日，Linux AMD Renoir 核显，UE 5.7.4 编辑器游戏进程，Vulkan 离屏。1600 × 900，原生 100%，Lumen 全局光照与反射、体积雾和最高阴影。暗角与动态模糊关闭。每个机位预热后采 64 帧。复测参数为 `--benchmark --only Aboard Timetable RoadIsland Interchange Shuttle StopRequest Guide TankFarm Runoff BelowGrade --frames 64`。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [车内票根](Review/city-Aboard.webp) | 9.55% | 4.42 | 4.35 | 228.93 | 227.69 | 1815.01 | 2488.38 |
| [报亭改线单](Review/city-Timetable.webp) | 7.88% | 5.06 | 4.98 | 199.02 | 198.26 | 1777.42 | 2352.38 |
| [街心安全岛](Review/city-RoadIsland.webp) | 0.89% | 4.77 | 4.64 | 211.21 | 210.52 | 1749.90 | 2344.38 |
| [换乘车道](Review/city-Interchange.webp) | 3.23% | 4.93 | 4.86 | 204.57 | 203.48 | 1773.59 | 2352.38 |
| [验票机和车门](Review/city-Shuttle.webp) | 5.63% | 4.63 | 4.55 | 218.11 | 216.29 | 1773.84 | 2352.38 |
| [下车铃](Review/city-StopRequest.webp) | 5.46% | 4.54 | 4.40 | 222.67 | 223.20 | 1761.33 | 2360.38 |
| [猎犬过街](Review/city-Guide.webp) | 0.27% | 4.73 | 4.66 | 213.00 | 211.93 | 1766.77 | 2352.38 |
| [排水站坡道](Review/city-TankFarm.webp) | 15.70% | 4.93 | 4.82 | 204.85 | 204.01 | 1774.28 | 2352.38 |
| [泵房](Review/city-Runoff.webp) | 11.34% | 5.18 | 5.08 | 195.07 | 193.68 | 1760.24 | 2344.38 |
| [井筒](Review/city-BelowGrade.webp) | 18.47% | 5.43 | 5.18 | 185.52 | 184.74 | 1749.22 | 2344.38 |

[车内](Review/city-Aboard-pair.webp)、[改线单](Review/city-Timetable-pair.webp)、[安全岛](Review/city-RoadIsland-pair.webp)、[猎犬](Review/city-Guide-pair.webp)和[泵房](Review/city-Runoff-pair.webp)左右为同机位前后两版。左侧为 960 × 540 的排查图，右侧从 1600 × 900 等比缩小。检查构图、光线和材质接缝时使用。车票缺口移到按铃处，改线单按玩家视角从左往右读，同一条线和终点图案同色。人行道改用石板路实拍材质，街心岛自带的旧路面压入连续的沥青路面下。泵房按水流方向布置管线和阀门。

[高架下的车窗](Review/city-StopRequest-pair.webp)两侧均由 1600 × 900 原图等比缩小。车门关闭后，头顶灯从 185 流明切到 1350 流明。这个机位的灰度 0–5 占比由 24.00% 变为 5.46%。停车开门后恢复站台亮度。

### 公交移动测试

[十个机位和行车记录](Review/city-benchmark.csv)保留原始机位、显卡和计时信息。新增线程计数前拍摄的机位留空。

使用 `--benchmark --only CityRide --frames 128`。关门到开门共 18.5 秒游戏时间，分成 128 个等长时间步，按实际耗时统计帧率。角色跟随车辆移动，车轮、车流、闸门、提示灯和音效正常更新。经过本局亮灯的水塔时自动按下交互键，到站后检查实际位移与车门。不同帧数的结果分开记录。

| 平均 FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 游戏线程 P95 毫秒 | 渲染线程 P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---|---|---|---|---|---|
| 4.3 | 4.06 | 244.15 | 243.13 | 4.96 | 7.14 | 1808.34 | 2360.38 |

按相机位置分段，发车段 P95 为 236.5 毫秒，水塔段为 245.34 毫秒，进站段为 237.33 毫秒。线程和 GPU 可以并行工作。10 个固定机位为 4.42–5.43 FPS，纹理最高 1815.01 MiB，采样期间纹理池均未超预算。核显无法流畅运行这个画质。Vulkan 分配峰值与纹理用量有重叠，不能作为 4 GB 独显实际占用。连续步行、多人联机、Windows 帧率与真人通关时长待测。

### 单关与连续换关

- 5、30、60 和 144 Hz 的独立逻辑测试，覆盖 72 组车票、路线、按铃和错过车站的组合，以及从不同车流相位开始的 504 次猎犬过街。四车道分别检查车辆扫过角色和从隧道另一端重现的情况。
- UE 中检查了街岛踏面、猎犬头部是否在画面内、是否被挡住、灯光与脚步是否引发攻击、碰撞后车票保留、按铃和紧急拉手两种下车方式、表针与标线、井盖和梯子。角色移动组件实际走过第一辆车的出口、第二辆车的上下车通道和 2.18 米落差的坡道。各机关之间用脚本定位并通过交互射线操作。两次车程各 90.7 米，乘客相对车厢最大偏差为 0.00059 厘米。
- 13 张单人地图和 3 张画质检查图均通过独立检查。连续换关在同一进程内从 Level 0 到 Level 11，逐关检查流程与手电状态，最后在排水站井口切到试播结束界面。

## Level 34 下水道

### 东岸的空油壶 · 2027 年 1 月 1 日

水面上先露出一道尾流，声音顺着弯道走远。猎犬还在巡逻时，可以把它引到下游。猎犬已经看到人，油壶再响也没用。队里任何人都可以把它踢下去，机会只有一次。也可以留着它，拿手电正面照退猎犬。

[东岸石沿](Review/outfall-TinDrop.webp) · [入水后的尾流](Review/outfall-TinWake.webp) · [八组实拍材质](Scans/Outfall/sources.json) · [玩法与联机记录](Review/outfall-check.txt) · [逐机位数据](Review/outfall-benchmark.csv)

- 72 段拱道用混砌砖和石砌墙脚，低处有浸水痕迹。轮缘、铁栅和扳手保留金属磨蚀。十二处局部补光分别接住井口的天光和锅炉间的暖光，没有给地道装路灯。六段水面共用油壶的落点和朝向。石沿的潮斑直接算在表面，去掉了叠在上面的透明水片。
- 单关检查中，油壶移动了 19.91 米，猎犬循声移动了 8.33 米。独立逻辑测试覆盖五个触水或撞岸的时刻、跳帧和中途获取进度。双端实测使用本机两个 UE 进程、UDP 回环，每端发包延迟 35–55 毫秒，丢包 1%。一组由客机踢油壶，两人从检修梯转入 Level 2。另一组检查一人被冲走后队友仍能行动，全员死亡后重开。交互前由脚本放置玩家。未做异地联机和真人计时。
- 关卡检查首次并行启动 Level 94 时，进程收到信号 11，原因未定。单跑该关通过。首次串行复测在试光图阶段中断。随后完整重跑，30 关和 3 张试光图通过，从黄厅连续换关到终点，并复核留在档案室的母带选择。编辑器在初始化引擎前曾输出两条未标明用例的 `LogAutomationTest: Error: Condition failed`。上一轮城市检查也有相同输出，未查明原因。这些检查使用无渲染模式，实拍另行启动 Vulkan。

对照组取自 2026 年 12 月 28 日留存的[同机位记录](Review/culvert-benchmark.csv)。UE 5.7.4，Linux Renoir 核显，1600 × 900 原生，开启 Lumen 间接光与反射、体积雾和最高阴影，镜头暗角为零。每个机位预热后取 64 帧。首次采集在第十个机位出表后中断，保留完整的十行数据，笑魇和猎犬两个机位单独重拍。旧图直接引用归档 WebP，新图从 PNG 转码，亮暗占比分别按这两种源文件统计。两轮测试相隔数日，后台负载有差异。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 回望井口 | [原](Review/culvert-DayHole.webp) / [本轮](Review/outfall-DayHole-after.webp) | 4.87 → 4.71 | 210.01 → 220.83 | 207.26 → 220.86 | 1679.78 → 1826.48 | 2348.38 → 2612.38 |
| 浮标分流 | [原](Review/culvert-Drift.webp) / [本轮](Review/outfall-Drift-after.webp) | 4.68 → 4.49 | 215.16 → 231.74 | 213.53 → 229.29 | 1695.95 → 1817.46 | 2348.38 → 2492.38 |
| 蹲行低拱 | [原](Review/culvert-LowArch.webp) / [本轮](Review/outfall-LowArch-after.webp) | 4.54 → 4.39 | 222.14 → 238.04 | 220.29 → 238.05 | 1686.8 → 1811.33 | 2476.38 → 2620.38 |
| 鼠群 | [原](Review/culvert-Vermin.webp) / [本轮](Review/outfall-Vermin-after.webp) | 4.55 → 4.45 | 220.99 → 234.99 | 219.5 → 235.2 | 1694.66 → 1816.14 | 2484.38 → 2612.38 |
| 回程铁栅 | [原](Review/culvert-Bypass.webp) / [本轮](Review/outfall-Bypass-after.webp) | 4.64 → 4.54 | 217.33 → 235.46 | 216.16 → 229.29 | 1677.57 → 1805.45 | 2340.38 → 2348.38 |
| 分水轮 | [原](Review/culvert-SluiceWheel.webp) / [本轮](Review/outfall-SluiceWheel-after.webp) | 4.51 → 4.39 | 223.71 → 236.8 | 222.24 → 236.14 | 1721.08 → 1843.1 | 2484.38 → 2620.38 |
| 暗渠笑魇 | [原](Review/culvert-Sighting.webp) / [本轮](Review/outfall-Sighting-after.webp) | 4.77 → 4.6 | 211.19 → 229.63 | 210.2 → 225.75 | 1654.76 → 1777.25 | 2348.38 → 2348.38 |
| 侧道猎犬 | [原](Review/culvert-Cistern.webp) / [本轮](Review/outfall-Cistern-after.webp) | 4.54 → 4.38 | 222.45 → 240.1 | 220.69 → 236.68 | 1717.78 → 1840.34 | 2484.38 → 2612.38 |
| 回汽管 | [原](Review/culvert-Blowdown.webp) / [本轮](Review/outfall-Blowdown-after.webp) | 4.71 → 4.63 | 215.79 → 223.63 | 214.5 → 223.35 | 1660.14 → 1784.32 | 2356.38 → 2356.38 |
| 锅炉间 | [原](Review/culvert-HotWell.webp) / [本轮](Review/outfall-HotWell-after.webp) | 4.79 → 4.65 | 210.14 → 223.35 | 209.22 → 222.12 | 1713.29 → 1862.64 | 2484.38 → 2620.38 |

十组对照的帧率中位数由 4.66 变为 4.52 FPS，GPU P95 中位数由 215.33 变为 229.29 毫秒。包含油壶近景在内的十二个机位测得 4.38–4.71 FPS，纹理最高 1862.64 MiB，纹理池未超预算。Vulkan 分配峰值最高 2620.38 MB，与纹理统计有重叠。核显帧率尚低，不能据此判断 Windows 4 GB 独显能否稳帧。

### 上一轮样片

从[下水道原件](SourceAssets/sewer/sources.json)取六种砖砌隧道，补一段低拱。直段与弯道的检修台等高，中央水沟有 12 cm 落差。先焊接原模型在纹理边界断开的顶点，再沿拱顶展开纹理，按两米一幅铺设 Poly Haven 的深砖、苔石和淤泥。水面有两组交错波纹，粗糙度 0.198，折射参数 1.012。四条会变水位的水沟各自使用一个有厚度的水体，游戏用同一条水位曲线判断倒灌。阀轮、梯子、管线和角色的来源见[署名](../../CREDITS.md#ue5--level-34-下水道)。

沿用岩洞成像预设。检修井入射光 6630 K，转角的间接光随区域从 5420 K 过渡到 3450 K，锅炉旁为 2250 K。低拱第一段反射光为 49 lm，衰减半径 3.31 m，照亮脚下的台沿。鼠群共用三套不同相位的骨骼姿态，每只仍独立计算朝向、位置、接触和受光。单只 29652 个三角面，54 根骨骼。原件带嗅探动作，行走和奔跑根据实际位移切换步幅。

### 十个机位

2026 年 12 月 28 日，UE 5.7.4，Linux AMD Radeon Graphics（RADV Renoir 核显），编辑器游戏进程，Vulkan 离屏。1600 × 900，原生 100%，Lumen 全局光照与反射、体积雾、最高阴影，镜头暗角为零。每个机位预热后取 64 帧，分批采集。调整过的机位使用最后一次取样。可用 `--benchmark --frames 64 --only DayHole Drift LowArch Vermin Bypass SluiceWheel Sighting Cistern Blowdown HotWell` 复测。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [回望井口](Review/culvert-DayHole.webp) | 1.42% | 4.87 | 4.65 | 210.01 | 207.26 | 1679.78 | 2348.38 |
| [浮标分流](Review/culvert-Drift.webp) | 5.77% | 4.68 | 4.55 | 215.16 | 213.53 | 1695.95 | 2348.38 |
| [蹲行低拱](Review/culvert-LowArch.webp) | 11.21% | 4.54 | 4.41 | 222.14 | 220.29 | 1686.80 | 2476.38 |
| [鼠群](Review/culvert-Vermin.webp) | 4.94% | 4.55 | 4.49 | 220.99 | 219.50 | 1694.66 | 2484.38 |
| [回程铁栅](Review/culvert-Bypass.webp) | 1.92% | 4.64 | 4.56 | 217.33 | 216.16 | 1677.57 | 2340.38 |
| [分水轮](Review/culvert-SluiceWheel.webp) | 3.93% | 4.51 | 4.45 | 223.71 | 222.24 | 1721.08 | 2484.38 |
| [暗渠笑魇](Review/culvert-Sighting.webp) | 8.07% | 4.77 | 4.65 | 211.19 | 210.20 | 1654.76 | 2348.38 |
| [侧道猎犬](Review/culvert-Cistern.webp) | 3.29% | 4.54 | 4.48 | 222.45 | 220.69 | 1717.78 | 2484.38 |
| [回汽管](Review/culvert-Blowdown.webp) | 6.31% | 4.71 | 4.55 | 215.79 | 214.50 | 1660.14 | 2356.38 |
| [锅炉间](Review/culvert-HotWell.webp) | 0.06% | 4.79 | 4.74 | 210.14 | 209.22 | 1713.29 | 2484.38 |

[原始帧时间表](Review/culvert-benchmark.csv)包括游戏、渲染和 RHI 线程数据。游戏线程 P95 为 3.70–3.98 ms，GPU P95 为 207.26–222.24 ms。纹理流送池没有超额。核显在这些固定视角下明显受 GPU 限制。纹理用量和 Vulkan 分配峰值有重叠，不能相加，也不能用来证明 Windows 4 GB 独显能稳帧。还要在目标机器上实际跑动、追逐、切关和联机。

### 同机位检查

每张图左侧是第一版的 960 × 540 截图，右侧是这次 1600 × 900 的截图等比缩小。均由 UE 直接输出，无额外调色。灰度 0–5 的占比在各自的原分辨率下测量。两版分辨率不同，适合看构图、遮挡和光线变化，不适合逐像素比较清晰度。

- [井口](Review/culvert-DayHole-pair.webp)、[浮标岔道](Review/culvert-Drift-pair.webp)和[铁栅](Review/culvert-Bypass-pair.webp)附近加了井壁反光。岔道灰度 0–5 的占比从 58.94% 降至 5.77%，铁栅从 25.70% 降至 1.92%。栅门碰撞与门面一起升降。
- [低拱入口](Review/culvert-LowArch-pair.webp)的手电近光减弱后，深暗像素一度达 17.28%。补上台沿反射光后降至 11.21%，仍高于第一版的 4.42%。四角的平均灰度依次为 9.0、39.4、18.6、58.6。入口的左上角在拱背阴影里，右侧通路可见。
- [鼠群](Review/culvert-Vermin-pair.webp)和[猎犬](Review/culvert-Cistern-pair.webp)保留手电照射方向，降低毛皮和湿面的反光。[笑魇](Review/culvert-Sighting-pair.webp)在水沟转折处从背光里出现，灰度 0–5 占比由 54.15% 降至 8.07%。
- [分水轮](Review/culvert-SluiceWheel-pair.webp)的扳手嵌进轮辐。拨动水轮前能单独瞄准扳手。[回汽管](Review/culvert-Blowdown-pair.webp)从实心雾团改为局部可透视的流动蒸汽。喷汽音效、蒸汽可见度和烫伤判定由同一压力值驱动。[锅炉间](Review/culvert-HotWell-pair.webp)保留出井开口，检修梯延伸过顶板，电缆托架与梯子错开。

### 单关与连续换关

在 UE 游戏进程用 `--check` 检查 14 个可玩关卡和 3 张成像测试图，随后从黄厅连续换关到 Level 34，全部通过。过城市井口后，巡检灯仍在手上并保持关闭。下水道独立启动时则从沙袋上拾取。UE 的单关与连续换关检查使用无渲染模式，和上方的 Vulkan 帧时间测试分开运行。

| 通行测试 | 井口到分水轮 | 经抬起的铁栅回到岔口并进入后段 | 后段分路 | 进锅炉间到检修梯 | 合计 |
|---|---:|---:|---:|---:|---:|
| 东支管，穿低拱 | 102.49 m | 70.51 m | 35.96 m | 22.64 m | 231.60 m |
| 西支管，沿回汽管 | 102.13 m | 70.41 m | 35.51 m | 22.66 m | 230.71 m |

- 从出生点搜索到 13891 个相通的地面采样点，其中 10072 个可站立。两条路径的通行检查用 UE 角色移动组件经过各转角，分水前后用同一处轮旁位置衔接。六段低拱逐个验证站立受阻、蹲行通过和离开后恢复站立。铁栅关闭时阻挡角色，升起后能在相同方向通过。
- 交互和危险另用脚本定位角色。交互射线命中后按当前绑定键并立即转头，确认抽扳手、分水和关阀生效。东西支管各检查一次倒灌、鼠群接触、敲管引离、笑魇追逐和关灯低头回避。猎犬的视野排除身后目标，正面追击半秒行进 209.22 cm，两次独立照射可驱退。
- 独立 C++ 测试覆盖 5、30、60、144 Hz 的 32 组分支和遭遇组合，以及 276 次不关阀通过三组喷口的模拟。原版的 428 项脚本测试通过。这里没有真人计时，也没有在 UE 里带着全部追兵无中断地跑完 14 关。联机、完整背包和 Windows 实机性能仍待验证。

## Level 2 废弃公共带

### 临时切到试灯 · 2027 年 1 月 1 日

检修车把过桥的路让出来了。弯道里有块铁格栅，一脚踩下去，沿轨道走的顶灯停住，管廊尽头亮起另一盏灯。想单独过窗前的空地，松脚后还有 5.2 秒。两人同行时，可以留一个人压着开关，等对面的人过了再走。跑步或开手电仍会暴露位置。

[开关和暗线](Review/feedline-TestFeed.webp) · [远端护笼灯](Review/feedline-DeadRail.webp) · [原始扫描与授权](Scans/Feedline/sources.json) · [实测记录](Review/feedline-check.txt) · [逐机位数据](Review/feedline-benchmark.csv)

- 斜坡上的绿漆跟着地面往下走，漆边露出旧底色，低处留有积灰。地坪有油膜的部分粗糙度约为 0.12–0.21，正常走道保留颗粒。钢轨、桥面、脚踏开关和滑门用相对坐标取样，设备移动时漆斑跟着走。换上八组实拍材质，补了十三处局部光源。试灯使用 Poly Haven 单盏护笼灯，保留 4,616 个三角面和原有贴图。开关同时控制光源和灯泡表面。
- 单关实测中，笑魇向试灯移动 2.56 米，松开后检查了顶灯重新起步的位移。五档帧率下共检查 50 组交接、离地、计时和来电保持情况，另有 16 组检修车、过桥与视线测试。双端用了本机两个 UE 进程，UDP 回环，每端模拟发包延迟 35–55 毫秒、丢包 1%。客机踩下、松开格栅，两端确认移动灯续行、电话接通，一起转到 Level 4。另一路让两只笑魇各追一人，房主坠落后队友能操作阀门。交互前由脚本放置角色，未做异地联机和真人计时。
- 最终版本重新导入后另开编辑器，核对扫描贴图、灯具和接线件。串行检查 30 关和 3 张试光图，从黄厅连续换关到终点，另走了留在档案室的结局。编辑器在初始化引擎前输出两条没有用例名的 `LogAutomationTest: Error: Condition failed`，原因尚未确认。上述玩法检查使用无渲染模式，画面另用 Vulkan 拍摄。

对照组取自 2026 年 12 月 28 日留存的[同机位记录](Review/utility-benchmark.csv)。UE 5.7.4，Linux Renoir 核显，1600 × 900 原生，开启 Lumen 间接光与反射、体积雾和最高阴影，镜头暗角为零。每个机位预热后取 64 帧。旧图直接引用归档 WebP，新图从 PNG 转码，亮暗占比分别按这两种源文件统计。两轮测试相隔数日，后台负载有差异。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|
| 回油间 | [原](Review/utility-OilHouse.webp) / [本轮](Review/feedline-OilHouse-after.webp) | 4.69 → 4.7 | 214.78 → 220.55 | 209.61 → 219.64 | 1591.78 → 1697.61 | 2172.38 → 2303.38 |
| 压力表 | [原](Review/utility-ReturnDial.webp) / [本轮](Review/feedline-ReturnDial-after.webp) | 4.75 → 4.78 | 212.45 → 216.89 | 207.32 → 213.6 | 1596.71 → 1705.25 | 2171.38 → 2326.38 |
| 检修车 | [原](Review/utility-Runaway.webp) / [本轮](Review/feedline-Runaway-after.webp) | 4.54 → 4.52 | 222.72 → 228.37 | 218.28 → 226.47 | 1598.68 → 1729.98 | 2163.38 → 2462.38 |
| 上层栈道 | [原](Review/utility-GantryView.webp) / [本轮](Review/feedline-GantryView-after.webp) | 4.6 → 4.55 | 219.47 → 232.67 | 214.37 → 231.11 | 1603.05 → 1734.69 | 2163.38 → 2431.38 |
| 配重桥 | [原](Review/utility-Deadweight.webp) / [本轮](Review/feedline-Deadweight-after.webp) | 5.04 → 4.74 | 199.77 → 220.65 | 194.54 → 218.22 | 1592.4 → 1697.14 | 2163.38 → 2301.38 |
| 送灯开关 | [原](Review/utility-WireTurn.webp) / [本轮](Review/feedline-WireTurn-after.webp) | 5.08 → 4.75 | 198.55 → 221.16 | 193.27 → 217.88 | 1565.58 → 1633.78 | 2171.38 → 2303.38 |
| 值班室外窗 | [原](Review/utility-OfficeGlass.webp) / [本轮](Review/feedline-OfficeGlass-after.webp) | 4.69 → 4.34 | 215.85 → 247.44 | 210.0 → 239.57 | 1599.41 → 1712.86 | 2163.38 → 2303.38 |
| 来电的房间 | [原](Review/utility-ReceiverRoom.webp) / [本轮](Review/feedline-ReceiverRoom-after.webp) | 4.71 → 4.41 | 214.76 → 243.32 | 208.76 → 236.6 | 1628.88 → 1742.39 | 2163.38 → 2295.38 |
| 追灯 | [原](Review/utility-LampChase.webp) / [本轮](Review/feedline-LampChase-after.webp) | 4.77 → 4.46 | 212.07 → 235.46 | 205.65 → 231.65 | 1587.65 → 1697.87 | 2172.38 → 2310.38 |
| 挡板背后 | [原](Review/utility-PipeSmile.webp) / [本轮](Review/feedline-PipeSmile-after.webp) | 4.75 → 4.25 | 213.97 → 257.29 | 207.48 → 260.13 | 1631.41 → 1763.06 | 2292.38 → 2454.38 |

十组对照的帧率中位数由 4.73 变为 4.54 FPS，GPU P95 中位数由 208.12 变为 228.79 毫秒。包含脚踏开关和护笼灯在内的十二个机位测得 4.25–4.78 FPS，纹理最高 1763.06 MiB，纹理池未超预算。Vulkan 分配峰值最高 2462.38 MB，与纹理统计有重叠。核显帧率尚低，不能据此判断 Windows 4 GB 独显能否稳帧。

[检修车跟拍](Review/feedline-CartRun.webp)沿轨道走了 47.9 米。[64 帧移动记录](Review/feedline-cart.csv)测得 3.89 FPS，1% low 为 3.36 FPS，帧时间 P95 为 287.52 毫秒，GPU P95 为 281.31 毫秒，纹理 1,781.87 MiB。这个测试是按行程分配采样间隔的相机跟拍，不能当作玩家通关时长。采样期间另有 CPU 侧编译、资源导入和无渲染流程检查。

### 上一轮样片

拍摄于 2026-12-28。Linux，UE 5.7.4 游戏视口，AMD Radeon Graphics 核显，Vulkan RADV RENOIR。分辨率 1600 × 900，屏幕比例 100%，最高画质，Lumen 全局光与反射、体积雾和虚拟阴影开启。全部十个机位预热后各取 64 帧，截图由 UE 输出。表内近黑占比取全范围灰度 0 至 5 的像素数。静态镜头的姿势和开关预先设好，实走与移动测试另列。

### 管廊材质与光照

| 项目 | 实际设置 | 场景处理 |
|---|---|---|
| 墙面 Limewash | 2K，粗糙度 0.76–0.91，法线 0.52，重复间隔 2.8 米 | 带孔洞的浅色混凝土，墙角与金属设备留出反光差异 |
| 钢构 Oxide | 2K，粗糙度 0.37–0.65，法线 0.59，重复间隔 1.8 米 | 剥落的底漆用于挡板、轮座、扶手和支承件 |
| 地坪 BayFloor | 粗糙度 0.25–0.65，法线 0.43，重复间隔 3 米 | 保留旧地坪，油水集中在泵组和拐角 |
| 照明 | 工业档，间接光 0.50，曝光 0.47 EV100，白平衡 6100 K | 两侧管道的冷暖光交替，栈道下的近灯照亮挡板，分离塔前的灯给笑魇投影 |
| 雾与镜头 | 雾密度 0.037，起点 1.8 米，Bloom 0.25，色差 0.23，颗粒 0.125，暗角 0 | 漏汽单独放慢并软化，保持暗渠原有的喷汽速度 |

七件 CC0 原模型分出十三件设备。118 件重复支架和管线按网格分组，生成时另合批了 158 个静态构件。蒸汽管最初没有编译实例化版本，在最终拍摄前已修正并核对材质日志。

### 十处实拍

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [回油间](Review/utility-OilHouse.webp) | 10.95% | 4.69 | 4.48 | 214.78 | 209.61 | 1591.78 | 2172.38 |
| [压力表](Review/utility-ReturnDial.webp) | 2.81% | 4.75 | 4.18 | 212.45 | 207.32 | 1596.71 | 2171.38 |
| [检修车](Review/utility-Runaway.webp) | 4.42% | 4.54 | 4.23 | 222.72 | 218.28 | 1598.68 | 2163.38 |
| [上层栈道](Review/utility-GantryView.webp) | 8.21% | 4.60 | 4.53 | 219.47 | 214.37 | 1603.05 | 2163.38 |
| [配重桥](Review/utility-Deadweight.webp) | 10.06% | 5.04 | 4.97 | 199.77 | 194.54 | 1592.40 | 2163.38 |
| [送灯开关](Review/utility-WireTurn.webp) | 1.40% | 5.08 | 5.03 | 198.55 | 193.27 | 1565.58 | 2171.38 |
| [值班室外窗](Review/utility-OfficeGlass.webp) | 4.04% | 4.69 | 4.23 | 215.85 | 210.00 | 1599.41 | 2163.38 |
| [来电的房间](Review/utility-ReceiverRoom.webp) | 3.32% | 4.71 | 4.51 | 214.76 | 208.76 | 1628.88 | 2163.38 |
| [追灯](Review/utility-LampChase.webp) | 2.15% | 4.77 | 4.44 | 212.07 | 205.65 | 1587.65 | 2172.38 |
| [挡板背后](Review/utility-PipeSmile.webp) | 10.11% | 4.75 | 4.65 | 213.97 | 207.48 | 1631.41 | 2292.38 |

[完整采样表](Review/utility-benchmark.csv)记录游戏、渲染和 RHI 线程的耗时。游戏线程 P95 为 3.53–4.02 毫秒，GPU P95 为 193.27–218.28 毫秒，十个机位的流送池超额均为 0。本机主要受 GPU 限制。纹理用量和 Vulkan 分配峰值存在重叠，不能相加或据此判断 Windows 独立显卡上的占用和帧率。

### 同机位调整

左右两图都来自 UE5，左侧为本关初次搭建或第一轮布光，右侧为修正后。固定摄像机，游戏内光照与材质直接出图。

- [回油间](Review/utility-OilHouse-pair.webp)和[压力表](Review/utility-ReturnDial-pair.webp)补了压力头的基座、接管、细刻度和单向指针。右侧原本看不见的管线现在能辨认。
- [下坡](Review/utility-Runaway-pair.webp)的近黑面积从 23.95% 变为 4.42%。[挡板背后](Review/utility-PipeSmile-pair.webp)从 50.28% 变为 10.11%。分离塔的反光落在脚边，挡板前缘仍能遮断视线。
- [弯道](Review/utility-WireTurn-pair.webp)通过管夹、盘线和工具车定位送灯设备。[值班室外窗](Review/utility-OfficeGlass-pair.webp)的近黑面积从 35.05% 变为 4.04%。[室内](Review/utility-ReceiverRoom-pair.webp)让电话独占桌面前侧，给桌椅和门口留出通行宽度。

### 检修车移动采样

[移动记录](Review/utility-travel.csv)与[到站画面](Review/utility-CartRun.webp)来自同一次 96 帧测试。游戏时间 22.75 秒，取样间隔按行程分配，帧率按实际墙钟计时。独立摄像机沿轨道侧面跟拍，玩家留在出生点，两只笑魇照常巡逻。记录要求轨道行程正好 47.9 米、跟拍相机到位、配重桥已放平且每段均有实测帧。

| 平均 FPS | 1% low | 全程 P95 | 起步 23 帧 | 坡道 30 帧 | 到站 43 帧 | GPU P95 | 游戏线程 P95 |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 4.52 | 2.98 | 234.02 ms | 235.35 ms | 234.03 ms | 223.22 ms | 228.62 ms | 4.73 ms |

纹理 1652.35 MiB，Vulkan 分配峰值 2169.38 MB。流送池未超额。96 帧只能定位这一段的开销，不能代表长时间游玩的稳定性。

### 角色与交互

- 在 UE 中从出生点沿实际碰撞采样。桥未落下时，玩家能到达检修车和栈道，无法越过升降挡板。桥放平后能到达走廊末端，打开两间值班室后可以站到桌旁接电话。
- 分段用角色移动组件实走。上层从出生点经斜坡和栈道到桥前共 79.86 米。下层从车侧到站共 49.59 米，其中 1126 个 60 Hz 步长处于车身前后 97 厘米之内。再过桥拐弯 47.86 米，从主廊进出两间值班室 59.28 米。各段的起点和终点不同，不能相加当成通关时长。
- 交互检查从合法站位射线瞄准，按下当前交互键后立即转开 143 度。另测车前防撞、两侧门防夹、关门时阻挡、未送电的听筒、接电后点亮的门灯、掉进井道后的复位。静止挡板会遮住玩家，撤走后恢复视线。矮栏杆不会遮住站立玩家。
- 笑魇正面发现后追击，背后无视野。关灯对视会停步，后退能让它离开。迎面靠近会解除保护。慢走时检修灯能引开第二只。以上是分项测试，未把全部事件当作一趟真人通关验证。

### 回归范围

UE 的 15 关单图检查和 3 张独立成像测试图均通过。随后从 Level 0 连续切换到 Level 2，15 个换关检查均通过。两次管廊检查分别使用不同的带压管和来电房间。独立启动时可拾取工具车上的灯。从 Level 34 的检修梯进入时沿用上一关的灯，仍在手上并保持关闭。上述检查在无渲染模式运行，与最高画质的固定、移动采样分开。

独立 C++ 测试覆盖 5、30、60、144 Hz 下两种带压管和两间当班室的 16 组组合，检查制动、障碍物、灯轨供电、移门反向、防夹及对视。原版 428 项脚本测试通过。仍需真人熟路计时、Windows 4 GB 独显实机测试和 UE 联机验证。

## Level 4 废弃办公室

### 暗房里洗出的电话 · 2027 年 1 月 1 日

前台登记窗留下的亮痕用来分清底片。显影到最后一步时，相纸上会出现一张办公桌的照片。到了总机室，还能听见第二部电话在响。对照相片选桌子，或者听一遍完整的铃声。接错后那条线路会断开，动静会引来钝人。

[长臂台灯](Review/contactdesk-DeskLamp.webp) · [打印机](Review/contactdesk-DeskPrinter.webp) · [立式相框](Review/contactdesk-DeskFrame.webp) · [材质来源与授权](Scans/ContactDesk/sources.json) · [测试记录](Review/contactdesk-check.txt) · [逐机位采样](Review/contactdesk-benchmark.csv)

- 电话机、桌面上的物件和背景直接取自本局的总机室。定影时按选中的桌号拍一次，照片分辨率 768 × 512，浮点颜色，排除玩家和钝人。红灯下的底板用哑光纸纤维，桌面和柜门按木纹走向取样。走道的地毯分两种铺向，吊顶的长边间距 124 厘米，短边 62 厘米。水磨石磨亮的地方粗糙度约 0.13–0.23。保留暖色暗房和较冷的总机室，补了十处灯光。
- 每轮来电持续 3.4 秒。真线亮一次长灯，串线亮两次短灯。用 216 组组合检查接错、摘机、铃声和恢复。两组本机双端 UE 测试都经 UDP 回环，每端模拟发包延迟 35–55 毫秒和 1% 丢包。第一组一起进入前台，第二组在拍好底片以后加入。两端核对照片、串线和摘机，再使用同一张登机牌进入机场。另跑了从办公室到片尾的双端流程。检查时由脚本安排交互前的站位，未做异地联机或真人通关计时。
- 首次隔离长测和登记窗的一次取样遇到本地资源缓存断连，已舍弃。重跑时让两个进程共用同一轮缓存服务，复拍登记窗，检查每张图的独立日志。截图工具现在会拒收含缓存读取错误的样本。重新导入后另开编辑器检查 24 张材质贴图，再串行检查 30 关和 3 张试光图、换关和两个结局。UE 在引擎初始化前仍有两条无用例名的 `LogAutomationTest: Error: Condition failed`，原因未确认。玩法走无渲染模式，实拍另开 Vulkan 进程。

[对照样本](Review/office-benchmark.csv)取自 2026 年 12 月 28 日。UE 5.7.4，Linux Renoir 核显，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影，镜头暗角为零。预热后每个机位采 64 帧。原图沿用存档 WebP，本轮从 PNG 转码。两轮后台负载有差异。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 前台 | [原](Review/office-Reception.webp) / [本轮](Review/contactdesk-Reception-after.webp) | 4.49 → 4.14 | 224.34 → 265.99 | 219.56 → 259.89 | 1618.63 → 1703.15 | 2199.75 → 2353.75 |
| 窗框 | [原](Review/office-BlindTest.webp) / [本轮](Review/contactdesk-BlindTest-after.webp) | 4.73 → 4.49 | 215.16 → 243.25 | 208.35 → 243.96 | 1579.6 → 1672.13 | 2183.75 → 2343.75 |
| 登记窗 | [原](Review/office-GroundGlass.webp) / [本轮](Review/contactdesk-GroundGlass-after.webp) | 4.61 → 4.5 | 219.25 → 238.32 | 213.59 → 234.06 | 1633.56 → 1730.9 | 2327.75 → 2488.75 |
| 底片柜 | [原](Review/office-Files.webp) / [本轮](Review/contactdesk-Files-after.webp) | 4.59 → 4.43 | 220.29 → 246.94 | 214.4 → 242.59 | 1666.98 → 1778.87 | 2456.75 → 2480.75 |
| 装片台 | [原](Review/office-Safelight.webp) / [本轮](Review/contactdesk-Safelight-after.webp) | 4.64 → 4.66 | 217.58 → 225.46 | 212.23 → 222.84 | 1673.53 → 1783.88 | 2439.75 → 2439.75 |
| 定影相纸 | [原](Review/office-ContactSheet.webp) / [本轮](Review/contactdesk-ContactSheet-after.webp) | 4.53 → 4.47 | 223.53 → 235.69 | 217.7 → 231.83 | 1676.46 → 1791.82 | 2319.75 → 2447.75 |
| 总机室 | [原](Review/office-Switchboard.webp) / [本轮](Review/contactdesk-Switchboard-after.webp) | 4.72 → 4.62 | 216.41 → 230.34 | 209.21 → 227.29 | 1674.33 → 1742.2 | 2431.75 → 2440.75 |
| 套印 | [原](Review/office-HalfFrame.webp) / [本轮](Review/contactdesk-HalfFrame-after.webp) | 4.86 → 4.84 | 208.0 → 211.81 | 202.94 → 210.97 | 1638.74 → 1712.26 | 2319.75 → 2327.75 |
| 廊桥 | [原](Review/office-Airside.webp) / [本轮](Review/contactdesk-Airside-after.webp) | 4.19 → 4.1 | 243.04 → 267.1 | 235.95 → 263.78 | 1720.26 → 1790.71 | 2431.75 → 2439.75 |
| 门后的钝人 | [原](Review/office-Duller.webp) / [本轮](Review/contactdesk-Duller-after.webp) | 4.9 → 4.95 | 205.75 → 205.8 | 200.53 → 203.35 | 1668.54 → 1733.92 | 2439.75 → 2455.75 |

十组对照的帧率中位数从 4.62 变为 4.50 FPS，GPU P95 中位数从 212.91 变为 232.94 毫秒。含三张照片特写在内，十三个机位为 4.10–4.95 FPS，纹理最高 1813.03 MiB，纹理池未超预算。Vulkan 分配峰值最高 2584.75 MB，与纹理用量有重叠。当前核显不能流畅运行此档，Windows 4 GB 独显尚待实测。

### 上一轮样片

2026 年 12 月 28 日，UE 5.7.4 编辑器游戏进程，Linux，Vulkan，AMD Radeon Graphics 核显（RADV RENOIR）。固定机位采用 1600 × 900 原生分辨率、100% 屏幕比例、Lumen 全局光和反射、体积雾以及最高阴影。预热后每个机位采集 64 帧。[十个机位的采样记录](Review/office-benchmark.csv)包含游戏线程、渲染线程、RHI、GPU 与流送池统计。

### 从登记窗到廊桥

下列对比左边是第一次布置或第一轮修改，右边是修改后。两边均为 UE5 固定机位实拍，未在截图上补光。门口的钝人取了两个不同的动作姿势。测试机位预设了线索、姿势和开关状态，另做角色行走和交互测试。

- [登记窗](Review/office-GroundGlass-pair.webp)和[暗房相纸](Review/office-ContactSheet-pair.webp)都能读出同一组亮痕。登记相机拍摄玩家背后的信号，用 896 × 560 的浮点纹理保留一次曝光。玻璃横向翻转，相纸正向显影。平时不逐帧渲染第二台相机。
- [装片台](Review/office-Safelight-pair.webp)补了吊灯、管线、夹片架、冲洗池和台面的器具。[总机室](Review/office-Switchboard-pair.webp)恢复了录音间的后墙，隔位上方的灯跟随铃声亮灭。
- [套印台](Review/office-HalfFrame-pair.webp)的后半环原来被机座挡住，现在把两道半环都放到镜头前。玩家站在白十字上蹲下就能合成整圆。测试中准星实际打在相机镜头上。
- [门后的钝人](Review/office-Duller-pair.webp)增加一道带阴影的暖光，双脚能和地面区分。近黑像素从 3.57% 降到 0.90%。[廊桥](Review/office-Airside-pair.webp)拆掉重叠的天空背景，向外延伸停机坪，补上护栏、行李车、灯杆和远处楼群。

### 材质和成像

| 部位 | 粗糙度 | 法线强度 | 处理 |
|---|---:|---:|---|
| 前台旧毯 | 0.78–0.92 | 0.57 | 地毯按 3.19 米平铺，细绒保留漫反射 |
| 原漆墙面 | 0.76–0.89 | 0.39 | 3.07 米平铺，6.57 米的污迹变化打散重复 |
| 暗房与廊桥地板 | 0.29–0.59 | 0.38 | 从磨损纹理控制顶灯反光 |
| 总机室木地板 | 0.38–0.64 | 0.59 | 2.82 米平铺，保留木纹和分板 |
| 钝人 | 0.45–0.78 | 采用原图 | 原始蒙皮和 69 根骨骼，遮蔽通道压暗凹陷，镜面反射系数 0.28 |

曝光 3.26 EV100，白平衡 6380 K，Bloom 0.18，雾密度 0.014，镜头暗角为零。表内近黑值是全范围灰度 0 至 5 的像素占比，包含黑窗、胶片、设备本体和投影。每个镜头的四角也单独核对。暗色物体仍会在局部占据画面。

### 最高画质固定机位

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [前台](Review/office-Reception.webp) | 0.42% | 4.49 | 4.44 | 224.34 | 219.56 | 1618.63 | 2199.75 |
| [窗框](Review/office-BlindTest.webp) | 1.71% | 4.73 | 4.57 | 215.16 | 208.35 | 1579.60 | 2183.75 |
| [登记窗](Review/office-GroundGlass.webp) | 0.77% | 4.61 | 4.46 | 219.25 | 213.59 | 1633.56 | 2327.75 |
| [底片柜](Review/office-Files.webp) | 1.18% | 4.59 | 4.40 | 220.29 | 214.40 | 1666.98 | 2456.75 |
| [装片台](Review/office-Safelight.webp) | 0.89% | 4.64 | 4.51 | 217.58 | 212.23 | 1673.53 | 2439.75 |
| [定影相纸](Review/office-ContactSheet.webp) | 2.17% | 4.53 | 4.14 | 223.53 | 217.70 | 1676.46 | 2319.75 |
| [总机室](Review/office-Switchboard.webp) | 1.44% | 4.72 | 4.42 | 216.41 | 209.21 | 1674.33 | 2431.75 |
| [套印](Review/office-HalfFrame.webp) | 3.01% | 4.86 | 4.51 | 208.00 | 202.94 | 1638.74 | 2319.75 |
| [廊桥](Review/office-Airside.webp) | 0.10% | 4.19 | 4.10 | 243.04 | 235.95 | 1720.26 | 2431.75 |
| [门后的钝人](Review/office-Duller.webp) | 0.90% | 4.90 | 4.80 | 205.75 | 200.53 | 1668.54 | 2439.75 |

十个机位的游戏线程 P95 为 3.18 至 3.90 毫秒，GPU P95 为 200.53 至 235.95 毫秒。核显主要受渲染耗时限制。纹理流送池没有超额。Vulkan 分配器的峰值包含共享内存分配，不能当作独显驻留量。

[共用贴图前后记录](Review/office-shared-textures.csv)保留前台和廊桥的两次采样。四个模型和六张 2K 贴图与仓库原件的 SHA-256 一致，直接引用原件，减少 27.09 MiB 重复文件。地毯和墙面也复用了已有的纹理对象。前台纹理占用从 1621.86 降至 1618.63 MiB，廊桥从 1723.54 降至 1720.26 MiB。两个机位的帧率均无明显改善。上表前台和廊桥取复测结果，其余八个取首次采样。

### 交互和追踪

- 单图测试从箱子上拿手电，连续换关从 Level 2 带入手电。单图和换关使用不同的黑窗、柜号和响铃线路。两次均使用当前绑定的交互键，按下后马上转开 145 度，四个移门仍能打开。另测门内外按钮与门口防夹。
- 真实角色移动组件沿 26 个路点从前台穿过暗房、洗印间、总机和录音间，共 132.72 米，中间没有位置校正。廊桥另走 31.54 米，其中 468 个 60 Hz 步长处在逆向步道上。两段单独测试。瞄准不同设备时会重设角色站位，未把各段拼成计时通关。
- 从正面发现玩家，背后不触发视觉索敌。钝人在玩家面对它时 0.6 秒前进 118.3 厘米，玩家转身后再过 0.6 秒前进 299.6 厘米。两段均限制单步位移，贴身接触后保留已印好的登机牌。检查机关前后可达范围、错误柜号、手电漏光、冲坏相纸、接错电话、错过碎玻璃声、套印偏位及重试。
- 5、30、60、144 Hz 下分别覆盖 6 种窗位、3 个柜号和 3 条线路，共 216 组独立 C++ 组合。UE 16 关单图和 3 张成像测试图通过，连续换关从 Level 0 至 Level 4 共 16 关通过。原版脚本 428 项通过。

仍需在 Windows 4 GB 独显上进行实机帧时间和显存驻留测试。熟悉路线的玩家时长、完整背包和 UE 多人联机尚未验收。

## Level 36 永恒机场

### 先送行李 · 2027 年 1 月 1 日

行李没有在值机台消失。下了扶梯，在候机钟指向的那一侧能找到自己的箱子。核对完机号后，按一次交互键把箱子送上步道。扫描器会读捆带上的号码，蓝灯亮起后可以跟着走。赶在箱子前头的人仍然会被送回来。来不及上步道，也可以走窗边、等灯或者蹲下。

[捆带和行李牌](Review/concourse-BagDrop.webp) · [箱子通过安检](Review/concourse-BlueLane.webp) · [实拍材质与授权](Scans/Concourse/sources.json) · [交互和联机记录](Review/concourse-check.txt) · [逐机位数据](Review/concourse-benchmark.csv)

- 一楼铺花岗岩，二楼换成水磨石。抛光沿转盘弯道、柜台队列和登机步道分布，石面粗糙度下限分别约为 0.16 和 0.15。机坪的沥青分航拍和近景两层，停靠点有轮胎磨痕、油渍和掉漆的标线。廊桥用了压型钢板和橡胶地面。17 处局部光源补在转盘、钟面、座椅和廊桥转折处，镜头暗角为零。
- 首轮实拍里的绑带过厚，后来收至 11.4 厘米，沿箱体贴合。三种颜色配字母和尾号，织纹取自实拍粗麻布。保留客机机号、13 块能透过取景器对焦的玻璃和步道的 37 块金属踏板。扫描器读取箱子前沿，蓝灯最多持续 4.5 秒。读到之前可以用换向开关把箱子退回来，读完再来回送不会延长时间。
- 120 组行李检查覆盖两翼、六只箱子、正常认领和失物招领、五种帧率，另测原有 2,592 组路线。首次双端测试发生了两次不同的超时。脚本在转盘上把房主时钟调回过去，客户端仍在往前走。另一组让角色先闯进了扫描区。修正后，脚本跳到下一圈，并让箱子先走。普通开局与中途加入均用本机两个 UE 进程，UDP 回环，每端发包延迟 35–55 毫秒、丢包 1%。两组分别从不同候机区完成直立过闸、换票和登机。脚本会缩短交互点之间的移动，尚未做异地联机和真人计时。
- 从机场出发的双人长测第一次停在 Level 48。绞盘刹车时，房主已经锁住卷筒，队友却看到指针在槽外。构造五个槽位、每槽两侧及指针两个转向，原来的 16 位相位取整在 20 个极限输入中有 10 个越界。现在仅在房主已经刹停且取整出界时，向槽内修正一格。刹车时机、带宽不变。20 个样例和 640 次出航通过，重编后两端连续走完机场至片尾的 14 关。
- 一次客户端在初始化时收到 Signal 11，日志中有底层内存追踪器的断言。保留失败记录，重新启动后再验收，崩溃根因未确认。编辑器初始化前仍有两条没有用例名的 `LogAutomationTest: Error: Condition failed`。玩法另跑 30 关和 3 张试光图的无渲染检查，包含连续切换和两个结局。

两轮使用同一台 Linux Renoir 核显，UE 5.7.4，Vulkan，1600 × 900 原生，Lumen 间接光和反射、体积雾、最高阴影。表内[对照组](Review/airport-benchmark.csv)拍于 2026 年 12 月 28 日。两边均预热后采 64 帧，旧图引用存档 WebP，新图由 PNG 转码。两次后台负载有差异，本轮同时有无渲染回归。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 行李大厅 | [原](Review/airport-ClaimHall.webp) / [本轮](Review/concourse-ClaimHall-after.webp) | 4.28 → 4.02 | 237.38 → 279.2 | 234.93 → 266.53 | 1833.29 → 1927.22 | 2473.75 → 2610.75 |
| 转盘 | [原](Review/airport-Carousel.webp) / [本轮](Review/concourse-Carousel-after.webp) | 4.28 → 4.17 | 238.36 → 256.46 | 233.55 → 245.76 | 1813.66 → 1942.62 | 2481.75 → 2626.75 |
| 值机柜台 | [原](Review/airport-Departures.webp) / [本轮](Review/concourse-Departures-after.webp) | 4.36 → 4.36 | 233.06 → 244.63 | 230.23 → 239.41 | 1811.95 → 1903.53 | 2481.75 → 2610.75 |
| 扶梯起点 | [原](Review/airport-Escalators.webp) / [本轮](Review/concourse-Escalators-after.webp) | 4.19 → 4.11 | 241.18 → 268.05 | 238.46 → 262.16 | 1826.94 → 1934.34 | 2473.75 → 2610.75 |
| 二楼分流台 | [原](Review/airport-Concourse.webp) / [本轮](Review/concourse-Concourse-after.webp) | 4.48 → 4.35 | 226.22 → 246.05 | 222.85 → 241.89 | 1762.4 → 1865.86 | 2481.75 → 2609.75 |
| 候机钟 | [原](Review/airport-GateClock.webp) / [本轮](Review/concourse-GateClock-after.webp) | 4.53 → 4.42 | 223.89 → 242.5 | 221.35 → 234.8 | 1775.43 → 1885.57 | 2481.75 → 2617.75 |
| 机坪 | [原](Review/airport-Flightline.webp) / [本轮](Review/concourse-Flightline-after.webp) | 5.36 → 5.4 | 188.53 → 194.23 | 185.24 → 194.75 | 1722.3 → 1836.66 | 2457.75 → 2593.75 |
| 自动步道 | [原](Review/airport-Walkway.webp) / [本轮](Review/concourse-Walkway-after.webp) | 4.35 → 4.25 | 232.37 → 245.54 | 228.68 → 240.98 | 1747.38 → 1891.32 | 2481.75 → 2606.75 |
| 登机闸口 | [原](Review/airport-Boarding.webp) / [本轮](Review/concourse-Boarding-after.webp) | 4.95 → 4.86 | 203.84 → 219.76 | 202.35 → 211.69 | 1739.12 → 1860.62 | 2457.75 → 2585.75 |
| 廊桥 | [原](Review/airport-JetBridge.webp) / [本轮](Review/concourse-JetBridge-after.webp) | 4.59 → 3.97 | 220.64 → 301.56 | 219.43 → 287.3 | 1742.92 → 1858.05 | 2457.75 → 2593.75 |
| 积沙出口 | [原](Review/airport-Sandfall.webp) / [本轮](Review/concourse-Sandfall-after.webp) | 4.59 → 4.34 | 220.18 → 238.97 | 217.0 → 236.05 | 1726.36 → 1842.18 | 2457.75 → 2585.75 |
| 乘梯过程 | [原](Review/airport-StepRide.webp) / [本轮](Review/concourse-StepRide-after.webp) | 4.28 → 4.27 | 247.08 → 249.41 | 239.94 → 242.56 | 1847.72 → 1920.98 | 2489.75 → 2610.75 |

十一组固定机位的帧率中位数从 4.48 变为 4.34 FPS，GPU P95 中位数从 222.85 变为 240.98 毫秒。另有[12 月 31 日的 48 帧样本](Review/crossing-benchmark.csv)，六个重合的固定机位中位数从 4.54 变为 4.21 FPS。不同采样长度仅供参考。

乘梯跟拍 12.4 米，1% low 为 2.91 FPS。十四组样本纹理最高 1942.62 MiB，纹理池未超预算。Vulkan 分配峰值最高 2626.75 MB，与纹理用量有重叠。此核显在本档位无法流畅运行，Windows 4 GB 独显尚未实测。

### 上一轮样片

2026 年 12 月 28 日，UE 5.7.4 编辑器游戏进程。Linux、Vulkan、AMD Radeon Graphics 核显（RADV RENOIR）。[机场采样记录](Review/airport-benchmark.csv)包括 11 个固定机位和一段扶梯实测。每个机位预热后采样 64 帧。1600 × 900 原生分辨率、100% 屏幕比例、Lumen 全局光及反射、体积雾和最高阴影。

### 同一机位的两次拍摄

左图为机场刚搭好时的 UE5 画面，右图为本次修改后。两侧使用同一机位，含预设的机关状态。只缩放、拼接和压缩。第一版部分重复摆放的模型丢失材质，已修复导入材质的实例化支持。右图的 12 份渲染日志均未发现着色器编译失败或默认材质回退。

- [行李大厅](Review/airport-ClaimHall-pair.webp)、[转盘](Review/airport-Carousel-pair.webp)和[值机区](Review/airport-Departures-pair.webp)补齐了滚筒、托架、排队护栏与手推车。修复了失物招领和办理值机两块方向牌只剩黑底的问题。行李大厅近黑像素由 6.43% 降至 0.72%。
- [扶梯入口](Review/airport-Escalators-pair.webp)将整面青砖改成木饰面、通风百叶与高窗。单独提取原扶梯的一组踏面和踢板，沿两条反向链条布置 64 级。计入碰撞的是连续斜坡，角色上楼时视角不随梯级起伏。近黑像素由 13.90% 降至 0.07%。
- [二楼回廊](Review/airport-Concourse-pair.webp)与[自动步道](Review/airport-Walkway-pair.webp)能看到玻璃栏板后方的分拣区、窗格投影和停机位。二楼的梁底和近景暗面仍然偏暗。窗外楼群和远处机库有明显的重复排列。
- [候机钟](Review/airport-GateClock-pair.webp)改用原模型的盘面与带配重的长针。开关有独立外壳和灯，减速区域铺旧地毯。机坪为了避开窗框单独调整了相机位置，只列新机位。
- [M17](Review/airport-Boarding-pair.webp)换为可滑动的双扇玻璃门。[廊桥](Review/airport-JetBridge-pair.webp)沿上沿布线，两侧风积沙向中央逐渐变薄。沙丘表面用 31,648 个三角形承载扫描沙纹，陶罐、碎石、石板和断柱来自沙漠章节的原件。

### 材质和曝光

| 表面 | 粗糙度 | 法线强度 | 大范围明暗变化尺度 |
|---|---:|---:|---:|
| 花岗岩地板 | 0.25–0.54 | 0.33 | 7.13 米 |
| 机坪拉毛混凝土 | 0.76–0.90 | 0.53 | 8.50 米 |
| 候机钟下的地毯 | 0.78–0.92 | 0.57 | 5.79 米 |
| 廊桥积沙 | 0.78–0.92 | 0.65 | 6.13 米 |

间接光系数 0.68，曝光中心 3.26 EV100，白平衡 6380 K，对比度 1.09，饱和度 0.84，颗粒 0.105，色散 0.19，Bloom 0.18，体积雾密度 0.014。镜头暗角和动态模糊均为零。[灰度及四角读数](Review/airport-luminance.csv)取自原始 PNG。近黑面积按原始截图全范围灰度 0 至 5 统计，包含黑色物体和真实投影。候机钟右上角仍是较深的梁底阴影，右上方 15% 宽、15% 高区域的平均灰度为 5.8。

### 最高画质采样

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [行李大厅](Review/airport-ClaimHall.webp) | 0.72% | 4.28 | 4.03 | 237.38 | 234.93 | 1833.29 | 2473.75 |
| [转盘](Review/airport-Carousel.webp) | 0.02% | 4.28 | 4.17 | 238.36 | 233.55 | 1813.66 | 2481.75 |
| [值机柜台](Review/airport-Departures.webp) | 1.26% | 4.36 | 4.23 | 233.06 | 230.23 | 1811.95 | 2481.75 |
| [扶梯起点](Review/airport-Escalators.webp) | 0.07% | 4.19 | 4.00 | 241.18 | 238.46 | 1826.94 | 2473.75 |
| [二楼分流台](Review/airport-Concourse.webp) | 5.79% | 4.48 | 4.36 | 226.22 | 222.85 | 1762.40 | 2481.75 |
| [候机钟](Review/airport-GateClock.webp) | 3.57% | 4.53 | 4.41 | 223.89 | 221.35 | 1775.43 | 2481.75 |
| [机坪](Review/airport-Flightline.webp) | 1.72% | 5.36 | 5.28 | 188.53 | 185.24 | 1722.30 | 2457.75 |
| [自动步道](Review/airport-Walkway.webp) | 0.47% | 4.35 | 4.23 | 232.37 | 228.68 | 1747.38 | 2481.75 |
| [登机闸口](Review/airport-Boarding.webp) | 0.02% | 4.95 | 4.65 | 203.84 | 202.35 | 1739.12 | 2457.75 |
| [廊桥](Review/airport-JetBridge.webp) | 0.73% | 4.59 | 4.19 | 220.64 | 219.43 | 1742.92 | 2457.75 |
| [积沙出口](Review/airport-Sandfall.webp) | 0.45% | 4.59 | 4.42 | 220.18 | 217.00 | 1726.36 | 2457.75 |
| [乘梯过程](Review/airport-StepRide.webp) | 2.39% | 4.28 | 2.76 | 247.08 | 239.94 | 1847.72 | 2489.75 |

扶梯按 64 个采样步长走完水平 12.40 米、垂直 5 米，检查角色、相机和上平台位置。下平台、坡段和上平台分别采到 10、44、10 帧，P95 依次为 230.74、250.87、238.96 毫秒。整段平均 4.28 FPS，最慢的一帧 362.54 毫秒。64 帧样本里的 1% low 只取了最慢一帧，长时间表现仍需复测。

12 个机位的游戏线程 P95 为 3.38 至 6.48 毫秒，GPU P95 为 185.24 至 239.94 毫秒。这台核显的主要限制落在 GPU。纹理流送池超额均为零。Vulkan 分配峰值含共享内存，不能据此判断一张 4 GB 独显的显存是否足够。Windows D3D12 采样按每次读取的预算和用量计算可用空间，表内本机不支持的列留空。预算变动、超额、无读数、回落与日志校验已做独立测试，Windows 接口未上机验证。

### 交互和通行

- 独立进入时拿取巡检灯，连续换关时保留从办公室带来的灯。两次分走 C、W 两翼。按当前绑定的交互键后立刻移开视线 151 度，检查行李、柜台、开关、印章和验票机的结果。取景器对三块机号牌分别做遮挡检测。
- 角色从出生点经扶梯、候机钟和窗边通道走到验票机前，两条路线分别为 157.67 和 157.72 米。首次测试路线穿过柱心，实机碰撞拦下角色。重排绕柱路点后，两侧均通过。另测双向扶梯、蹲姿随步道穿过扫描架、站立触发逆转，以及闸门开闭前后的廊桥可达范围。交互检查会重新放置角色，步行段单独连续运行，未将两者算作真人通关时间。
- 6 件行李、3 条航班记录、2 个候机区、3 个机号、6 个停针时段组成 648 种分配。以 5、30、60、144 Hz 运行，共 2592 组独立 C++ 测试。覆盖拿错箱子、十圈转存、错翼、误认机号、离开取景器、盖错章、误机顺延、换向和重新验票。

UE 单图检查覆盖 17 个可玩章节和泳池、岩洞、雾夜街道 3 张成像测试图。连续换关复测从 Level 0 到 Level 36 共 17 关通过。以上流程使用无渲染游戏进程，与 Vulkan 截图采样分开。原版自动测试 428 项通过。UE 版多人、完整背包、Windows 4 GB 独显和熟悉路线的玩家用时尚未验收。

## Level 46 阿拉伯沙漠

### 沙上的水线 · 2027 年 1 月 1 日

沙暴来了，手上只剩一口水。可以等沙灵靠近，直接朝它泼。也可以瞄准脚下，先给同伴留一块能喘口气的地方。沙灵会绕路，水迹一干就能闯回来。井边可以补满水壶。

[刚泼下的水](Review/wadi-WetTrack.webp) · [只剩 0.59 秒](Review/wadi-Evaporating.webp) · [实拍来源和授权](Scans/Wadi/sources.json) · [检查记录](Review/wadi-check.txt) · [机位数据](Review/wadi-benchmark.csv)

- 视线朝下时用交互键泼水。可操作的物件和能直接泼中的沙灵优先。每壶可用三次，水迹半径 1.46 米，正午约 7 秒、黎明 9 秒、夜里约 12 秒。全队同时最多三处，太近或已满时不扣水。水洼只会挡住穿过它的路线，绕到身侧的沙灵依旧能扑过来。
- 地表叠加两组航拍和三组近距离实拍，营地、石滩、低洼处的颗粒粗细不同。岩架和风蚀石柱换成两种砂岩，沙灵沿用原模型并加上泥地裂纹。第一次试拍的湿沙太黑，掠射时亮得像油。现在湿区的粗糙度从 0.361 起，保留大部分沙纹，最后 1.34 秒从边缘退去。岩块和沙灵都用场景光，不给怪物补发光轮廓。
- 单关检查让沙灵绕过直径 2.92 米的湿区，直线 6.20 米改走 7.32 米的三段路。干燥后在同一份同步数据上复查直路和倒计时。双人测试中，队员先救人再泼地，水从三份减到一份，房主仍有三份。还检查了高温倒地、由队友继续校准罗盘以及全员倒地后重开。
- 第一次四人接力超时，罗盘手当时已倒地，四端已进信号阶段。现有记录不能确定死因。调整脚本，让后加入的玩家在无沙暴时上坡，读完罗盘回绿洲等候，位置更新只发给操作该角色的客户端。另一次四端都报告完成，但本地缓存服务中断，作废重跑。最终连续两轮通过。四人均为本机 UE 进程，UDP 回环，每端发包延迟 35–55 毫秒并模拟 1% 丢包。手动操作和异地联机未验。
- 单关检查第一轮跑过 30 关，启动夜景检查图时 UE 收到 Signal 11，原因未确认。另一次检查在 Level 63 通过后失去了本地缓存连接。让全流程检查独立启动缓存后，全套通过，包括 3 张检查图、30 关的物品、到达和切关检查及两个结局。启动时仍可见两条没有用例名的 `LogAutomationTest: Error: Condition failed`。性能和交互分开采集，自动测试会跳过部分移动，不能用于估算玩家用时。

下表为同一台 Linux Renoir 核显上的两轮 UE 5.7.4 Vulkan 采样。两轮均为 1600 × 900 原生，Lumen 间接光与反射、体积雾和最高阴影，每个机位 64 帧。[原始基准](Review/desert-benchmark.csv)与本轮不在同一天录制，部分采样与无渲染测试并行。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 沙漠玫瑰营地 | [原](Review/desert-RoseCamp.webp) / [本轮](Review/wadi-RoseCamp-after.webp) | 4.72 → 3.84 | 215.13 → 302.02 | 212.38 → 292.38 | 1702.79 → 1903.83 | 2470.65 → 2598.65 |
| 罗盘台地 | [原](Review/desert-Bluff.webp) / [本轮](Review/wadi-Bluff-after.webp) | 4.59 → 4.39 | 234.62 → 246.14 | 232.13 → 242.05 | 1704.49 → 1884.5 | 2342.65 → 2478.65 |
| 绿洲 | [原](Review/desert-Oasis.webp) / [本轮](Review/wadi-Oasis-after.webp) | 4.41 → 4.15 | 230.23 → 264.97 | 228.67 → 263.01 | 1703.28 → 1901.32 | 2470.65 → 2606.65 |
| 量水罐 | [原](Review/desert-Vessels.webp) / [本轮](Review/wadi-Vessels-after.webp) | 4.5 → 4.36 | 225.76 → 243.21 | 223.35 → 238.45 | 1706.85 → 1901.9 | 2478.65 → 2606.65 |
| 石柱庭院 | [原](Review/desert-Meridian.webp) / [本轮](Review/wadi-Meridian-after.webp) | 4.96 → 4.74 | 204.18 → 223.61 | 202.59 → 220.59 | 1742.27 → 1901.36 | 2486.65 → 2614.65 |
| 风塔 | [原](Review/desert-Windward.webp) / [本轮](Review/wadi-Windward-after.webp) | 4.91 → 4.6 | 206.57 → 231.29 | 204.94 → 228.9 | 1681.47 → 1888.51 | 2462.65 → 2590.65 |
| 沙灵 | [原](Review/desert-DustWall.webp) / [本轮](Review/wadi-DustWall-after.webp) | 5.07 → 4.55 | 200.25 → 238.73 | 197.94 → 233.17 | 1685.68 → 1894.22 | 2462.65 → 2598.65 |
| 夜间观测台 | [原](Review/desert-Observatory.webp) / [本轮](Review/wadi-Observatory-after.webp) | 5.78 → 5.45 | 175.78 → 198.78 | 174.49 → 197.12 | 1623.14 → 1827.92 | 2318.65 → 2454.65 |
| 雪线山口 | [原](Review/desert-FrostPass.webp) / [本轮](Review/wadi-FrostPass-after.webp) | 5.15 → 4.96 | 202.04 → 219.0 | 196.04 → 214.44 | 1594.82 → 1798.95 | 2310.65 → 2446.65 |

九个机位的帧率中位数从 4.91 变为 4.55 FPS，GPU P95 中位数从 204.94 变为 233.17 毫秒。另有[六个重合机位的 48 帧记录](Review/crossing-benchmark.csv)，帧率中位数从 4.90 变为本轮的 4.47 FPS。采样长度不同，只供参考。

十一组样本中，纹理峰值 1903.83 MiB，纹理池没有超额。Vulkan 分配峰值最高 2614.65 MB，不能与纹理相加。本机核显无法流畅运行这档画质。Windows 4 GB 独显尚未实测。

### 上一轮样片

离开廊桥后，可以看见前方的营地。罗盘在岩脊上，手泵在下方的绿洲，两处可以任选先后。走到石柱群时，附近投影的位置既能帮玩家分辨柱高，也能提供躲避日晒的路线。放出信号后风沙会掩住地面，沿着塔上的灯还能辨认山口。

### 画面对比

每组左侧为较早的 UE 实拍，右侧为本轮复测。抽查了以下三处变化。

- [营地](Review/desert-RoseCamp-pair.webp) · [石柱](Review/desert-Meridian-pair.webp) · [山口](Review/desert-FrostPass-pair.webp)。调低近侧岩脊，校准正午和夜间全景亮度。按岩面坡度分配山口积雪，在信号灯下补上岩台。砂岩保留原有层理，叠加石面扫描的细碎裂纹，削弱正对太阳时的整片反光。
- [绿洲](Review/desert-Oasis-pair.webp) · [罗盘](Review/desert-Bluff-pair.webp) · [水罐](Review/desert-Vessels-pair.webp) · [风塔](Review/desert-Windward-pair.webp)。清掉道具模型自带的草和土底，逐件对齐手泵、罐子、托架和柱顶。风声只保留一个播放实例，走路、跑步、落沙使用三段有授权的脚步录音。
- [沙暴](Review/desert-DustWall-pair.webp) · [夜间观测](Review/desert-Observatory-pair.webp)。在不同天气中检查沙灵、灯组和远处的山脊。保留风沙的空间遮挡，镜头暗角强度为零。

罗盘、水罐、风塔的左图取自首轮九机位测试，另外六张左图取自更早的试拍。绿洲、沙暴和观测台调整了眼高或方向，不能直接做逐像素差值。详见[灰度与四角亮度](Review/desert-luminance.csv)。

### 实机采样

Linux，AMD Renoir 核显，UE 5.7.4 Vulkan，1600 × 900，屏幕比例 100%，Lumen 全局光照与反射、体积雾、阴影等级 4。每个机位预热后采 64 帧，共 576 帧。1% low 对这批短样本只反映最慢的一帧。[原始分项记录](Review/desert-benchmark.csv)

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [沙漠玫瑰营地](Review/desert-RoseCamp.webp) | 0.62% | 4.72 | 4.60 | 215.13 | 212.38 | 1702.79 | 2470.65 |
| [罗盘台地](Review/desert-Bluff.webp) | 0.00% | 4.59 | 3.90 | 234.62 | 232.13 | 1704.49 | 2342.65 |
| [绿洲](Review/desert-Oasis.webp) | 0.06% | 4.41 | 4.12 | 230.23 | 228.67 | 1703.28 | 2470.65 |
| [量水罐](Review/desert-Vessels.webp) | 0.00% | 4.50 | 4.42 | 225.76 | 223.35 | 1706.85 | 2478.65 |
| [石柱庭院](Review/desert-Meridian.webp) | 0.00% | 4.96 | 4.82 | 204.18 | 202.59 | 1742.27 | 2486.65 |
| [风塔](Review/desert-Windward.webp) | 0.00% | 4.91 | 4.77 | 206.57 | 204.94 | 1681.47 | 2462.65 |
| [沙灵](Review/desert-DustWall.webp) | 0.18% | 5.07 | 4.95 | 200.25 | 197.94 | 1685.68 | 2462.65 |
| [夜间观测台](Review/desert-Observatory.webp) | 3.02% | 5.78 | 5.65 | 175.78 | 174.49 | 1623.14 | 2318.65 |
| [雪线山口](Review/desert-FrostPass.webp) | 0.01% | 5.15 | 4.65 | 202.04 | 196.04 | 1594.82 | 2310.65 |

平均帧率为 4.41 至 5.78 FPS。游戏线程 P95 为 2.40 至 3.27 毫秒，GPU P95 为 174.49 至 232.13 毫秒。瓶颈主要在这台机器的核显。九处纹理流送池都没有超额，Vulkan 分配量包含共享内存。Windows 4 GB 独显仍需要实机采样，当前无法确认最高画质下稳定运行。

### 行走、遭遇和换关

- UE 游戏进程分别从营地出生和从机场进入。检查四处沙窝、视线遮挡、失去目标后搜索与撤离、泼水驱散、同一场风暴内不再出现、气温失衡和携灯重试。
- 逐一验证五处观察位置到三组山灯的 15 条视线，检查望远镜识别、错误目标重试、绞盘升起前后的山口碰撞。另走一遍 254.3 米的连续路线验证地形和通行。交互测试会切换位置，步行测试不计解谜时间。
- 独立规则测试通过 72 组，覆盖两条起步路线、三种石柱排列、三组山灯和四档时间步长。18 关单图、3 张画面测试图和 18 关连续换关均已通过，无渲染的玩法回归与 Vulkan 采样分别运行。原版自动测试 428 项通过。UE 版多人、背包和熟练玩家实测用时待验。

## Level 93 顶峰

### 冰缝里的撑杆 · 2027 年 1 月 1 日

两条冰道轮流张开，原先看准时机就能过。入口现在有一瓶压缩气和两只阀轮。开哪一侧由队员决定，另一侧仍随冰面收紧。先过的人能回头看队友，最后一个也可以等下一次自然张开。

[阀轮和导管](Review/whiteout-Spreaders.webp) · [泄压时的套筒](Review/whiteout-BleedOff.webp) · [八组实拍材料](Scans/Whiteout/sources.json)

- 净宽达到 2.32 米才能撑开。提前按不会耗掉气瓶。成功后保持 8 秒，末尾 2 秒泄压，听到漏气声要看冰面。两侧共用一瓶，失败后在冰道检查点补回。无需拾取和管理新道具。
- 雪面叠加航拍地形、风蚀硬壳和近距离积雪。临近帐篷能看清布纹，山口和避雪岩有独立的岩层走向。第一次近拍发现活塞提前分离。调整套筒、密封圈和两端支座后，泄压中段仍有 26 厘米套接。
- 检查了 864 种路线和 24,064 组冰道状态。单关测试在冰道自然宽度为零时检查穿越。双人测试由一人开阀、另一人进入冰道，两端分别读到 2.32 米，再调台、呼叫、走上云桥。雪崩测试还检查了幸存者继续取卡和全员遇难后的恢复。猎犬测试由两人各照一次手电。
- 主工程第一次增量编译仅重建两个源文件，载入雪山时在读取音效表的位置崩溃。旧文件的时间戳让共享头文件早于部分编译产物。重新编译游戏模块后，单关和双人均能启动。另一次联机测试在阀轮处超时。现已让轮辐中间也能触发交互，测试角色落稳再按一次，实际玩家操作不加延时。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/summit-benchmark.csv)和[本轮数据](Review/whiteout-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 林线营地 | [原](Review/summit-TreeLine.webp) / [本轮](Review/whiteout-TreeLine-after.webp) | 4.75 → 4.12 | 214.29 → 268.62 | 213.99 → 266.94 | 1654.55 → 1907.56 | 2347.78 → 2613.78 |
| 雪坑 | [原](Review/summit-SnowSearch.webp) / [本轮](Review/whiteout-SnowSearch-after.webp) | 5.25 → 4.62 | 193.42 → 247.98 | 192.92 → 247.79 | 1654.81 → 1901.27 | 2355.78 → 2493.78 |
| 吊桥 | [原](Review/summit-RopeSpan.webp) / [本轮](Review/whiteout-RopeSpan-after.webp) | 5.04 → 4.43 | 200.45 → 254.34 | 199.36 → 242.88 | 1665.89 → 1913.69 | 2355.78 → 2621.78 |
| 雪崩 | [原](Review/summit-PowderRun.webp) / [本轮](Review/whiteout-PowderRun-after.webp) | 5.41 → 5.03 | 187.21 → 213.43 | 185.74 → 211.16 | 1642.11 → 1933.29 | 2347.78 → 2613.78 |
| 红帐篷 | [原](Review/summit-RedTent.webp) / [本轮](Review/whiteout-RedTent-after.webp) | 5.49 → 4.84 | 184.05 → 230.54 | 183.27 → 224.12 | 1630.95 → 1877.64 | 2339.78 → 2469.78 |
| 冰川 | [原](Review/summit-IceChute.webp) / [本轮](Review/whiteout-IceChute-after.webp) | 5.0 → 4.73 | 201.7 → 221.44 | 200.54 → 218.77 | 1626.46 → 1882.59 | 2331.78 → 2597.78 |
| 上站电台 | [原](Review/summit-AlpineRadio.webp) / [本轮](Review/whiteout-AlpineRadio-after.webp) | 6.19 → 5.87 | 163.89 → 183.34 | 162.26 → 179.47 | 1619.94 → 1866.13 | 2203.78 → 2469.78 |
| 云桥 | [原](Review/summit-CloudWalk.webp) / [本轮](Review/whiteout-CloudWalk-after.webp) | 5.87 → 5.66 | 177.1 → 186.42 | 171.1 → 184.59 | 1564.68 → 1810.92 | 2187.78 → 2453.78 |

八处固定机位的帧率中位数从 5.33 变为 4.79 FPS，GPU P95 中位数从 189.33 变为 221.44 毫秒。另有[上轮的六个机位](Review/alpine-benchmark.csv)也出现在本轮，帧率中位数从 5.11 变为 4.79 FPS。上轮每处记录 48 帧，采样长度不同。

十个机位中纹理峰值为 1933.29 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2621.78 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/whiteout-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

从山脚的砂岩和冷杉往上走，营地的灯火逐渐让位给山脊的反光。雪崩经过时，近处的雪会越过岩石两侧，避险位置以角色到山坡的实际遮挡为准。过冰川后，木桥上先出现下一关的灯线和栏杆。

### 实拍对比

每组左边为较早一次 UE 运行时画面，右边为复测。林线左图来自材质检查未通过的一轮，远山和提灯玻璃当时使用了引擎默认材质。其余七张左图来自修复这两种材质后的第一轮。冰缝机位向左移到能看见入口的地方，其余七组机位未移动。

- [林线营地](Review/summit-TreeLine-pair.webp)和[雪坑](Review/summit-SnowSearch-pair.webp)保留枝叶纹理的透明区域。雪堆原先是能首尾拼接的路边模型，改过两端的形状后，放在坡上不再露出平切截面。
- [吊桥](Review/summit-RopeSpan-pair.webp)和[雪崩](Review/summit-PowderRun-pair.webp)用同一处山坡。桥上的镂空木板有独立的下垂碰撞面。十三组滑动的积雪按当前地形调整俯仰，七团局部雾跟着雪线移动。
- [红帐篷](Review/summit-RedTent-pair.webp)前的灯向外移开，让出猎犬的头部轮廓。[冰缝](Review/summit-IceChute-pair.webp)用了 Ice003 的颜色、法线和粗糙度。两侧冰壁的移动和实际通道宽度使用同一时钟。
- [电台](Review/summit-AlpineRadio-pair.webp)用两只独立开关调频，右后方的抛物面天线跟着玩家手动调整。[木桥](Review/summit-CloudWalk-pair.webp)沿栏杆架起灯线，在桥下和远端分开放置云层。远处山脊轮廓仍有明显棱角。

### 实机采样

Linux，AMD Renoir 核显，UE 5.7.4 Vulkan，1600 × 900，原生分辨率，Lumen 全局光照与反射、体积雾、阴影等级 4。预热后每处取 64 帧，共 512 帧。木桥单独补测并替换上一轮数据，其他七处沿用雪堆调整后的记录。短采样的 1% low 仅反映最慢一帧。固定机位未测量全程跑动的帧时间。

[原始分项记录](Review/summit-benchmark.csv) · [灰度与四角亮度](Review/summit-luminance.csv)

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [林线营地](Review/summit-TreeLine.webp) | 0.07% | 4.75 | 4.64 | 214.29 | 213.99 | 1654.55 | 2347.78 |
| [雪坑](Review/summit-SnowSearch.webp) | 0.04% | 5.25 | 4.81 | 193.42 | 192.92 | 1654.81 | 2355.78 |
| [吊桥](Review/summit-RopeSpan.webp) | 0.03% | 5.04 | 4.98 | 200.45 | 199.36 | 1665.89 | 2355.78 |
| [雪崩](Review/summit-PowderRun.webp) | 0.01% | 5.41 | 5.31 | 187.21 | 185.74 | 1642.11 | 2347.78 |
| [红帐篷](Review/summit-RedTent.webp) | 0.0% | 5.49 | 5.39 | 184.05 | 183.27 | 1630.95 | 2339.78 |
| [冰川](Review/summit-IceChute.webp) | 0.01% | 5.00 | 4.92 | 201.70 | 200.54 | 1626.46 | 2331.78 |
| [上站电台](Review/summit-AlpineRadio.webp) | 0.0% | 6.19 | 6.05 | 163.89 | 162.26 | 1619.94 | 2203.78 |
| [云桥](Review/summit-CloudWalk.webp) | 0.0% | 5.87 | 5.49 | 177.10 | 171.10 | 1564.68 | 2187.78 |

本机各机位平均帧率为 4.75 至 6.19 FPS，游戏线程 P95 为 2.55 至 3.23 毫秒，GPU P95 为 162.26 至 213.99 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

### 玩法与换关

- 规则测试跑过 864 种组合，覆盖三个信号位置、两个绳桩、九个频道、两条冰道、帐篷是否有猎犬和四种时间步长。补测了没挂绳、触发雪崩后站在空地、岩石遮挡、失足、缺氧、冻僵和重新发报。
- UE 进程分别从林线出生和从沙漠进入。交互检查经由玩家按键和 246 厘米视线，点击后立即转头。另用角色移动组件从营地沿两条路线连续走到木桥，实测 289.4 米和 280.1 米。交互测试和连续行走分开运行，里程不代表通关耗时。
- 19 关单图、3 张画面测试图、19 关连续换关与手电状态检查通过。原版自动测试 428 项通过。UE 版多人、完整背包和熟练玩家计时仍待验证。

## Level 63 宁静

### 一阵风掠过断桥 · 2027 年 1 月 1 日

最后三座断桥，想听就坐下听流水。听不清时也可以抬头看。坐上长椅后，棚架上的落叶飞向三座桥，其中两股被风托起来，一股越过断口后急速下沉。看错方向可以起身再坐，风停了就能再试。走到桥边直接跳的路线仍然可用。

[长椅上的视线](Review/stillness-LeafGust.webp) · [桥沿下沉气流](Review/stillness-LeafDrop.webp) · [木料和树叶原图记录](Scans/Stillness/sources.json)

- 桥面使用白橡木、风化板和掉漆的旧木。木纹、粗糙度和法线随转桥一起转。扶栏上缘有手掌磨出来的光泽，长椅接触潮气的部位偏暗。两种落叶都取自同一棵实拍树的叶片图集。透光、翻转和弯曲受叶脉方向约束。第一轮桥面着色器用了保留字，UE 替换过默认材质。修正后重新导入和采样，表中没有采用失败画面。
- 坐到最后一张长椅会掀起 39 片叶子。队员能在桥面上一起看，起身不会中断这阵风。同步数据用一个字节记录进度，每格 40 毫秒。叶子位置由各端算出。一次八秒，期间再坐不会重置队友看到的画面。
- 自动检查覆盖 288 种路线、93,600 个叶片采样点和 2,400 个同步时刻。听者背向水声时，验证两处上升、一处下沉，不能替玩家把雾散开。两人一起测试时由队员坐下，房主留在另一边观察。随后两人都进入百窗庭。另测四人进场后抓绳人离开，由后来的人接手。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/aerie-benchmark.csv)和[本轮数据](Review/stillness-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 云端长椅 | [原](Review/aerie-StillAir.webp) / [本轮](Review/stillness-StillAir-after.webp) | 4.09 → 3.83 | 247.13 → 281.41 | 245.61 → 283.16 | 1621.34 → 1722.8 | 2170.38 → 2314.38 |
| 侧风栈道 | [原](Review/aerie-Crosswind.webp) / [本轮](Review/stillness-Crosswind-after.webp) | 4.77 → 4.57 | 211.01 → 231.96 | 209.35 → 228.51 | 1567.02 → 1660.88 | 2162.38 → 2298.38 |
| 滑轮组 | [原](Review/aerie-SkyTackle.webp) / [本轮](Review/stillness-SkyTackle-after.webp) | 4.97 → 4.72 | 202.51 → 223.27 | 201.23 → 219.96 | 1590.14 → 1689.15 | 2170.38 → 2314.38 |
| 观藤台 | [原](Review/aerie-VineGlass.webp) / [本轮](Review/stillness-VineGlass-after.webp) | 4.78 → 4.48 | 210.27 → 231.8 | 209.08 → 227.27 | 1579.61 → 1601.02 | 2180.38 → 2180.38 |
| 三块踏板 | [原](Review/aerie-OakKeys.webp) / [本轮](Review/stillness-OakKeys-after.webp) | 4.8 → 4.46 | 210.75 → 232.46 | 209.41 → 229.23 | 1604.5 → 1628.88 | 2291.38 → 2299.38 |
| 旋桥 | [原](Review/aerie-Turning.webp) / [本轮](Review/stillness-Turning-after.webp) | 4.96 → 4.59 | 203.19 → 234.85 | 205.11 → 230.46 | 1609.29 → 1635.4 | 2299.38 → 2307.38 |
| 横杆 | [原](Review/aerie-Overhand.webp) / [本轮](Review/stillness-Overhand-after.webp) | 5.32 → 5.05 | 189.65 → 214.97 | 188.32 → 210.84 | 1597.82 → 1624.94 | 2290.38 → 2298.38 |
| 木廊桥 | [原](Review/aerie-Underpass.webp) / [本轮](Review/stillness-Underpass-after.webp) | 4.86 → 4.4 | 207.11 → 254.86 | 205.69 → 243.49 | 1576.88 → 1673.23 | 2162.38 → 2298.38 |
| 窗井 | [原](Review/aerie-WindowWell.webp) / [本轮](Review/stillness-WindowWell-after.webp) | 5.59 → 5.13 | 180.59 → 207.66 | 179.59 → 204.35 | 1573.36 → 1594.8 | 2171.38 → 2179.38 |

九处固定机位的帧率中位数从 4.86 变为 4.57 FPS，GPU P95 中位数从 205.69 变为 228.51 毫秒。另有[上轮的六个机位](Review/alpine-benchmark.csv)也出现在本轮，帧率中位数从 4.84 变为 4.54 FPS。上轮每处记录 48 帧，采样长度不同。

十一个机位中纹理峰值为 1722.80 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2314.38 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/stillness-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

雪线上的木桥一直通到长椅前。山上的灯线还在，身边的积雪已经换成了常春藤。坐下时风声变小，能听出左右两条桥哪一边风更大。太阳缓慢改变方位，越过转桥时，窗井已经出现在桥下。

### 实拍对比

左边是本关第一轮 UE5 实拍，右边是复测。前六处保持相同的机位和朝向。转桥移开了挡住视野的灯笼并调整取景，窗井的俯角从 58 度调到 56 度。滑轮在第一轮后加入，只提供新版实拍。

- [云端长椅](Review/aerie-StillAir-pair.webp)和[侧风栈道](Review/aerie-Crosswind-pair.webp)增加了木架、斜撑、藤叶和一盏靠地的灯。灯照亮脚边的导向绳，长椅后的栈道仍能看清。风口一侧缺少外栏杆，藤条偏转和人物受风使用同一阵风。
- [观藤台](Review/aerie-VineGlass-pair.webp)能看见藤帘的开合。[踏板](Review/aerie-OakKeys-pair.webp)每块都有独立的木纹、绳圈和行程。亮部来自天空和木板边缘的反光。对照时也要留意左侧藤叶可能挡住灯，使用望远镜后可以自由转头。
- [上层横杆](Review/aerie-Overhand-pair.webp)与[下层廊桥](Review/aerie-Underpass-pair.webp)在同一处空隙分叉。上层能看见远处断桥，下层靠屋檐、光斑与纸灯区分前后。远处藤墙仍能看出重复的长条轮廓，阳光下的廊桥屋顶也偏亮。
- [转桥](Review/aerie-Turning-pair.webp)的镜头向侧方移了 1.26 米，前移 23 厘米，水平转角从 10 度改到 9 度。桥面、栏杆和承重面共同绕轴旋转。[窗井](Review/aerie-WindowWell-pair.webp)旧图末端有灰色方格，原因是合批时把隐藏的碰撞块画了出来。现在木板一直铺到边缘，雾下仍能辨认窗格。
- [滑轮和木梯](Review/aerie-SkyTackle.webp)能从下方沿绳追到三件吊物。交互后可以立即移开视线，后退的实际距离决定吊物下降多少。

### 实机采样

Linux，AMD Renoir 核显，UE 5.7.4 Vulkan，1600 × 900 原生分辨率，Lumen 全局光照与反射、体积雾、阴影等级 4。预热后每处取 64 帧，共 576 帧。每处的 1% low 只反映最慢一帧。固定机位不覆盖奔跑和加载时的卡顿。

[逐机位记录](Review/aerie-benchmark.csv) · [灰度与四角亮度](Review/aerie-luminance.csv)

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [云端长椅](Review/aerie-StillAir.webp) | 0.72% | 4.09 | 4.03 | 247.13 | 245.61 | 1621.34 | 2170.38 |
| [侧风栈道](Review/aerie-Crosswind.webp) | 0.0% | 4.77 | 4.73 | 211.01 | 209.35 | 1567.02 | 2162.38 |
| [滑轮组](Review/aerie-SkyTackle.webp) | 0.06% | 4.97 | 4.93 | 202.51 | 201.23 | 1590.14 | 2170.38 |
| [观藤台](Review/aerie-VineGlass.webp) | 1.28% | 4.78 | 4.75 | 210.27 | 209.08 | 1579.61 | 2180.38 |
| [三块踏板](Review/aerie-OakKeys.webp) | 0.01% | 4.80 | 4.70 | 210.75 | 209.41 | 1604.50 | 2291.38 |
| [旋桥](Review/aerie-Turning.webp) | 0.0% | 4.96 | 4.65 | 203.19 | 205.11 | 1609.29 | 2299.38 |
| [横杆](Review/aerie-Overhand.webp) | 0.2% | 5.32 | 5.21 | 189.65 | 188.32 | 1597.82 | 2290.38 |
| [木廊桥](Review/aerie-Underpass.webp) | 0.04% | 4.86 | 4.81 | 207.11 | 205.69 | 1576.88 | 2162.38 |
| [窗井](Review/aerie-WindowWell.webp) | 2.45% | 5.59 | 5.44 | 180.59 | 179.59 | 1573.36 | 2171.38 |

本机各机位平均帧率为 4.09 至 5.59 FPS，游戏线程 P95 为 2.57 至 3.14 毫秒，GPU P95 为 179.59 至 245.61 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

### 玩法与换关

- 规则测试覆盖 288 种组合，包括四种帧间隔、左右风向、六种灯序、三个出口和有无望远镜记录。另测六种滑轮走线下分别抓住三根绳的结果。
- 单图从入口捡起巡检灯。交互按下后马上转头 153 度，拉错绳松手重试，故意踩错第一块板，试过提前落闸后在回摆时停桥。横杆中途松手让角色自由落体，检查是否落回刚经过的平台、转桥是否仍能走，再从横杆过去。移动组件记录 259.0 米、游戏内 108.53 秒，里程排除了失足后的复位位移。
- 连续换关从雪山带灯进入，选另一侧的上坡和下层廊桥，换一组吊绳、踏板顺序和出口。移动组件记录 286.5 米、游戏内 120.52 秒。两次都先背对水声，再转身辨认水声和窗户。脚本以 2.98 米每秒直奔已知目标，一趟约两分钟，距熟练玩家十分钟的设计目标还有差距，未做真人计时。
- 20 关单图、3 张画面验证图、20 关连续换关和手电状态检查通过。原版自动测试 428 项通过。UE 版的多人和完整背包还在迁移计划中。

## Level 188 百窗庭

### 病区的推床可以停了 · 2027 年 1 月 1 日

玻璃后面的人会跟着脚步换窗。把推床送到两扇窗之间，踩下刹车，隔帘能替后面的人挡住视线。等队友靠过来，谁都能再松一次刹车。人还留在帘子外面，光靠近床沿也会被发现。

[脚刹近景](Review/sickbay-BrakeFoot.webp) · [从帘边看窗户](Review/sickbay-WardCover.webp) · [材质来源](Scans/Sickbay/sources.json)

- 视线从窗内追到每个人的上半身，检查穿过布面的位置和高度。停车后隔帘留在原地，来回两程都能随时停。滚轮声随车轮停止，往回走时也能听见。
- 天井外墙、诊室墙裙、灰泥隔墙和地砖各用独立的扫描材质。推床上贴近眼睛的隔帘、床单和金属件单独处理，保留其他关卡共用的原始材质。
- 单机让人影和隔帘对齐后停车 2.3 秒，检查滑移和帘边露身。双人测试中，房主停车，队友松闸，两人核对窗帘变化、冲洗底片，从海景窗进入日落海岸。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/court-benchmark.csv)和[本轮数据](Review/sickbay-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 入庭 | [原](Review/court-AtriumRain.webp) / [本轮](Review/sickbay-AtriumRain-after.webp) | 4.62 → 4.4 | 218.63 → 237.55 | 217.27 → 235.96 | 1748.84 → 1997.11 | 2330.38 → 2592.38 |
| 云桥旧窗 | [原](Review/court-CloudPrint.webp) / [本轮](Review/sickbay-CloudPrint-after.webp) | 4.91 → 4.74 | 205.12 → 226.29 | 204.66 → 217.94 | 1758.4 → 1982.75 | 2329.38 → 2594.38 |
| 电话室 | [原](Review/court-CallRoom.webp) / [本轮](Review/sickbay-CallRoom-after.webp) | 4.88 → 4.44 | 206.55 → 237.8 | 205.54 → 232.6 | 1753.34 → 2011.28 | 2320.38 → 2713.38 |
| 两折楼梯 | [原](Review/court-WardStairs.webp) / [本轮](Review/sickbay-WardStairs-after.webp) | 4.84 → 4.58 | 207.67 → 233.87 | 207.17 → 226.9 | 1750.05 → 2018.43 | 2320.38 → 2712.38 |
| 玻璃连廊 | [原](Review/court-GlassWalk.webp) / [本轮](Review/sickbay-GlassWalk-after.webp) | 4.27 → 3.71 | 235.91 → 297.73 | 235.92 → 294.54 | 1753.68 → 2005.09 | 2314.38 → 2577.38 |
| 庭院钟 | [原](Review/court-BorrowedTime.webp) / [本轮](Review/sickbay-BorrowedTime-after.webp) | 5.17 → 4.59 | 195.48 → 248.12 | 193.89 → 245.82 | 1772.03 → 2003.16 | 2449.38 → 2576.38 |
| 窗影 | [原](Review/court-Visitors.webp) / [本轮](Review/sickbay-Visitors-after.webp) | 4.84 → 4.41 | 208.19 → 250.56 | 206.4 → 245.2 | 1760.53 → 2020.43 | 2432.38 → 2696.38 |
| 暗房 | [原](Review/court-WardRed.webp) / [本轮](Review/sickbay-WardRed-after.webp) | 5.04 → 4.48 | 200.14 → 244.2 | 198.32 → 236.1 | 1729.96 → 2008.2 | 2320.38 → 2576.38 |
| 相片比对 | [原](Review/court-MissingPane.webp) / [本轮](Review/sickbay-MissingPane-after.webp) | 5.11 → 4.84 | 197.24 → 225.59 | 196.0 → 224.73 | 1717.51 → 1919.79 | 2329.38 → 2584.38 |
| 海景窗 | [原](Review/court-EveningTide.webp) / [本轮](Review/sickbay-EveningTide-after.webp) | 5.01 → 4.86 | 201.22 → 214.39 | 200.35 → 211.13 | 1715.43 → 1909.31 | 2329.38 → 2465.38 |

十处固定机位的帧率中位数从 4.89 变为 4.53 FPS，GPU P95 中位数从 205.10 变为 234.28 毫秒。另有[上轮的五个机位](Review/shore-benchmark.csv)也出现在本轮，帧率中位数从 4.79 变为 4.44 FPS。上轮每处记录 48 帧，采样长度不同。

十二个机位中纹理峰值为 2032.41 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2823.38 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/sickbay-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

从云桥的断口落进院子，回头还能看见上一关的藤蔓和栏杆。两条玻璃桥离地 9 米和 13.5 米。低处能看清院里的钟，高处正对三扇会变的窗。入口、两翼病区和庭院在同一张地图里。

### 实拍对比

左边是这次重做的第一轮 UE5 实拍，右边是修正后的实拍。入庭、电话室、楼梯、玻璃连廊、暗房和出口的视点相同。旧窗与窗影调整了拍摄方向，庭院钟与相片对照改用了固定相机真正的取景画面。两侧均保留原有曝光和颜色。

- [入庭](Review/court-AtriumRain-pair.webp)和[玻璃连廊](Review/court-GlassWalk-pair.webp)能看到四面墙上的深窗、壁灯和顺着檐沟长下来的藤。两组灰泥按世界坐标混合，湿痕从窗台两端往下延伸。地面干处保留石纹，积水区的粗糙度从 0.082 到 0.195。庭院仍有规则的窗格节奏。
- [云桥旧窗](Review/court-CloudPrint-pair.webp)、[电话室](Review/court-CallRoom-pair.webp)和[楼梯](Review/court-WardStairs-pair.webp)补上了窗套、桌边的生活用品、线槽和梯段两侧的回墙。电话响时听筒跳动、墙灯亮起。接错只响 0.54 秒电流声。
- [庭院钟](Review/court-BorrowedTime-pair.webp)原先被相机机身遮住。现在使用固定机位的光学视点，镜头前没有桥栏。33 度视场内，最上方三道刻线标出十二点。收起镜头后恢复玩家先前的朝向。
- [窗影](Review/court-Visitors-pair.webp)使用已有的人形骨骼和走跑动作。它跟着人的横向位置在三扇窗后移动。只有窗口、实际视线和伸手距离同时满足才会攻击。脚步由动作落脚驱动，玻璃碰响、退开时的呼吸和抓住人的叫声分别触发。
- [暗房](Review/court-WardRed-pair.webp)把挡着药盘的器材移到了另一张台子旁。实拍发现楼梯背墙上方能看到天空，现已把墙补到上层顶板。[相片比对](Review/court-MissingPane-pair.webp)用 1080 × 675 的一次性场景捕获保留变化前的窗帘。大图是眼前的现场，小图是冲洗出来的旧相片。二者共用光学视点，玩家可以转头。显影后不会每帧重绘旧相片。
- [海景窗](Review/court-EveningTide-pair.webp)修正了看向暗礁背面的采样方向。卷帘升起后，透过布帘能看到海平线和礁石。这里用两张实拍全景与水波法线表现远景，窗外还没有可行走的海滩。

### 实机采样

UE 5.7.4，Linux Vulkan，AMD Renoir 核显。1600 × 900 原生分辨率，Lumen 全局光照和反射、体积雾、阴影等级 4，关闭镜头暗角。十处固定机位各预热后采样 64 帧，共 640 帧。每处的 1% low 只取到最慢的一帧。暗房补墙后在原机位重测，表格采用重测数据。其余九个机位沿用同一轮的原始采样。

[逐机位帧时记录](Review/court-benchmark.csv) · [灰度和四角亮度](Review/court-luminance.csv)

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [入庭](Review/court-AtriumRain.webp) | 0.28% | 4.62 | 4.49 | 218.63 | 217.27 | 1748.84 | 2330.38 |
| [云桥旧窗](Review/court-CloudPrint.webp) | 0.13% | 4.91 | 4.86 | 205.12 | 204.66 | 1758.40 | 2329.38 |
| [电话室](Review/court-CallRoom.webp) | 0.04% | 4.88 | 4.84 | 206.55 | 205.54 | 1753.34 | 2320.38 |
| [两折楼梯](Review/court-WardStairs.webp) | 0.22% | 4.84 | 4.70 | 207.67 | 207.17 | 1750.05 | 2320.38 |
| [玻璃连廊](Review/court-GlassWalk.webp) | 1.36% | 4.27 | 4.16 | 235.91 | 235.92 | 1753.68 | 2314.38 |
| [庭院钟](Review/court-BorrowedTime.webp) | 0.06% | 5.17 | 5.08 | 195.48 | 193.89 | 1772.03 | 2449.38 |
| [窗影](Review/court-Visitors.webp) | 0.01% | 4.84 | 4.78 | 208.19 | 206.40 | 1760.53 | 2432.38 |
| [暗房](Review/court-WardRed.webp) | 0.27% | 5.04 | 4.98 | 200.14 | 198.32 | 1729.96 | 2320.38 |
| [相片比对](Review/court-MissingPane.webp) | 0.28% | 5.11 | 4.99 | 197.24 | 196.00 | 1717.51 | 2329.38 |
| [海景窗](Review/court-EveningTide.webp) | 0.81% | 5.01 | 4.89 | 201.22 | 200.35 | 1715.43 | 2329.38 |

本机各机位平均帧率为 4.27 至 5.17 FPS，游戏线程 P95 为 3.55 至 3.97 毫秒，GPU P95 为 193.89 至 235.92 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

### 路线回归

- 四档模拟帧率覆盖 1,512 组照片、电话、时针、灯路和变化位置。另测门扇反转、防夹、跟车遮挡、窗框遮挡、对视退避和伸手失败。地图生成时合并 945 个静态对象，保留独立交互物。
- 单独启动后捡灯，拍下入口，接错再改拨，对准楼下的钟，松开推床刹车后跟着隔帘经过三扇窗。角色实际行走 330.2 米，游戏内 122.08 秒。十二处刻度均向镜头做了无遮挡检测。
- 连续换关从 Level 63 带灯进入，把入口计时推进到消失前 0.04 秒，实走长桌取相片、盯住窗影和冲洗底片的分支。行走 329.7 米，游戏内 114.88 秒，未计跳过的等待。两条路线都测试了错误时刻、漏光和错选窗户。脚本知道所有目标，不能据此认定熟练玩家的十分钟时长已经达标。
- 21 关单图、3 张画面测试图、从 Level 0 到 Level 188 的 21 关连续切图与携灯状态检查通过。补墙后重跑百窗庭单图、带灯进入及 21 关连续切图，并从暗房和梯井检测三条射线。原版测试 428 项通过。在另一个编辑器正在更新材质时，曾有一次 Level 93 测试进程在关卡日志创建前收到 SIGSEGV。改为串行后整轮通过，崩溃原因尚未确定。编辑器制作地图时，初始化阶段还会记录两条未署名的 `LogAutomationTest: Condition failed`。上一关制图时也有相同日志，具体原因待查。生成的地图已通过上述运行检查。Windows、4 GB 独显和 UE 多人仍待验证。

## Level 48 日落海岸

### 黄桶之间的浅滩 · 2027 年 1 月 1 日

同一条水路，涨潮能划过去，退潮会露出一片砾石。船底刮到沙，掌舵的人可以继续把着方向，让身边的队友拿桨抵住滩底。两只黄桶以西仍有深水。看见浅滩直接绕开，后面的白塔也能到。

[船外看撑桨](Review/shallows-PushOff.webp) · [座位旁的桨座](Review/shallows-Keel.webp) · [船、原始贴图与桨座数据](Scans/Shallows/sources.json)

- 划艇沿原模型的支点拆开，保留船体 4,744 个三角面和每支桨的 300 个三角面。离开滑轨后才展桨，倒船和打舵时桨叶方向跟着变。船底触滩时座位随船升起，视线保持水平。两只浮桶各自跟着所在位置的涌浪起伏。
- 近岸叠加航拍沙纹、潮纹、湿沙和碎珊瑚，干湿分界跟着实际潮位。两侧的 48 块岸石按坡脚重新落位。船漆、滑轨手轮和浮桶的旧痕在各自的模型上，不会随移动滑走。
- 双人测试中，乘客在船刮到底时撑桨，掌舵者继续穿过礁群。两条路线都从栈桥开往白塔，只发操船按键。四人测试安排两名队员在航行中登船，掌舵者掉线后再确认剩余三人能继续走。首轮解绳测试中，手部射线穿过了绳圈。修复时只补了手部判定，测试人员站稳后按一次交互键，同一帧移开视线。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/strand-benchmark.csv)和[本轮数据](Review/shallows-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 西湾廊下 | [原](Review/strand-Verandah.webp) / [本轮](Review/shallows-Verandah-after.webp) | 4.95 → 4.76 | 203.93 → 235.95 | 204.46 → 226.45 | 1741.82 → 1871.74 | 2377.92 → 2513.92 |
| 礁间落日 | [原](Review/strand-SaltGlass.webp) / [本轮](Review/shallows-SaltGlass-after.webp) | 5.83 → 5.52 | 173.61 → 189.8 | 171.95 → 188.63 | 1692.65 → 1830.05 | 2369.92 → 2505.92 |
| 信号镜 | [原](Review/strand-Undertow.webp) / [本轮](Review/shallows-Undertow-after.webp) | 6.16 → 5.89 | 163.81 → 176.12 | 162.53 → 175.23 | 1707.87 → 1863.29 | 2369.92 → 2505.92 |
| 渔网 | [原](Review/strand-ShellLine.webp) / [本轮](Review/shallows-ShellLine-after.webp) | 5.06 → 5.05 | 200.29 → 204.34 | 198.87 → 202.01 | 1700.7 → 1854.18 | 2361.92 → 2497.92 |
| 沙洲 | [原](Review/strand-TidalRoad.webp) / [本轮](Review/shallows-TidalRoad-after.webp) | 5.01 → 5.04 | 201.07 → 203.83 | 199.73 → 201.31 | 1627.75 → 1759.68 | 2337.92 → 2353.92 |
| 吊桥 | [原](Review/strand-CableSpan.webp) / [本轮](Review/shallows-CableSpan-after.webp) | 4.65 → 4.53 | 216.5 → 242.03 | 214.85 → 235.36 | 1703.29 → 1856.52 | 2361.92 → 2505.92 |
| 东湾电台 | [原](Review/strand-WinchHouse.webp) / [本轮](Review/shallows-WinchHouse-after.webp) | 4.71 → 4.47 | 214.91 → 236.78 | 213.76 → 232.14 | 1756.06 → 1883.14 | 2369.92 → 2505.92 |
| 船台 | [原](Review/strand-Slipway.webp) / [本轮](Review/shallows-Slipway-after.webp) | 5.74 → 5.36 | 176.12 → 202.27 | 175.61 → 211.01 | 1738.81 → 1883.34 | 2377.92 → 2513.92 |
| 船头 | [原](Review/strand-Soundings.webp) / [本轮](Review/shallows-Soundings-after.webp) | 5.57 → 4.97 | 181.33 → 225.95 | 179.81 → 222.83 | 1626.15 → 1771.01 | 2337.92 → 2473.92 |
| 白塔 | [原](Review/strand-Lightfall.webp) / [本轮](Review/shallows-Lightfall-after.webp) | 6.17 → 5.62 | 163.23 → 184.46 | 162.04 → 180.84 | 1637.68 → 1770.02 | 2337.92 → 2465.92 |

十处固定机位的帧率中位数从 5.31 变为 5.04 FPS，GPU P95 中位数从 189.34 变为 206.51 毫秒。另有[上轮的六个机位](Review/shore-benchmark.csv)也出现在本轮，帧率中位数从 5.00 变为 5.04 FPS。上轮每处记录 48 帧，采样长度不同。

十二个机位中纹理峰值为 1883.34 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2513.92 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/shallows-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

海景窗外是西湾的度假屋。玩家能从廊下看到渔船和落日，往东走到渔网旁时才需要选路。沙洲在低处，配重吊桥离海面约七米半。两条路都能到船台。后半程自己掌舵，房子和树退到身后，雾里露出下一关的白塔和旧帆船。靠岸后登上这艘帆船，进入 Level 97。

### 实拍对比

十组对照图左边为本关第一次 UE5 实拍，右边为调整后的实拍。原始画面均为 1600 × 900，右边在每个机位完成 64 帧测量后拍摄。白塔机位仰起了 9° 以容纳塔顶，其他九组沿用原来的机位和朝向。不同预热帧数会影响抗锯齿和反射的收敛。

- [西湾廊下](Review/strand-Verandah-pair.webp)和[东湾电台](Review/strand-WinchHouse-pair.webp)采用不同的陈设。西湾是折起的毛巾、冲浪板和矮椅，东湾放着海图、捞网和收音机。前者能找到镜片，后者可以联系海事台。两间屋都在实体墙上切出窗洞，沿窗台种上蕨类。游戏进程在每扇窗中间、窗台下方和旁墙各做一次视线检查。
- [礁间落日](Review/strand-SaltGlass-pair.webp)和[信号镜](Review/strand-Undertow-pair.webp)能看到船身吃水线、天光和反射的变化。首轮白浪整片相连，后来改用主 UV 存水深，削弱了与环境光重复的天空倒影。灯光在浪峰上形成短而亮的反射。
- [渔网](Review/strand-ShellLine-pair.webp)、[退潮的沙洲](Review/strand-TidalRoad-pair.webp)和[高处的吊桥](Review/strand-CableSpan-pair.webp)展示同一段岸线的不同走法。湿沙会在退潮后继续反光，悬崖脚下用碎石覆盖陡坡接缝。配重手轮使用从锅炉房原件中分离的阀轮，轴心对准桶上的金属盘。
- [船台](Review/strand-Slipway-pair.webp)加深了下水槽，低潮时可以在栈桥末端抓住缆桩上船。[船头](Review/strand-Soundings-pair.webp)和[白塔](Review/strand-Lightfall-pair.webp)将雷同的直立石柱换成高低各异的岩盘与断柱。船身随浪摆动，视线保持水平。白塔模型以整座岛为原点，实际灯室的局部中心离原点约 5.83 米。灯泡和扫光按照灯室的位置与模型旋转一起换算。

### 材质和照明

| 部位 | 实现与参数 |
|---|---|
| 岸线 | 地形 659,232 个三角面，水面 630,420 个。两者共用一份以米为单位的高程数据。UE 保留原网格，水面用顶点位移起浪。 |
| 滩涂 | 以高度、坡度、泥沙颜色和潮位混合五套地表材质。干沙粗糙度 0.62–0.91，饱水区域 0.064–0.15，潮线以上有渐变。 |
| 海面 | 两层水波法线以不同速度和方向移动。三组涌浪振幅为 18、11、5.4 厘米，近岸按水深衰减。潮汐周期 56 秒。 |
| 天光 | 两张 Poly Haven 全景图，太阳方位 68°，高度 6.15°。方向光强度从 40 降到 4，天空光 1.55，雾最大不透明度 0.68。沿用全局镜头预设，暗角关闭。 |
| 层级素材 | 新接入 36 个沿海和岛屿模型，场景合批前包括 2,935 个实例，复用其他章节已授权的阀轮、桌椅、摄影器材和桥面。原件、贴图、水波法线及声音出处见[授权清单](../../CREDITS.md)。 |

### 最高画质实测

[逐机位原始记录](Review/strand-benchmark.csv)和[亮度分布](Review/strand-luminance.csv)保留了每个镜头的数据。Linux 上的 AMD Radeon 核显使用 Vulkan，原生分辨率比例 100%，Lumen 全局光照和反射、体积雾开启，阴影档位 4。静态机位的纹理流送池与 Vulkan 分配器是不同的统计口径。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [西湾廊下](Review/strand-Verandah.webp) | 0.01% | 4.95 | 4.85 | 203.93 | 204.46 | 1741.82 | 2377.92 |
| [礁间落日](Review/strand-SaltGlass.webp) | 0.05% | 5.83 | 5.70 | 173.61 | 171.95 | 1692.65 | 2369.92 |
| [信号镜](Review/strand-Undertow.webp) | 0.0% | 6.16 | 6.00 | 163.81 | 162.53 | 1707.87 | 2369.92 |
| [渔网](Review/strand-ShellLine.webp) | 0.02% | 5.06 | 4.93 | 200.29 | 198.87 | 1700.70 | 2361.92 |
| [沙洲](Review/strand-TidalRoad.webp) | 0.0% | 5.01 | 4.89 | 201.07 | 199.73 | 1627.75 | 2337.92 |
| [吊桥](Review/strand-CableSpan.webp) | 0.23% | 4.65 | 4.60 | 216.50 | 214.85 | 1703.29 | 2361.92 |
| [东湾电台](Review/strand-WinchHouse.webp) | 0.09% | 4.71 | 4.59 | 214.91 | 213.76 | 1756.06 | 2369.92 |
| [船台](Review/strand-Slipway.webp) | 0.06% | 5.74 | 5.59 | 176.12 | 175.61 | 1738.81 | 2377.92 |
| [船头](Review/strand-Soundings.webp) | 0.0% | 5.57 | 5.32 | 181.33 | 179.81 | 1626.15 | 2337.92 |
| [白塔](Review/strand-Lightfall.webp) | 0.0% | 6.17 | 6.04 | 163.23 | 162.04 | 1637.68 | 2337.92 |

本机各机位平均帧率为 4.65 至 6.17 FPS，游戏线程 P95 为 2.33 至 3.31 毫秒，GPU P95 为 162.04 至 214.85 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

### 动态航行

[海上移动采样](Review/strand-voyage.csv)从缆桩旁开始，最后抵达[塔下的靠岸点](Review/strand-CoastRun.webp)。自动驾驶只输入前进和转舵，经过 12 个航点，4,008 个物理步累计航程 315.53 米。最终船位落在靠岸区内，触礁次数为零。采样跳过了中间部分画面的绘制，仍然计算每一步的航向、水流和碰撞。总计 180 帧，离开栈桥、穿礁和雾中接近白塔分别采到 39、85、56 帧，P95 依次为 182.83、192.28、187.83 毫秒。全程平均 5.58 FPS，1% low 为 5.14 FPS，纹理用量 1703.02 MiB，流送池超额 0.0 MiB。

UE 在移动测试启动的第 5 帧记过一次音频缓冲不足，发生在 48 帧预热结束之前。正式采样区间没有同类日志。此轮只检查了音频资源、播放状态和帧时间，未做听感验收。

### 路线回归

- 单独进关，走到桌前拿起手电和信号镜，偏离太阳试拍后重新对准。海龟处先试松绳，再解开绷紧的一头，走沙洲去船台。行走 219.0 米，行船 315.5 米，游戏内用时 149.66 秒，等潮 0.00 秒。
- 从百窗庭带手电翻窗，保留装备和开关状态，走配重桥到电台。行走 241.7 米，行船 316.9 米，完整换关时游戏内用时 171.96 秒。直接带手电载入同一关走高桥为 171.60 秒，步行和航程相同。两条路都检查窗洞与窗台、刹车过早、登船动作、海事台报位、船只位移连续性、礁石与碰撞坐标、靠岸和结算。
- 独立检查覆盖 640 组起始条件、16 处触礁后倒船、24 组岸边回航，以及 5 种动态采样帧数。UE 游戏进程用 NullRHI 跑通 22 张单关地图和 3 张画质验证图，再从黄厅连续换关到日落海岸。原版自动化测试 428 项通过。
- 走法已知的脚本只能证明路线可通。熟练玩家的十分钟目标、UE 多人联机、Windows 原生运行和 4 GB 独显稳帧仍待验证。

## Level 97 灯塔

### 墓园里的发条闹钟 · 2027 年 1 月 1 日

从墓灯往石井走，斜坡边的木桶上有只机械闹钟。给它上弦，发条先走三秒多才会响。单人可以趁这段时间离开声源，双人可以让一个人去录音，另一个人把食尸鬼引到桶边。

[发条近景](Review/keeper-WindKey.webp) · [从坡下看木桶](Review/keeper-WakeStone.webp) · [岛面、塔墙、沉船和闹钟实录出处](Scans/Keeper/sources.json)

- 整段录音来自 PlayPauseAndRewind 的机械闹钟实录。保留起铃前的走针和停铃后的余音。联机传递剩余时间，新进来的人从当前进度听。只有响铃那一段会吸引 32 米以内的食尸鬼。看见人、追到最后落脚点、在原地搜寻和扑向锚边录音机的行为都有优先权。
- 灯塔下沿有受潮的污痕，越往上墙面越干。原墓碑上的凹刻仍然保留，石面覆盖地衣和苔斑。船身和甲板分别使用掉漆旧木、浸水的棕木板。没有给夜景加暗角。
- 单关测试经过闹钟，核实食尸鬼改变了寻路目标。整条主线复测刻意绕开闹钟，核实不借助铃声也能录好磁带、引开塔光和潜入下一层。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/beacon-benchmark.csv)和[本轮数据](Review/keeper-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 船台 | [原](Review/beacon-CastOff.webp) / [本轮](Review/keeper-CastOff-after.webp) | 4.94 → 4.4 | 204.43 → 261.52 | 203.46 → 254.8 | 1686.33 → 1757.41 | 2471.8 → 2479.8 |
| 岛坡 | [原](Review/beacon-SignalHill.webp) / [本轮](Review/keeper-SignalHill-after.webp) | 4.52 → 4.44 | 223.89 → 231.16 | 221.82 → 227.38 | 1680.46 → 1729.82 | 2495.8 → 2511.8 |
| 墓灯 | [原](Review/beacon-Seventeen.webp) / [本轮](Review/keeper-Seventeen-after.webp) | 4.36 → 4.0 | 230.92 → 280.83 | 229.48 → 275.76 | 1663.9 → 1734.96 | 2495.8 → 2495.8 |
| 帆船 | [原](Review/beacon-SeaWatch.webp) / [本轮](Review/keeper-SeaWatch-after.webp) | 5.62 → 5.19 | 179.17 → 207.36 | 177.91 → 199.24 | 1659.14 → 1706.51 | 2487.8 → 2495.8 |
| 地线 | [原](Review/beacon-DeadLine.webp) / [本轮](Review/keeper-DeadLine-after.webp) | 4.93 → 4.24 | 204.35 → 264.81 | 203.0 → 260.8 | 1631.42 → 1678.59 | 2367.8 → 2495.8 |
| 抓握前 | [原](Review/beacon-LastWatch.webp) / [本轮](Review/keeper-LastWatch-after.webp) | 4.56 → 4.43 | 220.75 → 238.75 | 219.29 → 234.58 | 1647.82 → 1720.86 | 2367.8 → 2511.8 |
| 石井 | [原](Review/beacon-LowMoon.webp) / [本轮](Review/keeper-LowMoon-after.webp) | 4.84 → 4.46 | 207.72 → 243.74 | 206.6 → 243.68 | 1636.88 → 1684.09 | 2367.8 → 2503.8 |

七处固定机位的帧率中位数从 4.84 变为 4.43 FPS，GPU P95 中位数从 206.60 变为 243.68 毫秒。另有[上轮的七个机位](Review/cape-benchmark.csv)也出现在本轮，帧率中位数从 4.82 变为 4.43 FPS。上轮每处记录 48 帧，采样长度不同。

九个机位中纹理峰值为 1757.41 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2623.80 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/keeper-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

离开日落海岸登上帆船，刚才用来辨认方向的白塔还在，天已经黑了。船台敲三下，坡上的墓灯也亮三次。上岸后，灯塔每 49 秒扫完一圈。食尸鬼抓住玩家时，灯会离开原来的轨迹。玩家也能让它照到锚上，争取 17 秒去拉总闸。

### 同机位实拍

对照图左侧是本轮调整前的 UE 实拍，右侧是调整后。七个机位都用 1600 × 900 原生分辨率。甲板两次各采 64 帧。其余三组对照的左图在 10 帧短测后拍摄，右图在 64 帧后拍摄，反射和抗锯齿的收敛时间不同。这里比较画面，帧时间只列最终一轮。[灰度分布和画面四角测量](Review/beacon-luminance.csv)取自原始截图。

- [帆船甲板](Review/beacon-CastOff-pair.webp)拆掉远景模型的简化船炮，按原有炮位换上 14 门独立铸铁炮。甲板和舷板分别按 2.09 米和 2.32 米重复木纹。舷板内外两面都能看到，灯光下可以分辨轮轴、绳索和湿木板。
- [岛坡上的塔光](Review/beacon-SignalHill-pair.webp)降低了灯罩和雾中的散射亮度。灰度 250–255 的像素占比从 1.72% 降至 0.01%。光束扫过时仍能辨认塔顶的外廊。
- [墓灯和石墙](Review/beacon-Seventeen-pair.webp)在散石中间补了连续石芯，墙脚和顶部的石缝错开。暗部灰度 0–5 的像素占比从 8.58% 降至 1.00%。墙体同时参与碰撞与灯光遮挡。
- [食尸鬼近景](Review/beacon-LastWatch-pair.webp)保留前臂和背部的逆光，压住皮肤上的大块亮斑。灰度 250–255 的像素占比从 2.24% 降至 0.00%。画面中使用游戏内的爬行动作。

### 材质和照明

| 部位 | 实现与参数 |
|---|---|
| 岛坡与海面 | 岛面 613,832 个三角面，海面 359,552 个。高程数据同时用于岸滩材质、浅水浪花和碰撞。四种原始精度的草丛搭配苔藓、泥土和页岩。全图共 19,516 个批量放置的实例。 |
| 船身 | 保留原船的绳索、船帆、舷窗和曲面。木材使用 Poly Haven 的旧板材彩色、法线和 ARM 贴图。干木板粗糙度 0.29–0.91，浸湿处 0.105–0.425。上一关海面上的远景船没有改动。 |
| 夜空和薄雾 | 月面取自 NASA LROC，月光与浪面反射共用方向。使用夜景曝光 0.80 EV100、白平衡 5840 K，关闭暗角。沿低地摆放 7 片局部雾，拉闸后在 7 秒内散开。 |
| 灯塔 | 灯室高 32.4 米，三束灯向下俯射 24°、36°、48°，每束 4,360 流明，外锥角 9.1°。锁定目标后只保留中央光束。瞄准时有 2.7 秒脱身时间，光线连续照到玩家 0.42 秒才触发失败。 |
| 食尸鬼 | 授权模型有 79 根骨骼、5,344 个三角面，保留了原有动作。依据坡度调整朝向，按爬行距离触发拍地声。玩家脱离视野后，食尸鬼先追向最后出现的位置，再在附近搜索。来源和改动详见[授权清单](../../CREDITS.md#ue5--level-97-灯塔)。 |

### 最高画质实测

[七机位原始记录](Review/beacon-benchmark.csv)来自 Linux 下 UE 5.7.4 游戏进程，显卡为 AMD Radeon Graphics（RADV RENOIR 核显）。按机位重启进程并预热，随后每处采 64 帧，合计 448 帧。逐项检查 100% 渲染比例、Lumen 全局光照和反射、体积雾及 4 级阴影。帧率为各机位采样均值，1% low 只供本轮短采样参考。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [船台](Review/beacon-CastOff.webp) | 1.16% | 4.94 | 4.82 | 204.43 | 203.46 | 1686.33 | 2471.80 |
| [岛坡](Review/beacon-SignalHill.webp) | 0.65% | 4.52 | 4.41 | 223.89 | 221.82 | 1680.46 | 2495.80 |
| [墓灯](Review/beacon-Seventeen.webp) | 1.0% | 4.36 | 4.13 | 230.92 | 229.48 | 1663.90 | 2495.80 |
| [帆船](Review/beacon-SeaWatch.webp) | 4.46% | 5.62 | 5.52 | 179.17 | 177.91 | 1659.14 | 2487.80 |
| [地线](Review/beacon-DeadLine.webp) | 0.27% | 4.93 | 4.77 | 204.35 | 203.00 | 1631.42 | 2367.80 |
| [抓握前](Review/beacon-LastWatch.webp) | 0.78% | 4.56 | 4.51 | 220.75 | 219.29 | 1647.82 | 2367.80 |
| [石井](Review/beacon-LowMoon.webp) | 0.0% | 4.84 | 4.80 | 207.72 | 206.60 | 1636.88 | 2367.80 |

本机各机位平均帧率为 4.36 至 5.62 FPS，游戏线程 P95 为 1.96 至 3.15 毫秒，GPU P95 为 177.91 至 229.48 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

### 路线回归

- 单独进关，在甲板上捡手电，走第一条地线。行走 326.85 米，游戏内用时 90.52 秒。最近的食尸鬼距角色中心 0.35 米，挣脱 3 次，井边录音尝试 3 次。
- 从黄厅一路换关，靠岸时带着已经关闭的手电，走第二条地线。行走 372.33 米，游戏内用时 106.36 秒。最近的食尸鬼距角色中心 0.22 米，挣脱 5 次，井边录音尝试 2 次。
- 两条路线都用真实移动和交互射线。挂上录音机后立刻转头，再取回、重新挂上。测试覆盖引光、断电、拉闸、气路隔离及取回潜水袋。两条路线各测到 81 个迎光面被照亮的物理步。同期检查墙后同高度的点，均未受照。
- 在空目录重新预处理，38 组素材清单与工作区一致。复核岛屿、海岸和植被模型、地形、海面、食尸鬼与本关配乐的 57 份文件，SHA-256 全部一致。另查船身尺寸和分区 UV、七套地表材质及两片海陆网格。独立规则检查覆盖 36 种信号、接地和漏气组合，另测提前充气、超时、录音中断、解绑及失败后保留进度。
- UE 使用 NullRHI 逐张运行 23 个可玩关卡和 3 个画质验证场景，随后在同一局中从 Level 0 连续换关至 Level 97。原版自动化测试 428 项通过。脚本已知所有目标的坐标，计时只能用于回归。熟练玩家的十分钟目标、UE 多人、Windows 原生运行与 4 GB 独显帧率均未验收。

## Level 7 沉没

### 沉船上方的两根潜绳 · 2027 年 1 月 1 日

从家具岛和浮标出发的两根绳都能抓。手停下来，身子也跟着停住。横流推得最急的地方在水下十四米，抓住绳能少踢几下水。小小游到跟前，仍然听得见。松手后水流会接着带人走，不会把人拽回绳边。

[十四米深处的绳套](Review/hadal-Handline.webp) · [绳子在船头汇合](Review/hadal-TwoLeads.webp) · [水下队友](Review/hadal-DiveTeam.webp) · [材质来源](Scans/Hadal/sources.json)

客厅的茶几、沙发和扶手椅保留了原来的榫缝和包边。出门后能看到海床上的碎石被细泥盖住，一直延伸到潜艇。船首的盐迹、锈层和舷窗分开处理，舷窗仍然能透光。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/dive-benchmark.csv)和[本轮数据](Review/hadal-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 侧翻客厅 | [原](Review/dive-SideRoom.webp) / [本轮](Review/hadal-SideRoom-after.webp) | 4.25 → 3.64 | 237.29 → 304.21 | 236.43 → 292.8 | 1832.72 → 1922.44 | 2522.73 → 2650.73 |
| 门槛 | [原](Review/dive-Sill.webp) / [本轮](Review/hadal-Sill-after.webp) | 4.32 → 3.92 | 233.68 → 268.89 | 231.82 → 263.04 | 1871.14 → 1960.28 | 2674.73 → 2682.73 |
| 家具岛 | [原](Review/dive-Flotsam.webp) / [本轮](Review/hadal-Flotsam-after.webp) | 6.35 → 5.87 | 159.04 → 180.79 | 157.3 → 177.07 | 1662.2 → 1806.82 | 2394.73 → 2530.73 |
| 浮标 | [原](Review/dive-SoundLine.webp) / [本轮](Review/hadal-SoundLine-after.webp) | 5.73 → 5.26 | 176.54 → 208.83 | 175.51 → 205.08 | 1628.75 → 1733.4 | 2370.73 → 2506.73 |
| 小小 | [原](Review/dive-Tiny.webp) / [本轮](Review/hadal-Tiny-after.webp) | 5.38 → 4.94 | 187.12 → 217.23 | 185.9 → 212.53 | 1668.0 → 1804.25 | 2498.73 → 2634.73 |
| 沉船 | [原](Review/dive-Wreck.webp) / [本轮](Review/hadal-Wreck-after.webp) | 4.77 → 4.52 | 210.84 → 233.22 | 209.74 → 227.66 | 1665.63 → 1837.42 | 2498.73 → 2634.73 |
| 潜艇 | [原](Review/dive-DepthBell.webp) / [本轮](Review/hadal-DepthBell-after.webp) | 4.53 → 4.21 | 222.07 → 257.32 | 220.6 → 253.23 | 1654.71 → 1763.28 | 2482.73 → 2506.73 |
| 七层之物 | [原](Review/dive-LongJaw.webp) / [本轮](Review/hadal-LongJaw-after.webp) | 4.8 → 4.47 | 209.98 → 239.21 | 208.62 → 237.03 | 1626.69 → 1758.84 | 2354.73 → 2490.73 |
| 岩洞 | [原](Review/dive-IntoChalk.webp) / [本轮](Review/hadal-IntoChalk-after.webp) | 4.55 → 4.03 | 227.63 → 269.28 | 219.4 → 264.15 | 1626.38 → 1747.62 | 2354.73 → 2362.73 |

九处固定机位的帧率中位数从 4.77 变为 4.47 FPS，GPU P95 中位数从 209.74 变为 237.03 毫秒。另有[上轮的八个机位](Review/abyss-benchmark.csv)也出现在本轮，帧率中位数从 4.52 变为 4.12 FPS。上轮每处记录 48 帧，采样长度不同。

十二个机位中纹理峰值为 1960.28 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2682.73 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/hadal-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

门一开，先看见椅子从门槛掉到海里。抓住绳子，镜头随重力转过直角，落到水面后恢复水平。返程时能沿原路爬回去。整个过程在同一张地图里完成。

### 同机位实拍

每组左侧是这一关开发时的旧画面，右侧是复测画面。均由 UE 游戏进程以 1600 × 900 渲染，拼图只将左右两帧等比缩到 960 × 540。客厅、家具岛、沉船和洞口保留早期样景，浮标和潜艇采用上一轮复测作对照。初版有两处批量材质警告，这些图只用于观察画面变化。

- [客厅](Review/dive-SideRoom-pair.webp)的钟、窗格和书脊能让人看清房间的朝向。门口原先整片橙红的地面，换成了从门槛往屋里渗水的短绒地毯。
- [家具岛](Review/dive-Flotsam-pair.webp)的圆形岸线拆成几段岩台。钢琴留在高处，一只书柜已经漂走，岛前有能直接泅渡的缓坡。
- [从浮标回望](Review/dive-SoundLine-pair.webp)能同时看见三处落脚点。侧翻客厅的外墙露出断开的管道和电缆，安全绳一直垂到海面。
- [沉船](Review/dive-Wreck-pair.webp)的绞盘、梯子和甲板分处三个高度。保留船体原有接缝，锈斑和磨损按实际尺寸分布，避免沿着船舷被拉长。
- [潜艇](Review/dive-DepthBell-pair.webp)的观察罩使用单面透光材质，球面的边缘有两道弯曲护杆。投灯前的暖光来自潜艇上的灯。
- [海底岩洞](Review/dive-IntoChalk-pair.webp)保留原始层理和洞口偏心的形状。沿岸岩石、拱顶和海床分别取样。洞外能看见暗处的开口，穿过破网后还能看见下一盏灯。

### 材质和照明

| 部位 | 实现与参数 |
|---|---|
| 客厅 | 使用 Carpet015 与 dirty_carpet 两套实拍纹理。干处粗糙度 0.74–0.90，湿处 0.16–0.39，浸湿后纤维法线的起伏减弱。 |
| 海面与海床 | 海面 342,792 个三角面，海床 512,072 个。水面正反两面共用波形和法线。从下往上看，透光区域会随视线移动。天空和浪面使用同一张 [Kloofendal 阴天全景](https://polyhaven.com/a/kloofendal_overcast_puresky)，以同一方向采样。 |
| 天光与深度 | 曝光 2.72 EV100，白平衡 6170 K，Bloom 0.21，暗角为零。雾密度由海面 0.023 过渡到浅水 0.137，在水深 21–58 米间逐步增至 0.203。最大不透明度从 0.74 增至 0.953。 |
| 深水设备 | 沉船、潜艇和岩洞使用原有 UV 与实拍细节叠加，粗糙度限在 0.25–0.78。潜艇灯 2,690 流明、2,960 K，诱灯 19,330 流明、8,450 K。 |
| 近水猎手 | sciamop 的鱼人模型，338,734 个三角面、34 根骨骼。保留手臂和下颌动作，调整躯干、髋、膝和肩部，分别用于慢游、追击和扑咬。 |
| 深水猎手 | MTSUichthyology 的七鳃鳗标本，600,000 个三角面，沿躯干拟合 24 节骨骼，放大到 32 米。以嘴部定位扑咬。保留标本原始照片贴图，皮肤粗糙度 0.26–0.57。可参阅[作者与许可](../../CREDITS.md#level-7--沉没)。 |

### 最高画质实测

[帧时间和内存记录](Review/dive-benchmark.csv)与[亮度和四角灰度记录](Review/dive-luminance.csv)来自 Linux 下的 UE 5.7.4 游戏进程，使用 AMD Radeon Graphics（RADV RENOIR 核显）。九个机位分别重启进程、预热，各取 64 帧，共 576 帧。逐一检查 100% 渲染比例、Lumen 全局光照与反射、体积雾和 4 级阴影。1% low 仅供短采样参考。


| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [侧翻客厅](Review/dive-SideRoom.webp) | 0.0% | 4.25 | 4.10 | 237.29 | 236.43 | 1832.72 | 2522.73 |
| [门槛](Review/dive-Sill.webp) | 0.0% | 4.32 | 4.00 | 233.68 | 231.82 | 1871.14 | 2674.73 |
| [家具岛](Review/dive-Flotsam.webp) | 0.0% | 6.35 | 6.28 | 159.04 | 157.30 | 1662.20 | 2394.73 |
| [浮标](Review/dive-SoundLine.webp) | 0.0% | 5.73 | 5.39 | 176.54 | 175.51 | 1628.75 | 2370.73 |
| [小小](Review/dive-Tiny.webp) | 0.01% | 5.38 | 5.24 | 187.12 | 185.90 | 1668.00 | 2498.73 |
| [沉船](Review/dive-Wreck.webp) | 0.02% | 4.77 | 4.64 | 210.84 | 209.74 | 1665.63 | 2498.73 |
| [潜艇](Review/dive-DepthBell.webp) | 0.01% | 4.53 | 4.41 | 222.07 | 220.60 | 1654.71 | 2482.73 |
| [七层之物](Review/dive-LongJaw.webp) | 0.17% | 4.80 | 4.66 | 209.98 | 208.62 | 1626.69 | 2354.73 |
| [岩洞](Review/dive-IntoChalk.webp) | 0.27% | 4.55 | 4.38 | 227.63 | 219.40 | 1626.38 | 2354.73 |

本机各机位平均帧率为 4.25 至 6.35 FPS，游戏线程 P95 为 2.77 至 3.92 毫秒，GPU P95 为 157.30 至 236.43 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

九个机位的 Linux 日志都在请求退出后报告 Vulkan 分配未释放。逐项核对，退出前没有同类记录，退出后每次列出 23 条，合计 12,589,232 字节。黄厅、办公室前台、灯塔石井三份旧日志的条数与字节数相同。当前采样覆盖短时间的单场景运行，无法排除长时间连续游玩时的内存增长。

### 路线回归

| 入口与路线 | 距离 | 游戏内时间 | 小小最近距离 | 七层之物最近距离 | 剩余气压 |
|---|---:|---:|---:|---:|---:|
| 单独进关，拾手电，敲浮标铜管 | 141.18 米 | 92.40 秒 | 13.09 米 | 5.77 米 | 95.2 bar |
| 从灯塔换关，爬绳折返，上岛取鱼叉 | 167.72 米 | 100.42 秒 | 3.21 米 | 2.90 米 | 80.0 bar |

- 开门时按下交互键立即转头，门继续打开，椅子落水。沿绳来回穿过两种重力方向。第一次把诱灯朝正上方投，线没有张紧，玩家能马上换方向重试。
- 从灯塔带入手电，靠快速划水引来小小，上岸等它失去目标。下水再遇到它时，敲气瓶要付出气量，也不能替代浮标上松绳的动作。
- 换气瓶处的光被潜艇遮住。继续往外游，确认光路通畅后，七层之物开始追击。关灯 0.7 秒后仍在追最后看见的位置。横向避开它再绕回潜艇，诱灯引开巨影，洞口的网被扯断。
- 在 24、30、50、60、120、144 Hz 的模拟步长下，各跑两种解网方式，另测耗气、失手、反击、补气和死亡重试。启动参数测试覆盖 Linux 和 Windows 的默认入口、按编号进关及无效输入，不启动编辑器。
- UE 游戏进程以 NullRHI 分别跑过 24 张可玩地图和 3 张画面测试图。调整外墙、海天交界和观察窗后重测本关，从黄厅到岩洞入口的 24 关连续换关测试连过三次。原版测试 428 项通过。脚本预先知道目标位置，表中用时只作回归参考。熟练玩家用时、UE 多人、Windows 真机和 4 GB 独显帧率均未验收。
- 从空目录重新运行预处理和预检。39 组资源清单与开发目录一致。另对 8 个水下场景模型、两种猎手、海床、海面和本关环境音轨逐一比对 SHA-256，13 份文件全部一致。

## Level 8 岩洞

### 断桥边的检修梯 · 2027 年 1 月 1 日

九块木板坠下去后，靠近桥边那架检修梯，按一下交互键就能把它送到对岸。梯身长 3.66 米，横过缺口时两头各搭住四十多厘米。它晃动时还不能上去，落稳以后也只有半米宽。怕响声招来飞蛾，可以沿焦油里的石脊走。

[断口和梯子](Review/fissure-RailGap.webp) · [落稳后的踏棍](Review/fissure-RailWalk.webp) · [绳上同伴](Review/fissure-Belay.webp) · [浮台阀门](Review/fissure-BrakeHouse.webp) · [材质来源](Scans/Fissure/sources.json)

竖井的浅色岩层一直延续到瀑布下，井底露出深色矿脉。石脊背上是碎石，边缘浸在焦油里。桥板的端面先受潮，踩踏的位置能见到木纹，梯子的铆钉和磨损单独保留。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/karst-benchmark.csv)和[本轮数据](Review/fissure-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 河滩 | [原](Review/karst-Watermark.webp) / [本轮](Review/fissure-Watermark-after.webp) | 4.47 → 2.62 | 229.52 → 586.19 | 227.96 → 342.02 | 1701.45 → 1857.27 | 2610.52 → 2754.52 |
| 岔口 | [原](Review/karst-ForkEcho.webp) / [本轮](Review/fissure-ForkEcho-after.webp) | 4.72 → 4.01 | 217.26 → 264.97 | 215.5 → 261.62 | 1721.36 → 1867.15 | 2610.52 → 2754.52 |
| 井口 | [原](Review/karst-AnchorLip.webp) / [本轮](Review/fissure-AnchorLip-after.webp) | 4.61 → 4.13 | 220.3 → 261.74 | 219.23 → 255.34 | 1683.1 → 1817.62 | 2601.52 → 2737.52 |
| 索降 | [原](Review/karst-DescentLine.webp) / [本轮](Review/fissure-DescentLine-after.webp) | 4.27 → 3.84 | 239.07 → 289.1 | 237.97 → 287.76 | 1741.24 → 1893.52 | 2618.52 → 2754.52 |
| 营地 | [原](Review/karst-SurveyCamp.webp) / [本轮](Review/fissure-SurveyCamp-after.webp) | 4.1 → 3.59 | 246.8 → 318.1 | 244.95 → 320.27 | 1740.08 → 1906.73 | 2626.52 → 2762.52 |
| 栈桥 | [原](Review/karst-SlateSpan.webp) / [本轮](Review/fissure-SlateSpan-after.webp) | 4.07 → 3.71 | 251.1 → 291.6 | 247.03 → 285.59 | 1788.83 → 1934.96 | 2618.52 → 2746.52 |
| 焦油 | [原](Review/karst-TarShelf.webp) / [本轮](Review/fissure-TarShelf-after.webp) | 4.11 → 3.8 | 246.57 → 288.89 | 244.33 → 276.52 | 1820.55 → 1947.53 | 2746.52 → 2882.52 |
| 蛾巢 | [原](Review/karst-MothNest.webp) / [本轮](Review/fissure-MothNest-after.webp) | 4.1 → 3.81 | 246.27 → 279.91 | 244.54 → 275.12 | 1803.77 → 1930.43 | 2625.52 → 2754.52 |
| 浮台 | [原](Review/karst-SumpLift.webp) / [本轮](Review/fissure-SumpLift-after.webp) | 4.34 → 3.94 | 234.75 → 278.88 | 231.85 → 276.53 | 1702.56 → 1838.68 | 2601.52 → 2737.52 |
| 根窗 | [原](Review/karst-RootWindow.webp) / [本轮](Review/fissure-RootWindow-after.webp) | 4.48 → 4.2 | 225.82 → 258.23 | 224.32 → 255.27 | 1645.27 → 1775.26 | 2465.52 → 2601.52 |

十处固定机位的帧率中位数从 4.30 变为 3.83 FPS，GPU P95 中位数从 234.91 变为 276.52 毫秒。另有[上轮的七个机位](Review/cavern-benchmark.csv)也出现在本轮，帧率中位数从 4.31 变为 3.94 FPS。上轮每处记录 48 帧，采样长度不同。

十四个机位中纹理峰值为 1953.82 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2882.52 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/fissure-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

从 Level 7 的潜水笼上岸，过去的器材还留在岸边。转过 72 号道标，岩柱把河道分成两半。两条路在井口合流，先听见水，再看见悬空的绳子。井底的灯、断桥、焦油滩和对岸浮台在同一个洞室里。

### 同机位实拍

每张对照图左侧是开发中的早期样景，右侧是本轮复测。原图均为 UE 5.7.4 游戏进程渲染的 1600 × 900 帧。左右并排时各缩至 960 × 540。下面的性能表只使用右侧这一版。

- [河滩与岔口](Review/karst-Watermark-pair.webp)左图是首次材质回退时的诊断帧。清除石块附带的草片，给批量绘制的模型接上支持实例的材质后，测量桩上的数字、箱扣和两侧灯下的岩壁都恢复了。两侧取绳的落脚处留出空间，大块落石沿外壁放置。
- [栈桥](Review/karst-SlateSpan-pair.webp)的旧踏板曾出现整条蓝绿和红色反光。换成沿板长铺设的风化木扫描后，木结不再逐块重复，滑索的影子也能从灯下一直看到蛾巢前。
- [焦油滩](Review/karst-TarShelf-pair.webp)的石脊从近处向右弯。把散石移到边上后，两侧的黏液能连成片。左下角露出一只手，远处吊灯照到干燥的落脚点。
- [通向石化花园的岩隙](Review/karst-RootWindow-pair.webp)收掉头顶几束发白的光。向上能看到交缠的根系，脚边有蕨叶、朽木和菌盖，路面中间留出通道。中位亮度从 122 降到 41，灰度 0 至 5 占 0.25%。这一段没有打开手电。

### 光照和表面

| 部位 | 实现与参数 |
|---|---|
| 岩洞 | 五段洞体共享同一个体积场，源网格共 1,281,420 个三角形。64 米深的竖井贯通上下两层。岩壁用 rock_face_03 的底色、法线和打包遮蔽图沿三个世界轴投射，一幅约宽 4.63 米、高 4.13 米。依据坡度混合页岩、湿泥和苔藓。 |
| 干湿过渡 | 岸边以当地水位为基准，湿痕随岩层起伏。岩石粗糙度 0.19–0.86，镜面反射系数 0.34–0.49。木板沿木纹取样，每块错开木结，粗糙度 0.24–0.77。水面和油膜粗糙度 0.067–0.242。 |
| 灯和空气 | 曝光范围 0.18–0.52 EV100，偏移 −0.35，白平衡 5900 K。体积雾密度 0.046，1.3 米起雾，体积计算距离 70 米，最大不透明度 0.73，散射色为线性 RGB (0.019, 0.035, 0.047)。 |
| 镜头与接触 | 泛光 0.18，阈值 1.24，颗粒 0.145，环境遮蔽半径 58 厘米。暗角、镜头眩光和运动模糊关闭。 |
| 来源 | 新导入 6 件 Tevy 素材，沿用已署名的岩石扫描、海上装备、蕨类、苔藓和飞蛾。将 DJMaesen 手部骨架重新摆姿后，分别表现焦油里的手和石化的指节。场内批量绘制 2,088 个实例，包含重复使用的碎石、栈桥构件和植物。见[素材和改编记录](../../CREDITS.md)。 |

### 最高画质实测

Linux 下 Radeon 集成显卡，RADV RENOIR，1600 × 900，每个机位预热后连续测量 64 帧。机位固定，蛾巢和焦油滩分别设置飞蛾扑来和脚底沾油时的状态。[逐机位帧时间和显存](Review/karst-benchmark.csv) · [亮度与四角](Review/karst-luminance.csv)。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [河滩](Review/karst-Watermark.webp) | 0.0% | 4.47 | 4.35 | 229.52 | 227.96 | 1701.45 | 2610.52 |
| [岔口](Review/karst-ForkEcho.webp) | 0.0% | 4.72 | 4.41 | 217.26 | 215.50 | 1721.36 | 2610.52 |
| [井口](Review/karst-AnchorLip.webp) | 0.0% | 4.61 | 4.49 | 220.30 | 219.23 | 1683.10 | 2601.52 |
| [索降](Review/karst-DescentLine.webp) | 0.16% | 4.27 | 4.10 | 239.07 | 237.97 | 1741.24 | 2618.52 |
| [营地](Review/karst-SurveyCamp.webp) | 0.0% | 4.10 | 3.99 | 246.80 | 244.95 | 1740.08 | 2626.52 |
| [栈桥](Review/karst-SlateSpan.webp) | 0.27% | 4.07 | 3.68 | 251.10 | 247.03 | 1788.83 | 2618.52 |
| [焦油](Review/karst-TarShelf.webp) | 0.0% | 4.11 | 3.95 | 246.57 | 244.33 | 1820.55 | 2746.52 |
| [蛾巢](Review/karst-MothNest.webp) | 0.0% | 4.10 | 3.90 | 246.27 | 244.54 | 1803.77 | 2625.52 |
| [浮台](Review/karst-SumpLift.webp) | 0.0% | 4.34 | 4.22 | 234.75 | 231.85 | 1702.56 | 2601.52 |
| [根窗](Review/karst-RootWindow.webp) | 0.25% | 4.48 | 4.34 | 225.82 | 224.32 | 1645.27 | 2465.52 |

本机各机位平均帧率为 4.07 至 4.72 FPS，游戏线程 P95 为 2.62 至 3.50 毫秒，GPU P95 为 215.50 至 247.03 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

十个机位都没有出现材质编译失败或退回默认材质的日志。UE 在编辑器保存地图时提示洞体导出到导航系统的三角形较多。飞蛾用球形扫掠检测岩壁和滑移方向。后续若在这里接入地面寻路，需要另测导航内存和生成时间。

Linux Vulkan 在每个进程请求退出后都列出 23 项未释放分配，合计 12,589,232 字节。与上一关的海底岩洞一致。退出前没看到同类记录。不能据此排除长时间游玩时的内存增长。

### 两条实际路线

在 UE 的游戏进程中关闭图形输出，驱动角色移动组件、镜头射线和绑定的交互键。每次点击立刻把视线转开 138°。井口到井底连续扫掠，检查角色没有穿过挂片或浮台。两侧的落石及浮台上方的岩唇曾经挡住测试路线，本轮保留碰撞并移动石块、修整岩唇。

| 起点和选择 | 角色位移 | 模拟用时 | 飞蛾最近距离 | 检查内容 |
|---|---:|---:|---:|---|
| 直接进岩洞，左路 | 297.06 米 | 105.33 秒 | 4.31 米 | 在桥上跑动引发追逐和断板，退回放灯，沿石脊通过。提前锁浮台后先回落，第二次对齐黄线。 |
| 单独带灯进入，右路 | 240.20 米 | 88.05 秒 | 3.77 米 | 在起点引开飞蛾，慢行走完栈桥。一次锁住升到 7.6 米的浮台，走到 74 号桩后面的出口。 |

UE 逐图检查通过 25 张可玩地图和 3 张光照测试图。另从 Level 0 开始连续换图两次，两个进程均按顺序通过 25 关。两次从 Level 7 带灯进入 Level 8 后，右路记录均为 240.20 米、88.45 秒，飞蛾最近距离 3.77 米。

自动角色预先知道各个操作位置，模拟秒数只用于复测动作与碰撞。熟手十分钟目标、多人同步和 Windows 独显表现仍需实测。

## Level 23 石化花园

### 门洞下的回程

去时能从石拱外望见反光盘。树脂一开，水从门梁落下来。猎犬离得远时，水流能挡住它的视线，也能盖住一段脚步声。它仍会追到最后看见人的位置。跑出水声太远、绕到水帘边上或者等猎犬钻过来，它又能发现你。另一条树根沿路都是干的。

[从门外看水帘](Review/crown-RainDoor.webp) · [从反光盘一侧回望](Review/crown-AfterRain.webp) · [吊篮里的竹片和旧漆](Review/crown-Wicker.webp)

地面有枯叶和草根，水槽底部有深色的泥。树干、外露的树根和吊篮分别用带法线和粗糙度的实拍扫描。吊篮用自身位置计算纹理，过树梢时编织纹会随篮子一起走。石拱上的水不拦脚，也不挡操作。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/garden-benchmark.csv)和[本轮数据](Review/crown-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 洞口 | [原](Review/garden-FernGrotto.webp) / [本轮](Review/crown-FernGrotto-after.webp) | 3.46 → 3.27 | 291.84 → 329.22 | 289.83 → 322.47 | 1807.68 → 2075.96 | 2650.22 → 2915.22 |
| 下站 | [原](Review/garden-PollenDock.webp) / [本轮](Review/crown-PollenDock-after.webp) | 3.49 → 3.2 | 288.06 → 337.95 | 286.39 → 320.91 | 1881.3 → 2066.69 | 2658.22 → 2913.22 |
| 吊篮 | [原](Review/garden-CrownRide.webp) / [本轮](Review/crown-CrownRide-after.webp) | 4.07 → 3.68 | 248.58 → 292.04 | 246.82 → 283.15 | 1783.59 → 1972.9 | 2529.22 → 2826.22 |
| 根桥 | [原](Review/garden-RootWalk.webp) / [本轮](Review/crown-RootWalk-after.webp) | 3.84 → 3.61 | 263.25 → 303.49 | 261.42 → 298.73 | 1680.61 → 1859.53 | 2521.22 → 2658.22 |
| 录音机 | [原](Review/garden-TapedVoices.webp) / [本轮](Review/crown-TapedVoices-after.webp) | 4.33 → 4.18 | 234.49 → 255.07 | 233.71 → 246.05 | 1811.17 → 1998.22 | 2657.22 → 2912.22 |
| 光斑 | [原](Review/garden-SapDial.webp) / [本轮](Review/crown-SapDial-after.webp) | 4.43 → 4.18 | 227.43 → 261.93 | 226.8 → 262.26 | 1765.63 → 1951.5 | 2641.22 → 2794.22 |
| 猎犬 | [原](Review/garden-HollowDog.webp) / [本轮](Review/crown-HollowDog-after.webp) | 4.1 → 3.92 | 245.92 → 274.38 | 244.61 → 271.25 | 1827.99 → 2021.7 | 2649.22 → 2794.22 |
| 接雨 | [原](Review/garden-RainJar.webp) / [本轮](Review/crown-RainJar-after.webp) | 4.13 → 4.09 | 244.3 → 248.54 | 243.74 → 246.15 | 1817.27 → 2038.24 | 2657.22 → 2922.22 |
| 滑槽 | [原](Review/garden-HeartRun.webp) / [本轮](Review/crown-HeartRun-after.webp) | 3.95 → 3.83 | 254.36 → 288.62 | 252.96 → 284.47 | 1807.05 → 2039.41 | 2665.22 → 2914.22 |
| 温泉 | [原](Review/garden-WarmRift.webp) / [本轮](Review/crown-WarmRift-after.webp) | 3.98 → 3.84 | 254.09 → 283.78 | 253.14 → 273.28 | 1785.0 → 1980.48 | 2657.22 → 2904.22 |

十处固定机位的帧率中位数从 4.03 变为 3.83 FPS，GPU P95 中位数从 249.89 变为 278.21 毫秒。另有[上轮的八个机位](Review/river-benchmark.csv)也出现在本轮，帧率中位数从 3.84 变为 3.83 FPS。上轮每处记录 48 帧，采样长度不同。

十三个机位中纹理峰值为 2075.96 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2928.22 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/crown-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

### 从树根到树冠

站在洞口可以看见回程的水槽。上树时要先找来水的一侧。可以坐吊篮绕过下层枝叶，也可以从树根上走过去。到了高处，先听录音机附近的动静，再决定要把猎犬引开，还是留着手电等它扑来。关卡的两条去路在树冠相接，回程沿着同一棵树的凹槽下滑。

林地、树根和巨木使用 Poly Haven 的 Mud Forest、Roots、Metasequoia Bark。三组 CC0 扫描都保留了 2K 底色、OpenGL 法线、ARM 和高度图。每次平铺分别覆盖 2.35、1.67、1.94 米。地表按坡度和水迹混合泥土、根须、树皮与苔藓。九件新引入的实景模型与其他章节的蕨类、藤蔓和铜镜共用这组光照。九块依据高度图生成的可行走或可见表面共 1,866,184 个三角面，本次生成日志记录了 2,090 个固定细节实例。来源见[素材署名](../../CREDITS.md)。

### 同机位复查

每组左侧为较早的 UE 实拍，右侧为本轮终版。位置、朝向、分辨率、画质档相同。洞口、下站、光斑和温泉的左图来自第一次取景，其余四组的左图来自中途复拍。[亮度原始记录](Review/garden-luminance.csv)中的灰度范围为 0 至 255。

- [洞口](Review/garden-FernGrotto-pair.webp)和[下站](Review/garden-PollenDock-pair.webp)收住树冠下的泛光。灰度中位数分别由 86 降到 67、81 降到 55。拉柄下补了支撑，吊篮和石拱均保留通行空间。
- [吊篮](Review/garden-CrownRide-pair.webp)和[根桥](Review/garden-RootWalk-pair.webp)移开了扫过脸部的枝叶。吊篮上方最暗，灰度中位数从 19 提到 23，灰度 0 至 5 仍占 3.27%。需要在目标显示器复查这段逆光。
- [录音机](Review/garden-TapedVoices-pair.webp)旁的两处柏树膝根原本悬空。按射线命中的真实坡面重新落地后，可以从录音机看向控制轮。人能拨开细叶和小根须，石拱仍会挡人和视线。
- [光斑](Review/garden-SapDial-pair.webp)原先像一只过亮的浅盘。换上有铜框的圆镜，按天窗和落点确定镜面法线，灰度 250 至 255 的占比从 5.12% 降到 0.04%。
- [滑槽](Review/garden-HeartRun-pair.webp)撤掉原来跟着人跑的蓝球。两层带流动法线的水沿槽底铺开。坡面反光变连续，灰度 250 至 255 的占比也由 0.03% 升至 0.97%。
- [温泉出口](Review/garden-WarmRift-pair.webp)用倾倒的容器、退开的树根和蒸汽表现水流变化。萤虫绕过破损的槽沿，指向可以走过去的浅滩。

### 画面和开销

UE 5.7.4 在 Ubuntu 上通过 Vulkan 离屏运行。显卡为 AMD Radeon Graphics 核显，驱动为 RADV RENOIR。每个机位独立启动游戏，1600 × 900、100% 分辨率、最高档阴影、Lumen 间接光与反射、体积雾。每处静止采集 64 帧。树林单独使用 Grove 预设，曝光 0.35 EV100，雾密度 0.028，起点 1.3 米，体积雾距离 70 米，最大不透明度 0.69。镜头不加暗角。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [洞口](Review/garden-FernGrotto.webp) | 0.0% | 3.46 | 3.37 | 291.84 | 289.83 | 1807.68 | 2650.22 |
| [下站](Review/garden-PollenDock.webp) | 0.01% | 3.49 | 3.04 | 288.06 | 286.39 | 1881.30 | 2658.22 |
| [吊篮](Review/garden-CrownRide.webp) | 3.27% | 4.07 | 3.97 | 248.58 | 246.82 | 1783.59 | 2529.22 |
| [根桥](Review/garden-RootWalk.webp) | 2.21% | 3.84 | 3.79 | 263.25 | 261.42 | 1680.61 | 2521.22 |
| [录音机](Review/garden-TapedVoices.webp) | 1.35% | 4.33 | 4.23 | 234.49 | 233.71 | 1811.17 | 2657.22 |
| [光斑](Review/garden-SapDial.webp) | 0.59% | 4.43 | 4.30 | 227.43 | 226.80 | 1765.63 | 2641.22 |
| [猎犬](Review/garden-HollowDog.webp) | 0.03% | 4.10 | 3.99 | 245.92 | 244.61 | 1827.99 | 2649.22 |
| [接雨](Review/garden-RainJar.webp) | 0.01% | 4.13 | 3.89 | 244.30 | 243.74 | 1817.27 | 2657.22 |
| [滑槽](Review/garden-HeartRun.webp) | 0.13% | 3.95 | 3.90 | 254.36 | 252.96 | 1807.05 | 2665.22 |
| [温泉](Review/garden-WarmRift.webp) | 0.0% | 3.98 | 3.88 | 254.09 | 253.14 | 1785.00 | 2657.22 |

本机各机位平均帧率为 3.46 至 4.43 FPS，游戏线程 P95 为 2.04 至 3.39 毫秒，GPU P95 为 226.80 至 289.83 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

[逐机位帧时间与显存](Review/garden-benchmark.csv)显示 GPU 是这台机器的主要瓶颈。十个进程都在发出退出请求之后报告了 23 条 Vulkan 分配记录，每次合计 12,589,232 字节。采样过程中未发现同类报告。仍需在目标机连续游玩后检查内存变化。

### 两条实走路线

UE 游戏进程关闭图形输出，实际驱动角色胶囊、镜头射线、按键和机关。每次触发交互立即转开 132°。两次均走过石拱，转镜、松开枯木、接雨、滑回低处、浇灌水之心，再从根须间进入热泉。

| 进入方式 | 角色位移 | 模拟用时 | 累计上升 | 猎犬移动 | 最近距离 | 行为 |
|---|---:|---:|---:|---:|---:|---|
| 直接入图，先捡手电再坐吊篮 | 155.41 米 | 47.10 秒 | 21.61 米 | 50.57 米 | 8.32 米 | 播放磁带引开猎犬 |
| 单独带灯入图，走根桥 | 196.60 米 | 59.32 秒 | 21.54 米 | 98.27 米 | 6.91 米 | 触发追击，闪一次仍在追，第二次照准才退开。另测磁带引开 |

独立机制测试覆盖 20 至 144 Hz 的八种步长，共 128 组，含选错索道、空篮召回、失足恢复、镜面瞄准和水槽启用条件。空目录重新生成的 41 组清单核验通过，抽查的九个外部模型、九个地形网格和本地授权音轨的转换文件与工程内的文件逐字节相同。

UE 逐张检查通过 26 张可玩地图与 3 张光照测试图。另从 Level 0 连续换关两次，两次均按顺序通过全部 26 关。从 Level 8 带灯进入花园后，两次根桥路线均走了 196.60 米，模拟用时 59.72 秒。猎犬移动 98.73 米，最近距离 6.58 米，均完成引开和闪灯驱退。十个复拍机位均未发现材质编译失败或切回默认材质的记录。

原版全量测试首轮有一项关于猎犬重新发现人的叫声断言失败。单独重跑及后续 120 次复查未再触发，第二轮全量 428 项均通过。本次未修改原版的追猎代码。自动角色已知路线和操作位置，以上秒数只用于核对动作和碰撞。熟手游玩时长、UE 多人模式和 Windows 4 GB 独显的连续帧率尚未验收。

## Level 27 岩体泉

### 桌边有一块会响的石头

平原上的咖啡可以照常喝。另一条走法从杯子左边的石堆穿过去。慢慢走，什么都不会发生。跑过去，碎石缝里会窜出蓝光，脚下传来一阵嘶声。两秒多以后石块炸开，站在桌边就能躲过去。雷声停后不用再碰杯子，同行的人还得一起移开视线，白瓷拱才会出现。

[石缝亮起](Review/caldera-FaultLine.webp) · [碎石离地](Review/caldera-BlueHour.webp) · [桌边的另一条路](Review/caldera-LastCup.webp)

泉眼附近的白石改用石灰沉积和浅色岩层扫描，往上爬时能看到潮湿的裂隙。平原用颗粒不同的黑色火山岩，横杆和支架保留手握位置的磨损。[原层级](https://backrooms-wiki-cn.wikidot.com/level-27)写到黑石平原的雷暴。踩踏触发和逃离时机是本作的玩法。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/thermal-benchmark.csv)和[本轮数据](Review/caldera-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 入泉 | [原](Review/thermal-FirstBath.webp) / [本轮](Review/caldera-FirstBath-after.webp) | 3.91 → 3.82 | 257.17 → 273.28 | 255.91 → 271.83 | 1686.0 → 1818.95 | 2588.48 → 2724.48 |
| 分流阀 | [原](Review/thermal-FlowDial.webp) / [本轮](Review/caldera-FlowDial-after.webp) | 4.34 → 4.26 | 231.62 → 245.49 | 230.42 → 235.8 | 1693.4 → 1838.2 | 2588.48 → 2740.48 |
| 瀑顶 | [原](Review/thermal-AboveVeil.webp) / [本轮](Review/caldera-AboveVeil-after.webp) | 4.22 → 4.0 | 239.32 → 281.07 | 237.69 → 276.31 | 1667.22 → 1806.99 | 2588.48 → 2716.48 |
| 低水道 | [原](Review/thermal-Feeder.webp) / [本轮](Review/caldera-Feeder-after.webp) | 4.16 → 3.83 | 243.66 → 282.33 | 241.96 → 279.44 | 1667.23 → 1800.18 | 2588.48 → 2716.48 |
| 底片 | [原](Review/thermal-SilverPrint.webp) / [本轮](Review/caldera-SilverPrint-after.webp) | 3.75 → 3.51 | 270.0 → 298.68 | 267.95 → 290.51 | 1721.1 → 1848.04 | 2580.48 → 2708.48 |
| 汽口 | [原](Review/thermal-Sulphur.webp) / [本轮](Review/caldera-Sulphur-after.webp) | 3.65 → 3.36 | 275.36 → 304.46 | 273.9 → 301.71 | 1769.08 → 1913.35 | 2700.48 → 2836.48 |
| 天井 | [原](Review/thermal-RopeEye.webp) / [本轮](Review/caldera-RopeEye-after.webp) | 5.2 → 4.89 | 193.25 → 214.97 | 192.12 → 210.08 | 1758.89 → 1884.11 | 2579.48 → 2715.48 |
| 出洞 | [原](Review/thermal-Indigo.webp) / [本轮](Review/caldera-Indigo-after.webp) | 3.98 → 3.61 | 252.86 → 306.61 | 251.88 → 302.83 | 1752.02 → 1811.33 | 2572.48 → 2580.48 |
| 咖啡 | [原](Review/thermal-EmptyChair.webp) / [本轮](Review/caldera-EmptyChair-after.webp) | 5.51 → 5.35 | 182.59 → 194.95 | 181.25 → 193.17 | 1691.34 → 1740.28 | 2451.48 → 2451.48 |
| 瓷拱 | [原](Review/thermal-Porcelain.webp) / [本轮](Review/caldera-Porcelain-after.webp) | 5.44 → 5.28 | 184.66 → 197.97 | 183.53 → 195.43 | 1680.27 → 1727.49 | 2451.48 → 2451.48 |

十处固定机位的帧率中位数从 4.19 变为 3.92 FPS，GPU P95 中位数从 239.82 变为 274.07 毫秒。另有[上轮的九个机位](Review/spring-benchmark.csv)也出现在本轮，帧率中位数从 4.16 变为 4.00 FPS。上轮每处记录 48 帧，采样长度不同。

十三个机位中纹理峰值为 1913.35 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2836.48 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/caldera-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

### 水帘、进水道和天井

从花园过来，手电照到旧表和两道瀑布。可以听水声，趁流速变慢抓住横杆。错过时机，也可以回头调阀门。越过石沿后，顶板逐渐压低，进水道最窄一段的净高实测为 1.303 至 1.363 米。另一头是开阔的礁脊，汽口先变色再喷汽。玩家可以借相机看清预兆，也可以一路观察岩缝。最后要沿钢索爬上平原。天井只会在视野移开后封死。

洞壁、沉积物与河床用 Poly Haven 的 Marble Cliff 03 和 River Small Rocks。2K 底色、法线、ARM 与高度图一起核对来源。岩壁沿三个投影方向按法线加权，每 5.748 米平铺一次。浅水边缘混入每 2.9 米平铺一次的河石。洞体连续网格有 836,898 个三角面，水面有 33,600 个，两道瀑布各 16,544 个。布景使用 544 个固定实例。碎石、灯座和钟乳石的位置由洞体表面的实际交点决定。原始授权和模型链接见[素材署名](../../CREDITS.md)。

### 同机位复查

对照图左边是早期实拍，右边是本轮复拍。瀑顶、天井和咖啡三个机位从中间版本开始记录。

- [入泉](Review/thermal-FirstBath-pair.webp)和[瀑顶](Review/thermal-AboveVeil-pair.webp)可以隔着水看到横杆。水帘与池面分别用 1.018 和 1.022 的折射值。泡沫集中在落水处，瀑口的边缘随水流摆动。
- [底片](Review/thermal-SilverPrint-pair.webp)和[汽口](Review/thermal-Sulphur-pair.webp)检查两岸石柱的上下接缝、礁石高光和交替喷出的热汽。指示危险的颜色沿着裂缝扩散。
- [天井](Review/thermal-RopeEye-pair.webp)和[出洞](Review/thermal-Indigo-pair.webp)检查绳索的固定点、湿石与露天黑岩的交界，以及蓝天和地平线的层次。
- [咖啡](Review/thermal-EmptyChair-pair.webp)和[瓷拱](Review/thermal-Porcelain-pair.webp)检查杯子的落点、桌边阴影和拱后的通行深度。门后露出 Level 37 的白瓷和浅水。本轮走过门槛会到达当前单人版终点。

### 画面和性能

UE 5.7.4，Linux Vulkan 集显。1600 × 900，渲染比例 100%，Lumen 全局光照与反射，每个固定机位采样 64 帧。沿用浴池预设，曝光 2.72 EV100、对比度 1.14、饱和度 0.83、白平衡 6170 K。雾密度 0.023，离镜头 3.1 米起雾，体积雾计算到 64 米。关闭暗角。各机位灰度中位数为 34 至 76，灰度 250 至 255 的像素占比为 0 至 0.19%。[亮度原始记录](Review/thermal-luminance.csv)和[帧时间与显存](Review/thermal-benchmark.csv)可逐项复查。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [入泉](Review/thermal-FirstBath.webp) | 0.04% | 3.91 | 3.88 | 257.17 | 255.91 | 1686.00 | 2588.48 |
| [分流阀](Review/thermal-FlowDial.webp) | 0.0% | 4.34 | 4.29 | 231.62 | 230.42 | 1693.40 | 2588.48 |
| [瀑顶](Review/thermal-AboveVeil.webp) | 0.0% | 4.22 | 4.10 | 239.32 | 237.69 | 1667.22 | 2588.48 |
| [低水道](Review/thermal-Feeder.webp) | 0.0% | 4.16 | 4.00 | 243.66 | 241.96 | 1667.23 | 2588.48 |
| [底片](Review/thermal-SilverPrint.webp) | 0.01% | 3.75 | 3.65 | 270.00 | 267.95 | 1721.10 | 2580.48 |
| [汽口](Review/thermal-Sulphur.webp) | 0.0% | 3.65 | 3.57 | 275.36 | 273.90 | 1769.08 | 2700.48 |
| [天井](Review/thermal-RopeEye.webp) | 0.0% | 5.20 | 5.14 | 193.25 | 192.12 | 1758.89 | 2579.48 |
| [出洞](Review/thermal-Indigo.webp) | 0.0% | 3.98 | 3.95 | 252.86 | 251.88 | 1752.02 | 2572.48 |
| [咖啡](Review/thermal-EmptyChair.webp) | 0.0% | 5.51 | 5.18 | 182.59 | 181.25 | 1691.34 | 2451.48 |
| [瓷拱](Review/thermal-Porcelain.webp) | 0.0% | 5.44 | 5.41 | 184.66 | 183.53 | 1680.27 | 2451.48 |

本机各机位平均帧率为 3.65 至 5.51 FPS，游戏线程 P95 为 2.36 至 2.93 毫秒，GPU P95 为 181.25 至 273.90 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

十个机位均未出现材质编译报错或回退到默认材质的日志。检查各进程的 Vulkan 分配告警，采样期间没有发现未释放记录。十个进程在收到退出请求后都报了 23 笔未释放分配，每个进程合计 12,589,232 字节。这是关停阶段的告警，仍需单独排查，无法据此推断长时间游戏的内存变化。

### 实际角色走查

每次交互都读取当前键位，按下后立即把视线转开 132°。低顶下松开蹲键，顶住后再次按住，直到走出窄口才起身。两条路线都要实际通过这一段。上升器也要中途反向操作一次。

| 入图方式 | 走过距离 | 模拟用时 | 上升 | 蹲行 | 处理方式 |
|---|---:|---:|---:|---:|---|
| 直接入图 | 99.95 米 | 53.01 秒 | 19.22 米 | 10.87 米 | 等水流减弱，使用相机 |
| 带手电入图 | 104.91 米 | 59.02 秒 | 19.22 米 | 10.87 米 | 调阀分流，直接观察裂缝 |

UE 逐张检查通过 27 张可玩地图和 3 张光照测试图。从 Level 0 开始连续换关两轮，均通过 27 关。两次从花园进入岩体泉后都走了 104.89 米，模拟用时 59.42 秒。另有 144 组独立机制测试覆盖 20 至 144 Hz 的九种步长。空目录重建通过 42 组清单核对，抽查的六个模型、四个地形和水流网格、一段授权音轨与当前转换结果逐字节一致。原版 428 项测试通过。

自动角色预先知道路线与交互位置。表中时间只用于排查碰撞和交互，熟手通关时间需要真人试玩。UE 多人和 Windows 独显尚未验收。

## Level 37 崇高（泳池）

### 浮台离岸

四人测试中，第二个座位的乘客刚离岸就被判落水。复现时，浪头已经回落，角色的脚还在岸上，下一步却要落到地砖下方约 0.9 厘米。现在先算登船动作，再把脚底限制在岸边石台上方。水面仍随波起伏，碰到障碍物仍会被挡住。

[三次四人过池记录](Review/raft-check.txt)包含修复前的碰撞点和每次上岸的坐标。三轮的四名乘客都正常下船。另测单独乘客断线后空筏回岸，以及从泳池走到片尾。测试使用本机进程，模拟每端 35–55 毫秒发包延迟和 1% 丢包。

### 漂过去还是堵住它

把漂浮球推下去，等它带路。要是队友已经往另一边走了，球还在手边时可以再拨一下。球横着穿过浅水，卡进另一侧的排水篦。漩涡散开，原先暗着的拱下亮了起来。十三秒后球会被水顶出来。两侧的水流又恢复原样，低下头没进水里依然会呛水。

[排水口被堵住](Review/glaze-BallStop.webp) · [球被顶起](Review/glaze-BallLift.webp) · [浮台系绳](Review/glaze-Fairlead.webp)

六组釉面、方砖和防滑条使用不同的实物尺寸与亮度标定。接缝沿着墙角和台阶连续延伸。球移动时水面的波纹跟随球心，水流停下时暗色的反光随之减弱。[原层级](https://backrooms-wiki.wikidot.com/level-37)提供了温水与消音区的设定，球和排水口是本作的机关。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/bath-benchmark.csv)和[本轮数据](Review/glaze-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 映像 | [原](Review/bath-Afterimage.webp) / [本轮](Review/glaze-Afterimage-after.webp) | 4.4 → 4.1 | 231.74 → 274.83 | 230.31 → 273.33 | 1583.52 → 1696.96 | 2286.38 → 2423.38 |
| 双鲤 | [原](Review/bath-KickOff.webp) / [本轮](Review/glaze-KickOff-after.webp) | 4.24 → 4.15 | 237.26 → 254.76 | 235.76 → 250.17 | 1607.17 → 1720.57 | 2422.38 → 2559.38 |
| 回流 | [原](Review/bath-DriftBall.webp) / [本轮](Review/glaze-DriftBall-after.webp) | 4.24 → 4.13 | 237.71 → 265.49 | 236.87 → 259.23 | 1624.18 → 1746.66 | 2422.38 → 2559.38 |
| 石阶 | [原](Review/bath-SunSteps.webp) / [本轮](Review/glaze-SunSteps-after.webp) | 4.48 → 4.31 | 224.1 → 262.52 | 222.64 → 254.63 | 1640.65 → 1763.14 | 2414.38 → 2550.38 |
| 闸阀 | [原](Review/bath-WetDial.webp) / [本轮](Review/glaze-WetDial-after.webp) | 4.22 → 4.11 | 238.03 → 261.98 | 236.54 → 256.19 | 1656.39 → 1784.39 | 2542.38 → 2678.38 |
| 虹吸 | [原](Review/bath-Siphon.webp) / [本轮](Review/glaze-Siphon-after.webp) | 4.22 → 3.96 | 239.2 → 276.53 | 237.77 → 270.7 | 1640.76 → 1770.81 | 2406.38 → 2542.38 |
| 浮台 | [原](Review/bath-Pontoon.webp) / [本轮](Review/glaze-Pontoon-after.webp) | 4.1 → 3.65 | 247.89 → 299.48 | 246.27 → 295.51 | 1640.63 → 1732.87 | 2294.38 → 2550.38 |
| 回水槽 | [原](Review/bath-ReadingPool.webp) / [本轮](Review/glaze-ReadingPool-after.webp) | 4.14 → 3.68 | 242.6 → 309.4 | 241.52 → 300.21 | 1634.82 → 1714.57 | 2406.38 → 2542.38 |
| 分纸口 | [原](Review/bath-Backwash.webp) / [本轮](Review/glaze-Backwash-after.webp) | 4.23 → 3.74 | 237.34 → 294.25 | 237.11 → 280.44 | 1613.71 → 1726.3 | 2278.38 → 2406.38 |
| 档案库 | [原](Review/bath-ArchiveSill.webp) / [本轮](Review/glaze-ArchiveSill-after.webp) | 4.53 → 3.79 | 221.88 → 291.31 | 220.51 → 278.12 | 1638.26 → 1717.18 | 2406.38 → 2542.38 |

十处固定机位的帧率中位数从 4.24 变为 4.03 FPS，GPU P95 中位数从 236.70 变为 272.01 毫秒。另有[上轮的十个机位](Review/basin-benchmark.csv)也出现在本轮，帧率中位数从 4.08 变为 3.88 FPS。上轮每处记录 48 帧，采样长度不同。

十三个机位中纹理峰值为 1784.39 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2678.38 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/glaze-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

### 柱廊和水位

球能穿过的那排柱子后面有石阶。另一个开口有侧向回流，水先把脚往旁边带，还能沿原路退回去。脚步和环境声在拱洞里变轻，走出后再恢复。闸门、铁链和纸声保留方向。过池时可以向下走虹吸道，也可以把浮台升上来。末端收纸口的灯跟着水路切换，收好纸，栅栏才升起来。

柱、墙、拱顶、池边、天窗、球和长凳取自 Tevy 的 12 个 CC0 模型。静态部分有 562 个实例和 14 处顶光开口。Poly Haven 的两套方砖与原有的长条砖保留底色、法线和 ARM 贴图。釉面粗糙度在 0.078 至 0.90 之间，砖缝和釉面分别响应水线。去掉了素材自带的固定水面。三段连续水网格共 180,000 个三角面，折射率参数为 1.019。两道波的振幅分别为 2.3 和 1.7 厘米，材质、球、纸页和浮台共用同一时钟。

### 同机位复查

左图是第一次能正常显示玻璃的实拍，右图是调整天窗、瓷砖底色和近景物件后的复拍。

- [双鲤壁画](Review/bath-KickOff-pair.webp)和[石阶](Review/bath-SunSteps-pair.webp)检查白瓷色偏、拱顶封边以及水面和墙面的亮度差。双鲤机位的灰度中位数从 64 到 102，石阶机位从 55 到 117。
- [阀轮](Review/bath-WetDial-pair.webp)检查回水管弯头、法兰和阀轮中心材质。修复了批量布置时阀芯暗色材质可能失效的问题。
- [回水槽](Review/bath-ReadingPool-pair.webp)和[库房入口](Review/bath-ArchiveSill-pair.webp)检查纸页是否贴水、收纸灯的倒影和书架之间的通路。

### 实机采样

UE 5.7.4，Linux，Vulkan，AMD Radeon Graphics（RADV RENOIR 集显）。最高预设，1600×900，原生比例，Lumen 全局光照和反射开启。每个机位预热后采样 64 帧。[帧时间与纹理统计](Review/bath-benchmark.csv) · [亮度与四角读数](Review/bath-luminance.csv)

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [映像](Review/bath-Afterimage.webp) | 0.0% | 4.40 | 4.29 | 231.74 | 230.31 | 1583.52 | 2286.38 |
| [双鲤](Review/bath-KickOff.webp) | 0.0% | 4.24 | 4.09 | 237.26 | 235.76 | 1607.17 | 2422.38 |
| [回流](Review/bath-DriftBall.webp) | 0.0% | 4.24 | 4.15 | 237.71 | 236.87 | 1624.18 | 2422.38 |
| [石阶](Review/bath-SunSteps.webp) | 0.0% | 4.48 | 4.45 | 224.10 | 222.64 | 1640.65 | 2414.38 |
| [闸阀](Review/bath-WetDial.webp) | 0.0% | 4.22 | 4.10 | 238.03 | 236.54 | 1656.39 | 2542.38 |
| [虹吸](Review/bath-Siphon.webp) | 0.0% | 4.22 | 4.09 | 239.20 | 237.77 | 1640.76 | 2406.38 |
| [浮台](Review/bath-Pontoon.webp) | 0.0% | 4.10 | 3.98 | 247.89 | 246.27 | 1640.63 | 2294.38 |
| [回水槽](Review/bath-ReadingPool.webp) | 0.0% | 4.14 | 4.10 | 242.60 | 241.52 | 1634.82 | 2406.38 |
| [分纸口](Review/bath-Backwash.webp) | 0.0% | 4.23 | 4.10 | 237.34 | 237.11 | 1613.71 | 2278.38 |
| [档案库](Review/bath-ArchiveSill.webp) | 0.0% | 4.53 | 4.47 | 221.88 | 220.51 | 1638.26 | 2406.38 |

本机各机位平均帧率为 4.10 至 4.53 FPS，游戏线程 P95 为 2.85 至 3.41 毫秒，GPU P95 为 220.51 至 246.27 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

十个机位没有材质编译失败或默认材质回退。每个进程在收到退出请求后报告 23 笔未释放分配，合计 12,589,232 字节。其中有 6 笔 MultiBuf、16 笔 Image、1 笔 ImageRT。对照黄厅、仓库、动画镇和岩体泉的既有日志，类型、数量和总字节数一致。采样期间没有同类记录，退出时的资源清理仍待排查。

### 过池走查

走查用实际角色碰撞和当前交互键。每次按下交互键，立即把视线转开 132°。下表按模拟时间记录，自动角色知道路线，结果不能当作熟练玩家的游玩时长。

| 路线 | 距离 | 模拟用时 | 最大高差 | 蹲行距离 | 额外检查 |
|---|---:|---:|---:|---:|---|
| 排水 | 133.37 米 | 88.61 秒 | 3.79 米 | 4.16 米 | 进错水道再撤回、池底爬梯、低顶下松开蹲键、步行出库 |
| 升水 | 95.78 米 | 92.52 秒 | 2.85 米 | 0.00 米 | 阀轮中途松手反转、浮台往返、送纸失败重试、接电话 |

逐图检查覆盖 28 张可玩地图和 3 张独立试光图。从黄厅开始连续换关两轮，均走到库房。两轮泳池路线均走了 95.78 米，模拟用时均为 92.92 秒。288 组独立机制测试覆盖 20 至 144 Hz。空目录重建时比对了 43 组清单，12 个模型、3 张水网格与 1 段授权录音的转换文件均逐字节匹配。原版测试通过 428 项。UE 多人、Windows 独显和真人通关计时仍待验证。

## Level 115 衰败档案库

### 留一截带头

两排架子里都能听见关门声。拿到剪过的那盘时，手里能留下半截引带。把母带送到转录机，备用的那截就摆在指针旁边。第一次卷过头，机器停一下，把它接上。第二次打滑，卷盘才会往回退。也可以只拿母带，一个人盯着张力，另一个人在放带轮越转越快时按一下交互键，替他压住轮子。

[架间来电](Review/folio-NightCall.webp) · [备用引带](Review/folio-Leader.webp) · [用掉引带后](Review/folio-Overwind.webp)

从登记台到装卸区，油毡、粉刷墙面和起砂的地坪各自保留原有的铺设方向。漆皮磨损的位置能看见底下的金属。密集架远侧能看到一线配电柜的照明，断电以后这条光也消失了。[层级记录](https://backrooms-wiki.wikidot.com/level-115)里的电火和坍塌贯穿两间库房。转录机和备用引带是本作的设计。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/archive-benchmark.csv)和[本轮数据](Review/folio-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 干燥间 | [原](Review/archive-DryShelf.webp) / [本轮](Review/folio-DryShelf-after.webp) | 4.82 → 4.12 | 209.83 → 287.27 | 207.21 → 267.0 | 1637.63 → 1776.84 | 2305.38 → 2313.38 |
| 登记处 | [原](Review/archive-IndexHall.webp) / [本轮](Review/folio-IndexHall-after.webp) | 4.47 → 4.04 | 227.85 → 277.12 | 223.84 → 267.98 | 1741.17 → 1842.8 | 2433.38 → 2561.38 |
| 移架 | [原](Review/archive-FileTrack.webp) / [本轮](Review/folio-FileTrack-after.webp) | 4.26 → 3.87 | 236.65 → 278.15 | 234.8 → 276.33 | 1754.46 → 1877.75 | 2441.38 → 2577.38 |
| 试听台 | [原](Review/archive-CopyDesk.webp) / [本轮](Review/folio-CopyDesk-after.webp) | 4.72 → 4.25 | 215.2 → 249.99 | 212.88 → 246.73 | 1696.84 → 1753.07 | 2441.38 → 2449.38 |
| 配电柜 | [原](Review/archive-Cutout.webp) / [本轮](Review/folio-Cutout-after.webp) | 4.88 → 4.77 | 207.87 → 220.94 | 204.51 → 216.04 | 1683.13 → 1750.61 | 2313.38 → 2321.38 |
| 衰败区 | [原](Review/archive-BurntBay.webp) / [本轮](Review/folio-BurntBay-after.webp) | 4.67 → 4.41 | 216.25 → 240.49 | 213.25 → 237.03 | 1730.47 → 1796.26 | 2441.38 → 2441.38 |
| 断电 | [原](Review/archive-FuseOut.webp) / [本轮](Review/folio-FuseOut-after.webp) | 4.93 → 4.36 | 207.92 → 254.42 | 205.18 → 248.95 | 1661.73 → 1727.32 | 2312.38 → 2313.38 |
| 转录室 | [原](Review/archive-SpliceRoom.webp) / [本轮](Review/folio-SpliceRoom-after.webp) | 4.71 → 3.89 | 214.55 → 276.18 | 211.99 → 263.06 | 1718.21 → 1849.51 | 2432.38 → 2569.38 |
| 收带 | [原](Review/archive-Capstan.webp) / [本轮](Review/folio-Capstan-after.webp) | 4.73 → 3.92 | 213.59 → 284.93 | 211.4 → 279.54 | 1705.9 → 1855.44 | 2432.38 → 2569.38 |
| 防火门 | [原](Review/archive-FireExit.webp) / [本轮](Review/folio-FireExit-after.webp) | 5.05 → 4.96 | 199.99 → 221.75 | 197.27 → 221.22 | 1671.31 → 1749.9 | 2433.38 → 2441.38 |

十处固定机位的帧率中位数从 4.72 变为 4.19 FPS，GPU P95 中位数从 211.69 变为 256.00 毫秒。另有[上轮的十一个机位](Review/spool-benchmark.csv)也出现在本轮，帧率中位数从 4.52 变为 4.12 FPS。上轮每处记录 48 帧，采样长度不同。

十三个机位中纹理峰值为 1893.34 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2593.38 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/folio-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

### 从泳池进库房

入口保留泳池末端的条砖、旧书架和干纸箱。架间两路录音从不同位置传来。原带上只有一次关门声，四个指示灯复现同一段节奏。装卸区里裸线放电、继电器响和配电柜的指示灯使用同一时钟。断电能让火花、烟气和地面伤害一起消失，玩家也会失去工作灯和收带电机。

八件 Tevy CC0 资产拆出九个模型。247 组纸箱中有 29 组随同一台密集架横移。固定物件共 747 个实例。手轮取自锅炉房。转录机使用两只直径 48.96 厘米的金属卷盘，按实物轴心旋转。转速、张力指针和磁带录音的音高一起变化。安全门保留门框和推杆，门框按表面碰撞，门扇绕铰链转动。详见[授权和原件](../../CREDITS.md#level-115--衰败档案库)。

### 五个机位复查

每张左边是初次实拍，右边是调整后的同机位。两次均从 UE 游戏进程取图。灰度 0 至 5 的像素包括铁架、磁带和电缆本身。

| 同机位 | 现场改动 | 近黑占比变化 |
|---|---|---:|
| [登记处](Review/archive-IndexHall-pair.webp) | 把误用的旧轮胎换成金属阀轮，给左右音箱加灯座和线管 | 5.19% → 1.10% |
| [打开的密集架](Review/archive-FileTrack-pair.webp) | 冷色工作灯照亮低处的货架和钢轨，过道尽头仍有一盏暖灯 | 17.55% → 6.58% |
| [装卸区](Review/archive-BurntBay-pair.webp) | 断线下能看见电弧，发热的碎石边有折断的板件和烟 | 8.94% → 4.96% |
| [转录室](Review/archive-SpliceRoom-pair.webp) | 缩小麦克风架和录音机，腾出观察卷盘、张力指针和六个进度灯的位置 | 9.64% → 4.86% |
| [防火门](Review/archive-FireExit-pair.webp) | 门上安装带罩壁灯，暗廊加低位管道，门扇背面有局部阴影 | 1.42% → 4.07% |

### 最高画质实测

Linux Vulkan，AMD Renoir 核显，1600 × 900 原生分辨率。每个机位预热后采 64 帧。首列可打开整幅图。[帧时间原表](Review/archive-benchmark.csv)和[明暗统计](Review/archive-luminance.csv)保留采样值。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [干燥间](Review/archive-DryShelf.webp) | 4.79% | 4.82 | 4.71 | 209.83 | 207.21 | 1637.63 | 2305.38 |
| [登记处](Review/archive-IndexHall.webp) | 1.1% | 4.47 | 4.32 | 227.85 | 223.84 | 1741.17 | 2433.38 |
| [移架](Review/archive-FileTrack.webp) | 6.58% | 4.26 | 4.13 | 236.65 | 234.80 | 1754.46 | 2441.38 |
| [试听台](Review/archive-CopyDesk.webp) | 5.26% | 4.72 | 4.58 | 215.20 | 212.88 | 1696.84 | 2441.38 |
| [配电柜](Review/archive-Cutout.webp) | 3.64% | 4.88 | 4.68 | 207.87 | 204.51 | 1683.13 | 2313.38 |
| [衰败区](Review/archive-BurntBay.webp) | 4.96% | 4.67 | 4.60 | 216.25 | 213.25 | 1730.47 | 2441.38 |
| [断电](Review/archive-FuseOut.webp) | 23.42% | 4.93 | 4.40 | 207.92 | 205.18 | 1661.73 | 2312.38 |
| [转录室](Review/archive-SpliceRoom.webp) | 4.86% | 4.71 | 4.63 | 214.55 | 211.99 | 1718.21 | 2432.38 |
| [收带](Review/archive-Capstan.webp) | 11.11% | 4.73 | 4.64 | 213.59 | 211.40 | 1705.90 | 2432.38 |
| [防火门](Review/archive-FireExit.webp) | 4.07% | 5.05 | 4.94 | 199.99 | 197.27 | 1671.31 | 2433.38 |

本机各机位平均帧率为 4.26 至 5.05 FPS，游戏线程 P95 为 2.64 至 3.65 毫秒，GPU P95 为 197.27 至 234.80 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

断电后有 23.42% 的像素接近纯黑，主要集中在前景电缆和碎石的背光面，尽头的转录机和门仍有光。十次采样在请求退出前均未记录未释放的分配。每次退出时仍有 23 笔 Vulkan 分配报告，合计 12,589,232 字节。与泳池相同，资源清理问题还要排查。

### 按键、碰撞和收带

使用 UE 角色胶囊、视线和玩家当前的交互键，每次按键后立即把视线转开 132°。两条路线都实测了收带途中松手、原位续卷、轴心漂移小于 0.5 毫米和开门后走过门框。自动角色知道路线和调速区间，计时只用于回归。

| 路线 | 距离 | 模拟用时 | 额外检查 |
|---|---:|---:|---|
| 保留电源 | 73.43 米 | 59.37 秒 | 先拿副本，回来反转货架。试踩带电区后撤出，等火花停下，再从裸线上通过 |
| 拉掉总闸 | 57.13 米 | 49.03 秒 | 带灯换关，验证工作灯和烟气熄灭，手摇过快打滑后续卷 |

逐图跑完 29 张可玩地图和三张试光图。两轮连续换关都从黄厅带灯走到防火门，最后一段用时分别为 49.42 和 49.41 秒。144 组档案库机制测试全部通过。用空目录重建后，44 组清单一致，九个模型和一段房间录音均逐字节匹配。原版 428 项回归通过。这里没有多人通关、Windows 独显或真人游玩时长的验收数据。

## Level 6 熄灯之时

### 脚下响了一声

关掉耳机上的测距，往下跳一阶。落地那一下，眼前的台阶会露出一截边沿，一秒多就隐去了。你没有发出新的测距声。隔着几步，队友也能收到一次更弱的回响。两人之间合上铁门，另一头就收不到了。墙壁上的总开关断电时，两种信号都会消失。

[总机前的分歧](Review/quiet-SplitCall.webp) · [落地](Review/quiet-HeelPrint.webp) · [旁人的回响](Review/quiet-LowReturn.webp)

[层级原文](https://backrooms-wiki.wikidot.com/level-6)描述了摸得到的墙和不可靠的声音。入口和录音间保留可辨的混凝土板缝、耳罩皮革和门框金属。暗段中，先到的回波勾出近处台阶，墙后的路仍得自己找。接收落地声的耳机是本作的改编。

本机在 Linux 上运行 UE 5.7.4，使用 AMD Renoir 核显和 Vulkan。两轮均为 1600 × 900 原生分辨率，Lumen 间接光和反射、最高阴影、体积雾。每处采样 64 帧。[原始数据](Review/echo-benchmark.csv)和[本轮数据](Review/quiet-benchmark.csv)来自不同批次，部分采样同时运行了无渲染测试。

| 机位 | 实拍 | FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 门厅 | [原](Review/echo-ThresholdRoom.webp) / [本轮](Review/quiet-ThresholdRoom-after.webp) | 4.9 → 4.78 | 206.03 → 227.64 | 202.99 → 220.57 | 1649.29 → 1717.79 | 2287.38 → 2416.38 |
| 耳机 | [原](Review/echo-Headset.webp) / [本轮](Review/quiet-Headset-after.webp) | 5.03 → 4.91 | 200.21 → 213.88 | 197.69 → 207.04 | 1634.84 → 1712.55 | 2303.38 → 2431.38 |
| 测距 | [原](Review/echo-ReturnWave.webp) / [本轮](Review/quiet-ReturnWave-after.webp) | 5.11 → 5.03 | 197.83 → 209.4 | 195.07 → 205.72 | 1560.13 → 1587.13 | 2159.38 → 2168.38 |
| 跟随 | [原](Review/echo-BorrowedSteps.webp) / [本轮](Review/quiet-BorrowedSteps-after.webp) | 5.24 → 5.13 | 193.66 → 210.69 | 190.54 → 202.77 | 1537.77 → 1542.48 | 2147.38 → 2147.38 |
| 回声开关 | [原](Review/echo-QuietSwitch.webp) / [本轮](Review/quiet-QuietSwitch-after.webp) | 5.38 → 4.99 | 187.77 → 215.05 | 185.17 → 210.2 | 1554.9 → 1558.34 | 2147.38 → 2155.38 |
| 静默 | [原](Review/echo-BlankLanding.webp) / [本轮](Review/quiet-BlankLanding-after.webp) | 5.13 → 4.67 | 196.41 → 230.69 | 192.89 → 224.78 | 1554.04 → 1554.58 | 2151.38 → 2151.38 |
| 下行 | [原](Review/echo-PitStairs.webp) / [本轮](Review/quiet-PitStairs-after.webp) | 5.11 → 4.96 | 198.25 → 213.27 | 195.86 → 211.23 | 1559.73 → 1560.27 | 2151.38 → 2151.38 |
| 隔音门 | [原](Review/echo-SilenceDoor.webp) / [本轮](Review/quiet-SilenceDoor-after.webp) | 5.17 → 4.24 | 195.74 → 294.48 | 192.85 → 289.91 | 1600.35 → 1603.6 | 2279.38 → 2279.38 |
| 余波 | [原](Review/echo-Wavefront.webp) / [本轮](Review/quiet-Wavefront-after.webp) | 5.08 → 4.66 | 198.8 → 243.61 | 195.46 → 237.68 | 1603.95 → 1613.45 | 2151.38 → 2279.38 |
| 总机 | [原](Review/echo-LastTrack.webp) / [本轮](Review/quiet-LastTrack-after.webp) | 5.23 → 3.92 | 192.84 → 288.35 | 189.83 → 274.99 | 1576.09 → 1589.71 | 2150.38 → 2151.38 |

十处固定机位的帧率中位数从 5.12 变为 4.85 FPS，GPU P95 中位数从 193.98 变为 215.90 毫秒。另有[上轮的十一个机位](Review/lastcall-benchmark.csv)也出现在本轮，帧率中位数从 4.90 变为 4.78 FPS。上轮每处记录 48 帧，采样长度不同。

十三个机位中纹理峰值为 1717.79 MiB，测速期间纹理池没有超额。Vulkan 分配峰值最高为 2431.38 MB，和纹理数据有重叠。本机核显无法流畅运行这档画质，Windows 4 GB 独显仍需实测。

[检查记录](Review/quiet-check.txt)包含单关、联机和两个结局。单关和联机测试会跳过部分移动，不能用于估算玩家通关时间。联机使用同一台电脑上的独立 UE 进程，每端发包延迟 35–55 毫秒，模拟 1% 丢包。尚未验证蒲公英异地联机。UE 启动时仍可见没有用例名的 `LogAutomationTest: Error: Condition failed` 提示。

### 上一轮样片

上一关的防火门通向一段仍然通电的过道。往前走，巡检灯的开关还在响，光却照不进拱门。回到门厅可以看见灯光恢复，开关的状态会保留。

地堡采用 [Tevy 的 CC0 原件](../../CREDITS.md#level-6--熄灯之时)。从原件拆出八个部件，合计 37,778 个三角形，按原比例拼出十八段直廊、转角、控制室、台阶和隔音门洞。耳机连线缆保留 36,580 个三角形。通道使用原网格的表面碰撞，轮盘和门板能分别转动。门厅沿用档案库的混凝土、旧漆、电话和桌椅。

### 视野和声音

- 使用岩洞曝光范围，暗角和运动模糊为零。手电越过拱门前收光。材质按世界坐标吸收门内的照明，在入口也无法从亮处看穿隧道。
- 耳机每 1.64 秒发出一次测距脉冲。根据屏幕上实际可见的表面位置和相邻像素的深度变化勾出台阶、扶手和墙角。4.35 米起衰减，10.9 米处消失。墙后的设备不留轮廓。
- 跑动、落地和连续测距会引来第二串声音。声源偏向上一关选定的声道，隔墙时有衰减。呼吸靠近时回波偏暖。接通旁路以后，模仿声留在空房间。海浪声来自下层门后。
- 静默机位关闭了测距，故意保留失去参照的状态。下行机位开启测距，能看清钢扶手和踏步的断面。两张图的机位略有差别，单独列出。

### 六组同机位对照

左侧是这个关卡首次导入后的 UE 实机，右侧是材质和摆位调整后的实机。两次均取自 1600 × 900 游戏画面。对照图缩到每侧 960 × 540，表中另保留右侧的原尺寸图。

| 机位 | 核对内容 |
|---|---|
| [门厅](Review/echo-ThresholdRoom-pair.webp) | 明暗分界落在拱口，桌面仍受暖光和冷光共同照明。 |
| [第一道回波](Review/echo-ReturnWave-pair.webp) | 减弱连续的亮线，保留近处管线、岔口和地面的距离差。 |
| [墙边开关](Review/echo-QuietSwitch-pair.webp) | 以控制台实测高度放置配电盒，旁边留出操作空间。 |
| [楼梯](Review/echo-PitStairs-pair.webp) | 将等高线和踏步边缘分开，核对两侧扶手的间距。 |
| [隔音门](Review/echo-SilenceDoor-pair.webp) | 检查厚门板、手轮、铰链和立柱在弱回波下的层次。 |
| [末端控制室](Review/echo-LastTrack-pair.webp) | 电话和抹音机落在同一个台面，能分辨两个操作位置。 |

### 帧时间和亮度

Linux 版 UE 5.7.4，在本机集成显卡上以 Vulkan、最高档画质、原生 1600 × 900、Lumen 光照和反射、体积雾录制。每个机位预热后取 64 帧。均为固定机位，不覆盖城市穿行、多人或长时间换关。详见[耗时概览](Review/echo-overview.txt)、[各机位数据](Review/echo-benchmark.csv)和[灰度及四角读数](Review/echo-luminance.csv)。

| 机位 | 灰度 0–5 | FPS | 1% low | P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|---:|
| [门厅](Review/echo-ThresholdRoom.webp) | 7.07% | 4.90 | 4.75 | 206.03 | 202.99 | 1649.29 | 2287.38 |
| [耳机](Review/echo-Headset.webp) | 0.92% | 5.03 | 4.96 | 200.21 | 197.69 | 1634.84 | 2303.38 |
| [测距](Review/echo-ReturnWave.webp) | 3.35% | 5.11 | 4.94 | 197.83 | 195.07 | 1560.13 | 2159.38 |
| [跟随](Review/echo-BorrowedSteps.webp) | 0.05% | 5.24 | 5.13 | 193.66 | 190.54 | 1537.77 | 2147.38 |
| [回声开关](Review/echo-QuietSwitch.webp) | 0.0% | 5.38 | 5.27 | 187.77 | 185.17 | 1554.90 | 2147.38 |
| [静默](Review/echo-BlankLanding.webp) | 62.63% | 5.13 | 5.04 | 196.41 | 192.89 | 1554.04 | 2151.38 |
| [下行](Review/echo-PitStairs.webp) | 3.51% | 5.11 | 4.77 | 198.25 | 195.86 | 1559.73 | 2151.38 |
| [隔音门](Review/echo-SilenceDoor.webp) | 0.01% | 5.17 | 4.96 | 195.74 | 192.85 | 1600.35 | 2279.38 |
| [余波](Review/echo-Wavefront.webp) | 5.15% | 5.08 | 5.01 | 198.80 | 195.46 | 1603.95 | 2151.38 |
| [总机](Review/echo-LastTrack.webp) | 0.0% | 5.23 | 5.12 | 192.84 | 189.83 | 1576.09 | 2150.38 |

本机各机位平均帧率为 4.90 至 5.38 FPS，游戏线程 P95 为 3.22 至 3.46 毫秒，GPU P95 为 185.17 至 202.99 毫秒。纹理流送池未超额。这里的 Vulkan 分配量包含共享内存，不能用来判定 Windows 的 4 GB 独显能否稳帧。

静默时有 62.63% 的像素位于灰度 0–5。为保留暗部，静默图单独采用无损 WebP，逐像素比对与原始截图的 RGB 一致。下行画面开启测距后，该比例为 3.51%。十个机位均未发生材质回退。十个进程在请求退出后各报告 23 笔尚未释放的 Vulkan 分配，每次合计 12,589,232 字节。与前两关相同，仍需排查退出时的清理逻辑。

### 交互、碰撞和结局

用 UE 的角色胶囊走两条路线。每次交互只按一下，随即把镜头转开 132°。到隔音门前，角色先站在门板的扫掠范围里，验证手轮与门板停住。后退让出位置，门继续转至 85°。站着无法穿过低门框，蹲着走到门框中央松开蹲键，角色保持蹲姿，走出去才站起来。

| 路线 | 距离 | 高差 | 模拟用时 | 额外检查 |
|---|---:|---:|---:|---|
| 静默，送回总机 | 54.08 米 | 2.20 米 | 37.66 秒 | 误按开关、短时失去测距、噪音阻止开门、拨回总机 |
| 侧室接线，抹音 | 69.71 米 | 2.20 米 | 38.24 秒 | 带灯入场、绕到左侧、接通旁路，开着测距过门 |

上表记录单独载入关卡后，自动角色在已知路线和目标坐标下走完的时间。它不能证明熟练玩家能玩到十分钟。另用 20 至 144 Hz 的八档步长检查两个声道、开关故障、旁路、门板防夹和两个结局，128 组均通过。新目录从原件重新生成素材后，45 组清单一致。终章九个模型和一段环境录音逐个比对，内容相同。

### 三十关连续换关复测

UE 5.7.4 分别加载三十张可玩地图和三张试光图，逐图检查通过。再从黄厅携带巡检灯连续走到终章，核对进入每关时的持灯状态和房间音轨。每轮走完后，单独从档案库走一次左声道，检查终章只收到了选中的那一轨。下表只计入终章模拟时间，不包括加载。

| 进入终章的方式 | 首轮 | 复测 |
|---|---:|---:|
| 从黄厅连续换关，右声道 | 38.48 秒 | 38.49 秒 |
| 从档案库开始，左声道 | 38.30 秒 | 38.33 秒 |

原版 428 项测试通过。另在独立目录以同一份源码编译并链接了 Linux Development 游戏目标，没有在这一步烘焙地图或打包。三十四项最高画质测试的参数编排已用 Linux 和 Windows 的模拟启动命令核对。上方十个终章机位的报告来自真实 Linux 截图和计时。Windows 独显、多人流程和熟练玩家用时仍待验证。

## 试玩版 03 的夜班前厅

启动后加载独立前厅。桌面的电话和走廊里的灯会先后响动，人影从柱后靠近。主菜单没有自动开始的倒计时。下面的画面来自 Linux 上 UE 5.9 的运行截图，存档名字和章节取自测试档。

![夜班前厅](Review/desk-nightshift.png)

| 新建存档，16∶9 | 读取存档，4∶3 |
|---|---|
| ![输入名字和选择难度](Review/desk-new-campaign.png) | ![单人和联机的存档列表](Review/desk-library.png) |

## 历史版本的黄厅夜班桌与章节回放

### 实机界面

[原先的走廊菜单](Review/desk-Before.webp)改为从黄厅里拍摄值班桌。镜头视场角 56°，焦点 1.12 米，光圈 f/3.9。开局时切回出生点，按 Esc 暂停时保留眼前的画面和朝向。菜单的左侧衬底只在界面打开时出现。全局暗角仍为零。

| 初次进入 | 已有进度 |
|---|---|
| ![黄厅夜班桌](Review/desk-Title.webp) | ![从第十八关继续](Review/desk-TitleResume.webp) |
| ![回放已经抵达的关卡](Review/desk-Recordings.webp) | ![黄厅暂停](Review/desk-PauseDesk.webp) |
| ![调节画质](Review/desk-PictureMenu.webp) | ![更改交互键](Review/desk-KeyListening.webp) |

[操作设置](Review/desk-KeyMenu.webp)里的交互键会同步出现在[值班桌的第一人称提示](Review/desk-DeskTape.webp)上。交接带用项目已收录的磁带机械声，提示以短字幕呈现。根据玩家已接听的电话、分机供电和转接情况选一句。播放会吸引附近的巡逻者，四秒内不会叠放。可以直接去[黄厅接电话](Review/desk-Hall.webp)。

[四件原始素材](Scans/Dispatch/sources.json)来自 Poly Haven，使用原网格和 2K 贴图。磁带从录音机里拆出平放。闹钟与录音机外层改用透光表盖，保留原来的指针和拨杆。小薇字体用于片名，其他菜单文字使用正文配套字体。

### 流程实测

- 重新处理后，46 组清单和 5 个新网格文件与开发目录一致。预检枚举了 30 关共 7680 种进度字段组合。Linux Development 游戏程序在独立目录编译并链接，原版 428 项测试通过。
- UE 5.7.4 分别检查了 30 关和 3 个试光场景。黄厅入口到录音机的通路和视线均可达。第一人称对准录音机按一次改绑后的交互键，字幕与冷却立即生效，电话进度保持原样。
- 菜单检查使用独立用户目录。在 800 × 600、1920 × 1080、3440 × 1440 三种尺寸下计算鼠标命中，检查改键冲突、鼠标中键、灵敏度、纵轴反转和设置写盘。存档测试故意破坏了最新副本，确认可读回前一关。读入终章，核对母带声道和已收起的手电，再回放 Level 1，最远进度仍为终章。
- 完整单人路线自动跑了两次，其中一次在每次抵达时从临时目录读回存档，30 关全部匹配。两次都另外走了档案库至终章的另一条录音分支。这些检查不计真人解谜时间，不覆盖多人同步、Windows 鼠标手感和打包后的字体加载。

### 最高画质帧时间

Linux Vulkan，AMD Radeon Graphics（RADV RENOIR 核显），原生 1600 × 900。Lumen 光照和反射、体积雾、电影档阴影均开启。每项独立启动，预热后取 64 帧。复测命令为 `python3 Tools/build.py --benchmark --frames 64 --only Title Hall DeskTape`。

| 机位 | 平均 FPS | 1% 低帧 | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | 纹理池超额 MiB |
|---|---:|---:|---:|---:|---:|---:|
| 主菜单 | 4.62 | 4.57 | 218.4 | 215.7 | 1598.71 | 0.0 |
| 试听交接带 | 4.91 | 4.67 | 209.67 | 204.66 | 1575.9 | 0.0 |
| 黄厅入口 | 5.02 | 4.91 | 202.61 | 199.39 | 1569.89 | 0.0 |

[采样明细](Review/desk-benchmark.csv)和[耗时概览](Review/desk-overview.txt)保留了各项读数。核显无法测得独显的本地显存预算。三个进程在截图完成后退出，每个进程各有 4 条 Vulkan 缓冲池释放警告，涉及 23 笔分配，共 12,589,232 字节。与终章复测的退出记录一致。是否随游玩时长增长，仍需用目标机连续切关验证。未在 Windows 4 GB 独显上验收帧率和显存。

## 三十关随身物品与诱饵

### 实机画面

[黄厅入口](Review/pack-Hall.webp)和[值班桌](Review/pack-DeskTape.webp)记录了这次摆放。进门后可以先拿桌上的闹钟、水壶和苹果。三格都满了，再捡到的巡检灯会放进背包。

[背包打开时](Review/pack-Backpack.webp)使用了专门给截图准备的库存。新游戏要自己拾取。关掉背包后，画面底部不常驻物品栏。对比[发条闹钟](Review/pack-HeldClock.webp)、[信号灯](Review/pack-HeldSignal.webp)、[水壶](Review/pack-HeldWater.webp)和[红苹果](Review/pack-HeldApple.webp)的握姿，跑动和使用道具时只动手腕与手里的物件。图标用同一批模型在 Blender Cycles 中渲染。苹果、信号灯、咬苹果和喝水录音的来源及授权见[素材清单](../../CREDITS.md)与[校验记录](Scans/Pockets/sources.json)。

### 拾取与跨关检查

- UE 5.7.4 在独立测试存档中启动 30 关和 3 个试光场景，跑完两条档案库出口。逐关检查了 34 处新增物品的位置与可达性。Level 69 的三个停车点按路线择一，一次行程不会经过全部点位。
- 黄厅用改绑后的交互键拾取，按下后立刻转头。三格占满后，巡检灯进入背包。测试覆盖了 144 种换位组合、48 处不同尺寸的格子命中、满包保留物品、手电收起和旧版存档升级。30 个抵达点都从临时存档读回核对。尚未在 Windows 上手动拖拽验收。
- 在旅馆用信号灯引开飞蛾，在管廊核对两只笑魇的反应。信号灯要放在它们看得见的地方。终章保留黑暗规则，发条闹钟在落地后仍能引起注意。
- 从原始素材重新生成清单并执行预检。Linux Development 可执行文件编译链接成功，原版游戏 428 项测试通过。启动脚本的 Linux 和 Windows 模拟测试另外检查了缺少道具模型、贴图和音频的情况。多人同步和真人通关时间待测。

### 最高画质帧时间

在 Linux Vulkan 的 AMD Radeon Graphics（RADV RENOIR 核显）上以 1600 × 900 原生分辨率复测。每个机位单独启动，预热后采 64 帧。复测命令为 `python3 Tools/build.py --benchmark --frames 64 --only Hall Backpack HeldClock`。

| 机位 | 平均 FPS | 1% 低帧 | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | 纹理池超额 MiB |
|---|---:|---:|---:|---:|---:|---:|
| 黄厅入口 | 5.01 | 4.72 | 202.35 | 199.04 | 1574.99 | 0.00 |
| 打开背包 | 4.51 | 4.44 | 223.77 | 221.22 | 1050.99 | 0.00 |
| 手持闹钟 | 4.99 | 4.93 | 202.13 | 200.11 | 1580.96 | 0.00 |

[帧时间明细](Review/pack-benchmark.csv)和[采样概览](Review/pack-overview.txt)保留了测试环境与读数。三个进程退出时各有 23 笔 Vulkan 分配未释放，每个进程合计 12,589,232 字节，与上次菜单测试相同。单次退出记录无法判断长时间游玩是否持续增长。核显也无法测出 Windows 独显的本地显存余量，4 GB 目标机仍需实测。

## 四关联机试玩（早期记录）

后续已扩至六关，见[公路与郊区联机](#公路与郊区联机)。

这一版把联机入口放进夜班桌。创建房间后按 Esc 能看到本机地址，加入方可以键入或粘贴房主的 IPv4。只在开头四关启用多人流程，发电站通往公路的出口会结束联机试玩。单人模式仍然可以上车。

### 机位与来源

| 房间入口 | 空手站立 | 蹲下持灯 |
|---|---|---|
| [![进入房间](Review/lan-FourRoom.webp)](Review/lan-FourRoom.webp) | [![队友站立](Review/lan-Partner.webp)](Review/lan-Partner.webp) | [![队友蹲下并打开巡检灯](Review/lan-PartnerLow.webp)](Review/lan-PartnerLow.webp) |

三张图来自 Linux Vulkan、UE 5.7.4 的最高画质游戏视口，分辨率 1600 × 900。菜单隐藏了本机地址。人物图用同一机位放置一名测试队员，调用实际装备和动作代码。截图用于看姿势和灯光，联机判定由独立进程测试。

- 采用 [sanyaork 的 OZK 防护服](https://sketchfab.com/3d-models/2e815542505d48d8be91e9f7dbebfd0a)，20,813 个三角面、90 根骨骼。移动距离驱动步幅，手套和袖口跟随腕部，靴子跟随脚踝。蹲下时用碰撞体底面确定高度，避免引擎再次下移模型。
- [Poly Haven 巡检灯](https://polyhaven.com/a/vintage_flashlight)保留旧漆和手柄。开灯时只替换玻璃片材质，光束从灯罩前方发出，靠墙时收回出光点。防护服和手电的授权及改动见[素材清单](../../CREDITS.md)。

### 联机测试范围

在一台 Linux 主机上启动独立 UE 进程，使用回环地址和各自的临时用户目录。用游戏菜单开房、加入。测试用预设站位缩短走路，按实际按键发出操作，房主通过场景射线判定交互。吊篮和滑行车辆加速推进。使用 `-NullRHI -NoSound`，结果仅涉及状态、动作和进程间通信。

| 场景 | 实际核对的内容 |
|---|---|
| Level 0 黄厅 | 队员分拿水和手电。移动背包格、切回快捷位、打开灯、疾跑、蹲起。接电话时在按键当帧转身，检查断电、分机接线和移动墙面。 |
| Level 1 宜居区 | 保留各自的物品。队友被抓后切到第三人称，不能再操作背包。房主捡回掉落物，全员死亡后两人回到本关初始状态。再由一人挂钩，另一人发车，双方看到吊篮到位。 |
| Level 35 停车楼 | 两人分别取票、搭电，故意接错线。队友在二楼拉警铃，让一楼的车压过感应带。核对拉杆、车灯、滑行车辆、停电时出现的车、送电和道闸状态。 |
| Level 3 发电站 | 猎犬选中了更近的房主，后方队员用手电对准眼睛连闪两次，确认猎犬退出追击、两人均存活。之后分工启动柴油机、切到排风机、拧泄压阀、合总闸。两边的卷闸都升起并收到试玩结束状态。 |
| 四人房间 | 第一名队友拾取手电后另外两人加入。四端检查出生点分开、场景拾取物消失、只有一人持灯。第五人收到满房提示。持灯者主动离开回到主菜单，余下三人各看到同一支掉落的灯。 |

`Tests/crew.py --lag` 和 `Tests/crew.py --four --lag` 对每端设置 35 至 55 毫秒发送延迟和 1% 随机丢包。房主与第一名队友的日志均核对过驱动实际应用的参数。这些数值是模拟条件，不能用来推断蒲公英实际延迟。四人检查限于黄厅。尚未验证四台电脑连续换关、Windows 4 GB 显卡的帧时间或真人通关时间。

### 兼容性和复测记录

[自动测试摘录](Review/lan-check.txt)保留三次联机测试的通过项及逐图结果。双人流程分别在默认网络和模拟丢包下完成，均验证了队友驱赶猎犬。三十关的进关存档、补给可达性、连续换关各通过 30 项，另测档案库另一盘母带进入终章。原版游戏 428 项测试通过。Linux Development 游戏目标已单独编译链接，尚未在 Windows 上打包运行。

逐图检查分两批完成，共 30 关和 3 处试光场景。Level 74 曾报巡逻和追击步幅不足，单跑通过。现在编辑器读取动作前等待该片段压缩结束，缺少动画轨的骨骼保留绑定姿势，原步幅检查已通过。启动 Level 34 的一次编辑器进程在载入地图前收到信号 11。重新启动后该关通过，启动异常的原因尚未确定。

## 公路与郊区联机

联机试玩从 Level 0 黄厅到 Level 9 郊区。发电站的卷闸升起后，全员进入 Level 69。出隧道打完电话，一起到达郊区。打开麦田前的栅栏才会结束试玩。单人模式可以继续进入 Level 10。

| 房间 | 右侧乘客 | 左侧乘客 | 中间乘客 |
|---|---|---|---|
| [六关入口](Review/lan-LocalRoom.webp) | [右窗](Review/lan-Navigator.webp) | [左窗](Review/lan-LeftSeat.webp) | [前排座椅之间](Review/lan-BackSeat.webp) |

机位来自 UE 游戏视口的固定位置复拍。车内暂时隐藏防护服和手持物，四人分别转头，不会被同伴头部遮挡。下车后恢复四个分开的站位和对应的装备。

- **雨夜驾驶**。房主驾驶。乘客能看路标、开雨刷和切换车灯。两人同时关远光时只关一次。车辆碰撞、停车带和隧道选择由房主判定。乘客在收到新消息前最多预测 120 毫秒的车程。怪物靠近后，切回近光能看见它朝路肩转身。脚步相位取决于实际位移。
- **下车**。车停稳后由任意一人开门。点火前退回菜单再用同一游戏进程加入，可以取回原来的背包。离开后一直没有回来的乘客，物品留在停车处。没有验证退出程序、重启电脑后的恢复。
- **街区**。六扇房门根据开门人的位置决定方向，门扫到队友会停住。楼上的电视和两幢平房分开布置。录音机周围 5.4 米内的灯光或跑动会让录音失败，屋外的队友可以同时去断车库的警铃。带电开车库会响铃。踩下钢板后，先到栅栏的幸存者可以带队离开。

### 实测方式

在 Linux 上启动相互独立的 UE 5.7.4 游戏进程。每个进程使用单独的临时存档，UDP 走本机回环。两人从黄厅走到郊区出口，分别走响铃和提前断开警铃的分支。测试使用固定站位，并加速吊篮、滑行车辆和驾驶。交互按键、射线、碰撞、物品和换关走游戏代码。四人从公路开始，核对四个不同的座位、同一台收音机的频率、下车站位，以及进入郊区时的人数和手电归属。

带 `--lag` 的测试对每端发送方向配置 35 至 55 毫秒延迟和 1% 随机丢包。联网测试禁用渲染和音频。真实蒲公英网络、四台 Windows 电脑和真人通关时长还需要单独测试。测试命令、通过项见[联机记录](Review/lan-six-check.txt)。

### 骨骼材质和避让动作

旧导入脚本逐项遍历 UE 的材质数组，在返回的结构体副本里换了材质。再次从数组读取时，里面依然是导入器的默认值。现在编辑脚本先保留所有槽位，再将整组写回网格，核对完整资产路径并检查保存结果。已生成的工程在下次执行构建脚本时会补做检查，随后按网格文件的大小和修改时间判断是否需要再跑。

| 同一游戏机位 | 更改前 | 更改后 |
|---|---|---|
| Level 3 发电站 | [猎犬](Review/power-Hound.webp) | [皮肤和毛发](Review/lan-Hound.webp) |
| Level 69 迎面车灯 | [导入器默认材质](Review/road-Passenger.webp) | [皮肤与牙齿分开的材质](Review/lan-Passenger.webp) |
| Level 69 切回近光 | [面朝车辆](Review/lan-RoadRun-before.webp) | [侧身向外迈步](Review/lan-RoadRun.webp) |

- 重新启动编辑器并读取落盘结果。Wire、Keeper、Hound、Clump、Duller、Castaway、Spearfisher、Passenger、Whisker、Agnathan 和 SandSpirit 共 11 个模型通过。保留了猎犬的毛发与沙地角色的眼、舌、牙。另两名角色原本就使用原件材质，不改它们的绑定。
- [DM-913 的猎犬](https://sketchfab.com/3d-models/417f6ff2d90043a7ab061d560801be93)使用原始颜色和法线，根据粗糙度通道在 0.40 到 0.75 之间变化。高光强度为 0.28。
- [Tzapfron 的公路角色](https://sketchfab.com/3d-models/7986a34f78284cd1bab0be8a65a28f04)保留骨架和手指。使用 [Poly Haven 扫描皮革](https://polyhaven.com/a/brown_leather)的颜色、法线和粗糙度，叠加大尺度磨损，粗糙度在 0.32 到 0.64 之间。牙齿自发光的线性 RGB 为 0.032、0.021、0.013。来源、许可和处理范围见[素材清单](../../CREDITS.md)。

### 公路实机采样

Linux Vulkan，AMD Renoir 核显，1600 × 900 原生分辨率，最高画质，每项 64 帧。固定机位和移动驾驶分开采集。移动路线用固定物理步长走过 121.213 米，记录十秒游戏内的积水、雨刷、远光追击和近光避让，结束时怪物在车前方 8.70 米。

| 镜头 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 游戏线程 P95 毫秒 | 纹理 MiB |
|---|---:|---:|---:|---:|---:|---:|
| 修改前驾驶 | 4.67 | 3.91 | 223.54 | 223.93 | 4.11 | 1667.65 |
| 修改后驾驶 | 4.76 | 4.47 | 217.75 | 215.74 | 3.82 | 1667.67 |
| 公路迎面 | 4.88 | 4.55 | 209.67 | 207.16 | 3.52 | 1651.34 |
| 发电站猎犬 | 4.49 | 4.15 | 228.54 | 225.86 | 3.84 | 1623.67 |

[修改前原始数据](Review/lan-before.csv) · [修改后原始数据](Review/lan-benchmark.csv)。修改后的三段驾驶 P95 依次为 214.09、218.51、212.62 毫秒，纹理池均未超额。GPU 耗时接近整帧耗时。小样本间的帧率差异不足以判定性能改善。核显没有独立显存预算读数，4 GB 独显仍需用 Windows 实机采集。

## 麦田与动画镇联机

2026 年 12 月 31 日。局域网路线从郊区的栅栏继续到 Level 10 和 Level 94。动画镇红幕升起后，任一幸存者走到幕布后面，房间显示试玩结束。[新房间界面](Review/hills-LocalRoom.webp)里列出了起点和终点。Level 74 剧场及之后的 21 关目前只在单人路线里开放。

### 两个人能怎么配合

- **麦田**。一人调整风向，另一人试分水闸。水退了才进得去谷仓。把胶片挂到风口后，烘干和听三盘录音可以同时进行。地下的东西追踪松土上最近的奔跑声，土隆起后留在原位蓄力 1.12 秒。撞击只结算一次，半径 1.85 米内踩着松土的人都会中招。在车辙上停住、绕开或者跳过撞击都可避险。
- **小镇**。房门和昼夜时钟属于整队，藏身与相机取景按人判定。拍摄时使用按 F 那一刻的视线，转身不取消快门。木偶从看得见的幸存者中选目标，转角失去视线后追到最后看见人的地方，停留约四秒搜寻。机械犬会先去查钟声。有人敲钟时，另一人可以趁它离开拉下木马刹车。王座只伤害仍在盯着它的人。
- **死亡**。房主倒下后仍由主机推进机关和怪物，房主可以观战。活着的队友能开门、解谜。最后一个人阵亡才全员回本关起点。

### 机位对比

| 取景位置 | 旧版 | 本轮 | 看哪里 |
|---|---|---|---|
| 麦田入口 | [原路面](Review/farm-Furrow.webp) | [车辙](Review/hills-Furrow.webp) | 泥水跟着压痕走，中间的杂草仍有颗粒感 |
| 风泵 | [原麦穗](Review/farm-Mill.webp) | [背光](Review/hills-Mill.webp) | 近景麦穗背面和远处田埂的黑条 |
| 地下袭击 | [原土堆](Review/farm-Soil.webp) | [破土](Review/hills-Soil.webp) | 被推开的麦秆和根部阴影 |
| 喷泉 | [晴天](Review/town-Green.webp) | [雨后](Review/hills-Green.webp) | 高光在石板缝里断开，路边草坡不反白 |
| 取景架 | [原城楼](Review/town-Dusk.webp) | [夜雾](Review/hills-Dusk.webp) | 侧塔的砖缝、路灯的光晕和地面的反射 |
| 王座 | [原室内](Review/town-Throne.webp) | [室内复查](Review/hills-Throne.webp) | 石像、砖缝与红幕在昼夜过渡时仍可辨认 |

沿用原件授权的 [Tevy 麦穗](https://tevy.dev/models/wheat-patch)、[田间材质](SourceAssets/field/sources.json)与[动画镇材质](SourceAssets/town/sources.json)。麦穗保留原图分辨率，采用 BC7，缩小纹理时以 0.47 的透明度阈值维持覆盖面积。叶片法线在世界空间向上弯曲，风向和地下波纹仍按顶点高度影响麦秆。石板路凹陷处的粗糙度最低为 0.155。城楼四盏灯分开设定亮度，雾体积计算距离从 48 米延伸到 130 米，路径和建筑的绘制距离不变。

### 最高画质采样

Linux，UE 5.7.4，AMD Renoir 核显，Vulkan。1600 × 900、原生 100%，最高画质，预热后每个机位 40 帧。[完整数据](Review/hills-benchmark.csv)包含游戏线程、渲染线程、RHI 和纹理流送池。

| 机位 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|
| 麦田入口 | 4.57 | 4.25 | 230.54 | 229.35 | 1673.01 | 2317.38 |
| 风泵 | 5.25 | 5.21 | 191.87 | 189.75 | 1677.46 | 2317.38 |
| 地下袭击 | 4.26 | 4.24 | 235.71 | 233.65 | 1672.10 | 2317.38 |
| 喷泉 | 3.94 | 3.84 | 257.71 | 255.58 | 1666.97 | 2346.38 |
| 取景架 | 4.65 | 4.16 | 218.29 | 214.72 | 1734.65 | 2473.38 |
| 王座 | 4.98 | 4.82 | 202.62 | 200.65 | 1712.50 | 2464.38 |
| 联机菜单 | 4.62 | 4.47 | 218.76 | 217.89 | 1604.00 | 2298.38 |

七组采样都没有超出 3000 MiB 的纹理流送池。这台核显上，固定机位的 GPU 帧时间远高于游戏线程时间。核显使用共享内存，Vulkan 分配峰值不能代表 Windows 独显的驻留显存。样本很短，也不能据此判断长时间移动时的帧率和卡顿。

### 实际验证范围

- 两个独立 UE 游戏进程通过本机 UDP，从黄厅到动画镇红幕完整走通。默认网络用断警铃路线，另一组在各端加 35–55 毫秒发送延迟、1% 丢包并保留车库警铃。重新生成材质后又跑了一遍带丢包的警铃分支。
- 两组麦田死亡测试分别使用默认网络和相同的延迟、丢包配置。确认房主死亡后能观战、队友能开棚门，再让队友遇袭，检查两边都重回麦田。另测了躲进小屋、拍照后立即转头、遮挡和敲钟引开机械犬。
- 四人测试覆盖黄厅晚加入、第五人被拒、离开掉落，以及公路四个不同座位、同一电台和全员进入郊区。尚未做四人连续八关、跨机器、语音或蒲公英实测。
- 同一游戏进程走完三十关，逐关核对入口存档、补给和换关。另从档案库走另一条声道，两种结局均通过。单人专项检查覆盖郊区、麦田和动画镇。最初动画镇的镜头测试仍要求室内雾密度 0.014，现分别验证白天 0.025、入夜 0.046 和两次 130 米覆盖范围。独立逻辑测试覆盖 96 种麦田解法、48 种动画镇路线和 4 种时间步下的多人冲击判定。
- 旧工程升级后，用新的 UE 编辑器进程复读了 11 个角色的材质槽与 4 张环境材质图。Linux Development 编译了游戏目标和编辑器目标。独立启动、联机和换关检查使用编辑器的游戏模式，跳过绘制和声音。实际游戏进程另行渲染上表七个机位。

联机用例使用预置站位，驾驶、升降台和滑车会加速。相关脚本测不到玩家自己找线索花多久。[测试日志摘录](Review/hills-check.txt)和[复测命令](README.md#联机复测)可用于对照。

## 剧场与旅馆联机

2026 年 12 月 31 日。局域网试玩从 Level 0 黄厅延伸到 Level 5 恐怖旅馆，沿关卡顺序共十关。[房间界面](Review/playhouse-LocalRoom.webp) · [操作与复测命令](README.md#联机复测) · [日志摘录](Review/playhouse-check.txt)

**双人路线**

- Level 74 舞台惊魂。台下按 F 锁定当时瞄准的追光，转身不会撤销。掌声可以盖住脚步声。替身只有站在被锁定的光斑内才会停住。玩家或替身挡住轨道时，换景车停下来。让开后继续移动。台板下沉时，房主和队友各自验证了乘客落地高度。客机仅跟随房主同步的替身，避免退场时访问空的巡逻路线。
- Level 5 恐怖旅馆。寄存单、行李、钥匙和钢琴开关全队共享。玩家可用巡检灯或台灯把飞蛾引开。活着的人都上车才会发车，关门时退回走廊会使电梯重新开门。两人同乘能一起下楼，分乘可分别到地下 6.2 米的锅炉层和 3 米的洗衣层。后者可以沿布草滑道会合。
- 飞蛾根据每个人的视线遮挡、灯光、距离和动作选目标，跟丢后到最后看见人的位置找 4.2 秒。靠近它时，诱饵灯无法盖过眼前的人。蒸汽对每个人单独计时。房主角色倒下后能观战，另一人可以独立关阀、开风机、走消防梯。阀轮边缘的判定增加 1.6 厘米容差，检查距离和首个遮挡物。
- 两个 UE 游戏进程经本机 UDP 通信，使用独立临时存档。正常网络和每端出站 35–55 毫秒延迟、1% 丢包各走过前十关。另从剧场和旅馆直接进入，覆盖分乘、退出再乘和房主死亡。用例使用测试站位、加速行程、真实交互和换关，关闭绘制与音频。未验证四人连续十关、异地蒲公英和真人通关时长。

**画面对照**

| 同机位 | 前一版 | 这次 | 画面变化 |
|---|---|---|---|
| 观众席 | [旧](Review/stage-Stalls.webp) | [新](Review/playhouse-Stalls.webp) | 四组顶光分开调节，座椅在同一批实例中呈现不同程度的褪色。 |
| 谢幕 | [旧](Review/stage-Bow.webp) | [新](Review/playhouse-Bow.webp) | 降低追光强度，保留面具、衣服和后幕的层次。 |
| 旅馆前台 | [旧](Review/hotel-Foyer.webp) | [新](Review/playhouse-Foyer.webp) | 窗边冷光与吊灯暖光分开，地砖能看见壁灯拖影，前台保留磨损。 |
| 贝弗利厅 | [旧](Review/hotel-Beverly.webp) | [新](Review/playhouse-Beverly.webp) | 石材、镶边和长毯各自响应光线。 |

保留原有模型和贴图，在项目已有的 Poly Haven 牛仔布与磨损混凝土扫描上取细法线和粗糙度。幕布沿模型 UV 采样，移动时纹理随布料一起走。地砖的大块磨痕跨越模块拼缝。没有新增逐椅材质实例或逐块反射相机。素材索引见[制作与许可](../../CREDITS.md)。编辑器写入六个模型后，另起进程验证了材质槽、四个输出和双面属性。

**实机采样**

UE 5.7.4，Linux Vulkan，AMD Renoir 核显，1600 × 900 原生分辨率，最高画质，关闭暗角和运动模糊。每个机位预热后记录 40 帧。[完整数据](Review/playhouse-benchmark.csv)包含游戏线程、渲染线程和流送池读数。

| 机位 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---:|---:|---:|---:|---:|---:|
| [局域网菜单](Review/playhouse-LocalRoom.webp) | 4.61 | 4.50 | 219.78 | 217.97 | 1604.00 | 2298.38 |
| [观众席](Review/playhouse-Stalls.webp) | 3.69 | 3.64 | 272.36 | 270.59 | 1680.51 | 2570.45 |
| [谢幕](Review/playhouse-Bow.webp) | 4.00 | 3.72 | 252.05 | 249.54 | 1688.51 | 2561.45 |
| [旅馆前台](Review/playhouse-Foyer.webp) | 4.38 | 4.24 | 231.56 | 228.83 | 1665.60 | 2318.38 |
| [贝弗利厅](Review/playhouse-Beverly.webp) | 4.37 | 4.21 | 233.10 | 230.89 | 1664.26 | 2318.38 |
| [侧廊替身](Review/playhouse-Mask.webp) | 3.96 | 3.89 | 254.72 | 252.38 | 1705.43 | 2450.45 |
| [守巢飞蛾](Review/playhouse-Nest.webp) | 4.89 | 4.79 | 206.23 | 203.97 | 1688.37 | 2309.38 |

七个机位都没有超出 3000 MiB 的纹理流送池。当前机器使用共享内存，表中的峰值不能用来判断 Windows 独显的驻留显存。与 12 月 28 日的 64 帧样本相比，观众席从 4.05 降到 3.69 FPS，前台从 4.50 降到 4.38 FPS。新样本较短，两次采样的负载也可能不同。核显上这套画质运行不流畅，仍需要在 Windows 4 GB 独显上测试长距离移动、追逐和换关。

**构建与复测**

- Linux 上完成 UE 编辑器和独立游戏目标的 Development 编译。单独检查动画镇、剧场和旅馆的机关与碰撞。逻辑测试包括 36 组舞台流程、96 组旅馆流程、16 组分乘和退回用例。
- 多个测试并发时，UE 的本地 Zen 缓存中断，导致音频块读取警告。单独复跑三十个关卡的入口、补给、换关与两种结局，未再出现缓存断开和解码错误。该检查无法评价实际听感。
- [Windows 打包入口](Build-Windows.cmd)已通过参数和文件模拟测试，覆盖 10 种图标尺寸、55 份署名和许可文件、首次准备、重复打包、缺失程序、容器不完整和构建失败。尚未在 Windows 真机上构建、运行或检查任务栏图标。

## 楼梯间与医院联机

2026 年 12 月 31 日，UE 5.7.4。房主和队友从 Level 0 黄厅出发，经过旅馆消防梯、Level 54 螺旋楼梯间，走到 Level 109 霓虹医院外的公交站。联机试玩到这里结束。单人可以继续进入 Level 11 无垠城市。

**两个人能做什么**

- 楼上开海窗，楼下看摆锤。任何人都能接手刹车。桥面落稳以后横杆才让开。脚步在斜桥上传得更远，放开锚绳能把猎犬引到水声附近。一个人落水后切换到观战，另一人仍能操作机关。
- 泵房的进水和放水可以同时打开。两边都开着时浮子暂时不动，但闸门不会解锁。两边都关好，水位停在标线内 1.4 秒后开始升闸。轮缘附近允许 1.6 厘米的瞄准偏差，距离上限仍为 2.46 米，不能隔着东西按。
- 留观室床头灯和点滴共用房主的时钟。一个人取出底片，另一个人可以装片、旋转，队友再横移对线。床卡、标记、分机、车台和卷帘同步。十对滑门都检查活着的队员和肢团。关门时有人进来，门会退回。推床被人挡住会停，走开后接着滚。
- 肢团能听见跑动和落地。它起手后不能转向，一次挥击只判定一次。前摇 0.60 秒，最远 2.44 米，中心线两边各 48 厘米。侧身避开后，进入原路径的另一人仍会被击中。墙和门会挡住手。命中后保留收手动作，观战端也能看到。

**实测范围**

[双人和单人检查记录](Review/infirmary-check.txt)收录本轮各次测试。两个 UE 游戏进程通过同一台 Linux 电脑的回环 UDP 通信，各用独立临时存档。普通网络走断开车库警铃的分支，另一组保留警铃，两端分别加入 35–55 毫秒出站延迟和 1% 丢包。两组都从黄厅走到医院公交站。测试使用预设站位和加速的长途移动，按 F 后同一帧转头，仍走真实交互、伤害、角色移动和换关代码。联机测试关闭绘制与音频，不衡量真人通关时间或声音效果。

- 从旅馆同乘电梯，房主在锅炉房死亡。队友接手排汽并离开，两人到下一关后继续抵达公交站。
- 从楼梯间单独测落水、观战、全队死亡和重开，从医院单独测肢团换目标和收手。修复了致命一击在同步前清空动作的问题。
- 普通路线初次复跑时，模拟双阀交接的两端观察窗口重叠，随后又遇到测试角色跨层移动后立即触碰细轮缘失败。现在分开两个观察窗口，测试角色在落地后再按键。游戏没有增加按键等待。新增了实际擦边射线和遮挡距离检查，并单独重测带丢包的泵房与医院。
- 独立逻辑测试覆盖 96 组潮汐和水位组合、384 组床位和分机组合、40 组滑门反向、推床阻挡和 20 组挥击。Linux 编辑器和独立游戏目标都通过 Development 编译。Windows 打包脚本仍为模拟检查。
- 尚未验证四人连续十二关、两台电脑、蒲公英、Windows 独显和熟练玩家用时。UE 版其余十八关的联机、文字和语音还在迁移。

**材质与照明**

沿用项目已有的 [Tevy 楼梯与推床模型](Scans/Tide/sources.json)、[医院陈设](Scans/Ward/sources.json)和 [Poly Haven 扫描贴图](../../CREDITS.md)。原始贴图、材质图和模型槽位纳入导入检查。旧地图上的楼梯还保留办公台面木材覆盖，加载时专门清除该项，单关测试逐件读取实际材质。

| 表面 | 粗糙度范围 | 处理 |
|---|---:|---|
| 橡木梯 | 0.25–0.71 | 保留木纹，单独压暗白漆踢面 |
| 吊桥木板 | 0.18–0.62 | 磨损沿模型 UV，升降时跟随木板 |
| 旧木漆 | 0.26–0.71 | 按厘米投影，减少窄扶手纹理拉伸 |
| 剥落墙面 | 0.33–0.85 | 井底潮痕比上层深 |
| 医院地胶 | 0.135–0.60 | 抛光和磨损分开，保留地面图案 |
| 釉面砖 | 0.146–0.621 | 墙根积垢，砖面保留反光 |
| 旧灰泥 | 0.56–0.92 | 墙裙上方留一道不规则水痕 |
| 吊顶 | 0.67–0.915 | 收敛颗粒起伏，保留渗水色差 |
| 推床 | 0.126–0.736 | 搪瓷与金属分开处理 |

病区灯管用 106 厘米长光源，分机室比走廊偏冷，推床和肢团附近补接触阴影。井底和走道末端各自使用局部雾。镜头暗角、运动模糊保持关闭。

**同机位对比与性能记录**

12 月 31 日在 Linux 上用 AMD Renoir 核显、Vulkan 和游戏最高预设录制。分辨率为 1600 × 900，渲染比例 100%，开启 Lumen 全局光照与反射、雾和最高档阴影。每个机位预热后采 40 帧。灰度占比取自 UE 输出的 PNG，图表中展示的是转换后的 WebP。[原始读数](Review/infirmary-benchmark.csv)保留各线程用时和纹理池统计。

| 新画面 | 旧画面 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机菜单](Review/infirmary-LocalRoom.webp) | [旧版](Review/playhouse-LocalRoom.webp) | 1.52% | 0.01% | 4.62 | 4.58 | 218.37 | 215.8 | 1604.0 | 2298.38 |
| [吊桥](Review/infirmary-Trestle.webp) | [旧版](Review/tide-Trestle.webp) | 27.08% | 0.03% | 4.64 | 4.58 | 217.87 | 216.1 | 1705.96 | 2446.38 |
| [病区走廊](Review/infirmary-NightShift.webp) | [旧版](Review/ward-NightShift.webp) | 1.78% | 0.11% | 4.48 | 2.81 | 225.74 | 223.63 | 1740.93 | 2587.75 |
| [外圈猎犬](Review/infirmary-Sounding.webp) | [旧版](Review/tide-Sounding.webp) | 0.90% | 0.14% | 4.63 | 4.58 | 217.85 | 215.19 | 1696.05 | 2437.38 |
| [斜桥猎犬](Review/infirmary-Below.webp) | [旧版](Review/tide-Below.webp) | 0.08% | 0.02% | 4.28 | 4.22 | 236.39 | 234.1 | 1736.99 | 2461.38 |
| [门内肢团](Review/infirmary-Threshold.webp) | [旧版](Review/ward-Threshold.webp) | 3.64% | 0.04% | 4.53 | 4.46 | 223.63 | 221.13 | 1748.74 | 2571.75 |
| [横扫动作](Review/infirmary-Reach.webp) | [旧版](Review/ward-Reach.webp) | 3.38% | 0.01% | 4.5 | 4.42 | 225.32 | 222.58 | 1740.02 | 2579.75 |

- 吊桥的冷光反射从整面泛白收窄到板缝一侧。灰度 0–5 的面积从 23.68% 增为 27.08%，主要集中在近处栏杆、桥头和井壁阴影。可以看清中间落脚位置，近处仍然偏暗。两张猎犬机位可以同时检查木踏板、浅漆踢面和墙体的交界。
- 病区走廊的地胶能看出局部磨损，灯管在门边和车轮下留下阴影。门内和横扫两张能对照近处落脚点与伸臂方向。长臂末端在背光时与深色墙裙重叠，仍需在运动中复查。
- 六个游戏画面平均为 4.28–4.64 FPS。走廊有一帧达到 355.76 毫秒，短样本的 1% low 很受这帧影响。各机位纹理池均未超额。退出时七个进程各报告 23 笔未释放的 Vulkan 分配，每次合计 12,589,232 字节。仍需排查资源清理，并在长时间移动、换关时复测。分配器的峰值无法代替 Windows 独显的本地显存占用。
- 本轮单人检查覆盖三十关的入场、补给与交接。全程换关测试和档案库起步的复测分别用两条音轨走到抹带结局。另用 Level 6 独立测试穿过主通道，将母带送回总机，检查两个选项各自到达结局画面。

复测参数为 `--benchmark --only LocalRoom Trestle NightShift Sounding Below Threshold Reach --frames 40`。
## 无垠城市与下水道联机

**从救护车道到检修梯**

第 13 关是 Level 11 无垠城市，第 14 关是 Level 34 下水道。两人可在报亭查改线单、打孔、验票。过街时，汽车沿四条车道连续检查碰撞。有队友被撞倒，其他人仍可取票、发车。发车铃会等所有幸存者上车。两名队友如果在车开动后加入，会分别站到过道里的空位。坐过站可以等车停稳后开紧急门。

排水站的阀门、水泵和表针由房主同步。井盖完全移开后，按 F 就能顺梯子下井。之前井梯的模型和可交互范围分开制作，联机检查把看不见的碰撞体当成了不能用的物件。这次只为已经打开的井口放行，还要检查距离和视线。

在暗渠里，浮标、水位、鼠群和蒸汽按同一套时间推进。每个人被水冲、鼠咬和蒸汽烫伤的时间分别计算。鼠群会记住声音，敲响管道可以短暂把它们引走。笑魇会先追仍在视线里、没关灯低头的人，丢失目标后会向它最后看到的位置靠近。四秒内没有再次看见人，它就开始撤离。所有人一起关灯低头可以让它更早退走。站在遮挡后的队友不会替其他人承受伤害。

**验证范围**

[分项记录](Review/transit-check.txt)包括两次双人连续换关、五组专项测试、材质重新加载和单人流程。UE 进程各用临时存档，通过本机 UDP 通信。连续测试会调整站位，加速部分交通工具，按键和联机消息走游戏代码。联机测试关闭绘图和声音，不能用于判断真人过关时间、听感或异地延迟。

| 测试 | 已观察到的结果 |
|---|---|
| 两人全程 | 普通网络和模拟网络各跑一轮，房主和队友依次进入相同的 14 张地图。模拟组同时走车库警铃分支，各端发送延迟 35–55 毫秒，丢包 1% |
| 车内补员 | 两人发车，两人在行驶中入房。四个进程都检查了站位不重叠、车厢跟随、到站下车和恢复行走 |
| 错过下车铃 | 到站时门保持关闭，队友解除门锁，两人继续到检修梯 |
| 个人受伤与重开 | 车祸后幸存者能取票。下水道分支一人被冲走、另一人安全，团灭后一起重开 |
| 下水道机关 | 两人确认浮标方向、鼠群分流、水路切换、笑魇追踪与退走、停止喷汽和出口 |
| 独立逻辑 | 24 组队伍规模、帧率和顺序组合，另有 32 组单人分支与 276 次手动穿越蒸汽 |

**材质与照明**

沿用仓库内有授权的原件，[来源与许可](../../CREDITS.md)可查。UE 重做并重新打开了 15 个主材质，复核 24 个场景实例和 7 种砖拱模型上的材料槽。主材质使用颜色、法线、遮蔽和粗糙度通道。两关以外共用的混凝土、路面和砖墙保留原来的主材质。

| 位置 | 扫描素材 | 粗糙度设计范围 | 处理 |
|---|---|---:|---|
| 车身和座椅 | [锈蚀金属](https://polyhaven.com/a/rusty_metal_02)、[织物](https://polyhaven.com/a/denim_fabric_05) | 0.21–0.56、0.58–0.91 | 车身漆面和织物反光分开，污迹跟车移动 |
| 取票铃、下车铃 | [金属板](https://polyhaven.com/a/metal_plate_02) | 按帽 0.247–0.685 | 按帽、压圈、密封垫和螺钉分开。饰件不挡交互，按帽随开门和发车动作回弹 |
| 路口和站台 | [沥青](https://polyhaven.com/a/asphalt_02)、[混凝土铺面](https://polyhaven.com/a/concrete_pavement_02) | 0.19–0.73、0.22–0.70 | 轮迹和路边积水区分开，路面标线做旧，保留车票图形的对比度 |
| 泵房 | [旧地坪](https://polyhaven.com/a/concrete_floor_worn_02)、[砖墙](https://polyhaven.com/a/brown_brick_02) | 地坪 0.148–0.76 | 井盖周围留渗水反光，墙根有潮痕，灯管长 94 厘米，接触阴影长 12 厘米 |
| 地下砖拱 | [深色砖](https://polyhaven.com/a/dark_brick_wall)、[苔痕混凝土](https://polyhaven.com/a/concrete_moss)、[淤泥](https://polyhaven.com/a/brown_mud_03) | 砖面 0.147–0.69 | 压低砂浆亮度，保留潮线下的湿润反光。井口用局部薄雾，接触阴影长 9 厘米 |

**同机位对比与性能记录**

2026 年 12 月 31 日，Linux、AMD Renoir 核显、Vulkan，游戏最高档，开启 Lumen 全局光照与反射、雾和最高档阴影，1600 × 900，渲染比例 100%。暗角和运动模糊关闭。每个机位预热后记录 40 帧。两列灰度比例按原始 PNG 统计，预览用 WebP。[采样数据](Review/transit-benchmark.csv)保留各线程用时与纹理池数据。

| 新画面 | 旧画面 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机菜单](Review/transit-LocalRoom.webp) | [旧版](Review/infirmary-LocalRoom.webp) | 1.52% | 0.01% | 4.62 | 4.57 | 217.95 | 215.71 | 1604.0 | 2298.38 |
| [上车取票](Review/transit-Aboard.webp) | [旧版](Review/city-Aboard.webp) | 7.13% | 0.00% | 4.34 | 4.3 | 232.03 | 231.22 | 1851.54 | 2488.38 |
| [过街安全岛](Review/transit-RoadIsland.webp) | [旧版](Review/city-RoadIsland.webp) | 0.80% | 0.00% | 4.69 | 4.55 | 215.01 | 214.27 | 1810.88 | 2480.38 |
| [换乘站台](Review/transit-Shuttle.webp) | [旧版](Review/city-Shuttle.webp) | 6.25% | 0.00% | 4.52 | 4.39 | 224.7 | 222.39 | 1856.6 | 2479.38 |
| [排水泵房](Review/transit-Runoff.webp) | [旧版](Review/city-Runoff.webp) | 9.21% | 0.00% | 4.99 | 4.92 | 202.5 | 200.05 | 1829.36 | 2479.38 |
| [暗渠浮标](Review/transit-Drift.webp) | [旧版](Review/culvert-Drift.webp) | 6.07% | 0.00% | 4.58 | 4.39 | 220.74 | 218.81 | 1727.37 | 2356.38 |
| [蒸汽通道](Review/transit-Blowdown.webp) | [旧版](Review/culvert-Blowdown.webp) | 6.68% | 0.00% | 4.61 | 4.46 | 219.77 | 218.86 | 1691.5 | 2356.38 |
| [笑魇现身](Review/transit-Sighting.webp) | [旧版](Review/culvert-Sighting.webp) | 16.27% | 0.00% | 4.66 | 4.53 | 217.56 | 215.46 | 1687.47 | 2356.38 |

- 上车取票的近景可以看到按帽边缘的接缝和底座固定点。看过街安全岛时，白漆能透出沥青起伏。站台背光的车门仍有些暗，需要在走动中复核。
- 泵房保留干燥区域，井边和墙根的反光更集中。暗渠可以从水中反光辨认井口位置，蒸汽遮住两侧喷口时仍能看到脚下的走道。笑魇出现的画面最暗，近黑像素占 16.27%，手指在背光处与水面有重叠。
- 七个游戏机位分别为 4.34–4.99 FPS。GPU 帧时间 P95 为 200.05–231.22 毫秒，游戏线程 P95 远低于 GPU。纹理池未超额。八次退出各报告 23 笔未释放的 Vulkan 分配，每次合计 12,589,232 字节，与上一组相同。其中最大的 10 MiB 分配在 `FPhysicsFieldResource::InitRHI`，另有 1.25 MiB 位于 `FStreamableTextureResource::InitRHI`。这八次的分配类型和大小相同，无法据此推断连续游玩时的增长量。这里的 Vulkan 分配器峰值不能换算为 Windows 独显的本地显存用量。
- 测试并发退出时，曾出现本机 Zen 服务无法访问，导致部分音频块读取失败。此时地图仍能报通关。现在菜单、单关、全程换关和左声道结局检查都会拒绝这些日志，也检查定位表解析和解码失败。单独重跑后，三十关入场、补给、换关均通过，左右两条音轨各自到达抹带结局。直接从 Level 6 进场也通过了送回总机的结局。多人语音、混音效果和真实网络仍需另测。

## 管廊和办公室联机

UE 5.7.4，2026 年 12 月 31 日。记录见[房主和客机的检查结果](Review/pipework-check.txt)、[帧时间和纹理用量](Review/pipework-benchmark.csv)。

### 两人分头行动

- 两个独立游戏进程从黄厅跑到办公室廊桥，分别在本机回环网络和模拟弱网下通过。弱网在每端出站方向加入 35–55 毫秒延迟和 1% 丢包，车库保留警铃。两端都按相同顺序进入 16 关。允许同一关团灭后重来，跳关或倒退会报错。
- Level 2 的检修车在队友身前停住，人离开后恢复行驶。检修灯经过对应的值班室，门边就会亮灯，另一部电话不接受交互。另一次弱网测试里，两只笑魇各追一人。房主坠落后，队友仍能转阀泄压。
- Level 4 的底片、遮光帘、冲洗进度和正确分机全队共用。由实际操作人的手电和蹲姿判断能否装片或套印。站在漏光区的时间按人计算。逆行步道使用角色移动预测，实测客机站着不动会被送回，按下疾跑和前进后能逆向跑出。
- 单测覆盖 2、3、4 人站位轮换和两扇管廊移门、四扇办公室移门的防夹。晚加入测试在拍照后接入客机，检查底片柜亮条、冲洗、接线、套印和出口。联机检查使用测试站位、加速片段、无声和无画面模式，未验证语音、跨电脑延迟、四人完整路线或真人游玩时长。底片的实际成像另用单机 UE 画面验看。

### 材质与画面

复用项目已登记的 Poly Haven 扫描图。程序按地图中的原尺寸选择实例，并在编辑器重开后检查 12 套材质、87 个实例、贴图比例和输出端口。开发目录里曾有两套旧贴图，现按新装工程的导入清单检查地毯和墙漆的共享路径。

| 部位 | 处理 |
|---|---|
| 下坡车道、钢轨和栈道 | 轨道按两条轮线区分接触面、积油和干燥水泥。金属栈道的踩踏区随通道中心线变窄。 |
| 墙根与检修车 | 潮线跟随坡面高度。车身和移门以各自的位置为基准采样，避免污痕在移动中滑动。 |
| 前台、暗房和总机室 | 地毯过道压痕、吊顶板边积灰、墙脚蹭痕和洗印台附近的湿地分别调节。保留原始法线和实物尺寸。 |
| 笑魇 | 躯干用皮革扫描的明暗、法线和遮蔽区分干湿，身体不自发光。分别检查公路、下水道和管廊的遮挡。 |

下表为 Linux 上 AMD Radeon Graphics（RADV Renoir 核显）的 UE 游戏进程画面。原生 1600 × 900、最高档、Lumen 全局光照和反射、体积雾、阴影 4，每个机位采样 48 帧。“随车下坡”沿检修车的 47.9 米行程分段采样，其余是固定机位。近黑和近白按截图灰度统计，不能单凭占比判断玩家能否辨认物件。

| 新画面 | 原机位 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机菜单](Review/pipework-LocalRoom.webp) | [旧版](Review/transit-LocalRoom.webp) | 1.53% | 0.01% | 4.6 | 4.5 | 219.57 | 216.84 | 1604.0 | 2298.38 |
| [回油阀](Review/pipework-ReturnDial.webp) | [旧版](Review/utility-ReturnDial.webp) | 3.20% | 0.04% | 4.79 | 4.54 | 211.06 | 208.73 | 1605.81 | 2173.38 |
| [下坡车道](Review/pipework-Runaway.webp) | [旧版](Review/utility-Runaway.webp) | 4.05% | 0.15% | 4.6 | 4.38 | 219.54 | 216.81 | 1607.83 | 2172.38 |
| [随车下坡](Review/pipework-CartRun.webp) | [旧版](Review/utility-CartRun.webp) | 6.88% | 0.00% | 4.46 | 4.16 | 237.88 | 235.46 | 1668.89 | 2324.38 |
| [电缆转角](Review/pipework-WireTurn.webp) | [旧版](Review/utility-WireTurn.webp) | 2.69% | 0.01% | 5.13 | 4.96 | 197.22 | 196.22 | 1573.69 | 2171.38 |
| [检修车后](Review/pipework-PipeSmile.webp) | [旧版](Review/utility-PipeSmile.webp) | 10.69% | 0.10% | 4.82 | 4.76 | 209.75 | 207.38 | 1643.36 | 2299.38 |
| [巡灯长廊](Review/pipework-LampChase.webp) | [旧版](Review/utility-LampChase.webp) | 2.51% | 0.18% | 4.8 | 4.26 | 213.88 | 217.87 | 1596.62 | 2172.38 |
| [办公室前台](Review/pipework-Reception.webp) | [旧版](Review/office-Reception.webp) | 0.46% | 0.06% | 4.53 | 4.47 | 223.48 | 220.49 | 1711.13 | 2335.75 |
| [前台取景玻璃](Review/pipework-GroundGlass.webp) | [旧版](Review/office-GroundGlass.webp) | 0.78% | 0.02% | 4.65 | 4.59 | 217.74 | 214.87 | 1732.44 | 2463.75 |
| [暗袋和装片台](Review/pipework-Safelight.webp) | [旧版](Review/office-Safelight.webp) | 0.97% | 0.00% | 4.63 | 4.56 | 219.17 | 216.25 | 1749.55 | 2463.75 |
| [总机室](Review/pipework-Switchboard.webp) | [旧版](Review/office-Switchboard.webp) | 1.59% | 0.02% | 4.75 | 4.56 | 214.48 | 214.87 | 1746.64 | 2455.75 |
| [移门前](Review/pipework-Duller.webp) | [旧版](Review/office-Duller.webp) | 1.22% | 0.00% | 4.93 | 4.76 | 204.88 | 203.24 | 1748.42 | 2446.75 |
| [公路隧道](Review/pipework-Passenger.webp) | [旧版](Review/lan-Passenger.webp) | 23.12% | 0.00% | 4.93 | 4.81 | 205.07 | 204.07 | 1651.35 | 2290.38 |
| [下水道](Review/pipework-Sighting.webp) | [旧版](Review/transit-Sighting.webp) | 15.77% | 0.00% | 4.65 | 4.52 | 217.05 | 216.48 | 1687.47 | 2356.38 |

游戏机位平均帧率为 4.46–5.13 FPS，游戏线程 P95 为 3.42–4.60 毫秒，GPU P95 为 196.22–235.46 毫秒。此机的主要瓶颈是 GPU。采样期间纹理池没有超额。Vulkan 分配峰值不能代替 Windows 独显的本地显存读数。

- 检修车在 48 帧内走完 47.9 米，前、中、末段的帧时间 P95 分别为 236.37、240.62、228.30 毫秒。全程平均 4.46 FPS，1% low 为 4.16 FPS。短采样只适合定位慢段，长时间游玩、多人同屏和 Windows 4 GB 独显仍需复测。
- 从检修车旁边看，挡板遮住了笑魇的大半张脸，能从扶手下看到手指。下水道逆光时还能看见头和肩的轮廓。公路车灯直射时，胸腹和手背的反光仍太连贯，显得像塑料。办公室取景玻璃中能分清两道竖向亮条，前台与办公桌之间的地面仍显空旷。
- 材质写入和重读的编辑器进程启动时各记录两条未署名的 `LogAutomationTest: Error: Condition failed`，原因待查。两次材质检查均走完。16 次 Vulkan 进程退出时各报告 23 笔未释放分配，共 12,589,232 字节／次，和上一组相同。16 次测试中有两次为同机位重拍，表中取重拍结果。退出日志无法说明连续游玩时内存是否增长。

## 机场和沙漠联机

2026 年 12 月 31 日，UE 5.7.4。可查看[逐项测试记录](Review/crossing-check.txt)、[原始帧时间统计](Review/crossing-benchmark.csv)和[新增扫描图来源](Scans/Crossing/sources.json)。

### 联机范围

- 本机两个独立 UE 进程从 Level 0 黄厅走到 Level 46 雪线。普通回环网络和模拟弱网分别跑完 18 关，两端地图、行李单、航班和沙漠信号一致。弱网测试在两端各施加 35–55 毫秒出站延迟和 1% 丢包，车库保留警铃。
- 机场另测行李被送到失物招领后加入。队友拿到相同的登记结果，能乘上行扶梯、分头停表、隔窗拍机号、触发步道反转并蹲过扫描灯。举起相机只切换自己的镜头。
- 沙漠的天气和井水进度全队共享，体温、水量和望远镜分别记录。测试让沙中生物绕过避难区追赶队友，队友泼水后还剩两次，房主仍有三次。另测房主失温死亡，队友校准罗盘后也倒下，全队才回到营地。
- 四人专项先由两人完成量水，另两人再加入，分别操作罗盘和井绳。首次测试在把队员放到斜坡后立刻按键，房主没有推进。测试改为确认角色已落地并稳定 0.32 秒，再按一次 F 并在同一帧转头。正常游玩没有这段等待。修正后普通回环测试通过一次，模拟弱网通过两次。两个后加入的队员在不同轮次里交换了操作。
- 使用测试站位和加速片段，联机测试关闭渲染和声音。未测四人连续十八关、跨机蒲公英、语音或真人通关时间。后面的十二关仍是单人路线。

### 材质与光照

新增两套 ambientCG 2K 照片材质，保留原始 JPEG、DirectX 法线和校验值。分别在两个编辑器进程中写入并重读 24 个材质、16 个实例和 4 张新增贴图。

| 部位 | 画面与检查 |
|---|---|
| 玻璃和停机坪 | 13 块外窗使用局部擦痕、反射和窗台积尘，求交时仍允许拍到机尾。机坪的轮迹和油渍按实际停机位布置。 |
| 自动步道和候机楼 | 区分磨损的黄边、梳齿和钢板。纹理跟着踏板移动，远处细槽逐渐合并。候机楼体积雾范围从 48 米延伸到 119 米，近处保留票号对比度。 |
| 沙地与营地 | 风积沙采用两个方向的扫描细节，保留湿岸和雪线过渡。水边石块、帐篷、石墩和沙中生物分别调节表面粗糙度。 |
| 岩壁和山口 | 原始模型有八个双面材质槽。重建材质时保留背面，消除山口左侧的穿帮。沙尘随昼夜和风暴变化，夜间三组高处信号仍可辨认。 |

下表使用 Linux 上 AMD Radeon Graphics（RADV Renoir 核显）的实机画面，1600 × 900、原生分辨率、最高画质、Lumen 全局光照和反射、体积雾、阴影 4，关闭暗角和运动模糊。每个机位预热后采样 48 帧。灰度占比取自原始 PNG，预览转为 WebP。

| 新画面 | 原机位 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机菜单](Review/crossing-LocalRoom.webp) | [旧版](Review/pipework-LocalRoom.webp) | 1.52% | 0.01% | 4.61 | 4.54 | 219.51 | 217.13 | 1604.0 | 2298.38 |
| [行李大厅](Review/crossing-ClaimHall.webp) | [旧版](Review/airport-ClaimHall.webp) | 0.00% | 0.01% | 4.44 | 4.28 | 230.96 | 227.47 | 1860.63 | 2609.75 |
| [行李转盘](Review/crossing-Carousel.webp) | [旧版](Review/airport-Carousel.webp) | 0.00% | 0.02% | 4.44 | 4.25 | 228.57 | 227.78 | 1840.98 | 2489.75 |
| [乘扶梯上楼](Review/crossing-StepRide.webp) | [旧版](Review/airport-StepRide.webp) | 0.25% | 0.07% | 4.34 | 2.66 | 252.29 | 240.24 | 1851.68 | 2505.75 |
| [候机厅](Review/crossing-Concourse.webp) | [旧版](Review/airport-Concourse.webp) | 0.19% | 0.00% | 4.61 | 4.44 | 219.7 | 219.39 | 1800.51 | 2489.75 |
| [隔窗辨认机号](Review/crossing-Flightline.webp) | [旧版](Review/airport-Flightline.webp) | 0.18% | 0.04% | 5.58 | 5.44 | 182.03 | 179.57 | 1758.48 | 2465.75 |
| [自动步道](Review/crossing-Walkway.webp) | [旧版](Review/airport-Walkway.webp) | 0.15% | 0.01% | 4.46 | 2.77 | 227.33 | 224.77 | 1787.4 | 2481.75 |
| [登机廊桥](Review/crossing-JetBridge.webp) | [旧版](Review/airport-JetBridge.webp) | 0.54% | 0.03% | 4.7 | 4.6 | 215.81 | 213.98 | 1781.18 | 2457.75 |
| [玫瑰营地](Review/crossing-RoseCamp.webp) | [旧版](Review/desert-RoseCamp.webp) | 0.64% | 0.00% | 4.72 | 4.61 | 215.07 | 213.26 | 1753.8 | 2470.65 |
| [罗盘坡顶](Review/crossing-Bluff.webp) | [旧版](Review/desert-Bluff.webp) | 0.00% | 0.00% | 4.71 | 4.65 | 214.14 | 213.29 | 1755.44 | 2350.65 |
| [绿洲水井](Review/crossing-Oasis.webp) | [旧版](Review/desert-Oasis.webp) | 0.00% | 0.00% | 4.44 | 4.37 | 227.88 | 226.09 | 1754.29 | 2478.65 |
| [沙暴中的遭遇](Review/crossing-DustWall.webp) | [旧版](Review/desert-DustWall.webp) | 0.03% | 0.00% | 5.09 | 5.03 | 198.41 | 196.79 | 1735.18 | 2462.65 |
| [夜间观测台](Review/crossing-Observatory.webp) | [旧版](Review/desert-Observatory.webp) | 0.17% | 0.00% | 5.68 | 4.77 | 186.33 | 187.5 | 1671.89 | 2326.65 |
| [雪线山口](Review/crossing-FrostPass.webp) | [旧版](Review/desert-FrostPass.webp) | 0.00% | 0.00% | 5.17 | 4.8 | 201.59 | 197.03 | 1642.87 | 2318.65 |

游戏机位平均帧率为 4.34–5.68 FPS，游戏线程 P95 为 2.48–6.93 毫秒，GPU P95 为 179.57–240.24 毫秒。此机的主要瓶颈是 GPU。采样期间纹理池没有超额。Vulkan 分配峰值不能代替 Windows 独显的本地显存读数。

- 乘扶梯经过 12.4 米水平行程，上升 5 米。下平台、坡段、上平台的 P95 帧时间依次为 347.36、252.29、235.99 毫秒。游戏机位的纹理统计为 1642.87–1860.63 MiB。短采样不能替代长时间游玩或 Windows 4 GB 独显实测。
- 行李厅地砖的网格和远处几组岩层仍能看出重复。候机楼的可读性优先于大面积加雾。灯下材质和远景仍有打磨空间。
- 一次跨关测试期间编辑器缓存服务断开，已排除该次结果并独立重跑。材质写入与重读的编辑器启动阶段各有两条未署名的 LogAutomationTest 条件失败记录。14 个画面进程退出时各报告 23 笔 Vulkan 未释放分配，合计 12,589,232 字节／次。原因尚未确认，无法从退出日志判断连续游玩时是否有内存增长。

## 雪山和云桥联机

2026 年 12 月 31 日，UE 5.7.4。可查看[测试记录](Review/alpine-check.txt)、[机位数据](Review/alpine-benchmark.csv)和[新雪地贴图及授权信息](Scans/Alpine/sources.json)。

### 玩法和验证范围

- 两个独立的游戏进程从 Level 0 走到 Level 63 的下落点。普通回环和模拟弱网各测一次。第二轮两端发送方向各加 35–55 毫秒延迟与 1% 丢包，保留郊区车库的警铃。两端都须按顺序收到 20 张地图，缺一关或倒序就判失败。
- Level 93 顶峰可以在桥头蹲下给同伴稳绳。两人分开躲雪崩，岩石掩护、绳索拉停和缺氧分别判定。房主被埋后，幸存者仍能去帐篷取卡，等最后一人遇难才重开。猎犬测试由两人各照一次手电。电台分工测试由一人转动天线，另一人调频并发报。
- Level 63 宁静保留各自的爬梯、望远镜和横杆操作。踩着不动不会重复计数。测试时队员用望远镜看灯，两人交替踩板。房主松开转桥，队员等桥面回摆后刹车。另有四人弱网专项，后两名队员在绳子已被抓住时进入房间。原操作者从菜单离开，剩余三端都看到绳子松开，新来的队员接手后把梯子放下。
- 强制结束握绳客户端，不发送正常离房消息。改动前三个存活客户端等了 60.17 秒，改动后为 4.24 秒。计时从终止客户端开始，到三个进程都确认绳子可交互为止。服务器收到的最后一条网络消息超过 4 秒时，只释放这个人的绳索或天线操作权，保留正常的连接超时。客户端还在发包时，站着不动也能保持握绳。
- 两轮连续二十关在加入异常断线处理前完成。改后另测四人退出、四人异常断线和从雪山经云桥到下落点的双人弱网路线。
- 联机检查用测试站位、加速片段和真实的游戏交互，关闭绘制和音频。四人专项没有覆盖连续二十关。尚未做跨机蒲公英、真人计时和 Windows 4 GB 独显验收。百窗庭开始的十关仍是单人流程。
- 单人另行核对 30 关的到达、补给、存档交接与两个结局。Linux Development 游戏目标编译通过。Windows 打包脚本为模拟检查。

### 同机位画面

- 雪地使用 [Snow013](https://ambientcg.com/a/Snow013) 和 [Snow014](https://ambientcg.com/a/Snow014) 的五张 2K 原图。走道上的压实积雪、松雪的法线和岩壁坡向分别影响反光。冰面裂纹跟随冰壁移动，冰脊上缘按所在位置错开，通行高度的夹击范围保持原样。
- 云桥继续用 [Poly Haven 橡木](https://polyhaven.com/a/oak_veneer_02)。扶手和立柱沿各自的木纹方向取样，底部留水迹，顶部保留手摸出的亮面。旧木板按板缝、苔藓和水痕分配粗糙度。藤叶保留双面透光。材质写入和重读分两个编辑器进程，逐项检查 11 个材质和 5 张新增贴图。

本机为 Linux，AMD Radeon Graphics（RADV Renoir 核显），1600 × 900，原生分辨率，最高画质，Lumen 全局光照与反射、体积雾、阴影 4。每个机位预热后采样 48 帧。暗部和高光占比来自原始 PNG 的灰度，预览为 WebP。旧版雪山和云桥每个机位采样 64 帧，数据用于同机位对照。

| 新画面 | 原机位 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [山脚营地](Review/alpine-TreeLine.webp) | [旧版](Review/summit-TreeLine.webp) | 0.09% | 0.00% | 4.67 | 4.58 | 217.14 | 215.49 | 1724.45 | 2356.78 |
| [系绳过桥](Review/alpine-RopeSpan.webp) | [旧版](Review/summit-RopeSpan.webp) | 0.00% | 0.00% | 4.93 | 4.83 | 206.34 | 204.1 | 1728.88 | 2364.78 |
| [雪崩前沿](Review/alpine-PowderRun.webp) | [旧版](Review/summit-PowderRun.webp) | 0.01% | 0.00% | 5.28 | 5.19 | 191.94 | 190.12 | 1705.19 | 2357.78 |
| [红帐篷](Review/alpine-RedTent.webp) | [旧版](Review/summit-RedTent.webp) | 0.00% | 0.00% | 5.37 | 5.17 | 189.48 | 186.92 | 1693.99 | 2340.78 |
| [冰缝](Review/alpine-IceChute.webp) | [旧版](Review/summit-IceChute.webp) | 0.00% | 0.00% | 4.87 | 4.67 | 208.29 | 207.64 | 1686.56 | 2332.78 |
| [救援电台](Review/alpine-AlpineRadio.webp) | [旧版](Review/summit-AlpineRadio.webp) | 0.00% | 0.01% | 6.06 | 5.92 | 168.04 | 166.28 | 1682.98 | 2341.78 |
| [栈道起点](Review/alpine-StillAir.webp) | [旧版](Review/aerie-StillAir.webp) | 0.72% | 0.05% | 4.03 | 3.96 | 250.85 | 248.94 | 1629.43 | 2178.38 |
| [吊梯绳](Review/alpine-SkyTackle.webp) | [旧版](Review/aerie-SkyTackle.webp) | 0.06% | 0.35% | 4.93 | 4.88 | 204.57 | 202.27 | 1598.97 | 2178.38 |
| [藤帘观测](Review/alpine-VineGlass.webp) | [旧版](Review/aerie-VineGlass.webp) | 1.32% | 0.01% | 4.76 | 4.7 | 212.23 | 210.13 | 1585.46 | 2180.38 |
| [踏板](Review/alpine-OakKeys.webp) | [旧版](Review/aerie-OakKeys.webp) | 0.03% | 0.01% | 4.74 | 4.57 | 213.62 | 210.79 | 1612.59 | 2299.38 |
| [转桥](Review/alpine-Turning.webp) | [旧版](Review/aerie-Turning.webp) | 0.00% | 0.00% | 4.93 | 4.74 | 205.57 | 203.28 | 1617.63 | 2307.38 |
| [百窗庭前](Review/alpine-WindowWell.webp) | [旧版](Review/aerie-WindowWell.webp) | 1.82% | 0.00% | 5.55 | 5.48 | 181.92 | 179.7 | 1579.19 | 2179.38 |
| [联机菜单](Review/alpine-LocalRoom.webp) | [旧版](Review/crossing-LocalRoom.webp) | 1.52% | 0.01% | 4.61 | 4.57 | 218.34 | 215.99 | 1604.0 | 2298.38 |

游戏机位平均帧率为 4.03–6.06 FPS，游戏线程 P95 为 2.56–3.77 毫秒，GPU P95 为 166.28–248.94 毫秒。纹理用量为 1579.19–1728.88 MiB，采样期间流送池没有超额。这台核显上 GPU 帧时间明显更长。Vulkan 分配量不能当作 Windows 独显的本地显存占用。

- 山脚营地平均 4.75 → 4.67 FPS，GPU P95 为 213.99 → 215.49 毫秒，纹理为 1654.55 → 1724.45 MiB。
- 冰缝平均 5.0 → 4.87 FPS，GPU P95 为 200.54 → 207.64 毫秒，纹理为 1626.46 → 1686.56 MiB。
- 栈道起点平均 4.09 → 4.03 FPS，GPU P95 为 245.61 → 248.94 毫秒，纹理为 1621.34 → 1629.43 MiB。
- 转桥平均 4.96 → 4.93 FPS，GPU P95 为 205.11 → 203.28 毫秒，纹理为 1609.29 → 1617.63 MiB。

默认环境启动材质编辑器时，UE 核心的日志格式测试 `FStructuredLogFormatTest` 报了两次条件失败。使用同一工程、同一编辑器和 `-culture=en` 重新执行后该项通过。两次都读回了全部 11 个材质。保留游戏语言设置，未修改引擎。

吊梯下方的逆光细节偏暗，近景仍能见到重复的藤蔓，冰槽两侧有共用的岩石轮廓。短样本不代表连续游玩的稳定性。渲染进程退出时各报告 23 笔 Vulkan 未释放分配，合计 12,589,232 字节／次。日志不足以判断持续运行时的内存变化。

## 百窗庭和日落海岸联机

2026 年 12 月 31 日，UE 5.7.4。[过关和断线记录](Review/shore-check.txt) · [原始机位统计](Review/shore-benchmark.csv) · [新增素材、作者与校验值](Scans/Shore/sources.json)

### 玩法和回归结果

- 同一台 Linux 电脑上开两个独立进程，房主和队友从黄厅到日落海岸，分别核对 22 张地图的载入顺序和各自收到的机关变化。普通回环走了一次，再给两端各加 35–55 毫秒延迟和 1% 丢包，保留郊区车库警铃跑了一次。两次都有队友掌舵，沿途分别航行 315.7 米和 317.3 米，未撞礁，乘客发出靠岸指令。首轮联测暴露出一个测试时序问题，房主可能在客机确认初始状态前就捡起信号镜。调整检查时机后重新跑完全程。
- Level 188 百窗庭里，房主捡相机，队友回头拍下入口。房主推门后立即转身，队友接听亮灯的电话并看钟，房主在另一头拨指针。人影在玻璃后移动，视线、遮挡和危险分别判定。一个人能用目光掩护另一个人，推床只能护住跟在后面的人。只要有人盯着那扇窗，窗帘就不会挪动。另测了房主遇难转观战，以及底片洗好后加入的玩家根据原来那扇窗完成比对。
- Level 48 日落海岸分别测试信号镜和解开渔网后用电台求援两条路线。一个人留在岸上时不能开船。四人专项中，两人在船开动后加入，每人各占一个座位。强行结束掌舵队员的进程后，剩余三端都在 5.34 秒内确认小船重新前进。计时包括接管后的加速，房主退出仍会解散房间。
- 联机检查关闭了绘制和音频，在部分机关之间使用测试站位。过礁时使用游戏按键实际行驶。联机负片测试验证的是机关和场景状态，底片画面另外用本地单人实拍检查。连续路线跑完后增补了灯光，另行用双人弱网从百窗庭复测到码头，检查电话亮灯和接听后熄灯。首次检查发现，房主收到远端接听请求后要到下一帧才熄灯。修复后，拍照、接听和开关在同次交互中更新场景。弱网专项另暴露出测试程序在按键时再次移动队友，观察窗帘和按下对照键已固定在同一个测试位置。四人没有连跑 22 关，尚未验证异地蒲公英、真人时长或 Windows 独显表现。
- 单人检查包含 1,512 种百窗庭组合、640 种出航组合、16 组碰撞恢复，以及 30 关的到达、补给、存档交接和两个结局。Linux Development 游戏程序编译通过。Windows 部分验证了打包脚本的模拟流程。

### 同机位画面和开销

新增三套 Poly Haven CC0 贴图，每套包含 2K 底色、法线和通道合图。墙上用[风化灰泥](https://polyhaven.com/a/blue_plaster_weathered)压低反光，墙脚留潮印。[地砖](https://polyhaven.com/a/interior_tiles)分出砖缝、积水和推床经常走过的磨痕。值班室桌椅、走廊推床和暗房托盘附近加了局部阴影。电话响时，壁灯的光落在对应的桌面上。地砖以离地 24 和 61 厘米的采样点读取场景距离场，分别估计椅脚和柜体下的遮蔽。海岸七处木构件改用[室外木地板](https://polyhaven.com/a/wood_floor_deck)，按高度和水痕改变反光。另调了湿沙与礁石的粗糙度。七个材质和九张新贴图在两个独立的编辑器进程里分别写入、重新加载并检查。

Linux，AMD Radeon Graphics（RADV Renoir 核显），1600 × 900，原生分辨率，最高画质，Lumen 全局光照与反射、体积雾、阴影 4。各机位预热后测 48 帧，值班室、连廊和暗房的数据取自补光和地面遮蔽调整后的最后一轮同机位采样。亮暗占比取自原始 PNG 的灰度，网页预览为 WebP。局域网菜单单列，不计入游戏机位的范围。

| 新画面 | 原机位 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [天井](Review/shore-AtriumRain.webp) | [旧版](Review/court-AtriumRain.webp) | 0.24% | 0.00% | 4.58 | 4.46 | 221.51 | 220.48 | 1843.42 | 2464.38 |
| [值班室](Review/shore-CallRoom.webp) | [旧版](Review/court-CallRoom.webp) | 0.03% | 0.00% | 4.79 | 4.68 | 212.22 | 210.54 | 1857.97 | 2585.38 |
| [连廊](Review/shore-Visitors.webp) | [旧版](Review/court-Visitors.webp) | 0.05% | 0.00% | 4.73 | 4.61 | 214.36 | 214.27 | 1846.15 | 2569.38 |
| [暗房](Review/shore-WardRed.webp) | [旧版](Review/court-WardRed.webp) | 0.23% | 0.00% | 4.9 | 4.84 | 206.4 | 204.72 | 1828.86 | 2448.38 |
| [旧底片](Review/shore-MissingPane.webp) | [旧版](Review/court-MissingPane.webp) | 0.33% | 0.09% | 5.07 | 4.97 | 199.58 | 198.21 | 1814.22 | 2449.38 |
| [海边露台](Review/shore-Verandah.webp) | [旧版](Review/strand-Verandah.webp) | 0.01% | 0.04% | 4.92 | 4.74 | 208.86 | 208.02 | 1798.49 | 2513.92 |
| [潮间带](Review/shore-TidalRoad.webp) | [旧版](Review/strand-TidalRoad.webp) | 0.00% | 0.00% | 4.96 | 4.81 | 203.51 | 202.36 | 1679.05 | 2345.92 |
| [海龟](Review/shore-ShellLine.webp) | [旧版](Review/strand-ShellLine.webp) | 0.02% | 0.00% | 5.04 | 4.69 | 202.07 | 201.66 | 1763.78 | 2369.92 |
| [绞盘屋](Review/shore-WinchHouse.webp) | [旧版](Review/strand-WinchHouse.webp) | 0.12% | 0.00% | 4.67 | 4.6 | 216.76 | 214.61 | 1813.65 | 2505.92 |
| [栈桥](Review/shore-Slipway.webp) | [旧版](Review/strand-Slipway.webp) | 0.05% | 0.08% | 5.7 | 5.59 | 177.97 | 177.42 | 1795.78 | 2505.92 |
| [灯塔](Review/shore-Lightfall.webp) | [旧版](Review/strand-Lightfall.webp) | 0.00% | 0.10% | 6.12 | 5.79 | 166.36 | 164.1 | 1676.8 | 2337.92 |
| [局域网菜单](Review/shore-LocalRoom.webp) | [旧版](Review/alpine-LocalRoom.webp) | 1.53% | 0.01% | 4.62 | 4.59 | 217.97 | 215.73 | 1604.0 | 2298.38 |

游戏机位平均帧率为 4.58–6.12 FPS，游戏线程 P95 为 2.73–4.49 毫秒，GPU P95 为 164.10–220.48 毫秒。纹理用量为 1676.80–1857.97 MiB，采样期间流送池没有超额。这台核显上 GPU 帧时间明显更长。Vulkan 分配量不能当作 Windows 独显的本地显存占用。

- 值班室平均 4.88 → 4.79 FPS，GPU P95 为 205.54 → 210.54 毫秒，纹理为 1753.34 → 1857.97 MiB。
- 连廊平均 4.84 → 4.73 FPS，GPU P95 为 206.4 → 214.27 毫秒，纹理为 1760.53 → 1846.15 MiB。
- 潮间带平均 5.01 → 4.96 FPS，GPU P95 为 199.73 → 202.36 毫秒，纹理为 1627.75 → 1679.05 MiB。
- 栈桥平均 5.74 → 5.7 FPS，GPU P95 为 175.61 → 177.42 毫秒，纹理为 1738.81 → 1795.78 MiB。

单独对比壁灯已开启的两次值班室实拍，增加地砖遮蔽前后，左侧椅脚一带的平均灰度由 101.5 降到 82.0，前景空地由 128.8 降到 110.7。取样矩形分别是原始 PNG 的 (318,558)–(512,590) 和 (680,729)–(950,792)。空地也变暗了一些，细小的椅轮仍只有浅影。两次均为 4.79 FPS，GPU P95 为 209.60 和 210.54 毫秒。固定机位的短时采样不能代替连续游玩。每次渲染进程退出时，Vulkan 仍报告 23 笔未释放分配，共 12,589,232 字节。单看进程退出时的日志，不能断定游戏运行时是否持续增长。

## 灯塔联机与夜间海面

2026 年 12 月 31 日，UE 5.7.4。[关卡与联机记录](Review/cape-check.txt) · [机位数据](Review/cape-benchmark.csv) · [上一轮单人实拍](#level-97-灯塔)

### 从日落海岸到灯塔

- 双人从 Level 48 日落海岸出发，队友掌舵，沿礁石间的水道航行 316.8 米，未撞礁。房主确认靠岸，两端都进入 Level 97 灯塔。一个人去井边录音，另一个人开气泵。两人把塔灯引到地线，拉闸，关掉漏气的管子，再回船上取潜水袋。另测了直接从灯塔开局。这一轮测试止于潜水袋。后续的[水下联机测试](#沉没联机与水下光照)从这里继续。
- 五只食尸鬼的位置、朝向和动作由房主同步。塔灯扫过时，站在石墙外的房主遇难后转为观战，背光处的队友还能操作船台。声响、视线和抓取分开计算，视线检查头与胸两处。食尸鬼会去声音传来的方向找人，看不见身后的人。
- 井边录音需要安静 3.8 秒。初测时两只食尸鬼轮番抓住同一个人，单人挣脱四次，录了五遍都没成功。现在录音任务开始后，玩家在井边挣脱，就有 6.5 秒可以重新录音。期间其他食尸鬼也不能在井边抓住这个人。离开井边、其他队员及塔灯照射仍各自判定。井边 3.15 米内的脚步能打断录音，远处的队友可以边走边修泵。两条单人路线都是第二次录音成功。离井后测试角色先靠石墙等光束扫过去，再去锚点，直冲空地仍会被照到。
- 四人断线测试分别在日落海岸和 Level 63 宁静进行。开船后加入两名乘客，结束掌舵队友的进程，另外三人都在 5.29 秒内确认船重新向前。吊桥上的绞盘手断线后，另外三人用 4.24 秒确认绳索解除占用，后来加入的一人接手。绞盘手正常离房时，第四名玩家也成功接手。房主退出会结束房间。
- 首次吊桥测试中，第四名玩家加入时报错。现在会分别记录桥面部件数量、角色状态和追击者。UE 允许玩家控制器在关卡初始化之前运行。现在保留引擎收包，等关卡完成初始化再处理玩家状态。复测中第四端提前收到了角色，等待了五次更新后再参与握手，绳索归属和接手都通过。原来那次失败具体是哪项判定触发，旧日志无法还原。
- 本次在 Linux 用独立 UE 进程做回环测试，各端模拟 35–55 毫秒延迟和 1% 丢包。机关之间使用测试站位，航行使用队友的实际绑定按键。联机测试关闭绘制和音频。此前连跑前 22 关的记录见[上一轮](Review/shore-check.txt)，这次连测第 22–23 关。尚未验证 23 关连续联机、跨机蒲公英、真人用时及 Windows 4 GB 独显表现。
- 单人分别以本关开局和前一关交接的方式走完灯塔。第一次做全程交接时，另一组编辑器测试结束，日志报告 7 条本地 Zen 缓存连接失败，尽管 30 关均有通过记录。现在检查工具会拒绝包含这类失败的日志。用实际故障日志复现后，重新单独跑过 30 关的到达、补给、交接和两个结局，未出现缓存断连或音频读取失败。Linux Development 游戏程序编译通过，Windows 检查为打包脚本模拟。

### 夜景实拍

天空和海面的反射使用同一份 [Poly Haven 阴天全景](https://polyhaven.com/a/overcast_soil_puresky)及同一组云层转速和方向。月面来自 NASA LROC，投影半径从 0.105 调至 0.035。厚云经过时，月面和浪峰反光一起变暗。坡地的草、苔、泥和页岩纹理随地势混合，潮线以下降低粗糙度。暗角保持关闭。三个材质在独立编辑器中保存后，再开一个进程从磁盘读取复核。

Linux，AMD Radeon Graphics（RADV Renoir 核显），1600 × 900，原生分辨率，最高画质，Lumen 全局光照与反射、体积雾、阴影 4。各机位预热后采 48 帧，上一轮灯塔机位为 64 帧。亮暗占比来自原始 PNG，链接为 WebP。菜单单列。

| 新画面 | 原机位 | 灰度 0–5 | 灰度 250–255 | 平均 FPS | 1% low | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配峰值 MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [船台](Review/cape-CastOff.webp) | [旧版](Review/beacon-CastOff.webp) | 1.17% | 0.04% | 4.93 | 4.86 | 204.83 | 202.69 | 1700.42 | 2479.8 |
| [岛坡](Review/cape-SignalHill.webp) | [旧版](Review/beacon-SignalHill.webp) | 0.67% | 0.00% | 4.5 | 3.96 | 226.32 | 222.06 | 1694.54 | 2503.8 |
| [墓灯](Review/cape-Seventeen.webp) | [旧版](Review/beacon-Seventeen.webp) | 1.00% | 0.00% | 4.22 | 4.05 | 242.19 | 241.96 | 1677.96 | 2495.8 |
| [帆船](Review/cape-SeaWatch.webp) | [旧版](Review/beacon-SeaWatch.webp) | 4.41% | 0.00% | 5.6 | 5.49 | 181.01 | 179.23 | 1673.17 | 2495.8 |
| [地线](Review/cape-DeadLine.webp) | [旧版](Review/beacon-DeadLine.webp) | 0.28% | 0.04% | 4.89 | 4.77 | 206.72 | 204.61 | 1645.5 | 2367.8 |
| [食尸鬼](Review/cape-LastWatch.webp) | [旧版](Review/beacon-LastWatch.webp) | 0.93% | 0.01% | 4.54 | 4.48 | 222.28 | 219.7 | 1662.05 | 2375.8 |
| [石井](Review/cape-LowMoon.webp) | [旧版](Review/beacon-LowMoon.webp) | 0.00% | 0.14% | 4.82 | 4.76 | 209.2 | 207.07 | 1650.96 | 2375.8 |
| [联机菜单](Review/cape-LocalRoom.webp) | [旧版](Review/shore-LocalRoom.webp) | 1.52% | 0.01% | 4.48 | 4.38 | 226.62 | 224.71 | 1604.0 | 2298.38 |

游戏机位平均帧率为 4.22–5.60 FPS，游戏线程 P95 为 2.03–3.24 毫秒，GPU P95 为 179.23–241.96 毫秒。纹理用量为 1645.50–1700.42 MiB，采样期间流送池没有超额。这台核显上 GPU 帧时间明显更长。Vulkan 分配量不能当作 Windows 独显的本地显存占用。

- 岛坡平均 4.52 → 4.5 FPS，GPU P95 为 221.82 → 222.06 毫秒，纹理为 1680.46 → 1694.54 MiB。
- 墓灯平均 4.36 → 4.22 FPS，GPU P95 为 229.48 → 241.96 毫秒，纹理为 1663.9 → 1677.96 MiB。
- 帆船平均 5.62 → 5.6 FPS，GPU P95 为 177.91 → 179.23 毫秒，纹理为 1659.14 → 1673.17 MiB。

岛坡和帆船的纹理占用各增加约 14 MiB。墓灯机位的 GPU P95 有所上升，短时采样不能代替连续游玩。每个渲染进程退出时，Vulkan 仍报告 23 笔未释放分配，共 12,589,232 字节。需要长时间连续运行才能判断分配量是否持续增长。

## 沉没联机与水下光照

从灯塔取走潜水袋后，两个人被送进同一间侧翻的客厅。一个人顺着绳子下水时，留在屋里的人仍能看见椅子往海里掉。水下的当事人可以抬头找队友，或顺潜水钟的钢索回去。手电和加速游泳会分别引来深水和浅水的猎手。

### 联机回归

双人从黄厅一直走到沉没的水下岩洞。两端按顺序进入 24 关，各通过 129 项关内检查。

[本轮黄厅到沉没](Review/abyss-journey.txt) · [专项记录](Review/abyss-check.txt) · [上一版黄厅到灯塔](Review/cape-journey.txt) · [单人路线](Route.md#level-7-沉没)

- Linux 上运行 UE 5.7.4 房主和独立客户端。各端发包延迟 35–55 毫秒，丢包率 1%。测试使用本机回环、指定站位和实际移动输入，关闭渲染和音频。尚未用两台电脑通过蒲公英复测。
- 双人从灯塔出发和直接从客厅出发都能游到岩洞。先到气穴的人等待，另一人过网后才结束。分气用两只气瓶的实际余量，不能给已经死亡的人补气。另测了瞄准者死亡后由同伴接手探照灯。
- 一人在浅水加速，另一人在深处亮灯。两头猎手分别锁定目标，停游、关灯后仍短暂搜索，之后各自放弃。四人测试中，两名后来者在干燥处落脚。持叉者断线后，三名在场玩家都看见鱼叉释放和转交，本次从掉线到接手用了 4.99 秒。
- Linux 游戏和编辑器构建通过。单人 30 关分别核对进场、补给和通关，两种结局各过一次。插入测试站位的通关时间不计入真人游玩时长。

### 同机位画面

水下的折光来自两层错速水面法线，随深度衰减。客厅从地毯低洼处开始泛潮，沉船锈斑和金属边缘的反光分开处理。六个材质用独立编辑器进程保存并重载。水下队友一图使用游戏中的潜水姿势和模型，在固定机位单独摆拍。

[本轮帧时间](Review/abyss-benchmark.csv) · [初版帧时间](Review/dive-benchmark.csv) · [其余单人机位](#level-7-沉没)

Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。各机位取 48 帧。黑白两列按原始截图 8 位灰度 ≤5 和 ≥250 统计，单位为画面占比。总帧和 GPU 两列为 P95 毫秒。纹理和 Vulkan 分配峰值来自不同统计口径，不能相加。

| 本轮 | 上次 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/abyss-LocalRoom.webp) | [上次](Review/cape-LocalRoom.webp) | 1.52% | 0.01% | 4.61 | 4.55 | 219.41 | 217.12 | 1604.0 | 2298.38 |
| [侧翻客厅](Review/abyss-SideRoom.webp) | [上次](Review/dive-SideRoom.webp) | 0.00% | 0.09% | 4.05 | 3.61 | 259.34 | 252.17 | 1912.49 | 2650.73 |
| [绳结与门槛](Review/abyss-Sill.webp) | [上次](Review/dive-Sill.webp) | 0.00% | 0.00% | 4.31 | 3.93 | 236.08 | 232.71 | 1934.54 | 2682.73 |
| [浅水的小小](Review/abyss-Tiny.webp) | [上次](Review/dive-Tiny.webp) | 1.34% | 0.00% | 5.4 | 5.35 | 186.75 | 185.24 | 1717.19 | 2506.73 |
| [沉船](Review/abyss-Wreck.webp) | [上次](Review/dive-Wreck.webp) | 0.02% | 0.00% | 4.75 | 4.69 | 212.15 | 210.54 | 1715.13 | 2498.73 |
| [潜水钟](Review/abyss-DepthBell.webp) | [上次](Review/dive-DepthBell.webp) | 0.01% | 0.01% | 4.54 | 4.51 | 221.67 | 220.45 | 1697.55 | 2490.73 |
| [水下队友](Review/abyss-DiveTeam.webp) | 新增 | 0.15% | 0.01% | 4.43 | 4.39 | 227.44 | 225.95 | 1735.11 | 2628.73 |
| [深水巨影](Review/abyss-LongJaw.webp) | [上次](Review/dive-LongJaw.webp) | 0.17% | 0.00% | 4.81 | 4.75 | 209.18 | 207.97 | 1676.65 | 2362.73 |
| [洞口](Review/abyss-IntoChalk.webp) | [上次](Review/dive-IntoChalk.webp) | 0.27% | 0.00% | 4.5 | 4.33 | 230.14 | 221.78 | 1675.96 | 2362.73 |

八个游戏机位平均 4.05–5.40 FPS，游戏线程 P95 为 2.77–4.75 毫秒，GPU P95 为 185.24–252.17 毫秒。客厅的 GPU P95 从上次 236.43 升至 252.17 毫秒，两次采样帧数不同，需要更长的走动测试才能判断波动。各机位均未超出纹理流送池预算。进程退出时 Vulkan 仍报告 23 项未释放分配，共 12,589,232 字节，尚未验证重复换关是否累积。这里没有 Windows 4 GB 独显上的运行数据。

## 岩洞联机与井下光照

一个人留在岔口看落尘，另一个人敲钢钎。拿齐绳包和安全扣，两个人能同时下井。井底左边是焦油滩，另一边是断桥。桥上跑得太快，先听到木头响，再看见飞蛾掉头。引蛾灯滑出去后可以悄悄走过去，手电直照和跑步仍会把它引回来。

### 联机回归

[双人连续换关](Review/cavern-journey.txt) · [双人和四人专项](Review/cavern-check.txt) · [单人路线](Route.md#level-8-岩洞)

- 两个 UE 游戏进程从黄厅进到岩洞，依次走过 25 关，每端通过 141 项关内检查。另从 Level 7 沉没出发，核对气穴到岩洞的交接。两条绳分别占用和释放，下井时能各自控制速度和横移。
- 双人踩断桥后放灯引开飞蛾。河滩上的同伴能看见焦油里的手向落水者伸去。第一人遇难后切到同伴视角，检测手的位置随生还者变化。两人都死后，从井底测绘站重开，恢复安全扣、绳包和完整桥面。
- 房主和第一位队员过河，另外两人从对岸集合点加入。四人登台后，测试程序结束了开阀客户端。剩下三人的进程都确认可以由别人压住棘爪。单人另测松早回流、再次开阀和整套固定件跟随浮台升降。
- Linux 上使用 UE 5.7.4，房主监听，客户端经本机回环连接。所有端模拟发包延迟 35–55 毫秒、丢包 1%。网络测试关闭渲染与音频，操作点间设有预置站位。尚未验证跨机器蒲公英、真人通关时间和 Windows 实际打包。单人从黄厅到终章检查 30 次进场、补给和交接，复测两种结局。

### 同机位画面

洞壁用[岩面](https://polyhaven.com/a/rock_face_03)、[湿泥](https://polyhaven.com/a/brown_mud_rocks_01)和[苔岩](https://polyhaven.com/a/mossy_rock)扫描。竖向渗痕在低处汇成深色水线，水线边缘有不连续的白色沉积。井底水面和焦油取相同的两层流动法线，扰动幅度分别为 0.335 和 0.085。洞壁、桥板、水面、焦油和浮台五种材质已用两个独立进程保存和重载。

浮台用了[风化木](https://polyhaven.com/a/wood_planks_dirt)、[苔木](https://polyhaven.com/a/moss_wood)和[金属板](https://polyhaven.com/a/metal_plate_02)。木纹随台面上升，外沿和接缝吸水更深。压条、螺帽和底座共用一组实例。两卷[绳](https://tevy.dev/models/coiled-rope)、[工具箱](https://polyhaven.com/a/metal_toolbox)、[扳手](https://tevy.dev/models/combination-wrench)和[风灯](https://tevy.dev/models/storm-lantern)固定在边上，不参与交互射线和角色碰撞。

[本轮帧时间](Review/cavern-benchmark.csv) · [上次帧时间](Review/karst-benchmark.csv) · [旧台面近景](Review/cavern-BrakeHouse-before.webp) · [新台面近景](Review/cavern-BrakeHouse.webp)

绳降队友用游戏中的模型和抓绳姿势在固定机位摆拍。其余画面也取自 UE 游戏进程。Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。每个机位采 48 帧。黑白两列为原始截图中灰度 ≤5 和 ≥250 的像素占比。帧时间为 P95 毫秒。纹理与 Vulkan 分配峰值口径不同，不能相加。

| 本轮 | 上次 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/cavern-LocalRoom.webp) | [上次](Review/abyss-LocalRoom.webp) | 1.52% | 0.01% | 4.61 | 4.54 | 219.7 | 216.65 | 1604.0 | 2298.38 |
| [测量桩](Review/cavern-Watermark.webp) | [上次](Review/karst-Watermark.webp) | 0.00% | 0.17% | 4.38 | 4.23 | 232.54 | 230.95 | 1728.53 | 2626.52 |
| [绳降队友](Review/cavern-Belay.webp) | 新增 | 0.33% | 0.00% | 4.31 | 4.15 | 236.59 | 233.89 | 1710.98 | 2482.52 |
| [栈桥](Review/cavern-SlateSpan.webp) | [上次](Review/karst-SlateSpan.webp) | 0.28% | 0.03% | 4.02 | 3.95 | 251.27 | 249.15 | 1800.02 | 2618.52 |
| [焦油滩](Review/cavern-TarShelf.webp) | [上次](Review/karst-TarShelf.webp) | 0.00% | 0.00% | 4.03 | 3.78 | 254.86 | 251.0 | 1831.75 | 2746.52 |
| [进水井](Review/cavern-SumpLift.webp) | [上次](Review/karst-SumpLift.webp) | 0.00% | 0.00% | 4.17 | 3.9 | 249.77 | 243.3 | 1710.8 | 2609.52 |
| [阀门近景](Review/cavern-BrakeHouse.webp) | [上次](Review/cavern-BrakeHouse-before.webp) | 0.00% | 0.00% | 4.46 | 4.18 | 228.4 | 228.68 | 1730.71 | 2593.52 |
| [石化花园入口](Review/cavern-RootWindow.webp) | [上次](Review/karst-RootWindow.webp) | 0.28% | 0.00% | 4.43 | 4.27 | 231.45 | 227.93 | 1653.63 | 2473.52 |

七个关内机位平均 4.02–4.46 FPS，游戏线程 P95 为 2.66–4.52 毫秒，GPU P95 为 227.93–251.00 毫秒。浮台远景 GPU P95 上次为 231.85 毫秒，本轮为 243.3 毫秒。两次采样长度不同。纹理流送池均未超额。各进程退出时 Vulkan 报告了 23 项未释放分配，共 12,589,232 字节。多次换关是否累积还没有结论。这些核显数据不能判断 Windows 4 GB 独显能否稳帧。

## 石化花园联机与树冠光照

从洞口爬上来，风灯正照着吊篮里的绳圈。拉下把手，树冠里那两盏灯开始往脚下退。队友可以跟你上去，也可以绕到根桥接应。石拱边的猎犬听见录音会追过去。来不及换磁带，两个人各闪一下手电也能把它逼退。

[双人连续换关](Review/river-journey.txt) · [四人乘篮和掉线交接](Review/river-check.txt) · [单人路线](Route.md#level-23-石化花园)

### 联机回归

- 双人从黄厅到石化花园，连续走过 26 关，双方各通过 150 项关内检查。另从岩洞出发，检查井底的队伍状态能否带到光穴。

- 联机换关时曾在 Level 188 到 Level 48 之间崩溃。日志显示客户端在角色到达前就开始初始化海岸。现在客户端等到角色就绪再初始化本关、背包和声音。每次进场和重开都核对顺序，另从 Level 188 出发复测了最后六关。一次接听电话超时，后两次通过。只凭日志还不能确定原因。
- 四人同乘时，四个进程分别拿到 1、2、3、4 号位，都顺利抵达树冠。复测发现一处擦碰，第二个座位在半空会撞到岩柱。移开岩柱后，按单人站位和四个乘客位沿两条路线各扫 256 段，用角色实际碰撞体检查了 2,560 段。并行测试有过一次第四个进程在引擎启动时异常退出，单独重测四人乘篮通过。
- 一人操作反光盘时，另一人不能抢到控制权。操作者断开后，留下的人可以接手。分头滑下木槽、浇灌水之心和泉眼集合都已通过。
- 早期双闪脚本在猎犬刚追来时就开灯，可能超出 13.3 米的照射范围。现在先等到双方都离猎犬不足 11.6 米，且中间没有遮挡，再各闪一次。这部分只调整了测试的开灯时机，保留原来的游戏判定。重新编译编辑器后连测两次，都在首次遭遇时逼退了猎犬。
- UE 5.7.4，Linux，房主监听。测试用本机回环，每端发包模拟 35–55 毫秒延迟和 1% 丢包。联机测试关闭渲染和声音，用预置站位和加速载具缩短路程。单人另测全部 30 关进场、补给、交接及两个结局。未测跨机蒲公英和真人通关时间。

### 同机位画面

树干、土壤和泥水边缘用了 Poly Haven 的[水杉树皮](https://polyhaven.com/a/metasequoia_bark)、[树根](https://polyhaven.com/a/roots)、[林地泥土](https://polyhaven.com/a/mud_forest)、[湿泥石块](https://polyhaven.com/a/brown_mud_rocks_01)和[苔岩](https://polyhaven.com/a/mossy_rock)。吊篮铺[旧木板](https://polyhaven.com/a/wood_planks_dirt)。板面、边缘和端头按朝向取样，纹理跟着篮子走。雨水聚在接缝，能从湿木上看见风灯的反光。吊架补了轮毂、支撑和斜撑，压低了靠水那束灯的亮度。六种材质分别通过了保存和重载检查。

[本轮帧时间](Review/river-benchmark.csv) · [早期机位](Review/garden-benchmark.csv) · [吊篮近景修改前](Review/river-Wicker-before.webp) · [修改后](Review/river-Wicker.webp)

三张标为“调整前”的截图取自这轮吊架和木材调整前。其余对照图取自上一轮。画面在修复客户端初始化顺序前由单人 UE 游戏进程实拍。Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。每个机位采 48 帧。黑白两列为原始截图中灰度 ≤5 和 ≥250 的像素占比。帧时间为 P95 毫秒。纹理和 Vulkan 分配峰值的统计范围不同，不能相加。

| 本轮 | 对照 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/river-LocalRoom.webp) | [上次](Review/cavern-LocalRoom.webp) | 1.53% | 0.01% | 4.46 | 3.86 | 237.87 | 238.04 | 1604.0 | 2298.38 |
| [光穴](Review/river-FernGrotto.webp) | [上次](Review/garden-FernGrotto.webp) | 0.00% | 0.00% | 3.31 | 3.1 | 320.16 | 317.08 | 1840.07 | 2659.22 |
| [吊架](Review/river-PollenDock.webp) | [调整前](Review/river-PollenDock-before.webp) | 0.44% | 0.08% | 3.3 | 2.72 | 332.85 | 326.11 | 1913.65 | 2667.22 |
| [树冠](Review/river-CrownRide.webp) | [调整前](Review/river-CrownRide-before.webp) | 1.98% | 0.00% | 3.83 | 3.27 | 296.14 | 293.64 | 1820.23 | 2682.22 |
| [篮内](Review/river-Wicker.webp) | [调整前](Review/river-Wicker-before.webp) | 1.96% | 0.05% | 3.93 | 2.88 | 287.1 | 289.01 | 1853.11 | 2666.22 |
| [反光盘](Review/river-SapDial.webp) | [上次](Review/garden-SapDial.webp) | 0.65% | 0.04% | 4.32 | 3.9 | 244.14 | 243.63 | 1787.23 | 2650.22 |
| [接水](Review/river-RainJar.webp) | [上次](Review/garden-RainJar.webp) | 0.00% | 0.02% | 4.01 | 3.59 | 256.77 | 257.17 | 1840.12 | 2666.22 |
| [水之心](Review/river-HeartRun.webp) | [上次](Review/garden-HeartRun.webp) | 0.11% | 0.64% | 3.85 | 3.36 | 281.49 | 263.35 | 1836.12 | 2674.22 |
| [泉眼](Review/river-WarmRift.webp) | [上次](Review/garden-WarmRift.webp) | 0.00% | 0.04% | 3.84 | 3.51 | 282.31 | 279.84 | 1818.7 | 2658.22 |

八个关内机位平均 3.30–4.32 FPS，游戏线程 P95 为 2.88–4.80 毫秒，GPU P95 为 243.63–326.11 毫秒。本轮采样时另有联机测试在跑，早期样本长度也不同。纹理流送池均未超额。各进程退出时 Vulkan 报告了 23 项未释放分配，共 12,589,232 字节。多次换关是否累积还没有结论。这些核显数据不能判断 Windows 4 GB 独显能否稳帧。

## 岩体泉联机与风暴石平原

从石化花园的树根下钻进去，先是两道水帘。越过礁脊，抬头能看见一块天光。沿绳爬出去，平原上只有一张桌子和一把空椅子。最后一人转过身，身后的水声才停。杯里映着一道拱门。

[连续双人记录](Review/spring-journey.txt) · [四人中途加入与掉线交接](Review/spring-check.txt) · [岩体泉路线](Route.md#level-27-岩体泉)

### 联机回归

- 两个 UE 进程从黄厅连续走到白瓷门，经过 27 关，双方各通过 162 项关内检查。另从石化花园出发，验证两人能先后爬过水帘，在岩壁上停住、继续攀升，等到同伴后再一起进入拱门。
- 阀轮只接受一人的输入。连接断开后，队友能接手。横杆和上升绳分别占用，水温、分流结果和冲洗的底片由队伍共享。热汽按每人的落脚点结算，实测一人被烫倒后，另一人仍能移动。两人都倒下后，回到温泉重开。
- 只要还有人在下方或回头看，天井就不会封闭。所有生者转开视线超过 0.23 秒后才合拢，避免一次迟到的视线更新改变场景。白瓷门同样要等所有人移开视线。三人在封口后接入，四个进程各自记录到不同的上层落点，横向相距 1.8 米。
- 上一轮在百窗庭响铃时发生过一次接听超时。听筒会随铃声晃动，最远约 1.97 厘米。现在三部电话都在底座处保留固定的交互范围，走路时不会撞到它。单人复查了拿起听筒时的边缘瞄准，双人复查了接听、交换线索和海岸换关。原超时的原因尚未确认。
- UE 5.7.4，Linux 监听房主和独立客户端，UDP 本机回环，每端模拟 35–55 毫秒发包延迟和 1% 丢包。联机测试关闭渲染和声音，用预设站位和加速载具。单人复测三十关进场、补给、交接和两个结局。未测跨机蒲公英和真人通关时间。

### 光线、水面与杯中倒影

洞壁和河床用了 Poly Haven 的[石灰岩](https://polyhaven.com/a/marble_cliff_03)和[浅滩碎石](https://polyhaven.com/a/river_small_rocks)。沿水线叠加湿痕，浅水光斑随水纹起伏。平原上空用 [Kloofendal Overcast](https://polyhaven.com/a/kloofendal_overcast_puresky) 取两层云，地平线和头顶分别调亮度。杯碟来自 Tevy 的 [Cappuccino Cup and Saucer](https://tevy.dev/models/cappuccino-cup-and-saucer)。液面材质用视角和波纹算出隐藏的拱门，靠近杯沿会淡出。瓷拱显现后再亮起门后的灯。六种材质都做了保存和重载检查。

[本轮采样](Review/spring-benchmark.csv) · [上轮采样](Review/thermal-benchmark.csv)

Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。每机位采 48 帧。黑白两列为原始截图中灰度 ≤5 和 ≥250 的像素占比。帧时间为 P95 毫秒，纹理与 Vulkan 分配峰值不能相加。

| 本轮 | 对照 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/spring-LocalRoom.webp) | [上次](Review/river-LocalRoom.webp) | 1.52% | 0.01% | 4.5 | 4.02 | 239.21 | 235.37 | 1604.0 | 2298.38 |
| [入泉](Review/spring-FirstBath.webp) | [上次](Review/thermal-FirstBath.webp) | 0.01% | 0.00% | 3.75 | 3.26 | 285.42 | 284.49 | 1705.0 | 2596.48 |
| [瀑顶](Review/spring-AboveVeil.webp) | [上次](Review/thermal-AboveVeil.webp) | 0.00% | 0.00% | 4.16 | 3.85 | 247.09 | 242.82 | 1691.34 | 2588.48 |
| [底片](Review/spring-SilverPrint.webp) | [上次](Review/thermal-SilverPrint.webp) | 0.01% | 0.00% | 3.66 | 3.31 | 282.39 | 279.37 | 1738.24 | 2588.48 |
| [汽口](Review/spring-Sulphur.webp) | [上次](Review/thermal-Sulphur.webp) | 0.00% | 0.00% | 3.5 | 3.06 | 315.29 | 303.79 | 1786.41 | 2708.48 |
| [上升绳](Review/spring-RopeEye.webp) | [上次](Review/thermal-RopeEye.webp) | 0.00% | 0.00% | 4.68 | 3.54 | 254.42 | 258.07 | 1769.96 | 2587.48 |
| [天井](Review/spring-Indigo.webp) | [上次](Review/thermal-Indigo.webp) | 0.00% | 0.19% | 3.78 | 3.34 | 286.14 | 282.08 | 1769.11 | 2580.48 |
| [平原](Review/spring-EmptyChair.webp) | [上次](Review/thermal-EmptyChair.webp) | 0.07% | 0.02% | 5.3 | 4.81 | 199.25 | 198.7 | 1696.45 | 2451.48 |
| [杯中倒影](Review/spring-LastCup.webp) | 新增 | 0.40% | 0.00% | 4.41 | 4.03 | 238.02 | 234.94 | 1700.13 | 2459.48 |
| [白瓷拱门](Review/spring-Porcelain.webp) | [上次](Review/thermal-Porcelain.webp) | 0.00% | 0.03% | 5.0 | 3.84 | 238.05 | 234.75 | 1685.38 | 2451.48 |

九个关内机位平均 3.50–5.30 FPS，游戏线程 P95 为 2.85–4.55 毫秒，GPU P95 为 198.70–303.79 毫秒。本轮采样时另有联机测试在跑，早期样本长度也不同。纹理流送池均未超额。各进程退出时 Vulkan 报告了 23 项未释放分配，共 12,589,232 字节。多次换关是否累积还没有结论。这些核显数据不能判断 Windows 4 GB 独显能否稳帧。

## 泳池联机与回水槽

从白瓷拱门往里走，脚步声在柱子之间突然变轻。隔着水面能看见两处拱洞。把岸边的球推下去，它会顺着平缓的水流漂向其中一边。

[连续双人记录](Review/basin-journey.txt) · [四人乘筏、落水与断线检查](Review/basin-check.txt) · [泳池路线](Route.md#level-37-崇高泳池)

### 联机回归

- 房主和队友从黄厅连续走到泳池库房电话，经过 28 关，各通过 175 项关内检查。另从岩体泉开始走过两关。
- 水位对全队生效。只要有人在低水道里或抓住了浮台，阀轮就不能转动。两端实测按住蹲和前进穿过横梁，房主和队友在横梁下的 X 坐标分别为 32.43 米、32.44 米。阀轮一旦到头，下一次握住仍能往回转。
- 四个进程同乘一张浮台，座号各不相同。上岸后前后相距 76 厘米、左右相距 84 厘米。另测一人带筏离岸后断线，空筏自行返回，岸上的人能再次登筏。水流按每个人的位置计算，一人被卷走，另一人可以留在浅水里。全部遇险后回到池边。
- 回水槽只要送达一次，铁栅就会向全队放行。库房还少人时接电话会听到等待提示。所有生者都到位才能过关。
- UE 5.7.4，Linux 监听房主与独立客户端，UDP 本机回环，每端模拟 35–55 毫秒发包延迟和 1% 丢包。测试关闭渲染和声音，使用预设站位、游戏按键和加速载具。单人复测三十关进场、补给、交接和两个结局。未测异地蒲公英和真人通关时间。

### 脚步、浮球和尾浪

[浅水静止](Review/water-StillPool.webp) · [同一机位落脚后约 0.42 秒](Review/water-FootPool.webp) · [沿柱列走完九米](Review/water-WakeRun.webp) · [逐项帧时间和纹理读数](Review/water-surface.csv)

看近处的砖缝和灯的倒影。脚落入水里，砖缝会随水波弯曲，灯影散开再合拢。蹲行、行走、跑步和跳落的波幅依次增大。波能穿过拱洞，撞到池壁和柱子会反射。浮球卡进格栅后尾迹渐平，脱开时再掀起一股水。拉筏往回划，船头和船尾的波也会换向。

池底沿用 [Poly Haven 方砖](https://polyhaven.com/a/square_tiles_02)，细碎波纹沿用 [three.js 水波法线](https://github.com/mrdoob/three.js/blob/r182/examples/textures/waternormals.jpg)。本次叠加一张 840 × 264 的线性纹理，记录坡度和高度。三片池水分别以 48 Hz 演算，静止 3.5 秒后停止更新相应区域。水位和乘筏判定仍由房主管理。各端根据已有的角色与道具位置生成波纹，联机不传这张纹理。

| 同机位 | 更新前 | 更新后 | P95 毫秒（前 → 后） | 纹理 MiB（前 → 后） |
|---|---|---|---:|---:|
| 浮球漂流 | [前](Review/water-DriftBall-before.webp) | [后](Review/water-DriftBall-after.webp) | 229.65 → 242.63 | 1746.63 → 1747.94 |
| 球堵住格栅 | [前](Review/water-BallStop-before.webp) | [后](Review/water-BallStop-after.webp) | 236.47 → 246.84 | 1778.67 → 1779.98 |
| 浮台航行 | [前](Review/water-Pontoon-before.webp) | [后](Review/water-Pontoon-after.webp) | 248.41 → 242.88 | 1732.74 → 1734.05 |
| 纸张漂流 | [前](Review/water-Backwash-before.webp) | [后](Review/water-Backwash-after.webp) | 232.31 → 228.41 | 1727.09 → 1728.41 |

UE 5.7.4，Linux Vulkan，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900 原生，Lumen 全局光照与反射、体积雾、阴影 4。每个固定机位 32 帧，另测 64 帧移动。部分固定机位采样与无画面联机测试重叠，样本短，不能据此断言帧率提升。前后两版退出时都有 Vulkan 未释放分配警告，尚未确认多次切图是否累积。

移动测试经过三段各 3 米的浅水通道，记录到 8 次落脚和 64 次贴图提交。分段帧时间 P95 分别为 233.04、247.72 和 236.77 毫秒。全程平均 4.33 FPS，1% 低帧 3.87 FPS，游戏线程 P95 为 5.00 毫秒，GPU P95 为 234.96 毫秒。纹理 1753.71 MiB，流送池未超额。核显上的这次测试受 GPU 限制。Windows 4 GB 独显的实际显存峰值和帧率还需单独测试。

重新导入材质并在独立进程中重载后，另用 [1920 × 1080 原生分辨率](Review/water-WakeRun-1080.webp)复跑了 300 帧。9 米同时记录到 8 次落脚、216 次水面贴图提交，符合 4.5 秒内每秒 48 次的模拟频率。平均 3.06 FPS，1% 低帧 2.78 FPS，总帧与 GPU 帧时间 P95 分别为 336.59 和 335.96 毫秒，纹理占用 2022.48 MiB。

联机复测中，四名队员都按了交互键，房主只收到三次有效命中。对照日志发现，岸上的盘绳将其中一人顶起，客户端按键和房主复核时的视点高度相差约 29 厘米。现在盘绳保留交互检测，角色可以直接踩过。复测仍把一人放在原先的绳边，四人连续三次各占一席并全部上岸。另测乘客断线后空筏回岸、双人堵住格栅再恢复水流、双人进入 Level 115 和单人三十关交接。联机测试均在本机运行，模拟每端发包延迟 35–55 毫秒与 1% 丢包，关闭画面和声音。

### 浮台、绳索和水面

原来的木托盘底下加了四只 [Tevy 钢桶](https://tevy.dev/models/steel-drum-yellow)。湿木板沿用 [Poly Haven 旧木板](https://polyhaven.com/a/wood_planks_dirt_02)。两侧护栏支在横撑上，甲板一角压着一卷[缆绳](https://tevy.dev/models/coiled-rope)。前后两根牵引绳分别系在岸边和护栏上，松垂程度随浮台离岸距离改变。护栏和牵引绳不拦截交互射线。

[本轮采样](Review/basin-benchmark.csv) · [上轮采样](Review/bath-benchmark.csv)

Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。每机位采 48 帧。黑白两列为原始截图中灰度 ≤5 和 ≥250 的像素占比。帧时间为 P95 毫秒，纹理与 Vulkan 分配峰值不能相加。

| 本轮 | 对照 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/basin-LocalRoom.webp) | [上次](Review/spring-LocalRoom.webp) | 1.52% | 0.01% | 4.48 | 4.21 | 229.4 | 224.31 | 1604.0 | 2298.38 |
| [浅水池](Review/basin-KickOff.webp) | [上次](Review/bath-KickOff.webp) | 0.00% | 0.01% | 4.08 | 3.68 | 256.81 | 252.11 | 1612.52 | 2431.38 |
| [浮球](Review/basin-DriftBall.webp) | [上次](Review/bath-DriftBall.webp) | 0.00% | 0.00% | 4.13 | 3.92 | 248.31 | 244.99 | 1638.58 | 2431.38 |
| [石阶](Review/basin-SunSteps.webp) | [上次](Review/bath-SunSteps.webp) | 0.00% | 0.00% | 4.37 | 3.79 | 240.9 | 238.47 | 1655.03 | 2422.38 |
| [阀轮](Review/basin-WetDial.webp) | [上次](Review/bath-WetDial.webp) | 0.00% | 0.06% | 3.98 | 3.33 | 278.31 | 277.84 | 1675.41 | 2542.38 |
| [横梁](Review/basin-Siphon.webp) | [上次](Review/bath-Siphon.webp) | 0.00% | 0.02% | 4.06 | 3.91 | 252.09 | 250.25 | 1662.72 | 2414.38 |
| [浮台](Review/basin-Pontoon.webp) | [上次](Review/bath-Pontoon.webp) | 0.00% | 0.04% | 3.86 | 3.45 | 280.19 | 278.73 | 1660.4 | 2550.38 |
| [牵引绳](Review/basin-Fairlead.webp) | 新增 | 0.81% | 0.02% | 4.11 | 3.97 | 249.32 | 246.7 | 1669.59 | 2558.38 |
| [回水槽](Review/basin-ReadingPool.webp) | [上次](Review/bath-ReadingPool.webp) | 0.00% | 0.56% | 3.93 | 3.39 | 276.21 | 276.03 | 1642.92 | 2414.38 |
| [收纸口](Review/basin-Backwash.webp) | [上次](Review/bath-Backwash.webp) | 0.00% | 0.44% | 4.08 | 3.68 | 261.76 | 257.06 | 1619.06 | 2286.38 |
| [库房](Review/basin-ArchiveSill.webp) | [上次](Review/bath-ArchiveSill.webp) | 0.00% | 0.09% | 4.47 | 4.31 | 227.99 | 225.76 | 1644.24 | 2414.38 |

十个关内机位平均 3.86–4.47 FPS，游戏线程 P95 为 3.25–4.45 毫秒，GPU P95 为 225.76–278.73 毫秒。本轮采样时另有联机测试在跑，早期样本长度也不同。纹理流送池均未超额。各进程退出时 Vulkan 报告了 23 项未释放分配，共 12,589,232 字节。多次换关是否累积还没有结论。这些核显数据不能判断 Windows 4 GB 独显能否稳帧。

## 档案库联机与转录机

电话响在干纸箱后面。接通试听线路，两排音箱各放一段值班录音。走到过道深处才会发现，两边的关门声有一处对不上。

[连续双人记录](Review/spool-journey.txt) · [断线、触电和中途加入](Review/spool-check.txt) · [档案库路线](Route.md#level-115-衰败档案库)

### 联机回归

- 从黄厅到档案库防火门连续走过 29 关，双方各通过 186 项关内检查。另从泳池出发，接电话后进入档案库。
- 两端观察到一致的试听灯序。有人站在架子旁，摇柄移动约 8 厘米便停下。让开过道后，房主摇开架子，队友从另一侧取带，取走的那盘不再挡住射线。取带、拉闸后才进房的三人也看到了相同的过道和断电状态。
- 一人碰到裸线倒下，另一人还能走，全部倒下后重新进关。转录机中途松手，两端记录的带长一致。另一次在客户端断开时，带长读数为 3.42，机器停稳时为 3.98。输入中断后先停机，房主能接着卷。首轮测试里松开卷盘后，测试程序还按着前进键，提前进入集合区。分帧释放按键后，复查了等候和全员到门口再通行。
- UE 5.7.4，Linux 监听房主和独立客户端，UDP 本机回环，每端模拟 35–55 毫秒发包延迟和 1% 丢包。联机检查关闭渲染和声音，采用测试站位和加速载具。单人复测三十关抵达、补给和交接，分别携带左右声道抹带，另从终章直接进入测试送回总机。未测跨机蒲公英、耳机实际听感和真人通关时间。

### 录音桌近景

桌面沿用了 [Poly Haven 折臂台灯](https://polyhaven.com/a/desk_lamp_arm_01)、[活页本](https://polyhaven.com/a/binder_notebook)和 [Tevy 监听耳机](https://tevy.dev/models/over-ear-headphones)。[素材清单](../../CREDITS.md#level-115--衰败档案库)保留原卷盘的来源。转录机表盘两侧标出张力范围，两个卷盘的带层截面积之和保持不变。带层厚的那一端转得慢，松开后两个盘逐渐停下。两侧墙面的原有曝光不变，台灯只照亮电话旁的纸张和杯沿。

[本轮采样](Review/spool-benchmark.csv) · [上轮采样](Review/archive-benchmark.csv)

Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。每机位采 48 帧。黑白两列为原始截图中灰度 ≤5 和 ≥250 的像素占比。帧时间为 P95 毫秒，纹理与 Vulkan 分配峰值不能相加。

| 本轮 | 对照 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/spool-LocalRoom.webp) | [上次](Review/basin-LocalRoom.webp) | 1.52% | 0.01% | 4.53 | 4.17 | 227.26 | 225.56 | 1604.0 | 2298.38 |
| [干纸箱](Review/spool-DryShelf.webp) | [上次](Review/archive-DryShelf.webp) | 5.10% | 0.04% | 4.74 | 4.44 | 220.22 | 218.69 | 1662.38 | 2313.38 |
| [试听间](Review/spool-IndexHall.webp) | [上次](Review/archive-IndexHall.webp) | 1.14% | 0.07% | 4.34 | 3.86 | 235.72 | 233.68 | 1762.7 | 2433.38 |
| [值班电话](Review/spool-NightCall.webp) | 新增 | 2.96% | 0.01% | 4.37 | 4.18 | 234.73 | 233.42 | 1774.8 | 2449.38 |
| [密集架](Review/spool-FileTrack.webp) | [上次](Review/archive-FileTrack.webp) | 6.59% | 0.07% | 3.99 | 3.48 | 267.03 | 265.8 | 1773.98 | 2449.38 |
| [原带与副本](Review/spool-CopyDesk.webp) | [上次](Review/archive-CopyDesk.webp) | 5.54% | 0.00% | 4.57 | 3.97 | 234.4 | 230.29 | 1702.8 | 2449.38 |
| [总闸](Review/spool-Cutout.webp) | [上次](Review/archive-Cutout.webp) | 3.73% | 0.02% | 4.79 | 4.39 | 216.8 | 214.82 | 1689.54 | 2321.38 |
| [电弧](Review/spool-BurntBay.webp) | [上次](Review/archive-BurntBay.webp) | 5.32% | 0.00% | 4.52 | 3.83 | 238.96 | 234.56 | 1739.3 | 2441.38 |
| [断电](Review/spool-FuseOut.webp) | [上次](Review/archive-FuseOut.webp) | 24.38% | 0.00% | 4.59 | 4.11 | 237.24 | 225.85 | 1670.25 | 2313.38 |
| [转录室](Review/spool-SpliceRoom.webp) | [上次](Review/archive-SpliceRoom.webp) | 5.62% | 0.05% | 4.21 | 3.61 | 265.26 | 264.13 | 1737.99 | 2441.38 |
| [张力表](Review/spool-Capstan.webp) | [上次](Review/archive-Capstan.webp) | 8.62% | 0.00% | 4.46 | 4.09 | 231.82 | 227.01 | 1750.0 | 2441.38 |
| [隔音走廊](Review/spool-FireExit.webp) | [上次](Review/archive-FireExit.webp) | 4.07% | 0.00% | 4.64 | 3.44 | 253.23 | 260.14 | 1688.04 | 2441.38 |

十一个关内机位平均 3.99–4.79 FPS，游戏线程 P95 为 2.98–7.44 毫秒，GPU P95 为 214.82–265.80 毫秒。本轮采样时另有联机测试在跑，早期样本长度也不同。纹理流送池均未超额。各进程退出时 Vulkan 报告了 23 项未释放分配，共 12,589,232 字节。多次换关是否累积还没有结论。这些核显数据不能判断 Windows 4 GB 独显能否稳帧。

## 终章联机与母带

入口桌上一副长线耳机。把它戴上，台阶轮廓会随测距声亮起来。队友刚刚停住，身后的脚步却又多了一步。

[三十关连续双人记录](Review/lastcall-journey.txt) · [两种结局与四人复测](Review/lastcall-check.txt) · [终章路线](Route.md#level-6-熄灯之时)

### 联机回归

- 两个进程从黄厅接电话到片尾，依次经过 30 关，双方各通过 199 项关内检查。档案库取出的母带、隔音门前耳机的声道和片尾送出的声道一致。
- 耳机分开领用。墙上的开关会让两人同时失去回波。一条路要求两边都安静，另一条可以把回声引进侧室。队友挡在门板前，门会停下。让开后门继续转，玩家蹲下穿过低门框。
- 有人在录音室外时，电话不能提前送出母带。两人意见相反时，两台机器各亮一票，改投后再播片尾。静音路线走到送回总机，侧室路线走到抹带。另一次由房主先开门，三人中途加入，四端都看到了开门状态和同一结局。这次四人的投票由服务端测试代码逐个调用，双人路线走按键和网络交互。
- Linux 上用独立进程运行 UE 5.7.4 监听房主和客户端，UDP 本机回环。每端模拟 35–55 毫秒发包延迟、1% 丢包。联机验证关闭渲染和声音，采用测试站位和加速载具。单人另跑三十关交接、补给和两条声道的抹音，直接进入终章验证送回总机。四人全程、两台机器、蒲公英、实际音响定位和玩家通关时间仍待测试。

### 录音室

控制台保留了老电话、录音机和摊开的书，书页上放着从档案库带来的磁带。[素材来源](../../CREDITS.md)随工程保留。最初用平面灯点计票，回波一暗，两排很难看出区别。现在被选中的灯柱会露出金属圈和灯罩。对照机位模拟了电话一票、录音机两票，按键射线仍落在设备上，灯柱不挡手。

[本轮采样](Review/lastcall-benchmark.csv) · [上轮采样](Review/echo-benchmark.csv)

Linux，AMD Radeon Graphics（RADV RENOIR 核显），1600 × 900，内部解析度 100%，Lumen 全局光照与反射、体积雾开启，阴影 4。每机位采 48 帧。黑白两列为原始截图中灰度 ≤5 和 ≥250 的像素占比。帧时间为 P95 毫秒，纹理与 Vulkan 分配峰值不能相加。

| 本轮 | 对照 | 黑 | 白 | 平均 FPS | 1% 低帧 | 总帧 | GPU | 纹理 MiB | Vulkan MB |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [联机大厅](Review/lastcall-LocalRoom.webp) | [上次](Review/spool-LocalRoom.webp) | 1.52% | 0.01% | 4.57 | 4.07 | 223.46 | 221.54 | 1604.0 | 2298.38 |
| [入口](Review/lastcall-ThresholdRoom.webp) | [上次](Review/echo-ThresholdRoom.webp) | 7.07% | 0.00% | 4.65 | 4.4 | 222.37 | 220.94 | 1656.7 | 2296.38 |
| [测距耳机](Review/lastcall-Headset.webp) | [上次](Review/echo-Headset.webp) | 0.94% | 0.00% | 4.81 | 4.32 | 220.65 | 213.49 | 1640.34 | 2303.38 |
| [第一道回波](Review/lastcall-ReturnWave.webp) | [上次](Review/echo-ReturnWave.webp) | 3.34% | 0.00% | 4.79 | 4.33 | 219.16 | 218.5 | 1577.76 | 2168.38 |
| [第二串脚步](Review/lastcall-BorrowedSteps.webp) | [上次](Review/echo-BorrowedSteps.webp) | 0.05% | 0.00% | 5.02 | 4.31 | 223.93 | 215.01 | 1542.9 | 2147.38 |
| [照明开关](Review/lastcall-QuietSwitch.webp) | [上次](Review/echo-QuietSwitch.webp) | 0.00% | 0.00% | 5.16 | 4.84 | 198.81 | 196.98 | 1560.02 | 2155.38 |
| [主动静音](Review/lastcall-BlankLanding.webp) | [上次](Review/echo-BlankLanding.webp) | 62.63% | 0.00% | 4.91 | 4.73 | 209.28 | 205.27 | 1559.16 | 2159.38 |
| [下行阶梯](Review/lastcall-PitStairs.webp) | [上次](Review/echo-PitStairs.webp) | 3.50% | 0.00% | 4.9 | 4.75 | 209.6 | 206.74 | 1564.86 | 2159.38 |
| [隔音门](Review/lastcall-SilenceDoor.webp) | [上次](Review/echo-SilenceDoor.webp) | 0.01% | 0.00% | 4.74 | 3.77 | 254.24 | 251.56 | 1605.48 | 2287.38 |
| [录音室入口](Review/lastcall-Wavefront.webp) | [上次](Review/echo-Wavefront.webp) | 5.14% | 0.00% | 5.05 | 4.79 | 205.64 | 203.93 | 1609.08 | 2159.38 |
| [最后一盘磁带](Review/lastcall-LastTrack.webp) | [上次](Review/echo-LastTrack.webp) | 0.00% | 0.00% | 4.87 | 3.75 | 219.76 | 220.03 | 1581.33 | 2159.38 |
| [两种选择](Review/lastcall-SplitCall.webp) | 新增 | 0.00% | 0.00% | 5.21 | 4.82 | 198.22 | 196.65 | 1581.98 | 2159.38 |

十一个关内机位平均 4.65–5.21 FPS，游戏线程 P95 为 3.40–4.69 毫秒，GPU P95 为 196.65–251.56 毫秒。本轮采样时另有联机测试在跑，早期样本长度也不同。纹理流送池均未超额。各进程退出时 Vulkan 报告了 23 项未释放分配，共 12,589,232 字节。多次换关是否累积还没有结论。这些核显数据不能判断 Windows 4 GB 独显能否稳帧。

## WireGuard 联机菜单

[普通局域网](Review/room-LocalRoom.webp) · [房主](Review/room-RelayHost.webp) · [队友](Review/room-RelayGuest.webp)

三张图取自 UE 5.7.4 的同一台录音桌，Linux Vulkan，1600 × 900，最高画质。截图时分别指定无隧道、房主和二号队友三种本机状态。菜单按键测试另跑了手动改址、F5 重新识别、冲突配置和断开隧道。只有玩家确认才会发起连接。

在一台隔离的 Linux 虚拟机内，中转节点和四名玩家各用独立的网络命名空间。用安装脚本生成的四份配置测试，识别程序依次读到房主和三名队友，停用二号队友的隧道后返回未连接。已发布的 5.7.4 游戏包用手动地址连接，三名队友都进入了房主的黄厅，发往 UDP 7766 的数据被拦截。该包不含自动填址。

另用开发版双进程加入本机房间，在双方发包延迟 35–55 毫秒、丢包率 1% 下，黄厅电话回拨和切关、两人同乘公交到排水渠、双人驾船到灯塔均通过。以上没有覆盖腾讯云公网链路、异地语音或 Windows 实机。

## 队内通讯与实玩记录

[聊天实拍](Review/radio-Messages.webp) · [改键和语音设置](Review/radio-RadioKeys.webp) · [本轮检查记录](Review/radio-check.txt) · [实玩记录样例](Review/radio-live-linux.txt) · [CSV](Review/radio-live-linux.csv)

在黄厅按回车，输入的字会出现在左下角。单人时只有自己能看见。联机时，每个人都能看见发送者和内容。正常游玩最多显示四行，八秒后淡出。实拍里两句对话是摆拍用的测试文字，实际收发另外用房主和客户端验证。

双人连续跑完三十关，两人都收到了播出母带的片尾。另一次从录音室走抹音结局。每端增加 35 至 55 毫秒发包延迟并模拟 1% 丢包。进程走本机回环，部分路程使用测试站位或加速。发电站第一次复测时，等车的队友站在猎犬回程路线上。改成在墙后等车，保留上车、随身物品和过关检查。

语音默认按住 V 说话，松开即停。可以改成按一次开、再按一次关，或关闭语音收发。中文消息走可靠传输，语音分成 40 毫秒的单声道 Opus 包。双向测试各发 16 包，房主解出 16 包，客户端解出 14 包。晚到和重复的包会被丢弃。这轮验证了编码、网络传输、解码和静音，不使用真实麦克风，也没测异地通话的听感。

在 Level 6 入口开启实玩记录，采到 177 帧，共 38.7 秒，平均 4.6 FPS。其中 175 帧超过 100 毫秒。第一段的帧时间 P95 为 245.4 毫秒，GPU 为 241.4 毫秒，游戏线程为 7.6 毫秒。这个机位主要受核显限制。第二次启动关闭记录，未产生 TXT 或 CSV。两次都用编辑器的游戏模式，在独立用户目录中运行。

## 早期实玩记录检查

[原始记录](Review/playtest-linux.csv) · [使用方法](README.md#windows-实玩记录)

Linux 的 UE 5.7.4 编辑器模块和独立游戏目标均已编译。使用编辑器的游戏模式直接进入 Level 6，开启离屏 Vulkan 渲染，固定在入口。两次启动使用独立用户目录。加 `-DAPlayStats` 时，第一段 147 帧、30.203 秒，退出时补写 30 帧、6.560 秒。不加参数时没有生成 CSV。两段均为 1600 × 900，屏幕百分比 100，阴影、全局光照和反射为 4。当前核显没有 DXGI 数据，显存读数栏按预期留空。这是写入和读取功能检查，不能用于估计玩家用时。

重新运行了帧时间、跨菜单计时、显存余量、分组汇总和损坏输入测试。对 Windows 打包脚本的模拟检查覆盖双击入口、启动参数、图标和素材许可。还在两个游戏进程中复测了从档案库进入终章、改选和送回总机。尚未在 Windows 上编译和启动游戏包，4 GB 显卡要用实际测试数据判断。

## Level 0 黄厅的灯具和墙纸

沿原路线从纸箱旁边走到电话墙，能看到听筒挂在左边，线圈下面有一道垂下来的弧线。东边两盏灯照着同一部电话，西边只有一盏。扳下录音机旁的开关时，两组灯管和照在墙上的光一起熄灭。没有加新房间、跑图距离或解谜步骤。

| 同一位置 | 改造前 | 改造后 |
| --- | --- | --- |
| 出生点拐角 | [旧墙面](Review/exchange-Hall-before.webp) | [整卷墙纸和踢脚线](Review/exchange-Hall-after.webp) |
| 总机近景 | [原机壳](Review/exchange-ReceiverWall-before.webp) | [听筒、挂钩和电话线](Review/exchange-ReceiverWall-after.webp) |
| 仰看走廊 | [旧灯格](Review/exchange-CeilingRun-before.webp) | [双排灯管和吊顶龙骨](Review/exchange-CeilingRun-after.webp) |
| 地毯转角 | [旧地毯](Review/exchange-CarpetEdge-before.webp) | [绒面与沿墙积灰](Review/exchange-CarpetEdge-after.webp) |
| 东分机 | [原灯位](Review/exchange-ExtensionPair-before.webp) | [同一位置的两组灯](Review/exchange-ExtensionPair-after.webp) |
| 走廊纵深 | [分机到纸箱](Review/exchange-SleeperAisle-before.webp) | [墙面接缝和远灯](Review/exchange-SleeperAisle-after.webp) |
| 遭遇机位 | [旧灯格下的轮廓](Review/exchange-Wire-before.webp) | [相同站位和姿态](Review/exchange-Wire-after.webp) |
| 启动菜单 | [值班桌](Review/exchange-Title-before.webp) | [同一画质下的值班桌](Review/exchange-Title-after.webp) |

[灯具和听筒的原始出处](Scans/Exchange/sources.json)包含作者、许可、下载地址、校验值和转换方法。灯架与玻璃共用同一套 2K 漫反射和法线贴图，亮灭单独读灯管遮罩。墙纸沿墙每 60 厘米接一幅。暗门的图案和水印跟着板面升起。地毯用隔墙的位置计算边缘阴影，图案连续穿过相邻地块。吊顶每格 60 厘米，龙骨在连续地块之间接成整段。

编辑器从旧地图升级后，在另一个进程重新打开并核对了 280 面固定墙、一面暗门、177 个地面和顶面单元、33 组照明和 3 部电话。新增的装饰件均禁用碰撞。三部电话沿用原来的交互点。旧灯格不再渲染和投影。

在本机运行两个独立进程，模拟每个发送方向 35–55 毫秒延迟和 1% 丢包。队友端在断电时检查四盏光源和四根灯管，在暗门升起后复核灯管供电。两人都到达 Level 1。单人测试检查了开场交互和三十关的进度交接。档案库左右两条母带各走一次抹音，另从 Level 6 直接进入录音间验证送回总机。

### 黄厅帧时间

同一台 AMD Radeon Graphics 核显电脑，UE 5.7.4 编辑器以游戏模式运行，Linux Vulkan 离屏渲染。每个机位独立启动，1600 × 900，原生分辨率，最高画质，Lumen 全局光照与反射、体积雾和第 4 档阴影开启。没有镜头暗角。每个机位采 48 帧。截图仅转为 WebP，未补光或重绘。


下表给出改造前后两次完整采样。后一轮有一部分时间同时在跑无渲染的流程检查，前后差值包含系统负载变化。[完整记录](Review/exchange-benchmark.csv)保留主线程、渲染线程、GPU、纹理池、镜头亮度两端的像素比例等数据。

| 机位 | 平均 FPS | 帧时间 P95 毫秒 | GPU P95 毫秒 | 纹理 MiB | Vulkan 分配器峰值 MB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hall | 4.99 → 4.85 | 204.78 → 218.97 | 202.42 → 218.27 | 1574.99 → 1579.64 | 2178.38 → 2178.38 |
| ReceiverWall | 5.18 → 5.03 | 198.47 → 213.6 | 196.39 → 206.57 | 1574.67 → 1585.59 | 2170.38 → 2179.38 |
| CeilingRun | 4.94 → 4.55 | 206.62 → 253.39 | 203.48 → 250.9 | 1576.05 → 1591.46 | 2171.38 → 2178.38 |
| CarpetEdge | 5.14 → 5.08 | 197.55 → 200.25 | 194.66 → 197.98 | 1573.79 → 1581.2 | 2178.38 → 2178.38 |
| ExtensionPair | 4.91 → 4.77 | 206.61 → 216.15 | 203.87 → 212.23 | 1579.93 → 1615.86 | 2155.38 → 2156.38 |
| SleeperAisle | 4.95 → 4.84 | 204.54 → 214.04 | 203.05 → 212.16 | 1576.92 → 1610.09 | 2171.38 → 2171.38 |
| Title | 4.6 → 4.53 | 221.71 → 227.53 | 218.22 → 226.77 | 1604.0 → 1615.13 | 2298.38 → 2307.38 |
| Wire | 4.93 → 4.87 | 205.45 → 209.74 | 202.89 → 207.41 | 1579.55 → 1612.46 | 2179.38 → 2179.38 |

改造后 8 个机位中，GPU P95 为 197.98–250.90 毫秒，游戏线程 P95 为 3.62–4.83 毫秒。没有纹理池超额。Vulkan 分配器读数包含引擎的预留和共享分配，不能用它判断 4 GB 独显还有多少显存可用。核显上这套画质无法流畅游玩。

### 黄厅单独复测

#### 值班室的电话

对照[录音机待机](Review/exchange-TapeIdle.webp)和[第一次响铃](Review/exchange-TapePulse.webp)。两张都用断电后的同一机位，实机渲染为 1600 × 900。第二张固定在首次亮灯的瞬间，方便检查网罩和桌面的反光。这两个机位用于检查提示，未计入下方的性能复测。铃声来自 rubberduck 的 [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) 中的 `bell_01`。

分机响一声或两声，值班室喇叭跟着响，灯光也按相同次数闪烁。回拨只让入口电话响三声。UE 碰撞测试中，怪物从原位开始寻路，最终停在距电话 75 厘米处。起点与终点的直线距离为 11.75 米，每次模拟步长为 20 毫秒，单步位移小于 13 厘米。

Linux 同机双进程测试给网络加入 35–55 毫秒延迟和 1% 丢包。房主播放双铃，客机回拨，两端都记录到两次分机响铃和三次入口响铃，随后一起进入仓库。该测试关闭音频输出，检查的是触发次数、联机状态和换关。扬声器听感与跨机延迟仍需实测。

#### 五个原有机位

停止后台的联机、关卡和资源检查后，重新跑了五个机位。沿用同一可执行文件和最高画质。[复测原始记录](Review/exchange-repeat.csv)保留每个机位的结果。一次短采样不能代表长时间跑动时的最差表现。

| 机位 | 原版 FPS | 复测 FPS | 原版 P95 毫秒 | 新版并行检查 P95 毫秒 | 新版单独复测 P95 毫秒 | 复测纹理 MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Hall | 4.99 | 4.96 | 204.78 | 218.97 | 204.35 | 1579.64 |
| ReceiverWall | 5.18 | 5.11 | 198.47 | 213.6 | 202.12 | 1585.59 |
| CeilingRun | 4.94 | 4.94 | 206.62 | 253.39 | 205.52 | 1591.46 |
| ExtensionPair | 4.91 | 4.87 | 206.61 | 216.15 | 207.97 | 1615.86 |
| Title | 4.6 | 4.59 | 221.71 | 227.53 | 222.58 | 1615.13 |

重复实拍时在 UE 工程目录运行以下命令。引擎根目录用环境变量 `UE_ROOT` 指定。

```sh
python3 Tools/build.py --benchmark --frames 48 --only Hall ReceiverWall CeilingRun CarpetEdge ExtensionPair SleeperAisle Title Wire
python3 Tools/build.py --stills --only TapeIdle TapePulse
python3 Tests/crew.py --exchange --lag
```

## Level 1 宜居区的装卸仓库

从发电机往里看，吊篮的工作灯照着轨道下的地面。断电后，冷色主灯熄灭，护笼和吊链还在。玩家可以跟着移动的灯走，也可以留在固定的黄灯下。检修台旁的高窗仍有光，能看见守库人从隔墙后面走出来。

- [四组原件与转换记录](Scans/Gantry/sources.json)列出作者、原始文件和校验值。主灯和工作灯共用一套 2K 贴图，卷帘和导轨共用另一套。卷帘原件的正面分成 42 道折边。导轨和卷轴固定，帘片按碰撞面的位移升起。
- 地面接缝改用连续的世界坐标。排水沟、泵旁和卷闸口按地面磨损与潮斑分布改变反光和微表面法线。砖墙用连续砖缝和旧漆腰线标出高度。入口、检修台和卸货口之间的距离没有加长。
- 直轨可以主动拉闸抢修，停车保留实际刹车位置。吊篮黄线进入两块挡板之间时，制动台和轨道上的灯同时变绿。北线接钩放迟了，吊篮会沿原路退回弯道。两条路线的操作和出处见[仓库说明](Route.md#level-1-宜居区的装卸仓库)。

### 仓库实拍与帧时间

UE 5.7.4，Linux，AMD Radeon Graphics 核显，Vulkan RADV Renoir，1600 × 900 原生分辨率，最高画质。Lumen 全局光照与反射、体积雾、第 4 档阴影开启，镜头暗角关闭。每个机位独立启动，预热后采 48 帧。下表为改造前 → 改造后。实拍仅转成 WebP。[逐机位数据](Review/gantry-benchmark.csv)包含游戏线程、渲染线程、GPU 时间、纹理池和亮度分布。

| 机位 | 实拍 | 平均 FPS | P95 毫秒 | 纹理 MiB | Vulkan 分配器峰值 MB |
| --- | --- | ---: | ---: | ---: | ---: |
| 入口与发电机 | [前](Review/gantry-Warehouse-before.webp) / [后](Review/gantry-Warehouse-after.webp) | 4.42 → 4.37 | 231.25 → 232.94 | 1641.03 → 1647.1 | 2417.38 → 2418.38 |
| 道岔箱与排水沟 | [前](Review/gantry-BaySwitch-before.webp) / [后](Review/gantry-BaySwitch-after.webp) | 4.77 → 4.7 | 212.65 → 217.93 | 1604.37 → 1610.44 | 2417.38 → 2418.38 |
| 北线接钩 | [前](Review/gantry-BaySpur-before.webp) / [后](Review/gantry-BaySpur-after.webp) | 4.79 → 4.83 | 218.1 → 209.99 | 1541.06 → 1547.1 | 2281.38 → 2281.38 |
| 断电时的检修台 | [前](Review/gantry-BayFailure-before.webp) / [后](Review/gantry-BayFailure-after.webp) | 4.78 → 4.7 | 213.08 → 219.09 | 1553.4 → 1559.43 | 2280.38 → 2281.38 |
| 制动台与吊篮 | [前](Review/gantry-BayBrake-before.webp) / [后](Review/gantry-BayBrake-after.webp) | 4.81 → 4.74 | 210.82 → 216.58 | 1571.55 → 1576.76 | 2289.38 → 2290.38 |
| 卷帘门 | [前](Review/gantry-BayDock-before.webp) / [后](Review/gantry-BayDock-after.webp) | 4.97 → 5.01 | 208.85 → 202.96 | 1531.93 → 1537.77 | 2281.38 → 2282.38 |
| 守库人 | [前](Review/gantry-Keeper-before.webp) / [后](Review/gantry-Keeper-after.webp) | 4.65 → 4.59 | 220.35 → 220.73 | 1572.6 → 1578.63 | 2297.38 → 2298.38 |
| 手电照明 | [前](Review/gantry-Torch-before.webp) / [后](Review/gantry-Torch-after.webp) | 4.31 → 4.26 | 236.77 → 237.74 | 1680.32 → 1686.39 | 2425.38 → 2426.38 |

八个机位平均帧率的中位数由 4.78 变成 4.70 FPS。逐机位 P95 帧时间变化的中位数为 +1.33 毫秒。新版游戏线程 P95 为 3.63–3.96 毫秒，GPU P95 为 200.32–236.35 毫秒。核显上运行这档画质仍然很慢。采样期间纹理池没有超额。Vulkan 分配器峰值包括共享分配和预留，无法据此判断 Windows 4 GB 独显的可用显存和稳定帧率。

### 仓库玩法回归

1. 从旧地图升级，再用新进程重开，核对 55 块地坪、86 件混凝土构件、8 面砖墙、12 盏主灯、5 盏应急灯和吊篮工作灯。断电和复电时同时检查 24 个市电光源与 12 具灯管，卷闸开启前后分别检查可达性。三十关单人换关和两条母带交接通过。
2. 四种时间步长共测 16 种路线组合、4 次主动断电和 8 次倒车接钩。另测制动边界内外、断电停驶、避险和接钩连续性。脚本可以快进行车时间，不能作为真人通关时长。
3. 两个本机 UE 进程模拟每个发送方向 35–55 毫秒延迟和 1% 丢包。两条路线都检查了死亡观战、拾回队友的手电、全队重生和卷闸。直轨由房主拉闸、队友修理、房主刹车，队友端比对房主记录的停车位置。北线由队友放钩、房主换轨发车，队友端核对夹钩和吊篮在装卸位汇合。跨机、蒲公英和四人全程待测。

在 UE 工程目录执行以下命令可复测，新机需先准备素材和引擎，设置 `UE_ROOT`。

```sh
python3 Tools/build.py --benchmark --frames 48 --only Warehouse BaySwitch BaySpur BayFailure BayBrake BayDock Keeper Torch
python3 Tests/crew.py --cutout --lag
python3 Tests/crew.py --gantry --lag
```

## UE 5.9 试玩版 05 · 转角与光照缓存

### 黄厅

同机位记录依次为[接近前](Review/level0-corner-normal.png)、[灯光变暗](Review/level0-corner-dim.png)、[恢复后](Review/level0-corner-restored.png)。UE 编辑器游戏模式使用 `-DAFieldCheck -DACornerView -deterministic -fps=30`，在第 50、65、100 帧截图，未锁曝光。按 0 到 255 灰度取区域均值，左墙（135,235 至 535,590）依次为 216.0、171.4、213.9，远墙（775,490 至 1100,665）依次为 38.5、38.6、38.0。

值班电话、录音机和分机沿线保留了 04 版拓宽的 29 处转角。线影隔着一个能绕过的弯接近时，靠近转角、在玩家这一侧能照到的灯会暗一下。灯管、直射光和照到天花板上的散射光一起变化。灯用原有的双管灯模型和玻璃材质。录音机电闸管的两盏灯和两台设备的指示灯不参与。

- 提示按本地玩家和本地显示的线影位置计算，房主仍负责真正的追踪、抓取和换关。队友分头行动时可能看到不同的灯光变化。没有加 HUD 警报。
- 检测距离 7.1 米，绕过直角的两段路共不超过 8.3 米。两段都要能通过角色胶囊。看得见目标、整面墙封死或附近没有合适灯具时不提示。灯光在 0.13 秒内降至原强度的 28%，到 0.82 秒时恢复。距离拉开到 9.25 米以上才重新允许触发，两次至少相隔 4.5 秒。
- 编辑器的 `-DAStationCheck` 在值班电话旁检查了可绕行的盲角、整面墙、无遮挡直廊、远处目标、断电、单灯恢复和重复触发。31 盏走廊灯中只有一盏变暗，电闸组保持熄灭。29 处拓宽都能走到。30、60、144 Hz 三组近距离碰面测试中，站着不动分别在 0.933、0.933、0.910 秒被抓，绕到背后均躲开。这个时间从线影首次看见人开始计，不保证玩家从正面看见怪物后还有同样长的时间。
- 两个游戏进程使用 35 至 55 毫秒模拟延迟和 1% 丢包。主客机通过了移动、回拨、共同解谜、换关和只保存房主进度的检查。另测单人存档转房主再转单人。

### 进关与死亡重进

拓宽 29 处转角涉及移走 204 段踢脚线。旧版有时在删除和补齐物件之间异步重建分组，第一帧的距离场就会读到无效位置。现在只在打开这些转角时暂停自动重建，等同一组的变更全部完成，再同步建一次层级树。没有关掉距离场、阴影或碰撞。

05 版 Linux 成品用 6 个新配置目录各启动一次，另用 2 个新目录各测一次从出生到被抓、自动重进，10 次加载均未出现矩阵求逆错误。[实测帧时间与日志计数](Review/ue59-hall-retry.csv)收录 04、05 两版各两次完整的被抓重进测试。04 这两次测试每次加载都有 204 条求逆错误，其他启动不一定复现。

这组测试以正常速度在出生点静置，分辨率为 1600×900，Linux Vulkan SM5 电影级画质。集成显卡上的首段平均帧率，04 版为 4.09 和 4.08，05 版为 4.17 和 4.16。重进后的片段只有约 7 秒，包含重新加载带来的开销。这里仅验证错误是否消失。这个样本太短，无法据此判断性能提升，也没有独显本地显存读数。

在生成这份成品的工程目录里复测，避免拿其他构建的资源清单做对照。运行 `python3 Tests/staged.py --engine /path/to/UnrealEngine --folder /path/to/DeadAir --hall-retry`。传入解压后同时含有 `Engine` 和 `DeadAir` 的目录。它会用临时玩家配置启动有渲染的黄厅，等线影抓人和自动重进，检查两次场景重建、引擎错误和退出记录。

### 渲染分配

对照使用同一份 04 版 Linux 成品、AMD 集成显卡、Vulkan SM5 和 1600×900 的电影级设置。实验组只开启 Cascade 按需分配并取消当前关卡没有采样的 GPU 物理场体积。扫描本地 8,065 个资源包和 33 张地图，未发现相应 GPU 粒子或场系统的引用。以后引入这类特效时需重新检查。CPU 物理、照明贴图容量、阴影、雾、反射和分辨率设置不变。

| 同机位 | 末次 RHI 非瞬态资源差额 | 两帧截图 RGB 平均绝对差，满值 255 |
|---|---:|---:|
| Level 0 黄厅 | −66.09 MiB | 0.062、0.050 |
| Level 37 泳池 | −66.35 MiB | 0.218、0.051 |
| Level 9 夜街 | −66.35 MiB | 0.032、0.035 |

表中是仅切换两项配置的对照，截图取定步第 56 和 103 帧。05 版还拆分了黄厅灯管的材质实例。新版成品和原版在黄厅同机位的两帧 RGB 平均绝对差分别为 0.786、0.809。RHI 统计包含预留地址，夜街的四个 GPUScene 缓冲区各预留 2 GiB。不能用总数推断物理显存，也不能把表中的差额当作帧率提升。

[30 关入口的采样记录](Review/ue59-vulkan-entries.csv)来自 05 版 Linux 成品，沿用 1600×900 的电影级画质。每关使用独立的用户目录，检查了一张实机截图的分辨率、图形设置、引擎报错和正常退出记录。文件记录第 23 和 49 帧发出查询后引擎报告的 Lumen 页面数、分辨率降级数，以及第 46 帧查询的两个 Vulkan 堆的分配量。办公室在第一次查询时仍在更新光照，出现 1 次降级，第二次所有关卡都为 0。另用同一成品延长办公室采样，在第 119 帧发出的查询中占用 776 / 1024 页，待更新的锁定卡片和降级数均为 0。试过的 576 页容量不足，未采用。

在双内存堆的 Linux Vulkan 测试机上，从工程目录运行 `python3 Tools/residency.py /tmp/da-entries --game /path/to/DeadAir/DeadAir/Binaries/Linux/DeadAir`。用新目录保存独立用户配置、原始日志和 30 张截图，去掉 `--game` 参数可以重新整理已有记录。定步截图只能核对画面和分配。4 GB 独显的帧时间、全程显存与熟练玩家通关时长仍需单独采集。

## UE 5.9 试玩版 06 · 接起第一通电话

电闸前，朝录音机方向看。两张图来自 Linux 成品的同一机位，Vulkan、1600×900、电影级画质。拍摄位置为 (2380, 2160, 92) 厘米，俯角 8°，偏航 48°。固定模拟步长用于复现构图。

| 05 版 | 06 版 |
|---|---|
| [![录音机被墙遮住](Review/level0-tape-05.png)](Review/level0-tape-05.png) | [![电闸前可以看见录音机和侧路](Review/level0-tape-06.png)](Review/level0-tape-06.png) |

- 原有 29 处扩宽保留。新增电闸西侧横道、录音桌北侧开口、双灯分机北侧走廊。入口电话到电闸从 12 格缩短到 8 格，每格 2.4 米，按四邻方向计算。录音机与电闸之间的两条路各 3 格。双灯分机到出口墙纸前有两条等长的 5 格路线。格数用于比较路线，不含家具避让。
- 线影的巡逻路线原本经过入口。05 版两次在出生点静置约 18 秒后进入被捕流程。06 版改为走访两部分机。按真实碰撞和寻路模拟 120 秒，巡逻至少走完一圈，离接听路线的四个采样点最近约 10.1 米。入口没有免伤，正常视听仍有效。录音机回拨时，线影走到距话机约 75 厘米处。
- 编辑器游戏在 30、60、144 Hz 下各测三条侧路，目标在 1.9 米处被发现，等 0.30 秒后按冲刺加速度横移。九次连续扫掠都通过了第一轮抓取。原地不动时，贴身被发现后分别在 0.933、0.933、0.910 秒被抓。这是模拟目标路径，未测真人反应时间。
- Linux 成品在入口静置 120 秒定步模拟、另开 Vulkan 正常计时静置 35 秒，两次均未被捕。独立图形进程用 W 和左 Shift 冲出入口，发生两次死亡重进，三次加载均生成了全部 32 格。三十关及前台分别从独立配置启动，通过无渲染检查。
- 两个本机编辑器进程在各自出站延迟 35–55 毫秒、丢包 1% 下完成蹲行、客机回拨、双铃同步、打开出口和房主存档随关卡切换。未覆盖异地网络。
- 本次沿用已烹制的材质。新的材质生成脚本会按扩宽后的墙线计算地毯与吊顶的积灰，旧包内的材质仍然保留原有痕迹。

## UE 5.9 试玩版 07 · 灯下换轨

Level 1 的北线可以空手通过。岔口起的 27 米要有人跟灯，前半段看得到篮底就能用手电，转弯后可以由另一名玩家接手。直轨保留拉闸抢修和手动制动。

| 岔口停住，黄灯两次闪动之间 | 同一机位，打开手电对准篮底 |
|---|---|
| [![待机的灯罩和地上的黄光](Review/level1-BayCalling.png)](Review/level1-BayCalling.png) | [![手电打亮篮底、砖柱和地面](Review/level1-BayBeam.png)](Review/level1-BayBeam.png) |

两张图来自 Linux 的 UE 5.9 编辑器游戏，Vulkan 离屏渲染，1600×900。指定机位分别为 `-DAStill=BayCalling` 和 `-DAStill=BayBeam`，固定在 (1950, 2690, 93) 厘米，抬头 11.6°，偏航 -90°。截图固定灯光状态，不参与过关验证。对照地面反光和左边的砖墙更容易辨认变化。灯管中间仍有一小段高光泛白。

- 保留原有[扫描灯具和仓储道具](Scans/Gantry/sources.json)。工作灯的灯罩材质和点光源共用一个强度系数，停住时在 0.62 到 1.76 之间双闪。人在灯下时为 1.16，手电照中为 1.55。地上的光圈既能给吊篮引路，也能遮护玩家。
- 灯下范围半径 2.9 米。手电最远 14 米，瞄准容差约 13°，两种方式都检查遮挡。玩家落后时先滑行减速，最多 0.48 秒。原地停顿达到 2.4 秒才会响一次。下一次需要再前进至少 5.2 米。巡仓人能在 22.8 米内听见，隔墙范围缩短到约 12.8 米。看见人后，链条声不会抢走追击目标。
- 在 4、12、20、30、60、90、120、144 Hz 的离线模拟中检查停驶、换手、断电、响链间隔、挂钩收缆和制动。挂上钩子后的 23 米，持续供电时用时介于 7.5 秒和 9.5 秒之间。模拟步长不代表实际帧率。
- 编辑器游戏实测巡仓人从 10.5 米外循声走到岔口，60 Hz 下 246 步，途中每步最多约 4.38 厘米。单人先验证手电关掉、对准、移开和隔墙照射四种情况。切换为步行后，从交接点到接钩处共做了 362 次角色碰撞扫掠。回程沿木托盘东侧绕行，保持在灯下直到卸货台。
- 用 `python3 Tests/staged.py --gantry` 可复测 Development 成品的五次 F 操作、灯具轨迹和 Level 35 进关。用 `python3 Tools/build.py --only BayCalling BayBeam` 可重拍两个机位。需要事先准备 UE 5.9 开发环境和工程资源。
- 从值班室按实际菜单流程新建困难存档，三十关按顺序核对同一存档、难度、进关补给和切换。机关测试会定位到交互点。另在 Linux 成品中使用独立用户目录，逐个启动主菜单和三十关，关闭绘图检查加载错误。黄厅另有 Vulkan 开画面的静置和冲刺重进检查。自动检查不能代替真人通关计时或 Windows 独显帧率测试。
- 同机双进程测试在两端各模拟 35～55 毫秒延迟和 1% 丢包。北线由队友照灯、房主进光圈，双方均确认吊篮靠站、卷闸升起。直轨另测房主拉闸、队友检修和对线刹车。两次都先经过黄厅回拨、队友死亡、观战、拾回手电和全队读档。可用 `python3 Tests/crew.py --gantry --lag` 和 `python3 Tests/crew.py --cutout --lag` 分别复测。
- Windows 版用 Wine 的无图形模式核对启动器、主菜单、黄厅、仓库、巡仓人加载、静置和冲刺重进。Linux 成品实测五次 F 操作后进入停车楼。测试时用开发命令把玩家定位到各台设备和灯下，未修改机关状态。

## UE 5.9 试玩版 08 · 压线放行

停车楼一楼，视线从车道边缘穿过感应带。柱子的红色拉盒在左边，收费机和两根闸杆在右边。下面三张是 UE 5.9 编辑器游戏模式的 Vulkan 截图，使用同一机位。拍摄时固定了机关进度，另用成品测试过闸。

| 无票按下收费机 | 警铃引车，闸杆仍落着 | 车停稳，蓝闸抬起 |
|---|---|---|
| [![黄灯照亮感应带](Review/level35-AxleWait.png)](Review/level35-AxleWait.png) | [![灯光打在墙上，后轮还没过线](Review/level35-AxlePass.png)](Review/level35-AxlePass.png) | [![拉盒转绿，蓝闸抬起](Review/level35-AxleGreen.png)](Review/level35-AxleGreen.png) |

车身沿用[车库原件](Scans/CarPark/sources.json)的贴图、轮毂和 UV。清漆粗糙度系数取 0.11～0.185，底漆的粗糙度系数取 0.32～0.406。倒车时车尾发光，墙上的光斑跟着方向改变。感应带沿用车库中的钢件、警示漆、螺栓和报警器灯罩，分四组实例。黄灯照在车辆行驶线上，收费机和[红色拉盒](Scans/CallPoint/sources.json)留在同一视野内。

### 成品与联机

- 黄厅的入口巡逻在模拟两分钟内离接听路线最近约 10.1 米。贴身撞见线影，停在原地从发现到被抓约 0.91～0.93 秒。三条侧路分别模拟延迟 0.30 秒才开始闪避，30、60、144 Hz 均通过。成品里用 A、D 配合冲刺，恢复碰撞后实际横移 2.96～3.23 米。
- 另从黄厅出生点跑到交叉口。两次都从第 3 帧按 W、第 4 帧按左 Shift、第 80 帧按 D。一直按着 D 会在这条路线被抓，读档重进。在第 84 帧放开 D 的那次，角色跑过线影，9 秒的观察期内没有被抓。两次都没有定位、移动怪物或改血量。时间按每秒 30 个模拟步计算，这个按法只用来复测这一条路线。
- 停车楼测试覆盖 60 种供电与换闸组合、20 次冲撞与拉铃，以及单轴回退、同帧跨过两根车轴、车辆返程预警结束的瞬间。成品中，首次步行停在距闸杆约 44 厘米处。无票按收费机再拉铃后，第二次从同一起点穿过闸口，按 F 进入发电站。两次之间只在设备旁定位，每次都恢复地面行走，再操作或过闸。
- 本机双进程，各自模拟 35～55 毫秒延迟和 1% 丢包。接错线后由二楼客机拉铃，两端都收到一楼警铃、车辆压线和蓝闸放行。另一次持票通行后在发电站测试了手电支援、核对线路、吊车到位和送电。测试角色操作完吊车后移入已有掩体，猎犬保持正常追踪。
- Linux 成品的独立用户目录分别启动了前厅和全部三十关。编辑器从前厅新建困难存档，核对三十关的到达存档、拾取和切换。自动化会定位到设备旁，没有统计真人通关时间。
- Windows 成品在隔离的 Wine 环境中以无画面模式启动，验证了前厅、黄厅入口静置、三条侧路、冲刺被抓后重进、仓库、停车楼关闸和放行、进入发电站。Windows 真机画面与外网联机仍需实测。
- 复测可以用 `python3 Tests/staged.py --hall-lanes --parking`、`python3 Tests/crew.py --parking --lag` 和 `python3 Tests/crew.py --switchroom --lag`。重拍用 `python3 Tools/build.py --only AxleWait AxlePass AxleGreen`。均需准备好对应的 UE 开发环境和成品。

### 停车楼同机位性能

Linux 成品，AMD Radeon Graphics 核显，RADV Renoir，Vulkan，1600×900，100% 渲染比例，电影级画质。两次从一楼同一点看向收费机旁的车道。08 版的感应带处于待机状态。坐标 (590, 885, 97.23) 厘米，俯角 9°，偏航 -16°。用正常时钟取首个完整的 30 秒区间，保留读入时的慢帧。[完整帧时间记录](Review/level35-08-timings.csv)

| 版本 | 帧数 | FPS | 1% 低帧 | 帧时间 P95 ms | GPU P95 ms | Vulkan 堆 0 / 堆 1 MiB | Lumen 物理页 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 07 | 100 | 3.30 | 0.76 | 350.22 | 324.14 | 109 / 2699.38 | 158 |
| 08 | 104 | 3.44 | 1.17 | 332.56 | 326.29 | 109 / 2700.38 | 159 |

内存和表面缓存另开进程按固定步长测量。两版均未发生表面缓存分辨率降级。核显使用共享内存，堆分配量不等于独显显存占用。测量时后台还有构建任务，两版只各采样一次。不能据此判定帧率提升，也没有验证 Windows 4 GB 独显的稳定性。

## UE 5.9 试玩版 09 · 发电站排汽

| 红阀没开 | 踩住后排汽 | 机械锁扣合 |
|---|---|---|
| ![管线接到踏板](Review/level3-VentCold.png) | ![格栅旁喷出白汽](Review/level3-VentOpen.png) | ![边灯转绿](Review/level3-VentLatch.png) |

[站在格栅上看向猎犬](Review/level3-OnTread.png) · [卷闸抬起后的车库](Review/level3-VentRoad.png)

上方是 UE 5.9 编辑器的 Vulkan 实拍，固定了观察位置和机关状态。发电站沿用 Poly Haven 的 [金属格栅](https://polyhaven.com/a/modular_airduct_rectangular_01) 和 [工业管件](https://polyhaven.com/a/modular_industrial_pipes_01)，许可和原文件见[素材记录](Scans/Switchroom/sources.json)。踏板、灯座、止回阀和门帘用现有部件装配。下压时只有格栅下沉约 3 厘米，脚下的碰撞面保持平整。

### 实际操作和合作

- 踩住格栅，白汽从朝向机器的一侧升起。猎犬到玩家胸口和头部的视线要分别穿过足够厚的汽团，才能同时被挡住。近身、从上方看或隔着一缕薄汽，猎犬仍能看见人。脚步声和上次目击位置继续起作用。
- 单人检查先让天车开走，再试排风、开红阀和提前合总闸。成品在设备之间定位，操作前恢复步行。两段连续按 W 的路程分别检查走上格栅、停稳到锁定，以及穿过抬起的卷闸。最后按 F 上车，核对 Level 69 载入。共用配置与单独存档不混用。
- 同机双进程，两端各模拟 35 至 55 毫秒延迟和 1% 丢包。客机站上格栅，房主开阀。两端核对压力、锁扣、总闸送电。另跑了上桥对相、手电保护同伴、天车引走猎犬。没有测跨机语音和公网联机。
- Linux 原生 Vulkan 成品在首帧有过一次灯光管线预缓存断言。堆栈指向多盏局部光同时申请绘制状态。现在只在新地图前 8 帧顺序提交渲染通道，再恢复之前的并行设置。复测用五个全新进程在黄厅起跑，另跑真实死亡重进。Windows 通过 Wine 的无图形模式检查玩法，未覆盖 D3D12。

### 发电站入口同机位

Linux 原生成品，AMD Radeon Graphics 核显，RADV RENOIR，1600 × 900，100% 渲染比例，电影级预设。角色坐标约为 (214, 1690, 92.15) 厘米，俯仰 −3°，偏航 4°。两版在入口看向机器，各取首个完整的 30 秒区间，包含加载慢帧。[完整帧时间](Review/level3-09-timings.csv)

| 版本 | 帧数 | FPS | 1% 低帧 | 帧时间 P95 ms | GPU P95 ms | Vulkan 堆 0 / 堆 1 MiB | 第 23 / 49 帧 Lumen 页数 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 08 | 112 | 3.72 | 1.11 | 287.92 | 276.27 | 108 / 2705.38 | 63 / 63 |
| 09 | 112 | 3.71 | 1.24 | 284.67 | 271.52 | 108 / 2708.38 | 64 / 64 |

显存分配与表面缓存另开固定步长进程测量。两版均未出现表面缓存分辨率降级。这组数据只涵盖入口，无法据此推算浓汽遮挡时的帧率。核显使用共享内存，两个堆的分配量不能当作独显显存用量。4 GB 独显在 Windows 上的满画质帧率、每关熟练通关用时仍需实测。
