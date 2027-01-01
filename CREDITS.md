# 《失频》制作与素材授权

十个 Level 的出处、作者、译者与中英文论坛链接见[层级考据](docs/层级考据.md)。层级设定的改编文字和场景设计沿用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 许可。四种实体的设定来自后室维基，署名和改编范围见[追逐更新](docs/追逐更新.md)，相关改编沿用 CC BY-SA 3.0。2.4 的六种录像异常为原创。十关空间布局、市话局故事、模型动作、电话台词与谜题为本作设计。场景和追踪者在运行时由 Three.js 绘制。主菜单背景与陶瓷面具颜色贴图使用内置 imagegen 生成，见[图像资产与完整提示词](docs/cover.md)。

Level 37 入口的双鲤马赛克（`public/tex/carp.png`）使用 OpenAI ImageGen 为本作生成。双鲤、水波、荷叶与日轮构成的图案用于墙面瓷片，釉质、接缝、老化、反光和投影由游戏实时计算。

快照室的十二张底片由本项目的脚本 `scripts/contact-roll.mjs` 在 Level 0 的四个机位分别渲染，使用游戏内的环境、灯光和线影模型。

## 音乐

- [Long Note Two](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100420) — Kevin MacLeod (incompetech.com)，ISRC USUAN1100420。
- [The Hive](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1100711) — Kevin MacLeod (incompetech.com)，ISRC USUAN1100711。

Both tracks are licensed under the [Creative Commons Attribution 4.0 International License](https://creativecommons.org/licenses/by/4.0/). MP3 files renamed for distribution. Volume and looping are controlled in game. For the separate in-engine preview, both tracks were excerpted, faded and mixed with dialogue and effects.

## 2.4 操作与桌面版

通用操作、体力和物品使用参考[玩家整理的 Escape the Backrooms 资料](https://escapethebackroomswiki.wiki/zh-hans/#entities)。游戏的追逐逻辑、动作、速写和仪器谜面由本项目实现。2.18 使用下列外部音轨，Web Audio 负责播放、声像、滤波与混音。

Windows 桌面版采用 [Electron 44.9.0](https://github.com/electron/electron/releases/tag/v44.9.0)，Electron 与 Chromium 许可文件随运行时分发。启动器用 [NSIS](https://nsis.sourceforge.io/) 构建。

## 环境、脚步和人声

- rubberduck 的 [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。选用 17 段原始 Ogg，包括 bell_01、door_01、door_close_02、door_open、glass_01、gong_01、machine_02、metal_03、metal_07、noise_01、paper_01、slam_03、splash_01、switch_01、weird_01、weird_03、wooden_02。
- © 2025 Kenney，[Starter Kit FPS](https://github.com/KenneyNL/Starter-Kit-FPS/tree/main/sounds) 的 walking、land、weapon_change 三段声音，附 [MIT 许可](public/audio/KENNEY-LICENSE.txt)。
- 六段电话和十段值班录音为原创中文台词，使用 [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) 和 [ONNX 版本](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) 离线合成，逐句安排语速、音量、停顿和频带，播放时混入外部采样。模型页标注 Apache 2.0。生成过程见 [scripts/radio.py](scripts/radio.py)。发行包仅使用已生成的 Ogg，不需要安装语音合成器。

## 引擎与网络

- [Three.js r180](https://threejs.org/)，含 RoundedBoxGeometry、GLTFLoader 和 BufferGeometryUtils，调整 ES 模块导入路径及 GLB 内嵌贴图解码，附 [MIT 许可](public/vendor/THREE-LICENSE.txt)。
- [ws](https://github.com/websockets/ws) 8.23.4，使用 [MIT 许可](https://github.com/websockets/ws/blob/8.23.4/LICENSE)。
- 发行包内的 [Node.js v22.22.1](https://nodejs.org/dist/v22.22.1/) 使用官方 x64 版本，其许可和第三方声明随运行时提供于 `runtime/LICENSE`。

## 现场照片和对白复现

交班单、墙面标签、戏院海报与仪器界面由本作绘制。八十张现场照片在游戏场景内拍摄，生成程序为 [scripts/prints.mjs](scripts/prints.mjs)。[scripts/showreel.mjs](scripts/showreel.mjs) 通过游戏渲染器拍摄预览片，[scripts/mix.mjs](scripts/mix.mjs) 在本地用 FFmpeg 合成声音和画面。预览片中改编的层级美术沿用 CC BY-SA 3.0，原配乐授权见上文。

制作语音时使用 Python 3.11、misaki[zh] 0.9.4、onnxruntime 1.32.0、scipy 1.17.1、numpy 2.4.6、soundfile 0.14.0。将 ONNX 仓库的 `onnx/model.onnx`、`tokenizer.json`、`voices/zm_yunxi.bin`、`voices/zf_xiaobei.bin`、`voices/zf_xiaoxiao.bin` 平铺在 `.work/studio-voice` 下，按生成脚本开头的步骤运行。旧版 `voices.py` 仅保留为备用工具，2.0 安装包内的十六段对白均由 `radio.py` 生成。安装包不含模型权重、Python 或 FFmpeg。

## 场景与角色材质

以下 28 套 [Poly Haven](https://polyhaven.com/license) 材质按 CC0 提供。使用 1K 颜色、OpenGL 法线、环境遮蔽与粗糙度和金属度贴图，运行时调整缩放、混色、法线和光照。下载列表见 [scripts/materials.mjs](scripts/materials.mjs)。极高画质另有 26 套同源 2K 贴图，每套含颜色、OpenGL 法线、ARM 和高度。使用下载脚本的 `--ultra` 参数可从原站校验并获取，发行版已内置。

| 素材原页 | 作者 |
| --- | --- |
| [Blue Floor Tiles 01](https://polyhaven.com/a/blue_floor_tiles_01) | Rob Tuytel |
| [Brown Brick 02](https://polyhaven.com/a/brown_brick_02) | Rob Tuytel |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel |
| [Ceiling Interior](https://polyhaven.com/a/ceiling_interior) | Dimitrios Savva |
| [Concrete](https://polyhaven.com/a/concrete) | Rob Tuytel |
| [Concrete Floor Worn 02](https://polyhaven.com/a/concrete_floor_worn_02) | Dimitrios Savva |
| [Dark Wood](https://polyhaven.com/a/dark_wood) | Dario Barresi、Dimitrios Savva、Rico Cilliers |
| [Decrepit Wallpaper](https://polyhaven.com/a/decrepit_wallpaper) | Rob Tuytel |
| [Denim Fabric 05](https://polyhaven.com/a/denim_fabric_05) | colormass、Rico Cilliers |
| [Diagonal Parquet](https://polyhaven.com/a/diagonal_parquet) | Jenelle van Heerden、Sergej Majboroda |
| [Dirty Carpet](https://polyhaven.com/a/dirty_carpet) | Rohit Seervi |
| [Dirty Tiles](https://polyhaven.com/a/dirty_tiles) | Matterfield、Jenelle van Heerden |
| [Floor Tiles 08](https://polyhaven.com/a/floor_tiles_08) | Rob Tuytel |
| [Floor Tiles 09](https://polyhaven.com/a/floor_tiles_09) | Rob Tuytel |
| [Grey Plaster](https://polyhaven.com/a/grey_plaster) | Rob Tuytel |
| [Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02) | Rob Tuytel |
| [Leather White](https://polyhaven.com/a/leather_white) | Rob Tuytel |
| [Metal Grate Rusty](https://polyhaven.com/a/metal_grate_rusty) | Dimitrios Savva（摄影）、Rob Tuytel（处理） |
| [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) | Rob Tuytel |
| [Old Linoleum Flooring 01](https://polyhaven.com/a/old_linoleum_flooring_01) | Charlotte Baglioni |
| [Old Wooden Floor 02](https://polyhaven.com/a/old_wooden_floor_02) | Charlotte Baglioni、Jenelle van Heerden |
| [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | Amal Kumar |
| [Painted Worn Brick](https://polyhaven.com/a/painted_worn_brick) | Dimitrios Savva |
| [Peeling Painted Wall](https://polyhaven.com/a/peeling_painted_wall) | Dimitrios Savva |
| [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) | Dimitrios Savva、Rico Cilliers |
| [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04) | Amal Kumar |
| [Rusty Metal Sheet](https://polyhaven.com/a/rusty_metal_sheet) | Amal Kumar |
| [Wood Table 001](https://polyhaven.com/a/wood_table_001) | Dimitrios Savva、Rico Cilliers |

## 陈设模型

下列 31 个模型来自 Poly Haven，许可为 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)。[scripts/objects.mjs](scripts/objects.mjs) 将原模型和 1K 图像封装为本地 GLB。场景根据距离和遮挡实例化这些陈设。

| 素材原页 | 作者 |
| --- | --- |
| [Barrel 03](https://polyhaven.com/a/barrel_03) | Serhii Khromov |
| [Cardboard Box 01](https://polyhaven.com/a/cardboard_box_01) | Rahul Chaudhary |
| [Cassette Player](https://polyhaven.com/a/cassette_player) | Oday Abuzaeed |
| [Chinese Armchair](https://polyhaven.com/a/chinese_armchair) | Kirill Sannikov |
| [Chinese Chandelier](https://polyhaven.com/a/chinese_chandelier) | Kirill Sannikov |
| [Chinese Sofa](https://polyhaven.com/a/chinese_sofa) | Kirill Sannikov |
| [Drawer Cabinet](https://polyhaven.com/a/drawer_cabinet) | Ulan Cabanilla |
| [Industrial Caged Sconce](https://polyhaven.com/a/industrial_caged_sconce) | Ulan Cabanilla |
| [Industrial Microscope](https://polyhaven.com/a/industrial_microscope) | Lukas Walzer |
| [Industrial Storage Cart](https://polyhaven.com/a/industrial_storage_cart) | Jule Bielitz |
| [Industrial Wall Sconce](https://polyhaven.com/a/industrial_wall_sconce) | Ulan Cabanilla |
| [Lantern Chandelier 01](https://polyhaven.com/a/lantern_chandelier_01) | Kirill Sannikov |
| [Medical Box](https://polyhaven.com/a/medical_box) | Ulan Cabanilla |
| [Metal Office Desk](https://polyhaven.com/a/metal_office_desk) | Ulan Cabanilla |
| [Metal Toolbox](https://polyhaven.com/a/metal_toolbox) | Mateusz Sadek |
| [Old Gas Mask](https://polyhaven.com/a/old_gas_mask) | Michał Wiśniewski |
| [Old Military Compressor](https://polyhaven.com/a/old_military_compressor) | Brian Speight |
| [Portable Generator](https://polyhaven.com/a/portable_generator) | James Ray Cock |
| [Power Box 01](https://polyhaven.com/a/power_box_01) | Rico Cilliers、Yann Kervran |
| [Security Camera 01](https://polyhaven.com/a/security_camera_01) | Alexander Otterbeck、Yann Kervran |
| [Old Tyre](https://polyhaven.com/a/old_tyre) | MP |
| [Rusted Wheel Rim 01](https://polyhaven.com/a/rusted_wheel_rim_01) | John Hutcheson |
| [Tool Cart](https://polyhaven.com/a/tool_cart) | Savva Zakharov |
| [Utility Box 01](https://polyhaven.com/a/utility_box_01) | James Ray Cock |
| [Vintage Flashlight](https://polyhaven.com/a/vintage_flashlight) | Omar M. El-Safy |
| [Vintage Grandfather Clock 01](https://polyhaven.com/a/vintage_grandfather_clock_01) | Yann Kervran、James Ray Cock |
| [Vintage Radio Transceiver](https://polyhaven.com/a/vintage_radio_transceiver) | Mateusz Sadek |
| [Vintage Suitcase](https://polyhaven.com/a/vintage_suitcase) | Maximilian Schuster |
| [Vintage Telephone Wall Clock](https://polyhaven.com/a/vintage_telephone_wall_clock) | Adrian C |
| [Vintage Video Camera](https://polyhaven.com/a/vintage_video_camera) | James Ray Cock、Jenelle van Heerden |
| [Wheelchair 01](https://polyhaven.com/a/wheelchair_01) | Garreth Dean |
| [Wooden Bookshelf Worn](https://polyhaven.com/a/wooden_bookshelf_worn) | Ulan Cabanilla |
| [Worn Metal Rack](https://polyhaven.com/a/worn_metal_rack) | Luca B |


## 2.7 原创内容

2.7 版曲目和程序合成音效已在 2.18 移除。菜单与片尾沿用 Kevin MacLeod 的音乐。

四张设备底图使用 OpenAI 图像生成工具创作，包括旧档案、泵箱、显像管和虚构的胸片。图中没有真实患者资料。可交互的刻度、指针、线圈、字迹及反光由游戏绘制。

## 2.8 长途查线台

旧电话听筒与黄铜面板的底图由 OpenAI 图像生成工具创作。接线、插孔和按键由游戏绘制。五路录音使用本项目已收录并列明授权的水声、机器、纸张、脚步和门声剪辑。

## 2.8 营业厅与背包

手电筒、杏仁水、能量棒、发条鸟、诱光棒和脑部教具由 OpenAI 图像生成工具创作。背包污渍沿用已列出的混凝土纹理。黄厅用 Carpet016 做底毯，并叠加上表的 Dirty Carpet 磨损细节，旅馆使用下列 Carpet015。追击声和实体落地声使用下表中的授权采样。

## 2.10 房间与灯光

手持和地上的巡检灯使用上表中的 Vintage Flashlight，作者为 Omar M. El-Safy，授权为 CC0。门、窗、扶手、房间布局、手套、投影和回声着色均在本项目内制作。采光和反射设计参考了 [Afterlight 开发记录](https://developers.openai.com/zh-Hans/blog/building-afterlight-with-astra)，交付文件不含参考项目的截图、模型、关卡或代码。对照页全部使用本游戏的实机画面。

Level 37 窗外树冠使用 Sergej Majboroda 的 [Autumn Park](https://polyhaven.com/a/autumn_park)，来自 Poly Haven，按 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。发行包使用原始色调映射全景 JPEG，在玻璃着色器中进行投影。

## 2.11 静态光照

建筑和家具遮挡数据来自本项目关卡。离线计算使用 [Intel Embree 4.4.0](https://github.com/RenderKit/embree/tree/v4.4.0)（Apache-2.0）和 [libjpeg-turbo 2.1.5](https://github.com/libjpeg-turbo/libjpeg-turbo/tree/2.1.5)。它们只参与制作，游戏运行时读取本项目计算得到的贴图。技术参考为 [Afterlight 开发记录](https://developers.openai.com/zh-Hans/blog/building-afterlight-with-astra)。

## 2.12 近景与墙体

以下扫描素材来自 Poly Haven，按 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。手套、工具握姿、门锁和局部光照着色由本项目制作。

- Omar M. El-Safy 的 [Vintage Flashlight](https://polyhaven.com/a/vintage_flashlight)，手持手电使用 4K 颜色、OpenGL 法线与 ARM 贴图。
- Amal Kumar 的 [Blue Plaster Weathered](https://polyhaven.com/a/blue_plaster_weathered) 与 [Damaged Plaster](https://polyhaven.com/a/damaged_plaster)，用于墙面漆层与抹灰损伤。
- [Cracked Concrete Wall](https://polyhaven.com/a/cracked_concrete_wall) 由 Dimitrios Savva 拍摄与处理，Rico Cilliers 指导，用于墙体开裂。
- Charlotte Baglioni 的 [Cracked Concrete 02](https://polyhaven.com/a/cracked_concrete_02)，用于地坪裂隙与潮痕分布。

## 2.18 关卡配乐和音效

下表列出 OpenGameArt 原始发布页。许可为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 或 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。菜单、片尾、Kenney 操作声及拟真对白见前文。[逐文件记录](public/audio/sources.txt)包含下载地址、原文件或整包 SHA-256、包内路径及成品 SHA-256。配乐为全曲转码和电平调整，部分音效裁切、转单声道或重采样，游戏按距离和场景混音、变速、滤波、延迟或倒放。

| 用途或采样名 | 原作 | 发布者 | 许可 |
| --- | --- | --- | --- |
| Level 0 | [Hazy Darkness](https://opengameart.org/content/hazy-darkness-looping) | Eric Matyas | CC-BY 3.0 |
| Level 3 | [Factory Ambiance](https://opengameart.org/content/factory-ambiance) | yd | CC0 |
| Level 37 | [Ancient Caverns](https://opengameart.org/content/ancient-caverns-horror-ambient-loop) | congusbongus | CC0 |
| Level 35 | [Dark Factory](https://opengameart.org/content/dark-factory) | Bart | CC-BY 3.0 |
| Level 109 | [A Lurking Evil](https://opengameart.org/content/a-lurking-evil-horror-ambience) | congusbongus | CC0 |
| Level 115 | [Echoes of the Past](https://opengameart.org/content/echoes-of-the-past) | isaiah658 | CC0 |
| Level 2 | [Dark Cavern Ambient](https://opengameart.org/content/dark-cavern-ambient) | paul-wortmann | CC0 |
| Level 5 | [Creepy Ambient Loop](https://opengameart.org/content/creepy-ambient-loop) | epb9000 | CC0 |
| Level 74 | [Horror Loop](https://opengameart.org/content/horror-loop) | tinyworlds | CC0 |
| Level 6 | [Abandoned Passages](https://opengameart.org/content/abandoned-passages-horror-ambience-loop) | congusbongus | CC0 |
| cry0, cry2, cry8, splash, whine, ghost | [80 cc0 creature sfx](https://opengameart.org/content/80-cc0-creature-sfx) | rubberduck | CC0 |
| cry1 | [dog barking mono](https://opengameart.org/content/dog-barking-mono) | haeldb | CC0 |
| cry3 | [car engine start up 02](https://opengameart.org/content/car-engine-start-up-02) | looneybits | CC0 |
| cry4 | [cc0 deep monster roar](https://opengameart.org/content/cc0-deep-monster-roar) | trazzz123 | CC0 |
| cry5, cry9, growl0, growl4, stomp, slime | [80 cc0 creture sfx 2](https://opengameart.org/content/80-cc0-creture-sfx-2) | rubberduck | CC0 |
| cry6 | [sinister laugh](https://opengameart.org/content/sinister-laugh) | weaponguy | CC0 |
| cry7 | [insect or alien scream short](https://opengameart.org/content/insect-or-alien-scream-short) | qubodup | CC0 |
| growl1 | [dog growl](https://opengameart.org/content/dog-growl) | bonebrah | CC0 |
| growl6 | [evil laughter](https://opengameart.org/content/evil-laughter) | qubodup | CC0 |
| growl9 | [ghost breath](https://opengameart.org/content/ghost-breath) | qubodup | CC0 |
| snort | [dog grunt](https://opengameart.org/content/dog-grunt) | qubodup | CC0 |
| beat | [heartbeat single sound](https://opengameart.org/content/heartbeat-single-sound) | qubodup | CC0 |
| breath | [breathing tired](https://opengameart.org/content/breathing-tired) | mikeask | CC0 |
| wing | [insect sounds](https://opengameart.org/content/insect-sounds) | fvcalderan | CC0 |
| hiss | [frequency static sound effects](https://opengameart.org/content/frequency-static-sound-effects) | bretbernhoft | CC0 |
| air | [wind loop](https://opengameart.org/content/wind-loop) | antumdeluge | CC-BY 3.0 |
| surf | [beach ocean waves](https://opengameart.org/content/beach-ocean-waves) | qubodup | CC0 |
| engine, hum, grit | [12 ambient machine sounds](https://opengameart.org/content/12-ambient-machine-sounds) | Bart | CC-BY 3.0 |
| page, switch, chime, swish, smack, bell_01, door_01, door_close_02, door_open, glass_01, gong_01, machine_02, metal_03, metal_07, noise_01, paper_01, slam_03, splash_01, switch_01, weird_01, weird_03, wooden_02 | [100 cc0 sfx](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| clank | [metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) | thimras | CC0 |
| skid | [car tire squeal skid loop](https://opengameart.org/content/car-tire-squeal-skid-loop) | qubodup | CC-BY 3.0 |
| claps | [applause in a large hall or church](https://opengameart.org/content/applause-in-a-large-hall-or-church) | expl0it3r | CC0 |
| record | [emotional piano loop](https://opengameart.org/content/emotional-piano-loop) | extenz | CC0 |
| shock | [horror sfx](https://opengameart.org/content/horror-sfx) | tinyworlds | CC0 |
| dog, boots, wood, tile, water, mech, bones | [footsteps on different surfaces](https://opengameart.org/content/footsteps-on-different-surfaces) | congusbongus | CC-BY 3.0 |

### 原作者和二次整理署名

- "Hazy Darkness" by Eric Matyas — [www.soundimage.org](https://www.soundimage.org/).
- Dark Factory by Bart, [OpenGameArt.org](https://opengameart.org/content/dark-factory).
- Wind Loop — Created by Jonathan Shaw (InspectorJ), [original sound](https://freesound.org/people/InspectorJ/sounds/376415/), loop by AntumDeluge.
- Car Tire Squeal Skid Loop — [audible-edge](https://freesound.org/people/audible-edge/sounds/71739/), loop by qubodup.
- Footsteps on different surfaces — congusbongus. Boots, wood, tile and water include [footstep-concrete](https://freesound.org/people/swuing/sounds/38873/) or [footstep-wood](https://freesound.org/people/swuing/sounds/38876/) by swuing. [Wolf run](https://freesound.org/people/sabotovat/sounds/414350/) by sabotovat, [Squeaky footstep](https://freesound.org/people/ceberation/sounds/235524/) by ceberation, [Water Footsteps](https://freesound.org/people/EminYILDIRIM/sounds/608663/) by EminYILDIRIM, [Robotic mechanic step sounds](https://archive.org/details/Berklee44Barkovich) by Lee Barkovich (CC BY 3.0), [bone shell](https://freesound.org/people/blukotek/sounds/249319/) by blukotek (CC0).
- 12 Ambient Machine Sounds — A collection of sounds that have been selected, organized and prepared for OLPC by Dr. Richard Boulanger (a.k.a. Dr.B.). From 1999 - 2007, these samples were recorded in The Berklee Studios and on location in and around Boston under the supervision of Associate Professor Michael Brigida by over 250 Music Synthesis majors taking his Advanced Sampling Class at The Berklee College of Music. Editing and trimming these original, long, and often meandering recordings into usable individual samples was done by Music Synthesis students - Diane Douglas and Colman O'Reilly.

## 2.19 追逐、协作与对白

六通电话与十段值班录音沿用上文的 Kokoro 合成声线。部分句间的短促换气取自 mikeask 的 [Breathing Tired](https://opengameart.org/content/breathing-tired)，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，剪取约 0.16–0.49、1.31–1.60、2.47–2.77 秒片段，做频带、时长与音量调整。敲击机壳沿用上表 rubberduck 的 metal_03 和 thimras 的 clank。未新增合成音效或配乐。

## 2.20　外部角色模型

下表作品来自 Sketchfab，经 [Objaverse 1.0 存档](https://huggingface.co/datasets/allenai/objaverse) 取得，逐件依据原作者的 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可使用。作者未为本游戏背书。[模型清单](public/cast/credits.txt) 逐件列明作品页、存档地址、原文件与打包文件的 SHA-256 及材质转换情况。

| 用途 | 原作品 | 原作者 | 源网格三角面 |
| --- | --- | --- | ---: |
| Level 0 线影 | [Scary Creature](https://sketchfab.com/3d-models/b996bf84da3d49edb52202cb4fab457c) | Shedmon | 7,032 |
| Level 3 猎犬 | [Grimhound Rig](https://sketchfab.com/3d-models/417f6ff2d90043a7ab061d560801be93) | DM-913 | 22,136 |
| Level 37 水下追兵 | [Crawling mutated human](https://sketchfab.com/3d-models/ce296f92e4fc4fefb48014aeb6363a97) | Elisey | 5,344 |
| Level 35 失控车辆 | [Abandoned Car](https://sketchfab.com/3d-models/c25ccc5a116342218d02dd57607e3f71) | Leandro Andrade | 6,568 |
| Level 109 长臂肢团 | [Lesser Cyclops Variant Rig](https://sketchfab.com/3d-models/40d31731af1b46b59addd81ed5750db0) | DM-913 | 18,164 |
| Level 115 焦纸 | [Zombie: The Burnt](https://sketchfab.com/3d-models/263514e15f3c4ef792796399876ca8a8) | CatBYTE Studio | 33,920 |
| Level 2 笑魇 | [Smiler Backrooms Entity 3 Rigged](https://sketchfab.com/3d-models/7986a34f78284cd1bab0be8a65a28f04) | Tzapfron | 8,728 |
| Level 5 死亡飞蛾 | [Moth Creature](https://sketchfab.com/3d-models/295df2b020dd4157bd84b67a8a142179) | Jake.Hatt | 76,775 |
| Level 74 演员 | [Ghost Girl Animated](https://sketchfab.com/3d-models/1091b3ee172f4951aaeafa2581f9de1d) | Shaban Hafizsalim | 128,026 |
| Level 74 面具 | [White Mask](https://sketchfab.com/3d-models/c0d85900a7be438c8d2400bb71649d31) | Shedmon | 3,430 |
| Level 6 回声 | [ZOMBIE. Animation test for the game](https://sketchfab.com/3d-models/093d4624339c43afb277a2abab9b4735) | stasbelyk13 | 36,362 |
| Level 1 守库人 | [Monster](https://sketchfab.com/3d-models/4cb82518b83e4176a4b131273b6294c5) | DJMaesen | 5,802 |
| Level 4 钝人 | [Ghoul](https://sketchfab.com/3d-models/f37f43b23fd541df8a2926571acfce70) | DJMaesen | 7,012 |
| 值班员与观众 | [antiradiation suit - ozk](https://sketchfab.com/3d-models/2e815542505d48d8be91e9f7dbebfd0a) | sanyaork | 20,813 |
| 第一人称手臂 | [fps arms](https://sketchfab.com/3d-models/08ec4403a47645d8ad80633abf13d39d) | DJMaesen | 7,028 |

改动包括坐标、比例、颜色、粗糙度和环境反射校准，部分材质从高光工作流转换到金属度工作流。保留原网格，对骨骼动作重新编排。爬行角色使用原动画的旋转轨。舞台角色组合面具和演员两份资产，防护服用于第一人称、第三人称、监控及实例化观众，手臂使用单侧裁切。UE 版联机队员沿用 sanyaork 的防护服，保留原模型和贴图，重新计算肩、肘、膝、手套和靴子的姿态。手持巡检灯沿用 Poly Haven 的 vintage_flashlight，亮灯时单独调整玻璃材质。三角面为文件中各 primitive 的索引计数除以三，不代表每帧实际提交量。

### 支线音乐和实体声音

- Level 1 使用 Juhani Junkala / SubspaceAudio 的 [Post Apocalyptic Wastelands](https://opengameart.org/content/horror-atmosphere)。
- Level 4 使用 lisboa 的 [Overture](https://opengameart.org/content/horror-music)。
- 新增发现声与追击声取自 rubberduck 的 [80 CC0 Creature SFX 2](https://opengameart.org/content/80-cc0-creture-sfx-2)，分别选用 roar_06、weird_09、monster_14。

以上音频按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 使用。转码、音量调整、采样截取和校验值详见[支线音源清单](public/audio/bonus-sources.txt)。层级设定的署名及许可见[夜班录像](docs/夜班录像.md)。

## 2.22 建筑表面与设备

[ambientCG / Lennart Demes](https://docs.ambientcg.com/license/) 按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供以下 2K 和 4K 素材。分发使用原包的 JPEG 文件，游戏中根据基材调整颜色、反射、磨损与法线强度。原始链接和文件校验值见 [sources.json](public/tex/trim/sources.json)。

- [OfficeCeiling001](https://ambientcg.com/a/OfficeCeiling001) 为 4K 矿棉吊顶，应用于黄厅、办公室和急诊，龙骨与灯框按现场净宽另行安装。
- [Carpet016](https://ambientcg.com/a/Carpet016) 为摄影测量的 1.7 米米色羊毛地毯，用于 Level 0。
- [Carpet015](https://ambientcg.com/a/Carpet015) 为摄影测量采集的红色地毯，用于 Level 5 客房及过道。
- [Plastic018B](https://ambientcg.com/a/Plastic018B) 为带划痕的塑料材质，用于电话、电气设备的按键和外壳。
- [Metal032](https://ambientcg.com/a/Metal032) 为细磨金属，用于门锁、手柄、仪表旋钮和检修桥护栏。
- Level 1 检修桥的跨度与梯段按本关尺寸搭建，踏板使用上表的 Metal Grate Rusty，五金、工具箱和配电箱沿用授权素材。

### 压花墙纸

ShareTextures 的 M.Tolga Arslan 按 CC0 提供 [Wallpaper 6](https://www.sharetextures.com/textures/wall/wallpaper-6) 和 [Wallpaper 10](https://www.sharetextures.com/textures/wall/wallpaper-10)。分别用于黄厅与旅馆。保留原 2K 漫反射、镜面反射、法线和位移 JPEG，运行时分离花纹和底纸，按灯光与受潮程度着色。素材清单和下载地址见 [sources.json](public/tex/trim/sources.json)。

## Level 9 · 郊区

层级设定取自 u/Bart0nius 原作、Stretchsterz 重写的 [Level 9](https://backrooms-wiki.wikidot.com/level-9) 和 xuziqi 的[中文译文](https://backrooms-wiki-cn.wikidot.com/level-9)，按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 改编。采用午夜住宅区、无标线湿路、重复住宅、断电室内、浓雾与猎犬的设定。苗圃路网、双屋辨灯、携带电台和母带发报是本作的玩法。未使用条目配图。

配乐 [Last House on the Left](https://opengameart.org/content/last-house-on-the-left) 由 Tsorthan Grove 创作，CC0。完整曲目转码为离线 MP3，校验值见 `public/audio/bonus-sources.txt`。

下列素材由 [Poly Haven](https://polyhaven.com/license) 按 CC0 许可提供。模型嵌入贴图后打包为 GLB，小树另外使用 gltfpack 生成近、远两份网格。路面、草地、混凝土、瓦和灰泥使用 2K 原图。夜空与云层使用两份独立的 2K HDR 全景。HDRLoader 来自 Three.js，沿用 MIT 许可。

- [chinese_cabinet](https://polyhaven.com/a/chinese_cabinet) — Kirill Sannikov
- [chinese_console_table](https://polyhaven.com/a/chinese_console_table) — Kirill Sannikov
- [chinese_tea_table](https://polyhaven.com/a/chinese_tea_table) — Kirill Sannikov
- [desk_lamp_arm_01](https://polyhaven.com/a/desk_lamp_arm_01) — Yann Kervran、Kuutti Siitonen
- [dry_branches_medium_01](https://polyhaven.com/a/dry_branches_medium_01) — Rico Cilliers
- [fire_hydrant](https://polyhaven.com/a/fire_hydrant) — Gonçalo Felício
- [garden_hose_wall_mounted_01](https://polyhaven.com/a/garden_hose_wall_mounted_01) — Kuutti Siitonen
- [grass_medium_01](https://polyhaven.com/a/grass_medium_01) — Rob Tuytel、Rico Cilliers
- [hanging_picture_frame_01](https://polyhaven.com/a/hanging_picture_frame_01) — James Ray Cock
- [tree_small_02](https://polyhaven.com/a/tree_small_02) — Rico Cilliers
- [metal_trash_can](https://polyhaven.com/a/metal_trash_can) — GurJas Studios
- [modular_metal_gutter](https://polyhaven.com/a/modular_metal_gutter) — Maxim Domnin
- [old_bed_frame](https://polyhaven.com/a/old_bed_frame) — Luca B
- [painted_wooden_bench](https://polyhaven.com/a/painted_wooden_bench) — Kirill Sannikov
- [planter_pot_clay](https://polyhaven.com/a/planter_pot_clay) — Amal Kumar
- [plastic_thermos](https://polyhaven.com/a/plastic_thermos) — PierreB3D
- [shrub_02](https://polyhaven.com/a/shrub_02) — Rico Cilliers
- [standing_picture_frame_02](https://polyhaven.com/a/standing_picture_frame_02) — James Ray Cock
- [street_lamp_01](https://polyhaven.com/a/street_lamp_01) — Josh Dean
- [street_lamp_02](https://polyhaven.com/a/street_lamp_02) — Josh Dean
- [television_02](https://polyhaven.com/a/television_02) — Benny Weimer
- [trashbag](https://polyhaven.com/a/trashbag) — Benny Weimer
- [vintage_cabinet_01](https://polyhaven.com/a/vintage_cabinet_01) — Rico Cilliers
- [wooden_picnic_table](https://polyhaven.com/a/wooden_picnic_table) — Ulan Cabanilla
- [asphalt_02](https://polyhaven.com/a/asphalt_02) — Rob Tuytel
- [wasteland_clouds_puresky](https://polyhaven.com/a/wasteland_clouds_puresky) — Jarod Guest、Sergej Majboroda
- [concrete_pavement_02](https://polyhaven.com/a/concrete_pavement_02) — Charlotte Baglioni
- [grass_ground](https://polyhaven.com/a/grass_ground) — Charlotte Baglioni
- [grey_roof_tiles_02](https://polyhaven.com/a/grey_roof_tiles_02) — Rob Tuytel
- [qwantani_moonrise_puresky](https://polyhaven.com/a/qwantani_moonrise_puresky) — Greg Zaal、Jarod Guest
- [white_plaster_rough_01](https://polyhaven.com/a/white_plaster_rough_01) — Rob Tuytel

## Level 54 · 螺旋楼梯间

[Level 54](https://backrooms-wiki-cn.wikidot.com/level-54) 的原作者是 Stretchsterz，中文译者是 Echonic。[原文](https://backrooms-wiki.wikidot.com/level-54)与本作对应设定的改编遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。本作保留腐木楼梯、浅蓝墙、潮气、海窗与蓝球。楼层号、防汛值班、七处机关、猎犬的听觉规则及旅馆至急诊的连接是本作编排。

Poly Haven 的 [Stair Planks](https://polyhaven.com/a/stair_planks) 和 [Old Planks 02](https://polyhaven.com/a/old_planks_02) 由 Rob Tuytel 制作，[Weathered Peeling Timber](https://polyhaven.com/a/weathered_peeling_timber) 由 Dimitrios Savva 制作。均为 [CC0](https://polyhaven.com/license)。原始 2K 漫反射、法线、ARM、高度图的来源及哈希见 public/tex/hd/spiral.json。室内家具、座钟、金属壁灯和猎犬复用前述授权资产。

配乐 [Lost in a Bad Place](https://opengameart.org/content/lost-in-a-bad-place-horror-ambience-loop) 来自 OpenGameArt，作者 congusbongus，CC0。使用完整循环原曲，将 lost_2.ogg 转为 MP3，来源及前后校验值见 public/audio/bonus-sources.txt。

临海窗及环境反射取自 [Secluded Beach](https://polyhaven.com/a/secluded_beach)，Greg Zaal 摄制，CC0。使用原版 2K HDR 全景，MD5 为 `3ecac05563374d2939e9585e678de834`。

## Level 37 · 崇高（泳池）

泳池墙面、台阶和柱子使用 [Poly Haven](https://polyhaven.com/license) 的 CC0 扫描。[拱墙面砖](https://polyhaven.com/a/floor_tiles_09)（Rob Tuytel）、[防滑收边](https://polyhaven.com/a/anti_skid_tiles)（Amal Kumar）、[池底方砖](https://polyhaven.com/a/square_tiles_02)（Charlotte Baglioni）、[防滑条](https://polyhaven.com/a/dashed_anti_skid_tiles)（Amal Kumar）、[柱脚窄砖](https://polyhaven.com/a/rectangular_facade_tiles)（Charlotte Baglioni）、[柱顶釉面](https://polyhaven.com/a/interior_tiles)（Charlotte Baglioni）。[来源、作者及校验值](Unreal/DeadAir/Scans/Glaze/sources.json)。

UE 版使用 Tevy 的[充气沙滩球](https://tevy.dev/models/inflatable-beach-ball)、[更衣长凳](https://tevy.dev/models/locker-room-bench)、[排水箅子](https://tevy.dev/models/locker-room-drain-floor)、[瓷砖顶板](https://tevy.dev/models/tiled-pool-room-ceiling)、[立柱](https://tevy.dev/models/tiled-pool-room-pillar)、[池格](https://tevy.dev/models/tiled-pool-room-pool-cell)、[池沿](https://tevy.dev/models/tiled-pool-room-pool-edge)、[下水台阶](https://tevy.dev/models/tiled-pool-room-pool-steps)、[天窗](https://tevy.dev/models/tiled-pool-room-skylight-ceiling)、[拱顶](https://tevy.dev/models/tiled-pool-room-vaulted-ceiling)、[池墙](https://tevy.dev/models/tiled-pool-room-wall)、[导水槽](https://tevy.dev/models/tiled-pool-room-water-channel)。这些模型按 CC0 授权。[原始下载地址、原件与解码文件摘要](Unreal/DeadAir/Scans/Bath/sources.json)。台阶和水槽去除了原模型的固定水面，水位由闸阀控制。

墙体与券拱使用 [Rounded Square Tiled Wall](https://polyhaven.com/a/rounded_square_tiled_wall)，池底使用 [Square Tiles](https://polyhaven.com/a/square_tiles)，两者均由 Charlotte Baglioni 制作。顶棚使用 [Long White Tiles](https://polyhaven.com/a/long_white_tiles)，由 Sergej Majboroda 摄影，Jenelle van Heerden 处理。三套均来自 Poly Haven，采用 [CC0](https://polyhaven.com/license) 授权。保留 2K 原始漫反射、法线、ARM 和高度图，运行时按水深和表面湿度调整釉色。下载地址与 SHA-256 见 public/tex/hd/natatorium.json。


## Level 115 · 衰败档案库

阅览室、库房和装卸区使用 [Poly Haven](https://polyhaven.com/license) 的 CC0 扫描。[旧油毡](https://polyhaven.com/a/old_linoleum_flooring_01)（Charlotte Baglioni）、[素色油毡](https://polyhaven.com/a/linoleum_brown)（Rob Tuytel）、[顶面涂层](https://polyhaven.com/a/ceiling_interior)（Dimitrios Savva）、[磨旧地坪](https://polyhaven.com/a/concrete_floor_worn_001)（Dimitrios Savva、Rico Cilliers）、[残漆](https://polyhaven.com/a/concrete_floor_painted)（Rob Tuytel）、[混凝土](https://polyhaven.com/a/concrete_wall_005)（Dario Barresi、Dimitrios Savva）、[裂墙](https://polyhaven.com/a/worn_plaster_wall)（Dimitrios Savva）、[露砖抹灰](https://polyhaven.com/a/damaged_plaster)（Amal Kumar）、[铁漆](https://polyhaven.com/a/rusty_painted_metal)（Amal Kumar）、[锈鳞](https://polyhaven.com/a/rusty_metal_04)（Amal Kumar）。[来源、作者及校验值](Unreal/DeadAir/Scans/RecordRoom/sources.json)。备用带头沿用档案室的录音带模型。

档案区使用 Tevy 的[三跨钢架](https://tevy.dev/models/steel-pallet-rack)、[封箱纸盒](https://tevy.dev/models/cardboard-boxes)、[搬运箱](https://tevy.dev/models/cardboard-moving-boxes)、[双开保险柜](https://tevy.dev/models/double-door-office-safe)、[灭火器](https://tevy.dev/models/fire-extinguisher)、[移动书梯](https://tevy.dev/models/library-rolling-ladder)、[读写台](https://tevy.dev/models/library-reading-lectern)、[钢制防火门](https://tevy.dev/models/steel-security-door)。这八个模型均为 CC0 1.0，取原始 LOD 0。门扇连同推杆从门框中分开导入。源链接、下载哈希和解码后的校验值见[档案库清单](Unreal/DeadAir/Scans/Archive/sources.json)。

另复用工程里已有的 Poly Haven 录音机、旧货架、带罩壁灯和 Tevy 的电话、打印机、手推车、音箱、锅炉房阀轮及两种碎石堆。转录机的金属卷盘沿用下文 Level 10 所列 Jan De Nef 的 [16mm film reel 24cm](https://www.thingiverse.com/thing:5626561)，保留署名与 CC BY 4.0 许可，另调整直径并改用轴心旋转。房间底声使用上表的 Echoes of the Past。左右声道取自项目已有的机械、脚步、门闩和纸张现场录音。

## 随身物品

[苹果](https://polyhaven.com/a/food_apple_01)和[信号灯](https://polyhaven.com/a/signal_flashlight)采用 Poly Haven 的 2K 扫描模型和贴图，授权为 [CC0 1.0](https://polyhaven.com/license)。[资源清单](Unreal/DeadAir/Scans/Pockets/sources.json)记录下载来源、每个文件大小和校验值。巡检灯、闹钟和水壶复用已有的 [Vintage Flashlight](https://polyhaven.com/a/vintage_flashlight)、[Alarm Clock 01](https://polyhaven.com/a/alarm_clock_01) 和 [Tevy 钢制水壶](https://tevy.dev/models/steel-canteen)。背包照片由 Blender 直接渲染随身模型，保留原始磨损和表盘，更换玻璃着色以便阅读。

咬苹果和饮水声来自 Freesound 的两段 CC0 录音，分别是 Anthousai 的 [apple - bite 01.wav](https://freesound.org/people/Anthousai/sounds/398756/) 和 OwlStorm 的 [Drink Sip and Swallow](https://freesound.org/people/OwlStorm/sounds/320139/)。原始高质量 MP3 与摘要随工程提供。导入时裁去静音，调整音量并转成单声道 PCM。

## 黄厅 · 夜班桌

[Poly Haven](https://polyhaven.com/license) 的 [Portable Cassette Player](https://polyhaven.com/a/portable_cassette_player)、[Alarm Clock 01](https://polyhaven.com/a/alarm_clock_01)、[Binder Notebook](https://polyhaven.com/a/binder_notebook) 和 [Vintage Video Camera](https://polyhaven.com/a/vintage_video_camera) 均为 CC0。保留 2K glTF 的网格、颜色、法线和 ARM 纹理，封装为 GLB。拆出独立磁带，保留活页本摊开的一册。[下载文件及摘要](Unreal/DeadAir/Scans/Dispatch/sources.json)列出原始地址、字节数、来源 MD5 和封装后的 SHA-256。桌灯、金属桌、无线电和耳机复用已署名的模型。

片名字体采用 [ZCOOL 小薇](https://github.com/google/fonts/tree/main/ofl/zcoolxiaowei)，版权归 ZCOOL XiaoWei 项目作者所有。原字体和 [SIL Open Font License 1.1](Unreal/DeadAir/Content/Lettering/OFL.txt) 一起打包。

## Level 6 · 熄灯之时

在地堡墙面和设备的原始纹理上叠加 [Poly Haven](https://polyhaven.com/license) 的 CC0 扫描。[支模混凝土](https://polyhaven.com/a/concrete_wall_007)（Dario Barresi、Rico Cilliers、Charlotte Baglioni）、[素混凝土](https://polyhaven.com/a/concrete_wall_009)（Charlotte Baglioni）、[磨平地面](https://polyhaven.com/a/concrete_floor_03)（Rob Tuytel、Matterfield）、[磨穿地坪](https://polyhaven.com/a/worn_concrete_floor)（Dimitrios Savva）、[橡胶板](https://polyhaven.com/a/rubber_tiles)（Amal Kumar）、[防滑钢板](https://polyhaven.com/a/metal_plate)（Rob Tuytel）、[蓝色钢板](https://polyhaven.com/a/blue_metal_plate)（Rob Tuytel）、[绿漆金属](https://polyhaven.com/a/green_metal_rust)（Rob Tuytel）、[耳垫皮面](https://polyhaven.com/a/fabric_leather_01)（Rob Tuytel）、[铁锈](https://polyhaven.com/a/rusty_metal_02)（Rob Tuytel）。[来源、作者及校验值](Unreal/DeadAir/Scans/QuietRoom/sources.json)。跺脚测距沿用已授权的落地录音。

使用 Tevy 的[混凝土地堡组件](https://tevy.dev/models/bunker-corridor-kit)和[包耳式耳机](https://tevy.dev/models/over-ear-headphones)，均为 CC0 1.0。将第一件资产的原始 LOD 0 拆为直道、弯道、岔路、楼梯、控制室、门框、厚门板和手轮。耳机保留线缆。[原始下载地址和校验值](Unreal/DeadAir/Scans/Echo/sources.json)同时记录转码前后的 SHA-256。

入口、墙边开关、终点电话和磁带机沿用本作已署名的 Poly Haven 和 Tevy 物件。房间录音使用上表的 Abandoned Passages。脚步、喘息、继电器、海浪和关门声均取自现有授权录音。耳机起伏的回波和两种录音结局由本作实现。设定出处及改编见[层级考据](docs/层级考据.md#level-6--熄灯之时)。

### Level 35 · 回转道

轮胎、旧轮毂使用上表所列 Poly Haven CC0 扫描模型，保留原始 1K 贴图并将 glTF 封装为离线 GLB。车身沿用 Leandro Andrade 的 Abandoned Car，调整朝向、离地高度和轮距，加装滚动轮组及车灯。维修处使用 Tool Cart 和 Metal Toolbox。湿地坪、模板混凝土、施工缝与锈蚀层使用上表已有的混凝土和金属贴图。引擎、点火和碰撞沿用已列出的授权录音。

## Level 69 公路

- [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept)，Eric Chadwick，© 2024 Darmstadt Graphics Group GmbH，基于 Unity Fan 的 CC0 原作。[源 GLB](https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb) 更名为 `public/vehicles/night-car.glb`，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 分发。游戏运行时调整尺寸、漆色和玻璃，隐藏车牌及方向盘徽标，驱动转向与仪表。内含 Khronos logo © 2015、3D Commerce logo © 2017，Khronos Group，标志按[原许可的商标条款](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/LICENSES/LicenseRef-LegalMark-Khronos.txt) 保留原权利。
- [The Dread](https://incompetech.com/music/royalty-free/mp3-royaltyfree/The%20Dread.mp3)，Kevin MacLeod (incompetech.com)，[许可说明](https://incompetech.com/music/royalty-free/licenses/)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。完整 MP3 仅更名，游戏控制音量与循环。发动机、玻璃、拨键、敲击和涉水沿用上列已署名的采样。
- 扫描材质使用 Poly Haven 的 [Asphalt 02](https://polyhaven.com/a/asphalt_02)、[Concrete](https://polyhaven.com/a/concrete)、[Cracked Concrete 02](https://polyhaven.com/a/cracked_concrete_02) 和 [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04)，CC0。按里程平铺，在着色器中加入车道标线、潮湿区域、车灯、雾和反射。笑魇沿用本作已署名的 grin 模型。
- [Level 69 原文、作者、译者及改编范围](docs/层级考据.md#level-69--苦难之路)。

### Level 10 · 丰裕

- Kevin MacLeod（incompetech.com）作曲，[Long Note Three](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Long%20Note%20Three.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原版完整 MP3，未重制。风、流水及机械录音沿用上列授权现场采样。
- [Tevy](https://tevy.dev/) 的 20 套农场和植被模型，含网站提供的远景网格，共 27 个 GLB，CC0 1.0。离线解码 Meshopt、KTX2，展开为内嵌 PNG，在运行时分离谷仓门扇、移除遮挡盒。逐件来源、原始文件、三角形数和校验值见 [素材目录](public/field/sources.json)。
- Poly Haven 的 [Brown Mud 02](https://polyhaven.com/a/brown_mud_02)、[Grass Path 2](https://polyhaven.com/a/grass_path_2)、[Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky)，CC0 1.0，使用 2K 原图。实物道具沿用上列 Poly Haven 模型。
- [Level 10](https://backrooms-wiki.wikidot.com/level-10) 现行版本由 scutoid studios、egglord 编写，前版署名 u/Hertz3241、Stretchsterz。[中文译文](https://backrooms-wiki-cn.wikidot.com/level-10) 署名东方时雨。层级设定及其改编按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享，农场放映队、风泵排水与胶片配声为游戏新增情节。

## Level 94 · 动画

- UE5 版在同一套山坡网格上混合 Poly Haven 的 [Grass Ground](https://polyhaven.com/a/grass_ground)、[Grassy Cobblestone](https://polyhaven.com/a/grassy_cobblestone) 与 [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)。白昼使用 [Farm Field PureSky](https://polyhaven.com/a/farm_field_puresky)，夜间使用 [Dikhololo Night](https://polyhaven.com/a/dikhololo_night)，均为 CC0。Tevy 的城门、木马、胡桃夹子和四足机器人按原件关节或转轴拆分，移除木偶底座。旋转木马和摩天轮的素色烤漆部件重新展开 UV，沿用上表的 Metal Plate 02 扫描贴图。坡地和城基另用 [Moss Carpet](https://tevy.dev/materials/moss-carpet)、[Hanging Moss Drape](https://tevy.dev/models/hanging-moss-drape) 和 [Mossy Rocks](https://tevy.dev/models/mossy-rocks)，均为 CC0。

- Olde Timey — Kevin MacLeod (incompetech.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [原始录音](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Olde%20Timey.mp3)，未剪辑。
- 建筑模块、木偶、机械犬、石像、游乐设施、家具与花丛来自 Tevy，地表及昼夜 HDR 来自 Poly Haven。均为 CC0，模型解压重封装。原始网址、哈希与离线文件见 [素材表](public/town/sources.json)。树木和拍摄器材沿用麦田章节的授权资产。
- [Level 94](https://backrooms-wiki-cn.wikidot.com/level-94) 由 Stretchsterz、Dr Bierre、ShadowOfTheProphet 创作，XD42 中译。[Entity 32](https://backrooms-wiki-cn.wikidot.com/entity-32) 与 [Entity 33](https://backrooms-wiki-cn.wikidot.com/entity-33) 由 Stretchsterz 创作，前者由 1000dumplings 重写。设定与玩法改编说明见[层级考据](docs/层级考据.md)，遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。

## Level 11 · 无垠城市

- Lost Time — Kevin MacLeod (incompetech.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，[原始录音](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Lost%20Time.mp3)，ISRC USUAN1500032，保留完整 MP3。音效沿用已有授权现场采样。
- [Tevy](https://tevy.dev/) 城市建筑、车辆、街具和植被共 34 件，CC0 1.0。解码网格和 KTX2 贴图，保留节点、座椅和门轴。路面、人行道、桥墩和环境光使用 Poly Haven 的 [Asphalt 02](https://polyhaven.com/a/asphalt_02)、[Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02)、[Concrete Slab Wall 02](https://polyhaven.com/a/concrete_slab_wall_02)、[Rooftop Day](https://polyhaven.com/a/rooftop_day)，CC0 1.0。来源、原件链接和哈希见 [城市素材清单](public/city/sources.json)。天空、水塔、树木与猎犬沿用动画镇、麦田和演员表列出的素材及许可。
- [Level 11](https://backrooms-wiki-cn.wikidot.com/level-11) 原作者 u/Nerdykiddo4884，Stretchsterz 重写，Kelf 中译。相关改编按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。公交改线与过街谜题为本作设计。

## Level 36 · 永恒机场

- Echoes of Time — Kevin MacLeod (incompetech.com)，[原始录音](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Echoes%20of%20Time.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保留完整 MP3，机械、引擎及磁带音效沿用已有授权录音。
- [Tevy](https://tevy.dev/) 飞机、廊桥、地勤、行李设备、闸机和候机家具共 25 件，CC0 1.0。解压网格和 KTX2 贴图后离线封装。[Poly Haven](https://polyhaven.com/) 的 Granite Tile 02、Brushed Concrete 03、Ceiling Interior、Metal Plate 02 和 Qwantani Late Afternoon (Pure Sky) 均为 CC0。详见[逐件来源、许可与哈希](public/airport/sources.json)。旅客行李沿用 Maximilian Schuster 的 [Vintage Suitcase](https://polyhaven.com/a/vintage_suitcase)，拆为两件并加装捆带及号码。
- [Level 36](https://backrooms-wiki-cn.wikidot.com/level-36) 由 Endrew1 创作，jiaoyanerlan2 与 KkKkK_1234 中译。层级设定与相关改编按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。航班、柜台任务及改签路线为本作设计。

## Level 46 · 阿拉伯沙漠

- Gathering Darkness — Kevin MacLeod (incompetech.com)，[原始录音](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Gathering%20Darkness.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。MP3 仅改文件名。风声、沙砾、流水和沙灵出现时的音效沿用已有授权采样。
- [Tevy](https://tevy.dev/) 的砂岩、断柱、陶罐、帐篷、越野车、测绘仪器和灌木共 37 件，采用 LOD0 网格，解压贴图后随游戏离线分发。[Poly Haven](https://polyhaven.com/) 的 Sand 03、Red Sand、Sandy Gravel 02、Sandstone Cracks 和 Qwantani Sunrise、Noon、Moonrise 三张 Pure Sky HDR。以上均为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，见[原件、许可和校验值](public/desert/sources.json)。
- 沙灵沿用 CatBYTE Studio 的 [Zombie: The Burnt](https://sketchfab.com/3d-models/263514e15f3c4ef792796399876ca8a8)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保留原始网格和骨架，运行时改变表面材质、显隐和动画。
- [Level 46](https://backrooms-wiki-cn.wikidot.com/level-46) 概念来自匿名 Fandom 用户，VivamusLudio 重写，INSide_497 中译。层级设定及相关改编按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。任务、地图和跨关连接见[层级考据](docs/层级考据.md)。

## Level 93 · 顶峰

- [顶峰](https://backrooms-wiki-cn.wikidot.com/level-93)由 TheAntarctic 创作，OWQzd3Rn_Neow 翻译。层级改编依照 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。搜寻队路线和脱离方式为本作设计。
- [Tevy](https://tevy.dev/) 的 19 个 CC0 模型包含针叶树、雪峰、岩石、雪杆、索桥和搜救设备。帐篷、木箱、绳圈、三脚架、望远镜、天线复用沙漠章节的原始模型。另复用已有的收发机及猎犬，署名见模型目录。
- [Poly Haven](https://polyhaven.com/) 的 Snow 01、Snow 02、Snow Field Aerial、Dark Rock 02 采用 2K 底色、OpenGL 法线与 ARM 贴图，配合 Snow Field Pure Sky、Kloofendal Overcast Pure Sky 两套 HDR 天空。上述新增模型和纹理均为 CC0，文件链接及校验值见[素材清单](public/summit/sources.json)。
- [Ice Demon](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Ice%20Demon.mp3) by Kevin MacLeod (incompetech.com)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，原版录音。风声、木板、脚步、呼吸和猎犬等复用音频目录已署名的采样。

## Level 63 · 宁静

- [Level 63](https://backrooms-wiki.wikidot.com/level-63) 由 Sariastuff 创作，[中文译本](https://backrooms-wiki-cn.wikidot.com/level-63)由 long island 520 翻译。层级设定改编沿用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。
- [Tevy](https://tevy.dev/) 提供木桥、长椅、云梯、灯笼和藤叶等 15 个 CC0 模型。解压 LOD0 网格及贴图后离线分发。绳圈、脚架和望远镜复用沙漠章的授权模型。
- [Poly Haven](https://polyhaven.com/) 的 Oak Wood Planks、Weathered Brown Planks、Oak Veneer 02、White Oak Veneer、Moss Wood、Wood Planks Dirt 六套 2K PBR 贴图与 Kloofendal 48d Partly Cloudy、Qwantani Afternoon 两张 Pure Sky HDR，均为 CC0。见[逐项出处与文件校验值](public/aerie/sources.json)。
- Kevin MacLeod (incompetech.com) 的 [Floating Cities](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Floating%20Cities.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，原版 MP3。木板、风、叶响等均来自已署名的采样库。

## Level 188 · 百窗庭

- [百窗庭](https://backrooms-wiki.wikidot.com/level-188)原作者 1000dumplings，Kai4C 重写，Deip*isoster [翻译](https://backrooms-wiki-cn.wikidot.com/level-188)。[Entity 2 窗户](https://backrooms-wiki.wikidot.com/entity-2)由 DrAkimoto 改写，EnderstrayKPC [翻译](https://backrooms-wiki-cn.wikidot.com/entity-2)。层级及实体设定改编遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。
- [Tevy](https://tevy.dev/) 提供 20 个 CC0 道具模型和 Moss Carpet 苔藓材质。解码 LOD0 模型，转换贴图格式。[Poly Haven](https://polyhaven.com/) 提供 White Stucco 02、White Plaster Rough 02、Concrete Moss、Painted Concrete 02、Concrete Pavement 02、White Maple Veneer 和 Terrazzo Tiles，以及 Kloofendal Overcast Pure Sky 与 Overcast Industrial Courtyard 两张 HDR，均为 CC0。[下载地址和校验值](public/court/sources.json)。
- 窗内人形与走廊剪影复用了[角色清单](public/cast/credits.txt)中 duller 的授权模型并调整材质和姿态。其他道具复用项目中已有授权的摄像机、医疗用品、家具和三脚架等。
- Kevin MacLeod (incompetech.com) 的 [Long Note Four](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Long%20Note%20Four.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，未裁剪。铃声、唱片、脚步与异响均复用已署名的采样。

## Level 48 · 日落沙滩

- [Level 48](https://backrooms-wiki.wikidot.com/level-48) 由 SolarisExplosive 创作，Other Else [中译](https://backrooms-wiki-cn.wikidot.com/level-48)。层级设定改编遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。
- [Tevy](https://tevy.dev/) 的 32 个 CC0 模型，包括海龟及两段骨骼动画、渔船、礁石、海滨植物、灯具和家具。沿用原始高精度网格，解码压缩几何和贴图。[Mint 棕榈树](https://mint.gg/free-3d-models/palm-tree) 为 CC0，保留近景原版，另用 meshoptimizer 生成中远景索引。室内电器、木门、天线等沿用前几章的授权素材。
- [Poly Haven](https://polyhaven.com/) 提供 Damp Beach Sand、Damp Beach Sand 02、Sand 03、Coast Sand 03、Coast Sand Rocks 02、Forest Leaves 02、Palm Tree Bark、Coast Land Rocks 01 和 Belfast Sunset、Qwantani Sunset 两张 Pure Sky HDR，均为 CC0。[逐文件出处和校验值](public/coast/sources.json)。
- Kevin MacLeod (incompetech.com) 的 [Atlantean Twilight](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Atlantean%20Twilight.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，完整原曲。海浪采样为 qubodup 的 [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves)，CC0。脚步、电台杂音和按键复用已署名的音效。

## Level 97 · 灯塔

- [Level 97](https://backrooms-wiki.wikidot.com/level-97) 由 CutTheBirch 创作，anti-zey [中译](https://backrooms-wiki-cn.wikidot.com/level-97)。夜岛、食尸鬼、广播与墓碑改编遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。任务、接地电索和章节衔接为游戏改编。
- [Tevy](https://tevy.dev/) 灯塔、帆船、石墙、墓碑、海军炮等 16 件 CC0 模型，解码网格和贴图后调整比例、布置、材质和动作。[Poly Haven](https://polyhaven.com/) 的 Leafy Grass、Mossy Rock、Lichen Rock、Gravelly Sand、Brown Mud Rocks 01、Castle Wall Slates、Defense Wall 02 七组 CC0 材质。来源与校验值见 public/island/sources.json。食尸鬼重用上文 DJMaesen 的 Ghoul，保留作者署名与许可。旧章的植被、家具、设备和夜空环境光沿用各自许可。
- 岛上的云层和海面倒影共用 Poly Haven 的 [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) 2K HDR 全景，按 [CC0](https://polyhaven.com/license) 使用。文件来源和校验值见[素材清单](public/field/sources.json)。
- [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/)，NASA's Scientific Visualization Studio，Ernie Wright (USRA)，NASA/GSFC/Arizona State University，LRO/LROC WAC 月面彩色贴图。按 [NASA 媒体使用指南](https://www.nasa.gov/nasa-brand-center/images-and-media/) 使用，游戏中修改光照和月相。
- Kevin MacLeod (incompetech.com) 的 [Unlight](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Unlight.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，保留完整录音。海浪、机械、接点、脚步与叫声取自已署名的录音库。

## Level 7 · 沉没

水下和客厅的实拍材质由 [Poly Haven](https://polyhaven.com/license) 以 CC0 提供。[珊瑚泥](https://polyhaven.com/a/coral_mud_01)（Rob Tuytel）、[碎石沙岸](https://polyhaven.com/a/coast_sand_rocks_02)（Rob Tuytel）、[潮沙](https://polyhaven.com/a/coast_sand_04)（Rob Tuytel、Dario Barresi）、[礁墙](https://polyhaven.com/a/coral_fort_wall_02)（Dimitrios Savva）、[石灰岩](https://polyhaven.com/a/rock_boulder_cracked)（Dario Barresi、Dimitrios Savva）、[深锈](https://polyhaven.com/a/rusty_metal_05)（Amal Kumar）、[锈蚀漆层](https://polyhaven.com/a/rusty_painted_metal)（Amal Kumar）、[浮筒旧铁](https://polyhaven.com/a/rusty_metal_03)（Amal Kumar）、[皮革](https://polyhaven.com/a/fabric_leather_01)（Rob Tuytel）、[旧木](https://polyhaven.com/a/old_wood_floor)（Guillaume Monsergent）。两条下潜线的活动绳套沿用 Tevy 的 [Coiled Rope](https://tevy.dev/models/coiled-rope)。[扫描文件、原图地址及校验值](Unreal/DeadAir/Scans/Hadal/sources.json)。

[层级及实体出处](docs/层级考据.md) · [模型原始下载、面数和 SHA-256](public/deep/sources.json)

- Kevin MacLeod (incompetech.com) 的 [Deep Noise](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Deep%20Noise.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。完整原曲仅更改文件名。水声、呼吸、引擎、金属碰撞和追击声沿用上文的授权采样，按距离、深度和速度混音。
- sciamop 的 [Goonch Catfishman](https://sketchfab.com/3d-models/goonch-catfishman-319bd7aaefc849119148e6bffeb455a3) 与 marvelmaster 的 [Old Fishing Spear](https://sketchfab.com/3d-models/old-fishing-spear-f016c0c0f5314847956cd31964c3f6e4)，均为 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。游戏调整朝向、材质、动作和握持点，作为「小小」的形象改编。
- MTSUichthyology 的 [Lamprey - Ichthyomyzon sp.](https://sketchfab.com/3d-models/lamprey-ichthyomyzon-sp-e4a0c1df4050428694b0cd0f35268d2e)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。以上三份 GLB 由 Objaverse 分发。游戏放大标本并改用湿润暗色表皮，沿脊轴驱动游动，表现「七层之物」露出的一段。
- Tevy 的[洞口](https://tevy.dev/models/cave-entrance)、[卷管器](https://tevy.dev/models/hose-reel)、[礁石](https://tevy.dev/models/reef-rocks)、[蒸汽管](https://tevy.dev/models/steam-pipe-run)、[钢桶](https://tevy.dev/models/steel-drum-yellow)、[潜水器](https://tevy.dev/models/submersible)、[沉船船艏](https://tevy.dev/models/shipwreck-bow)，均为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。UE5 版保留模型贴图及细节，重新布置碰撞、航线、舱灯，给七层之物的标本绑定了 24 节脊轴。各作品解码前后摘要见模型表。客厅及航线复用本项目已署名的 Poly Haven 材质、家具、渔船、锚、书和提灯。

## Level 8 · 岩洞系统

桥边的 [Extension Ladder](https://tevy.dev/models/extension-ladder) 来自 Tevy，保留原网格、踏棍和铆接件。洞壁、栈桥与检修梯使用 [Poly Haven](https://polyhaven.com/license) 的 CC0 实拍扫描。[石灰岩壁](https://polyhaven.com/a/marble_cliff_04)（Amal Kumar）、[岩块](https://polyhaven.com/a/marble_rock_01)（Amal Kumar）、[深色岩脉](https://polyhaven.com/a/rock_face_04)（Dimitrios Savva）、[碎石](https://polyhaven.com/a/stadium_limestone_gravel_floor)（Dimitrios Savva）、[河床](https://polyhaven.com/a/rocky_trail)（Amal Kumar）、[沥青砾石](https://polyhaven.com/a/tarred_gravel)（Dimitrios Savva）、[木纹](https://polyhaven.com/a/rough_wood)（Rob Tuytel）、[桥板](https://polyhaven.com/a/worn_planks)（Dimitrios Savva）、[金属氧化层](https://polyhaven.com/a/rusty_metal_02)（Rob Tuytel）、[防滑钢板](https://polyhaven.com/a/metal_plate)（Rob Tuytel）。[来源、作者及校验值](Unreal/DeadAir/Scans/Fissure/sources.json)。

- [Level 8](https://backrooms-wiki.wikidot.com/level-8) 原作 C-Graph 与 kai4C，[中译](https://backrooms-wiki-cn.wikidot.com/level-8) Ambersight。游戏改编及[层级说明](docs/层级考据.md)按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 署名、相同方式共享。
- Kallvin 的 [Stalagmite Formation 1](https://sketchfab.com/3d-models/stalagmite-formation-1-da1f7a9e2fe04549a03d479d938b3088) 和 [Stalagmite Formation 2](https://sketchfab.com/3d-models/stalagmite-formation-2-736323ad07334c49be26da6f44f0c609)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。通过 Objaverse 获取原始 GLB，游戏中调整比例和朝向，独立钟乳石实例收窄滴水端并重算法线。
- Tevy 的六件石灰岩和花岗岩模型使用 CC0 1.0，离线解码原始 LOD0 和贴图。各模型来源、面数、文件摘要见[岩洞清单](public/karst/sources.json)。岩壁与河床采用 Poly Haven 的 [Dark Rock 02](https://polyhaven.com/a/dark_rock_02)、[Brown Mud Rocks 01](https://polyhaven.com/a/brown_mud_rocks_01)、[Gravelly Sand](https://polyhaven.com/a/gravelly_sand)、[Mossy Rock](https://polyhaven.com/a/mossy_rock)，均为 CC0。复用既有授权的死亡飞蛾、装备、营地、蕨类和灯具。
- Kevin MacLeod (incompetech.com) 的 [Lightless Dawn](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Lightless%20Dawn.mp3) 使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，完整原曲，仅改文件名。敲击回声、扑翅、涉水与绳扣声取自已署名的录音库。

UE5 的井壁采用 Poly Haven 的 [Rock Face 03](https://polyhaven.com/a/rock_face_03) 高度、颜色、法线和 ARM 扫描。第九大道使用 Tevy 的 [中型灰岩](https://tevy.dev/models/limestone-boulder-medium)、[小型灰岩](https://tevy.dev/models/limestone-boulder-small)、[蕨](https://tevy.dev/models/lady-fern)、[牛肝菌](https://tevy.dev/models/porcini-mushroom)、[垂苔](https://tevy.dev/models/hanging-moss-drape)、[盘根](https://tevy.dev/models/swamp-root-tangle)、[枯枝](https://tevy.dev/models/dead-branches)和[腐木](https://tevy.dev/models/rotting-swamp-log)，均为 CC0 1.0。巨臂林和焦油中伸出的手改自 DJMaesen 的 [fps arms](https://sketchfab.com/3d-models/08ec4403a47645d8ad80633abf13d39d)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，截取右前臂、重新摆指骨并替换表面材质。背景录音由现有授权音轨离线转为 PCM。没有导入其他游戏的地图、模型或录音。

## Level 23 · 石化花园

树干、根系、落叶和吊篮使用 [Poly Haven](https://polyhaven.com/license) 的 CC0 扫描。[栎树皮](https://polyhaven.com/a/jolcham_oak_bark_01)（Charlotte Baglioni）、[柳树皮](https://polyhaven.com/a/bark_willow_02)（Charlotte Baglioni）、[朴树皮](https://polyhaven.com/a/japanese_hackberry_bark)（Charlotte Baglioni）、[林地](https://polyhaven.com/a/forest_ground_04)（Rob Tuytel、Rico Cilliers）、[枯叶](https://polyhaven.com/a/forest_leaves_03)（Rob Tuytel、Dimitrios Savva）、[湿木](https://polyhaven.com/a/moss_wood)（Rob Tuytel）、[裸根](https://polyhaven.com/a/roots)（Dario Barresi、Dimitrios Savva）、[苔岩](https://polyhaven.com/a/rock_pitted_mossy)（Dimitrios Savva、Rico Cilliers）、[竹片](https://polyhaven.com/a/bamboo_veneer)（Jenelle van Heerden）、[河岸](https://polyhaven.com/a/brown_mud_leaves_01)（Rob Tuytel）。[来源、作者及校验值](Unreal/DeadAir/Scans/Crown/sources.json)。

- UE5 新增的树心、根桥和林地采用 Poly Haven 的 [Metasequoia Bark](https://polyhaven.com/a/metasequoia_bark)（Charlotte Baglioni）、[Roots](https://polyhaven.com/a/roots)（Dario Barresi、Dimitrios Savva）和 [Mud Forest](https://polyhaven.com/a/mud_forest)（eye-candy.xyz）。三组均为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，原始 2K 底色、法线、ARM 和位移文件的[来源、署名和摘要](Unreal/DeadAir/Scans/Garden/sources.json)随工程提供。位移参与地形和树干造型。
- [Level 23](https://backrooms-wiki.wikidot.com/level-23) 原作 Beep Bot、Kitty Rika，[中译](https://backrooms-wiki-cn.wikidot.com/level-23) w4js。层级设定及[改编说明](docs/层级考据.md)按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 署名、相同方式共享。
- UE5 本关首次导入 Tevy 的[山杨](https://tevy.dev/models/aspen)、[落羽杉](https://tevy.dev/models/bald-cypress)、[枯树](https://tevy.dev/models/spooky-tree)、[祭坛](https://tevy.dev/models/jungle-temple-altar)、[断柱](https://tevy.dev/models/jungle-temple-ruin-column-broken)、[石门](https://tevy.dev/models/jungle-temple-ruin-doorway)、[台阶](https://tevy.dev/models/jungle-temple-ruin-steps)、[残墙](https://tevy.dev/models/jungle-temple-ruin-wall-broken)和[提桶](https://tevy.dev/models/old-oak-bucket)。原有的欧洲山毛榉、蕨叶、盘根、枯枝、朽木、垂苔和蘑菇沿用同一批导入文件。
- Tevy 的 16 件树木、橡木桶、枯枝、苔藓、蕨类、朽木、蘑菇和石造遗迹使用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[原作、原始下载与解码后摘要](public/garden/sources.json)。复用已署名的猎犬、工具、陶器、藤蔓和 Poly Haven 树皮、苔石、泥地、天空贴图。
- Kevin MacLeod (incompetech.com) 的 [Deep Haze](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Deep%20Haze.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，原曲仅重命名。虫翅、耳语、尖叫、猎犬、木板和滴水沿用已署名的在线录音。

## Level 27 · 岩体泉

瀑布、黑石平原和横杆使用 [Poly Haven](https://polyhaven.com/license) 的 CC0 扫描。[浅色岩层](https://polyhaven.com/a/marble_cliff_04)（Amal Kumar）、[裂隙岩面](https://polyhaven.com/a/marble_rock_01)（Amal Kumar）、[石灰质沉积](https://polyhaven.com/a/marble_rock_02)（Amal Kumar）、[水蚀岩脊](https://polyhaven.com/a/marble_cliff_01)（Amal Kumar）、[砂砾](https://polyhaven.com/a/dry_river_pebbles)（Amal Kumar）、[河床卵石](https://polyhaven.com/a/ganges_river_pebbles)（Amal Kumar）、[黑岩](https://polyhaven.com/a/dark_rock)（Amal Kumar）、[铁质矿脉](https://polyhaven.com/a/rock_06)（Rob Tuytel）、[绿漆金属](https://polyhaven.com/a/green_metal_rust)（Rob Tuytel）、[浮锈](https://polyhaven.com/a/rust_coarse_01)（Dimitrios Savva、Rico Cilliers）。地面裂口采用已授权的河石模型。[来源、作者及校验值](Unreal/DeadAir/Scans/Caldera/sources.json)。

- [Level 27](https://backrooms-wiki.wikidot.com/level-27) 原作 Kitty Rika，[中译](https://backrooms-wiki-cn.wikidot.com/level-27) XD42。层级及[改编说明](docs/层级考据.md)按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。
- Tevy 的玄武岩、石灰岩、石阶、瓷砖拱门和地坪、水壶、咖啡杯碟和搪瓷杯经离线解码。[授权、来源与文件摘要](public/springs/sources.json)。Poly Haven 提供 [Marble Cliff 03](https://polyhaven.com/a/marble_cliff_03)、[River Small Rocks](https://polyhaven.com/a/river_small_rocks)、[Rock Face 03](https://polyhaven.com/a/rock_face_03) 共九张 2K 贴图。以上素材为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。复用已署名的岩石、浴巾、相机、桌椅、绳索和照明设备。
- UE 版沿用 Tevy 的 [玄武岩柱](https://tevy.dev/models/basalt-columns)、[石灰岩组](https://tevy.dev/models/limestone-boulder-set)、[水下石阶](https://tevy.dev/models/dungeon-stone-stairs)、[白瓷拱](https://tevy.dev/models/tiled-pool-room-arched-wall)、[池畔瓷砖](https://tevy.dev/models/tiled-pool-room-floor)、[军用水壶](https://tevy.dev/models/steel-canteen)、[咖啡杯碟](https://tevy.dev/models/cappuccino-cup-and-saucer)、[搪瓷杯](https://tevy.dev/models/white-enamel-mug)（CC0）。白瓷拱和水壶沿用前面章节导入的网格。两组 2K 岩石扫描补入与原图匹配的高度场，详见[作者、原始下载地址与 SHA-256](Unreal/DeadAir/Scans/Springs/sources.json)。
- Kevin MacLeod (incompetech.com) 的 [Meditation Impromptu 01](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Meditation%20Impromptu%2001.mp3)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，原曲仅改名。水声、风、石屑、脚步与器材声均来自现有已署名录音。

## Level 34 · 下水道

- [Level 34 原文](https://backrooms-wiki.wikidot.com/level-34)由 imadgalaxyx 创作，参照[中文站译文](https://backrooms-wiki-cn.wikidot.com/level-34)。层级及[改编说明](docs/层级考据.md)按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。
- [Tevy](https://tevy.dev/) 的六段砖砌隧道、扳手、沙包、木托盘、雨水篦子、锅炉间、线缆束、竖向线槽、伸缩梯和两种碎石堆，CC0 1.0。离线解码并保留网格和贴图，调整拱高并替换水面和灯光。[Poly Haven](https://polyhaven.com) 的 Concrete Moss、Dark Brick Wall、Brown Mud 03，CC0 1.0。[逐件来源和 SHA-256](public/sewer/sources.json)。
- [Rat 🐀 (Test )Free](https://sketchfab.com/3d-models/rat-test-free-f47fd7f41b0943359a9c7683d9bd600f) 由 Nyilonelycompany 创作，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。经 Objaverse 获取，模型原文件未改动，运行时增加四肢和尾部动作。复用已署名的卷管器、泵、管道、工具、杂物、猎犬和 Tzapfron 的笑魇模型，见 [角色目录](public/cast/credits.txt)。
- [Anxiety](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Anxiety.mp3)，Kevin MacLeod（[incompetech.com](https://incompetech.com/music/royalty-free/licenses/)），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，使用原始 MP3。

### 失频 UE5 环境与手持资产

- [Rock Face 03](https://polyhaven.com/a/rock_face_03) 由 Dario Barresi 摄影，Rico Cilliers 处理，采用 [CC0](https://polyhaven.com/license)。岩洞使用原始 2K 颜色、ARM、法线和位移数据，按实景尺度生成几何。[来源与文件校验](Unreal/DeadAir/Scans/RockFace03/source.json)。
- [Dikhololo Night](https://polyhaven.com/a/dikhololo_night) 用于夜间环境反射，原件见[小镇素材清单](public/town/sources.json)。街道设施、灌木、水池拱门、设备管线等使用既有的 Tevy CC0 素材。第一人称装备沿用上文列出的手臂与 Vintage Flashlight，做了右手裁切、握姿、材质和握把定位调整。水面在引擎内引用 UE 自带的波纹法线。

### Level 35 停车楼

Tevy 发布的 [停车楼与道闸](https://tevy.dev/models/parking-garage)、[轿车](https://tevy.dev/models/family-sedan)、[损毁车体](https://tevy.dev/models/wrecked-sedan)、[缴费机](https://tevy.dev/models/parking-pay-station)、[防撞栏](https://tevy.dev/models/road-barrier)、[凸面镜](https://tevy.dev/models/single-traffic-mirror-post) 与 [电缆束](https://tevy.dev/models/wall-cable-bundle-long) 均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。使用 LOD 0，解码了网格与贴图压缩。拆分道闸转轴，延展原建筑的标准层和坡道，保留顶层露天平台。[版本、来源与校验值](Unreal/DeadAir/Scans/CarPark/sources.json)。

### UE5 · Level 3 发电站

- Tevy 发布的 [变电设备](https://tevy.dev/models/substation)、[锅炉间](https://tevy.dev/models/boiler-room)、[电缆桥架](https://tevy.dev/models/rooftop-cable-tray)、[排风机](https://tevy.dev/models/rooftop-exhaust-fan)、[排气管](https://tevy.dev/models/rooftop-vent-stacks)、[检修栏杆](https://tevy.dev/models/interior-stairs)、[钢制散热器](https://tevy.dev/models/pressed-steel-convector-radiator)、[检修吊架](https://tevy.dev/models/engine-hoist-stand)和[电缆束](https://tevy.dev/models/wall-cable-bundle-short)均为 CC0 1.0。选用 LOD 0，解压网格与原贴图，按部件重组并调整枢轴。[下载来源和校验值](Unreal/DeadAir/Scans/Power/sources.json)。
- 猎犬由 DM-913 的 [Grimhound Rig](https://sketchfab.com/3d-models/417f6ff2d90043a7ab061d560801be93) 改编，使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保留原有骨骼、毛发和待机动作，重定骨架并增加四足行走、冲刺和受光反应。
- 声场、犬吠、低吼和脚步均取自上文所列的项目录音。Level 1 使用 subspaceaudio 的 [Post Apocalyptic Wastelands](https://opengameart.org/content/horror-atmosphere)，CC0。UE 版沿用原录音，转换为 PCM 后导入。

### UE5 · Level 69 苦难之路

- 高架下的沥青来自 Amal Kumar 的 [Worn Asphalt](https://polyhaven.com/a/worn_asphalt) 与 Dimitrios Savva 的 [Road Damaged 2](https://polyhaven.com/a/road_damaged_2)。挡墙使用 Dimitrios Savva、Rico Cilliers 的 [Preconcrete Wall 001 Long](https://polyhaven.com/a/preconcrete_wall_001_long) 和 Dario Barresi 的 [Wet Mossy Concrete Wall](https://polyhaven.com/a/wet_mossy_concrete_wall)。[Poly Haven CC0](https://polyhaven.com/license)，[四组照片材质及校验值](Unreal/DeadAir/Scans/Cutting/sources.json)。
- 前挡风玻璃的水滴法线和遮罩来自 [TextureCan · Others 0004](https://www.texturecan.com/details/155/)，按 [CC0](https://www.texturecan.com/terms/) 使用。[下载地址、原压缩包和文件校验值](Unreal/DeadAir/Scans/Windscreen/sources.json)。
- [四车道路面](https://tevy.dev/models/four-lane-city-road-12-m)、[路堑](https://tevy.dev/models/road-cutting)、[围墙](https://tevy.dev/models/concrete-wall)、[护栏](https://tevy.dev/models/guardrail-section)、[端头](https://tevy.dev/models/guardrail-end)、[反光钉](https://tevy.dev/models/road-stud)、[高架桥](https://tevy.dev/models/concrete-overpass)、[隔离墩](https://tevy.dev/models/concrete-block-barricade)、[路灯](https://tevy.dev/models/highway-street-light)、[隧道](https://tevy.dev/models/tunnel-portal) 来自 Tevy，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 使用。采用 LOD 0，解码压缩网格与贴图，分离洞口和隧道衬砌，路面保留原网格的车道漆和反光钉位置。[来源、版本与校验值](Unreal/DeadAir/Scans/Highway/sources.json)。
- 沿用上文署名的 Car Concept，分离方向盘、雨刷和风挡，按车内视点调整高度。Tzapfron 的 [Smiler Backrooms Entity 3 Rigged](https://sketchfab.com/3d-models/7986a34f78284cd1bab0be8a65a28f04) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用，保留骨骼并重新展 UV，用 Rob Tuytel 的 [Brown Leather](https://polyhaven.com/a/brown_leather) 扫描补充近处纹理与粗糙度，加入新的步态。配乐沿用 Kevin MacLeod 的 The Dread 和项目内已署名的音效，转为 PCM 导入。

### UE5 · Level 9 郊区

- 住宅、路肩和人行道使用 [Poly Haven 的 CC0 照片扫描](https://polyhaven.com/license)。Rob Tuytel 的 [Distressed Painted Planks](https://polyhaven.com/a/distressed_painted_planks)、[Roof Slates 03](https://polyhaven.com/a/roof_slates_03)、[Brown Mud Leaves 01](https://polyhaven.com/a/brown_mud_leaves_01)，Dimitrios Savva 的 [Wood Floor Worn](https://polyhaven.com/a/wood_floor_worn)，Charlotte Baglioni 的 [Leafy Grass](https://polyhaven.com/a/leafy_grass) 和 [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02)。[18 张原始贴图的链接、尺寸与校验值](Unreal/DeadAir/Scans/Verge/sources.json)。沥青和洞口与 Level 69 共用。
- [死亡飞蛾](https://backrooms-wiki.wikidot.com/entity-4)的设定和授权沿用下文 Level 5 条目。Jake.Hatt 的 [Moth Creature](https://sketchfab.com/3d-models/295df2b020dd4157bd84b67a8a142179) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。沿用旅馆分离过四片翼的模型与已署名录音，调整尺寸、拍翅节奏和飞行路线。手电接力和门廊诱导是《失频》的玩法。
- 住宅、车库和小件来自 Tevy，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 使用。保留 LOD 0，解码网格和贴图，按原铰链拆开活动门，按建筑模数分出墙体、楼梯和楼板。[来源、版本与校验值](Unreal/DeadAir/Scans/Suburb/sources.json)。
- [树篱](https://tevy.dev/models/clipped-hedge-straight)、[车库](https://tevy.dev/models/garage)、[内隔墙](https://tevy.dev/models/interior-wall-kit)、[电箱](https://tevy.dev/models/junction-box-cluster)、[地柜](https://tevy.dev/models/kitchen-base-units)、[吊柜](https://tevy.dev/models/kitchen-wall-units)、[信箱](https://tevy.dev/models/mailbox)、[门框和门扇](https://tevy.dev/models/nordic-house-wall-door)。
- [窗墙](https://tevy.dev/models/nordic-house-wall-window)、[外墙](https://tevy.dev/models/nordic-house-wall)、[烟囱](https://tevy.dev/models/red-wooden-house-chimney)、[楼梯井](https://tevy.dev/models/red-wooden-house-floor-stairwell)、[山墙](https://tevy.dev/models/red-wooden-house-gable-wall)、[墙角](https://tevy.dev/models/red-wooden-house-outer-corner)、[松木地板](https://tevy.dev/models/red-wooden-house-pine-floor)、[门廊台阶](https://tevy.dev/models/red-wooden-house-porch-deck)。
- [门廊雨棚](https://tevy.dev/models/red-wooden-house-porch-roof)、[屋面](https://tevy.dev/models/red-wooden-house-roof-section)、[楼梯](https://tevy.dev/models/red-wooden-house-stairs)、[冰箱](https://tevy.dev/models/refrigerator)、[单人床](https://tevy.dev/models/rumpled-single-bed)、[窗帘](https://tevy.dev/models/sheer-linen-curtains-open)、[衣柜](https://tevy.dev/models/wardrobe)、[双联开关](https://tevy.dev/models/white-double-light-switch)。
- 家具、收音机和街道扫描件沿用上文署名的 Poly Haven 素材。配乐沿用 Tsorthan Grove 的 Last House on the Left，门锁、积水、犬吠和录音机声取自原版已署名的录音，转为 PCM 导入。郊区沿用上文 Level 9 设定和许可，房屋布局、灯光选台与车库联动为本作设计。

### UE5 · Level 11 无垠城市 · 公交站与行人过街

[Poly Haven](https://polyhaven.com/license)，CC0 1.0。Rob Tuytel 的沥青、分层混凝土和涂漆混凝土，Charlotte Baglioni 的混凝土路砖，Dimitrios Savva 的维修车道、与 Rico Cilliers 制作的混凝土裂纹和锈蚀金属，Dario Barresi、Rico Cilliers 和 Charlotte Baglioni 制作的金属卷帘。八组原图、作者、尺寸和校验值见 [Crosswalk 清单](Unreal/DeadAir/Scans/Crosswalk/sources.json)。过街开关复用停车场已归档的拉杆、外壳和独立转轴。

### UE5 · Level 109 霓虹医院 · 留观室与联络电话

[Poly Haven](https://polyhaven.com/license)，CC0 1.0。Amal Kumar 的水磨石、涂料与橡胶地砖，Jenelle van Heerden 和 Sergej Majboroda 的长条釉面砖，Rob Tuytel 的涂漆金属板，colormass 和 Rico Cilliers 的针织棉，Dario Barresi 和 Charlotte Baglioni 的混凝土，以及 eye-candy.xyz 的路面。沿用黄厅的吊顶、动画镇纸张、旅馆的水泥和磨坊的磨损漆面。[作者及原文件](Unreal/DeadAir/Scans/Orderly/sources.json)。

### UE5 · Level 54 螺旋楼梯间 · 井壁、踏板与空游鱼

[Mint 大西洋鲑鱼](https://mint.gg/free-3d-models/atlantic-salmon)，CC0 1.0。保留源网格、颜色、法线和组合遮罩，鱼尾摆动、浮游和潮汐联动由本作实现。[文件记录](Unreal/DeadAir/Scans/Shoal/sources.json)。

[Poly Haven](https://polyhaven.com/license) CC0 1.0。Dimitrios Savva 和 Rico Cilliers 的风化木板，Rob Tuytel 的涂漆木板、锈钢和蓝色地砖，Amal Kumar 的受损抹灰和锈铁皮，Charlotte Baglioni 的旧油毡。另用 Shore 的蓝灰泥和 Mill 的防滑钢板。[原始网址、作者与校验值](Unreal/DeadAir/Scans/Ballast/sources.json)。

### UE5 · Level 5 恐怖旅馆 · 材质与水阀

[Poly Haven](https://polyhaven.com/license) CC0 1.0。Rohit Seervi 的地毯，colormass、Rico Cilliers 的亚麻布，Rob Tuytel 的大理石、铆接钢板和砖墙，Amal Kumar 的旧红灰泥，Jenelle van Heerden 的胡桃木饰面以及 Dimitrios Savva 的水泥地面。见[作者信息、下载地址和文件校验值](Unreal/DeadAir/Scans/Porter/sources.json)。布草间的放水阀沿用机房的实物模型。

### UE5 · Level 74 舞台惊魂 · 材质与服装

[Poly Haven](https://polyhaven.com/license) CC0 1.0。幕布和衣料选自 colormass 与 Rico Cilliers 的天鹅绒、提花织物。池座拼花木地板来自 Jenelle van Heerden 与 Sergej Majboroda。Dimitrios Savva 的木饰板，Dario Barresi、Dimitrios Savva 与 Rico Cilliers 的深色木材，Amal Kumar 的花纹粉墙与旧漆，以及 Dimitrios Savva 与 Rico Cilliers 的磨损混凝土用于厅堂和台下。见[来源和文件校验值](Unreal/DeadAir/Scans/Footlights/sources.json)。观众沿用已列明许可的骨骼和动画，隐藏背架、气罐与软管。

### UE5 · Level 94 动画镇

来自 [Poly Haven](https://polyhaven.com/license) 的 CC0 1.0 照片扫描，见[作者、规格、下载地址及文件校验值](Unreal/DeadAir/Scans/Toytown/sources.json)。Rob Tuytel 的城砖、板岩、旧墙纸和草径，Charlotte Baglioni 的铺路石，Sơn Nguyễn 的青苔石路，以及 Jenelle van Heerden、Sergej Majboroda 的人字拼木地板。房屋沿用郊区的木挂板与屋瓦，旋转木马与琴房保留原模型的贴图。

### UE5 · Level 10 丰裕

- 以下照片扫描来自 [Poly Haven](https://polyhaven.com/license)，按 CC0 1.0 使用。[原作者、原始尺寸、下载地址及校验值](Unreal/DeadAir/Scans/Furrow/sources.json)随包保留。Amal Kumar 提供[田垄](https://polyhaven.com/a/farm_furrows)、[泥地车辙](https://polyhaven.com/a/muddy_tracks)、[旧金属](https://polyhaven.com/a/rusty_metal_05)和[深色木板](https://polyhaven.com/a/dark_wooden_planks)。Rob Tuytel 提供[湿泥](https://polyhaven.com/a/brown_mud_03)，Dimitrios Savva 提供[旧木外墙](https://polyhaven.com/a/weathered_plank_siding)，Charlotte Baglioni 提供[波纹铁皮](https://polyhaven.com/a/corrugated_iron_03)。
- 田边麦穗用 [Tevy · Wheat Field Patch](https://tevy.dev/models/wheat-patch)。塘边管口沿用 Level 3 的管件，草丛和岸边杂物复用下文灯塔与海滩的 CC0 模型。

- 沿用上文 Level 10 的授权、场景设定、原版录音和[农具素材](public/field/sources.json)。拆分了风泵转轴、叶轮、分水槽、农具房与谷仓门扇，移除谷仓内部拍摄用的遮挡盒。风泵、胶片放映和地下震动追踪是本作设计。
- Tevy 的[水塔](https://tevy.dev/models/water-tower)、[橡木桶](https://tevy.dev/models/wooden-barrel)、[折叠屏风](https://tevy.dev/models/torn-hospital-privacy-screen)和[土丘](https://tevy.dev/models/low-termite-mound)按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 使用。采用完整网格并解码贴图。[下载地址与校验值](Unreal/DeadAir/Scans/Harvest/sources.json)。
- [16mm film reel 24cm](https://www.thingiverse.com/thing:5626561) 由 Jan De Nef（Sto_Efer）创作，依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。[原始存档](https://archive.org/details/thingiverse-5626561)中提取侧盘和芯轴，统一毫米单位、装配、展开 UV，使用上列 John Hutcheson 的 Rusted Wheel Rim 01 表面贴图。未使用其车轮模型。

### UE5 · Level 74 舞台惊魂

- [Level 74](https://backrooms-wiki.wikidot.com/level-74) 的作者及许可沿用上文层级清单。观众、演员与面具的作者和原件见 2.20 外部角色模型。补绑头发、裙摆与面具，重新编排谢幕、追逐、落座和鼓掌动作。节目单、追光辨认、换景与藏身规则为本作设计。
- Tevy 的[舞台桁架、吊挂与摇头灯](https://tevy.dev/models/concert-stage)、[幕布](https://tevy.dev/models/linen-curtains-closed)、[座椅](https://tevy.dev/models/restaurant-chair)、[黄铜绳栏](https://tevy.dev/models/brass-rope-barrier)、酒店过道的[护墙](https://tevy.dev/models/hotel-corridor-wall)、[地毯](https://tevy.dev/models/hotel-corridor-floor)与[顶棚](https://tevy.dev/models/hotel-corridor-ceiling)采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[文件与校验值](Unreal/DeadAir/Scans/Stage/sources.json)保留原始 LOD 0 和解码副本的摘要。

### UE5 · Level 5 恐怖旅馆

- [Level 5 – Terror Hotel](https://backrooms-wiki.wikidot.com/level-5) 由 Stretchsterz 创作，[Entity 4 – Deathmoths](https://backrooms-wiki.wikidot.com/entity-4) 由 DrAkimoto 创作。相关设定及其改编遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。寄存单、诱蛾取钥匙、电梯误停与排风机制为本作设计。
- Tevy 提供大厅的[拱窗](https://tevy.dev/models/bank-lobby-arched-window-wall)、[藻井](https://tevy.dev/models/bank-lobby-coffered-ceiling)、[地拼花](https://tevy.dev/models/bank-lobby-floor-tile)、[石柱](https://tevy.dev/models/bank-lobby-fluted-column)、[大理石墙](https://tevy.dev/models/bank-lobby-marble-wall)、[前台](https://tevy.dev/models/reception-desk)、[铜镜](https://tevy.dev/models/round-brass-mirror)、[地毯](https://tevy.dev/models/crimson-runner-rug)、[烛台](https://tevy.dev/models/brass-candelabra)和[壁灯](https://tevy.dev/models/brass-wall-sconce)，以及[走廊灯](https://tevy.dev/models/hotel-corridor-wall-lamp)、[客房门](https://tevy.dev/models/hotel-corridor-door-wall)、[电梯厅](https://tevy.dev/models/hotel-corridor-lift-lobby)、[布草篮](https://tevy.dev/models/laundry-basket)与[钥匙](https://tevy.dev/models/brass-door-key-on-ring)。使用原始 LOD 0，解码纹理，拆出门扇、柜台及两片轿门，切除原有封底。
- 牌桌使用 Grab3D 的[麻将牌](https://grab3d.com/models/toys/mahjong-tile-set/)。上述 Tevy 和 Grab3D 素材均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 使用。[原件、下载地址与校验值](Unreal/DeadAir/Scans/Hotel/sources.json)。
- Jake.Hatt 的 [Moth Creature](https://sketchfab.com/3d-models/295df2b020dd4157bd84b67a8a142179) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。沿用上表原件，删除翼外的辅助几何，将躯干与四片翅膀分离，重设尺寸、转轴和飞行动作。吊灯沿用 Kirill Sannikov 的 Chinese Chandelier。音乐和声效沿用仓库内已署名的录音，转换为 PCM。

## UE5 · Level 54 海窗与楼梯井

以下 13 件模型来自 Tevy，按 CC0 1.0 使用。保留原始最高细节网格，解码压缩纹理。楼梯按井壁净宽安装，独立斜面负责角色与猎犬碰撞。原始文件、散列与三角面数见 [Tide 清单](Unreal/DeadAir/Scans/Tide/sources.json)。

- [oak interior staircase](https://tevy.dev/models/oak-interior-staircase)
- [red wooden house porch railing](https://tevy.dev/models/red-wooden-house-porch-railing)
- [storm lantern](https://tevy.dev/models/storm-lantern)
- [plaster window lining 2 m](https://tevy.dev/models/plaster-window-lining-2-m)
- [wooden footbridge](https://tevy.dev/models/wooden-footbridge)
- [coiled rope](https://tevy.dev/models/coiled-rope)
- [rowboat](https://tevy.dev/models/rowboat)
- [salvage workbench](https://tevy.dev/models/salvage-workbench)
- [abandoned hospital gurney](https://tevy.dev/models/abandoned-hospital-gurney)
- [abandoned folding wheelchair](https://tevy.dev/models/abandoned-folding-wheelchair)
- [abandoned instrument trolley](https://tevy.dev/models/abandoned-instrument-trolley)
- [oak plank bench](https://tevy.dev/models/oak-plank-bench)
- [ship anchor](https://tevy.dev/models/ship-anchor)

## UE5 · Level 109 霓虹医院

[Level 109](https://backrooms-wiki.wikidot.com/level-109) 由 MyrandFox 改写自 Jord4546 的原作，[中文译本](https://backrooms-wiki-cn.wikidot.com/level-109)由 chara__the__dreemurr 翻译。[Entity 5](https://backrooms-wiki.wikidot.com/entity-5) 原作 Kekcroc，TrailmixNCocoa 重写。相关设定与改编按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。留观病床、双层底片、院内调度和通向城市的救护车道为游戏新增内容。

肢团改编自 DM-913 的 [Lesser Cyclops Variant Rig](https://sketchfab.com/3d-models/40d31731af1b46b59addd81ed5750db0)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保留原有皮肤、骨骼与潜伏动作，用原模型的双臂、手指和腿部骨骼制作撑地、折身与伸臂动作。

阅片室与病区灯箱使用 Dr. Jochen Lengerke 的[手部影像](https://commons.wikimedia.org/wiki/File:Xray_hand.jpg)（作者释入公有领域）和 Stillwaterising 的[胸部影像](https://commons.wikimedia.org/wiki/File:Chest_Xray_PA_3-8-2010.png)（CC0）。保留两张原片，冷色透照、叠片和定位标记由 UE 材质和场景提供。

以下 24 项为 Tevy 的 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 资产。下载最高细节的 GLB，解码网格及纹理。病房分出四张床、监护器、顶板和两扇门，接待台移除了背板。见[来源页、原件散列及解码后散列](Unreal/DeadAir/Scans/Ward/sources.json)。

- [hospital ward](https://tevy.dev/models/hospital-ward)、[abandoned hospital set](https://tevy.dev/models/abandoned-hospital-set)、[ambulance](https://tevy.dev/models/ambulance)、[wrecked ambulance](https://tevy.dev/models/wrecked-ambulance)。
- [hospital building](https://tevy.dev/models/hospital-building)、[reception desk](https://tevy.dev/models/reception-desk)、[lab sink bench](https://tevy.dev/models/lab-sink-bench)、[lab island bench](https://tevy.dev/models/lab-island-bench)。
- [lab drawer bench](https://tevy.dev/models/lab-drawer-bench)、[office chair](https://tevy.dev/models/office-chair)、[office desk](https://tevy.dev/models/office-desk)、[office desk phone](https://tevy.dev/models/office-desk-phone)。
- [office laser printer](https://tevy.dev/models/office-laser-printer)、[desktop monitor](https://tevy.dev/models/desktop-monitor)、[wall clock](https://tevy.dev/models/wall-clock)、[locker room tall lockers](https://tevy.dev/models/locker-room-tall-lockers)。
- [stainless wall hand sink](https://tevy.dev/models/stainless-wall-hand-sink)、[torn hospital privacy screen](https://tevy.dev/models/torn-hospital-privacy-screen)、[compound microscope](https://tevy.dev/models/compound-microscope)、[specimen jar shelf](https://tevy.dev/models/specimen-jar-shelf)。
- [lab chest freezer](https://tevy.dev/models/lab-chest-freezer)、[city bus](https://tevy.dev/models/city-bus)、[office tower](https://tevy.dev/models/office-tower)、[test tube rack](https://tevy.dev/models/test-tube-rack)。

## UE5 · Level 11 无垠城市

[中文档案](https://backrooms-wiki-cn.wikidot.com/level-11)由 u/Nerdykiddo4884 原作、Stretchsterz 重写、Kelf 翻译。层级及相关设定改编按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。改线车票、过街引导、车上请求停车和排水井机关是《失频》的关卡设计。

下列模型来自 Tevy，许可为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。原始 GLB 使用最高细节版本，保留材质和纹理，解码网格及纹理后入库。低地板公交分离车门和四只车轮，交通灯分离灯壳，井盖单独活动。[模型链接和校验值](Unreal/DeadAir/Scans/City/sources.json)包含下载文件、入库版本和三角面数。15 个标有 library 的条目复用[原有城市模型](public/city/sources.json)、[排队护栏](public/airport/sources.json)和[井筒](public/sewer/sources.json)，其余 14 个保存在 UE 工程中。人行道、路面和天空分别使用 Poly Haven 的 [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02)、[Asphalt 02](https://polyhaven.com/a/asphalt_02)、[Farm Field PureSky](https://polyhaven.com/a/farm_field_puresky) 和 [Rooftop Day](https://polyhaven.com/a/rooftop_day)，许可为 CC0 1.0。

- [bicycle parking set](https://tevy.dev/models/bicycle-parking-set)、[black steel street bollard](https://tevy.dev/models/black-steel-street-bollard)、[blue wooden sawhorse barrier](https://tevy.dev/models/blue-wooden-sawhorse-barrier)、[brick sewer tunnel ladder shaft](https://tevy.dev/models/brick-sewer-tunnel-ladder-shaft)。
- [bus stop](https://tevy.dev/models/bus-stop)、[concrete planter](https://tevy.dev/models/concrete-planter)、[corner shop block](https://tevy.dev/models/corner-shop-block)、[delivery scooter](https://tevy.dev/models/delivery-scooter)。
- [delivery van](https://tevy.dev/models/delivery-van)、[drink vending machine white](https://tevy.dev/models/drink-vending-machine-white)、[elevated expressway straight](https://tevy.dev/models/elevated-expressway-straight)、[four lane road refuge island](https://tevy.dev/models/four-lane-road-refuge-island)。
- [horizontal traffic signal](https://tevy.dev/models/horizontal-traffic-signal)、[korean apartment tower](https://tevy.dev/models/korean-apartment-tower)、[mixed tenant block](https://tevy.dev/models/mixed-tenant-block)、[newsstand kiosk](https://tevy.dev/models/newsstand-kiosk)。
- [non step city bus](https://tevy.dev/models/non-step-city-bus)、[pedestrian guardrail straight](https://tevy.dev/models/pedestrian-guardrail-straight)、[pencil building](https://tevy.dev/models/pencil-building)、[photo id access card](https://tevy.dev/models/photo-id-access-card)。
- [plane tree](https://tevy.dev/models/plane-tree)、[roof water tower](https://tevy.dev/models/roof-water-tower)、[steel crowd control barrier](https://tevy.dev/models/steel-crowd-control-barrier)、[street food stall cart](https://tevy.dev/models/street-food-stall-cart)。
- [street recycling bin](https://tevy.dev/models/street-recycling-bin)、[traffic cone](https://tevy.dev/models/traffic-cone)、[traffic light](https://tevy.dev/models/traffic-light)、[traffic mirror post](https://tevy.dev/models/traffic-mirror-post)。
- [yellow taxi](https://tevy.dev/models/yellow-taxi)。

## UE5 · Level 34 下水道

### 排水渠与回汽井

[Poly Haven](https://polyhaven.com/license) 的 CC0 1.0 扫描素材。Dimitrios Savva 拍摄的[混砌老砖](https://polyhaven.com/a/mixed_brick_wall)和[砂岩](https://polyhaven.com/a/mossy_sandstone)，Amal Kumar 的[苔石墙](https://polyhaven.com/a/mossy_stone_wall)和[锈蚀涂漆金属](https://polyhaven.com/a/rusty_metal_03)，Rob Tuytel 的[厂房砖](https://polyhaven.com/a/factory_brick)、[砂砾淤泥](https://polyhaven.com/a/brown_mud_rocks_01)、[旧混凝土](https://polyhaven.com/a/dirty_concrete)和[破损地坪](https://polyhaven.com/a/damaged_concrete_floor_02)。[原件清单](Unreal/DeadAir/Scans/Outfall/sources.json)记录每张贴图的下载地址、尺寸和摘要。另外复用 Dario Barresi 的[潮湿混凝土](https://polyhaven.com/a/wet_mossy_concrete_wall)做渗水斑，Ulan Cabanilla 的[金属油壶](https://polyhaven.com/a/metal_jerrycan_green)作为水沟中的漂流诱饵，均为 CC0 1.0。

### 砖拱、机械和生物

层级和改编沿用[下水道署名](#level-34--下水道)。工具从[原件目录](public/sewer/sources.json)校验原始文件。Nyilonelycompany 的 [Rat 🐀 (Test )Free](https://sketchfab.com/3d-models/rat-test-free-f47fd7f41b0943359a9c7683d9bd600f) 遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。重建骨骼坐标，沿用嗅探动作，补作四足步态和尾部运动。猎犬、笑魇沿用[本作角色](public/cast/credits.txt)的署名和许可。音乐沿用项目内已授权的 Anxiety，音效沿用原有水流、铁链、阀门和实体录音。

- Poly Haven 的 [Dark Brick Wall](https://polyhaven.com/a/dark_brick_wall)、[Concrete Moss](https://polyhaven.com/a/concrete_moss)、[Brown Mud 03](https://polyhaven.com/a/brown_mud_03) 均为 CC0 1.0。重新展开砖拱和石台的 UV，按实物尺度覆盖原模型，保留金属配件的材质。
- Tevy 的 [直段](https://tevy.dev/models/brick-sewer-tunnel-straight)、[转角](https://tevy.dev/models/brick-sewer-tunnel-corner)、[岔口](https://tevy.dev/models/brick-sewer-tunnel-t-junction)、[格栅端](https://tevy.dev/models/brick-sewer-tunnel-dead-end)、[管口](https://tevy.dev/models/brick-sewer-tunnel-pipe-outlet)、[梯井](https://tevy.dev/models/brick-sewer-tunnel-ladder-shaft) 均为 CC0 1.0。拆掉源水面，直段另做一版压低的砖拱。
- 同为 Tevy CC0 1.0 的[扳手](https://tevy.dev/models/combination-wrench)、[沙袋](https://tevy.dev/models/sandbag-wall-straight)、[伸缩梯](https://tevy.dev/models/extension-ladder)、[小碎石堆](https://tevy.dev/models/rubble-heap-small)、[中碎石堆](https://tevy.dev/models/rubble-heap-medium)和[锅炉间](https://tevy.dev/models/boiler-room)。从锅炉房分离阀轮和炉体。
- 复用动画镇的[垂苔](public/garden/sources.json)和[苔石](public/island/sources.json)，两件均为 CC0 1.0。沿漏水的井壁布置，保留原件贴图。

## UE5 · Level 2 废弃公共带

### 回油间与分电踏板

[Poly Haven](https://polyhaven.com/license) 的八套 CC0 1.0 素材。Dimitrios Savva 的[旧漆砖](https://polyhaven.com/a/painted_worn_brick)和[机库地坪](https://polyhaven.com/a/hangar_concrete_floor)，与 Dario Barresi 合作的[绿漆水泥](https://polyhaven.com/a/painted_concrete)，与 Rico Cilliers 合作的[旧灰泥](https://polyhaven.com/a/concrete_wall_003)。Amal Kumar 的[锈蚀钢板](https://polyhaven.com/a/rusty_metal_04)和[剥落混凝土](https://polyhaven.com/a/damaged_concrete_floor_03)，Rob Tuytel 的[防滑板](https://polyhaven.com/a/metal_plate)，Jenelle van Heerden 和 Sergej Majboroda 的[瓦楞铁皮](https://polyhaven.com/a/corrugated_iron_02)。[逐张来源、尺寸和 SHA-256](Unreal/DeadAir/Scans/Feedline/sources.json)。

分电箱沿用 Level 0 配电间的栅板、刀闸、箱盖和线束，踏板灯和远端试灯从笼灯套件中选出已装配的 B 款，保留原来的 UV，复用 Level 10 导入的纹理。原件分别见[配电间](Unreal/DeadAir/Scans/Switchroom/sources.json)和 Ulan Cabanilla 的 [Industrial Caged Sconce](https://polyhaven.com/a/industrial_caged_sconce)。开关声及电流声沿用管廊的录音。


[中文档案](https://backrooms-wiki-cn.wikidot.com/level-2)与[英文档案](https://backrooms-wiki.wikidot.com/level-2)描述了停电后的管廊、检修车、笑魇和通往办公室的门。作品署名见[层级考据](docs/层级考据.md#层级与社区讨论)，设定改编依 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。[笑魇档案](https://backrooms-wiki.wikidot.com/entity-3)提供了灯光、目光和声音的行为参考。检修车掩护、配重桥和工作灯诱敌为《失频》的关卡设计。笑魇网格复用 [Tzapfron 的角色](https://sketchfab.com/3d-models/7986a34f78284cd1bab0be8a65a28f04)，CC BY 4.0，按本作比例和骨架动作重新绑定。音乐和音效沿用项目的已授权本地录音。

- [原件清单和校验值](Unreal/DeadAir/Scans/Utility/sources.json)记录了下载地址、解码后的模型和纹理。Tevy 模型均为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)，使用最高细节版本。分离[炼油装置](https://tevy.dev/models/refinery-unit)和[储气罐](https://tevy.dev/models/gas-tanks)的换热器、泵列、输送管架、风冷器和分离塔。沿用[叉车](https://tevy.dev/models/forklift)、[排汽管](https://tevy.dev/models/steam-stack)、[带板脚手架](https://tevy.dev/models/scaffolding-boarded-lift)、[落地支架](https://tevy.dev/models/scaffolding-ground-bay)、[带盖推车](https://tevy.dev/models/cash-cart)。
- 墙面和钢构使用 Poly Haven 的 [Concrete Wall 006](https://polyhaven.com/a/concrete_wall_006) 与 [Rusty Metal 02](https://polyhaven.com/a/rusty_metal_02)，CC0 1.0。两套均保留 2K 原始颜色、法线与 ARM 贴图。移动检修车使用同一来源的[工业货车](https://polyhaven.com/a/industrial_storage_cart)，加装挡板和制动杆。

## UE5 · Level 4 废弃办公室

暗房、交换台和登记窗使用 [Poly Haven 的 CC0 扫描](https://polyhaven.com/license)。Dimitrios Savva 的[蓝灰抹墙](https://polyhaven.com/a/blue_plaster_wall)与[磨损灰泥](https://polyhaven.com/a/worn_plaster_wall)，他与 Rico Cilliers 合作的[旧木桌](https://polyhaven.com/a/wood_table_worn)，Rob Tuytel 的[灰泥](https://polyhaven.com/a/grey_plaster_02)、[棕色地胶](https://polyhaven.com/a/linoleum_brown)、[棕皮革](https://polyhaven.com/a/brown_leather)和[胶合板](https://polyhaven.com/a/plywood)，以及 Amal Kumar 的[花岗岩地砖](https://polyhaven.com/a/granite_tile_04)共八组。[原图地址、尺寸、作者和校验值](Unreal/DeadAir/Scans/ContactDesk/sources.json)与贴图一同归档。地毯和框料沿用旅馆与管廊已收录的素材。定影后的桌面照片由游戏直接拍摄。

- 沿用[原版考据和作者信息](docs/夜班录像.md#level-4--废弃办公室)。黑窗、亮窗与钝人取材自 [Level 4](https://backrooms-wiki-cn.wikidot.com/level-4)。登记底片与暗房、录音和登机的串联为本作设计。
- Tevy 的 [百叶窗](https://tevy.dev/models/wooden-venetian-blind)、[柜台](https://tevy.dev/models/bank-teller-counter)、[麦克风](https://tevy.dev/models/microphone-set)、[浅盘](https://tevy.dev/models/paint-tray)、[相机](https://tevy.dev/models/digital-camera)、[三脚架](https://tevy.dev/models/camera-tripod)、[证件卡](https://tevy.dev/models/photo-id-access-card)、[衣钩](https://tevy.dev/models/oak-coat-hook-rail)、[长凳](https://tevy.dev/models/locker-room-coat-rail-bench)和[行李牵引车](https://tevy.dev/models/baggage-tractor)均按 CC0 1.0 使用。使用 LOD 0 并解码网格和纹理，百叶窗、浅盘、三脚架、牵引车与原版素材库共用原件。办公桌椅、售货机、电话与录音设备复用上文所列素材。
- 地毯和漆墙取自 Poly Haven 的 [Dirty Carpet](https://polyhaven.com/a/dirty_carpet) 与 [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall)，CC0 1.0。保留 2K 颜色、法线和 ARM。[来源及校验值](Unreal/DeadAir/Scans/Office/sources.json)。
- 钝人采用上文 DJMaesen 的 [Ghoul](https://sketchfab.com/3d-models/f37f43b23fd541df8a2926571acfce70)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保留原蒙皮与纹理，提取待机、行走及奔跑循环，消除源动画前移，重设尺寸与材质响应。底乐沿用本地已授权的 [Overture](https://opengameart.org/content/horror-music)（CC0），追击使用原版钝人录音，脚步、呼吸、碎玻璃及磁带等来自上文录音库。

## UE5 · Level 36 永恒机场

行李厅和候机楼使用 [Poly Haven 的 CC0 实拍材质](https://polyhaven.com/license)。Charlotte Baglioni 提供[花岗岩](https://polyhaven.com/a/granite_tile_03)，Rob Tuytel 提供[机坪沥青](https://polyhaven.com/a/aerial_asphalt_01)、[墙灰](https://polyhaven.com/a/grey_plaster_03)、[大砖](https://polyhaven.com/a/large_floor_tiles_02)和[座椅皮革](https://polyhaven.com/a/leather_white)，Dario Barresi 与 Dimitrios Savva 提供[擦伤水泥](https://polyhaven.com/a/scuffed_cement)，Amal Kumar 提供[廊桥压型板](https://polyhaven.com/a/box_profile_metal_sheet)，Jenelle van Heerden 与 Sergej Majboroda 提供[沥青细部](https://polyhaven.com/a/asphalt_04)。行李捆带沿用旅馆收录的[粗麻布](https://polyhaven.com/a/rough_linen)。另沿用医院的水磨石、橡胶、旅馆的石材、金属板、街道的标线和管廊的旧钢。[原文件、作者、尺寸与校验值](Unreal/DeadAir/Scans/Concourse/sources.json)已随工程保存。

- 候机楼玻璃、步道踏板和 Level 46 风积沙的微表面使用 ambientCG 的 [Surface Imperfections 013](https://ambientcg.com/a/SurfaceImperfections013) 和 [Surface Imperfections 017](https://ambientcg.com/a/SurfaceImperfections017)，按 [CC0 1.0](https://docs.ambientcg.com/license/) 使用。[2K 原件、下载地址和校验值](Unreal/DeadAir/Scans/Crossing/sources.json)。

- 沿用[原层级署名](docs/层级考据.md#level-36--永恒机场)、[机场素材库](public/airport/sources.json)与上文已授权的本地录音。航班编排、识别标志及通行条件为游戏改编。
- 新引入 Tevy [塔台](https://tevy.dev/models/control-tower)、[客梯车](https://tevy.dev/models/airstair-truck)、[牵引车](https://tevy.dev/models/pushback-tug)、[油罐车](https://tevy.dev/models/fuel-truck)和[支线客机](https://tevy.dev/models/regional-turboprop)，保留 LOD 0。[来源、原件校验值和转换记录](Unreal/DeadAir/Scans/Airport/sources.json)。地板采用 Poly Haven 的 [Granite Tile 02](https://polyhaven.com/a/granite_tile_02)，机坪采用 [Brushed Concrete 03](https://polyhaven.com/a/brushed_concrete_03)，天空来自 [Qwantani Late Afternoon](https://polyhaven.com/a/qwantani_late_afternoon_puresky)。
- 扶梯由 Tevy 的[原始扶梯](https://tevy.dev/models/escalator)分离出机身、踏面与踢板，保留贴图和网格。以上模型及贴图均为 CC0 1.0。
- 复用的 Tevy 机场设备包括[conveyor-roller-straight](https://tevy.dev/models/conveyor-roller-straight)、[conveyor-roller-curve](https://tevy.dev/models/conveyor-roller-curve)、[conveyor-belt-transfer](https://tevy.dev/models/conveyor-belt-transfer)、[metro-platform-bench](https://tevy.dev/models/metro-platform-bench)、[metro-platform-column](https://tevy.dev/models/metro-platform-column)、[empty-mall-skylight-ceiling](https://tevy.dev/models/empty-mall-skylight-ceiling)、[leather-banquette-bench](https://tevy.dev/models/leather-banquette-bench)、[coffee-bar-counter](https://tevy.dev/models/coffee-bar-counter)、[data-terminal](https://tevy.dev/models/data-terminal)、[ticket-gate-row](https://tevy.dev/models/ticket-gate-row)、[atm-kiosk](https://tevy.dev/models/atm-kiosk)、[floodlight-mast](https://tevy.dev/models/floodlight-mast)、[empty-mall-planter](https://tevy.dev/models/empty-mall-planter)、[blue-hand-trolley](https://tevy.dev/models/blue-hand-trolley)、[glass-table-display-case](https://tevy.dev/models/glass-table-display-case)、[jet-bridge](https://tevy.dev/models/jet-bridge)、[narrowbody-airliner](https://tevy.dev/models/narrowbody-airliner)、[business-jet](https://tevy.dev/models/business-jet)、[aircraft-hangar](https://tevy.dev/models/aircraft-hangar)、[empty-mall-bench](https://tevy.dev/models/empty-mall-bench)和[reception-desk](https://tevy.dev/models/reception-desk)。
- 候机钟与活动长针沿用 Tevy 的 [Wall Clock](https://tevy.dev/models/wall-clock)，复用仓库里的原模型，单独导出表盘和带配重的指针。
- 廊桥尽头的沙地取自 Poly Haven [Sand 03](https://polyhaven.com/a/sand_03)。断柱、陶罐和小石块沿用[沙漠素材](public/desert/sources.json)里的 Tevy [Broken Doric Column](https://tevy.dev/models/broken-doric-column)、[Broken Amphora](https://tevy.dev/models/broken-amphora)、[Small Sandstone Pebble](https://tevy.dev/models/small-sandstone-pebble)与 [Red Sandstone Fallen Slabs](https://tevy.dev/models/red-sandstone-fallen-slabs)，均为 CC0 1.0。

## UE5 · Level 46 阿拉伯沙漠

营地、旱沟、砂岩和沙灵皮肤上的裂纹使用 [Poly Haven 的 CC0 实拍扫描](https://polyhaven.com/license)。Rob Tuytel 提供[俯拍石地](https://polyhaven.com/a/aerial_ground_rock)、[车辙](https://polyhaven.com/a/dirt_aerial_02)、[干涸淤泥](https://polyhaven.com/a/dry_ground_01)、[碎石](https://polyhaven.com/a/dry_ground_rocks)和[砂岩裂缝](https://polyhaven.com/a/sandstone_cracks)，Dario Barresi 提供[细砾沙](https://polyhaven.com/a/sandy_gravel_02)，James Ray Cock、Jenelle van Heerden 和 Dario Barresi 提供[崖壁](https://polyhaven.com/a/cliff_side)，Dimitrios Savva 提供[风化砂岩](https://polyhaven.com/a/old_sandstone_02)。[原图、渠道、作者与文件校验](Unreal/DeadAir/Scans/Wadi/sources.json)随工程保存。泼水后直接在沙丘原材质上改变颜色、粗糙度和法线。

沙漠营地、风化石柱、量水器具、绿洲植被及雪线使用 Tevy 的 CC0 模型。原有模型沿用仓库沙漠、海岸及雪山素材登记，新增九件保留原始下载地址、摘要与解码后摘要，见 [新增素材清单](Unreal/DeadAir/Scans/Desert/sources.json)。模型按实物尺寸复核，合并静态网格，调整落地轴心。下列为本章首次登记的来源。

- [SpringJar](https://tevy.dev/models/painted-terracotta-amphora)
- [WaterJug](https://tevy.dev/models/standing-amphora)
- [SpillJug](https://tevy.dev/models/lying-amphora)
- [Pump](https://tevy.dev/models/pump-water-filter)
- [Bottle](https://tevy.dev/models/steel-canteen)
- [OilLamp](https://tevy.dev/models/clay-oil-lamp)
- [JarRack](https://tevy.dev/models/wooden-amphora-rack)
- [DuneArch](https://tevy.dev/models/red-sandstone-arch)
- [Mesa](https://tevy.dev/models/red-sandstone-mesa)
- [Hoodoo](https://tevy.dev/models/red-sandstone-hoodoo)
- [Ruins](https://tevy.dev/models/ruined-colonnade)
- [Drum](https://tevy.dev/models/fluted-doric-column-drum)
- [BrokenBase](https://tevy.dev/models/broken-statue-plinth)
- [Shaft](https://tevy.dev/models/fallen-doric-column)
- [Thorns](https://tevy.dev/models/savanna-thornbush)
- [Brush](https://tevy.dev/models/spreading-thornbush)
- [Withered](https://tevy.dev/models/dead-thornbush)
- [CampMast](https://tevy.dev/models/radio-mast-camp)
- [FieldTruck](https://tevy.dev/models/military-utility-vehicle)
- [Flysheet](https://tevy.dev/models/camping-tent)
- [Rucksack](https://tevy.dev/models/canvas-backpack-bedroll)
- [FirePit](https://tevy.dev/models/campfire-ring)
- [StoveBowl](https://tevy.dev/models/bronze-tripod-brazier)
- [Bedroll](https://tevy.dev/models/rolled-sleeping-bag)
- [WaterCan](https://tevy.dev/models/jerry-can)
- [Gunny](https://tevy.dev/models/sandbag-wall-curved)
- [WreckedCrate](https://tevy.dev/models/pine-supply-crate-broken)
- [DesertScope](https://tevy.dev/models/roof-prism-binoculars)
- [Compass](https://tevy.dev/models/baseplate-compass)
- [Platter](https://tevy.dev/models/ancient-coin-tray)
- [CreekStone](https://tevy.dev/models/sandstone-river-stone)
- [Acacia](https://tevy.dev/models/umbrella-acacia)
- [Agave](https://tevy.dev/models/agave-rosette)
- [DryTuft](https://tevy.dev/models/savanna-grass-patch)
- [Rush](https://tevy.dev/models/sedge-tuft)
- [SurveySheet](https://tevy.dev/models/open-parchment-scroll)
- [SurveyRoll](https://tevy.dev/models/rolled-parchment-map)
- [Butte](https://tevy.dev/models/sandstone-formation-set)
- [FieldStove](https://tevy.dev/models/canister-camp-stove)
- [SpringWell](https://tevy.dev/models/frontier-stone-well)
- [Kilim](https://tevy.dev/models/flatweave-kilim-rug)
- [Moraine](https://tevy.dev/models/snowy-boulder)
- [Snowbank](https://tevy.dev/models/snowbank)
- [FrostRidge](https://tevy.dev/models/mountain-ridge)

Poly Haven 的实拍天空与地表扫描使用 CC0 授权。地形另行建模，按沙丘堆积、裸岩和水线混合。

- [RoseDawn](https://polyhaven.com/a/qwantani_sunrise_puresky)
- [Zenith](https://polyhaven.com/a/qwantani_noon_puresky)
- [LeeSand](https://polyhaven.com/a/red_sand)
- [Gravel](https://polyhaven.com/a/sandy_gravel_02)
- [SandRock](https://polyhaven.com/a/sandstone_cracks)
- [Drift · Snow 02](https://polyhaven.com/a/snow_02) 用于山口由砂砾到积雪的过渡，三张 2K 贴图见[雪山素材来源](public/summit/sources.json)。

沙灵沿用 CatBYTE Studio 的 [Zombie The Burnt](https://sketchfab.com/3d-models/263514e15f3c4ef792796399876ca8a8)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。重新调整比例，整理骨骼动画并适配沙尘材质。关卡音乐沿用项目先前登记的 Kevin MacLeod《Gathering Darkness》及其授权。

关卡参考 [The Backrooms 中文维基的 Level 46 条目及修订记录](https://backrooms-wiki-cn.wikidot.com/level-46)，沿用其气候、避难及沙灵遇水退避设定，场景、量水和观测路线为本作重新设计。条目遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。

沙地单步录音来自 [worthahep88](https://freesound.org/people/worthahep88/sounds/319224/)，CC0 1.0。使用 [Luanti 的 Minetest Game 素材库](https://github.com/luanti-org/minetest_game/blob/master/mods/default/README.md)分出的三次落脚，UE 导入时转为单声道并淡出尾音。[原始文件与摘要](Unreal/DeadAir/Scans/Footfalls/sources.json)

## UE5 · Level 93 顶峰

雪山的近景和远景使用 [Poly Haven 的 CC0 实拍扫描](https://polyhaven.com/license)。Rob Tuytel 提供[风蚀雪](https://polyhaven.com/a/snow_01)、[积雪](https://polyhaven.com/a/snow_02)和[雪地航拍](https://polyhaven.com/a/snow_field_aerial)，eye-candy.xyz 提供[硬雪](https://polyhaven.com/a/snow_floor)，Amal Kumar 提供[深色岩石](https://polyhaven.com/a/dark_rock_02)，Dimitrios Savva 提供[碎岩](https://polyhaven.com/a/gray_rocks)和[岩壁](https://polyhaven.com/a/rock_face_04)，colormass 与 Rico Cilliers 提供[织物](https://polyhaven.com/a/denim_fabric_05)。[原始文件与校验值](Unreal/DeadAir/Scans/Whiteout/sources.json)包含底色、DirectX 法线及遮蔽、粗糙度和金属度通道。冰撑沿用排水渠锅炉阀轮、登山气瓶、雪地标杆、营地盘绳和管线层的泄压录音，伸缩杆、管接头与软管在 UE 中按通道尺寸组装。

本章采用 [TheAntarctic 的原作及 OWQzd3Rn_Neow 的中译](https://backrooms-wiki-cn.wikidot.com/level-93)，层级设定及改编依照 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 共享。搜救线路、保护绳、双冰道、中继台和通往木桥的出口由本作设计。

树线、露营器材和索桥使用 [Tevy](https://tevy.dev/) 的 CC0 模型，沿用沙漠中的雪岩、雪堆、山脊和帐篷。下列模型的源文件、下载地址和摘要见[顶峰清单](public/summit/sources.json)和[木桥清单](public/aerie/sources.json)。导入时合并静态子网格，调整朝向、轴心和帐篷颜色。另将雪堆模型的平切边压低，按坡面铺设，保留原始纹理、凹凸和雪痕。

- [snowy pine](https://tevy.dev/models/snowy-pine)、[snowy spruce](https://tevy.dev/models/snowy-spruce)、[dead spruce](https://tevy.dev/models/dead-spruce)、[snow marker pole](https://tevy.dev/models/snow-marker-pole)、[bowed snow marker pole](https://tevy.dev/models/bowed-snow-marker-pole)、[snow poles](https://tevy.dev/models/snow-poles)
- [mountain peak](https://tevy.dev/models/mountain-peak)、[rope bridge](https://tevy.dev/models/rope-bridge)、[storm lantern](https://tevy.dev/models/storm-lantern)、[snow shovel](https://tevy.dev/models/snow-shovel)、[skis in snow](https://tevy.dev/models/skis-in-snow)、[ski poles](https://tevy.dev/models/ski-poles)
- [hiking backpack](https://tevy.dev/models/hiking-backpack)、[propane cylinder](https://tevy.dev/models/propane-cylinder)、[first aid kit](https://tevy.dev/models/first-aid-kit)、[rooftop satellite dish small](https://tevy.dev/models/rooftop-satellite-dish-small)
- [frontier boardwalk section](https://tevy.dev/models/frontier-boardwalk-section)、[covered wooden bridge](https://tevy.dev/models/covered-wooden-bridge)、[white paper lantern string](https://tevy.dev/models/white-paper-lantern-string)、[red wooden house porch railing](https://tevy.dev/models/red-wooden-house-porch-railing)

山坡使用 Poly Haven 的 [Snow 01](https://polyhaven.com/a/snow_01)、[Snow 02](https://polyhaven.com/a/snow_02)、[Snow Field Aerial](https://polyhaven.com/a/snow_field_aerial) 和 [Dark Rock 02](https://polyhaven.com/a/dark_rock_02)，天气使用 [Snow Field Pure Sky](https://polyhaven.com/a/snow_field_puresky) 与 [Kloofendal Overcast Pure Sky](https://polyhaven.com/a/kloofendal_overcast_puresky)，均为 CC0。冰川使用 ambientCG [Ice003](https://ambientcg.com/view?id=Ice003) 原始 2K 底色、法线与粗糙度扫描，遵循 [CC0 1.0](https://docs.ambientcg.com/license/)，见[素材记录](Unreal/DeadAir/Scans/Ice003/source.json)。

Level 93 的营地、绳桥和山路补入 ambientCG 的 [Snow 013](https://ambientcg.com/a/Snow013) 踩痕和 [Snow 014](https://ambientcg.com/a/Snow014) 松雪。两套均为实地摄影测量素材，按 [CC0 1.0](https://docs.ambientcg.com/license/) 使用。[原始文件、通道与校验值](Unreal/DeadAir/Scans/Alpine/sources.json)。Level 63 的桥面另用上文 Surface Imperfections 013 表现受潮痕迹。

雪地录音由 [Ryding](https://freesound.org/people/Ryding/sounds/94337/) 提供，CC0 1.0。冰面录音由 [InspectorJ](https://freesound.org/people/InspectorJ/sounds/416967/) 提供，遵循 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。六段素材取自 [Luanti 的 Minetest Game 声音库](https://github.com/luanti-org/minetest_game/blob/master/mods/default/README.md)，导入时混为单声道、截取一次落脚并淡出。[来源及原件摘要](Unreal/DeadAir/Scans/AlpineSteps/sources.json)。关卡音乐沿用项目已登记的 Kevin MacLeod《Ice Demon》授权版本。

## UE5 · Level 63 宁静

桥面、扶手和长椅使用 [Poly Haven 的 CC0 实拍材料](https://polyhaven.com/license)。Jenelle van Heerden 提供[白橡木](https://polyhaven.com/a/white_oak_veneer)和[银橡木](https://polyhaven.com/a/silver_oak_veneer_02)，Dimitrios Savva 与 Rico Cilliers 提供[风化木板](https://polyhaven.com/a/weathered_brown_planks)。Amal Kumar 提供[暗色木板](https://polyhaven.com/a/dark_wooden_planks)和[腐叶](https://polyhaven.com/a/dry_decay_leaves)，Rob Tuytel 提供[积尘木板](https://polyhaven.com/a/wood_planks_dirt)和[旧绿木板](https://polyhaven.com/a/green_rough_planks)，Charlotte Baglioni 提供[柳树皮](https://polyhaven.com/a/bark_willow_02)。风中的叶片取自 Rob Tuytel 与 Rico Cilliers 的 [Island Tree 01](https://polyhaven.com/a/island_tree_01)，取用该模型配套的颜色、法线、透明蒙版和表面参数。原始下载地址和校验值见[素材记录](Unreal/DeadAir/Scans/Stillness/sources.json)。

层级设定、音乐及原作者见本文件的 Level 63 条目。素材清单保留原始文件、下载记录和 SHA-256。

- Tevy 的 CC0 模型，含本作切分踏板、修整边角和截短龙骨的桥面变体。[covered wooden bridge](https://tevy.dev/models/covered-wooden-bridge)、[creeping ivy](https://tevy.dev/models/creeping-ivy)、[frontier boardwalk section](https://tevy.dev/models/frontier-boardwalk-section)、[hanging vine curtain](https://tevy.dev/models/hanging-vine-curtain)、[large red paper lantern](https://tevy.dev/models/large-red-paper-lantern)、[long hanging vine](https://tevy.dev/models/long-hanging-vine)、[oak plank bench](https://tevy.dev/models/oak-plank-bench)、[red wooden house porch railing](https://tevy.dev/models/red-wooden-house-porch-railing)、[roundpole fence](https://tevy.dev/models/roundpole-fence)、[short hanging vine](https://tevy.dev/models/short-hanging-vine)、[vermilion arched garden bridge](https://tevy.dev/models/vermilion-arched-garden-bridge)、[vine swag](https://tevy.dev/models/vine-swag)、[white paper lantern string](https://tevy.dev/models/white-paper-lantern-string)、[wooden footbridge](https://tevy.dev/models/wooden-footbridge)、[wooden ladder](https://tevy.dev/models/wooden-ladder)、[white roller blind](https://tevy.dev/models/white-roller-blind)。
- Poly Haven 的 CC0 木料及天空。[weathered brown planks](https://polyhaven.com/a/weathered_brown_planks)、[oak wood planks](https://polyhaven.com/a/oak_wood_planks)、[kloofendal 48d partly cloudy puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[moss wood](https://polyhaven.com/a/moss_wood)、[qwantani afternoon puresky](https://polyhaven.com/a/qwantani_afternoon_puresky)、[oak veneer 02](https://polyhaven.com/a/oak_veneer_02)、[white oak veneer](https://polyhaven.com/a/white_oak_veneer)、[wood planks dirt](https://polyhaven.com/a/wood_planks_dirt)。
- Mito551 的两段木板脚步和三段草叶摩擦，来自 [Luanti Game 的 default 音效库](https://github.com/luanti-org/minetest_game/blob/master/mods/default/README.md#sounds)。原录音和转制版本均按 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) 发布。单声道转换，脚步截短并淡出。原始文件与来源见 [Boardwalk](Unreal/DeadAir/Scans/Boardwalk/sources.json)。

## UE5 · Level 188 百窗庭

天井和病房的表面使用 [Poly Haven 的 CC0 实拍扫描](https://polyhaven.com/license)。Rob Tuytel 提供[白色灰泥](https://polyhaven.com/a/white_plaster_02)，Amal Kumar 提供[涂漆墙](https://polyhaven.com/a/painted_plaster_wall)、[蓝色旧漆](https://polyhaven.com/a/blue_plaster_weathered)、[水磨石](https://polyhaven.com/a/terrazzo_tiles)和[防滑砖](https://polyhaven.com/a/anti_skid_tiles)。Dimitrios Savva 提供[受潮墙面](https://polyhaven.com/a/worn_plaster_wall)和[磨损地砖](https://polyhaven.com/a/worn_tile_floor)。colormass 与 Rico Cilliers 提供[粗亚麻](https://polyhaven.com/a/rough_linen)和[毛圈布](https://polyhaven.com/a/terry_cloth)。[原始下载记录和校验值](Unreal/DeadAir/Scans/Sickbay/sources.json)。

电话室、病区与庭院外墙使用 Amal Kumar 的 [Blue Plaster Weathered](https://polyhaven.com/a/blue_plaster_weathered)。连廊与暗房地砖使用 Charlotte Baglioni 的 [Interior Tiles](https://polyhaven.com/a/interior_tiles)。两套素材均来自 Poly Haven，按 [CC0](https://polyhaven.com/license) 使用。原始 2K 颜色、法线和遮蔽度／粗糙度／金属度贴图见[文件清单](Unreal/DeadAir/Scans/Shore/sources.json)。

[层级原文、窗户实体及原版配乐](#level-188--百窗庭)沿用本作的署名和许可。原始文件和 SHA-256 见[素材清单](public/court/sources.json)。门扇和把手合并为一个活动部件，保留独立门框。共用道具按原始文件摘要复用。

- Tevy 的 CC0 模型与苔藓材质。[moss carpet](https://tevy.dev/materials/moss-carpet)、[abandoned hospital gurney](https://tevy.dev/models/abandoned-hospital-gurney)、[abandoned instrument trolley](https://tevy.dev/models/abandoned-instrument-trolley)、[celadon bud vase](https://tevy.dev/models/celadon-bud-vase)、[covered drain channel 2 m](https://tevy.dev/models/covered-drain-channel-2-m)、[framed mountain photo](https://tevy.dev/models/framed-mountain-photo)、[framed seascape photo](https://tevy.dev/models/framed-seascape-photo)、[hotel corridor wall lamp](https://tevy.dev/models/hotel-corridor-wall-lamp)、[laundry basket](https://tevy.dev/models/laundry-basket)、[louvred wall vent](https://tevy.dev/models/louvred-wall-vent)、[lying book stack](https://tevy.dev/models/lying-book-stack)、[oak trestle table](https://tevy.dev/models/oak-trestle-table)、[paint tray](https://tevy.dev/models/paint-tray)、[plaster window lining 2 m](https://tevy.dev/models/plaster-window-lining-2-m)、[potted aspidistra](https://tevy.dev/models/potted-aspidistra)、[torn hospital privacy screen](https://tevy.dev/models/torn-hospital-privacy-screen)、[wall exhaust fan](https://tevy.dev/models/wall-exhaust-fan)、[white light switch](https://tevy.dev/models/white-light-switch)、[white roller blind](https://tevy.dev/models/white-roller-blind)、[wooden interior door](https://tevy.dev/models/wooden-interior-door)、[wooden venetian blind](https://tevy.dev/models/wooden-venetian-blind)。
- Poly Haven 的 CC0 墙面、铺地、木料与环境光。[concrete moss](https://polyhaven.com/a/concrete_moss)、[concrete pavement 02](https://polyhaven.com/a/concrete_pavement_02)、[kloofendal overcast puresky](https://polyhaven.com/a/kloofendal_overcast_puresky)、[overcast industrial courtyard](https://polyhaven.com/a/overcast_industrial_courtyard)、[painted concrete 02](https://polyhaven.com/a/painted_concrete_02)、[terrazzo tiles](https://polyhaven.com/a/terrazzo_tiles)、[white maple veneer](https://polyhaven.com/a/white_maple_veneer)、[white plaster rough 02](https://polyhaven.com/a/white_plaster_rough_02)、[white stucco 02](https://polyhaven.com/a/white_stucco_02)。
- 海景窗复用 Poly Haven 的 [Secluded Beach](https://polyhaven.com/a/secluded_beach) 和 [Qwantani Sunrise](https://polyhaven.com/a/qwantani_sunrise_puresky) 全景，均为 CC0。水波法线直接引用引擎自带资源。

## UE5 · Level 48 日落海岸

[Tevy 的木划艇](https://tevy.dev/models/rowboat)采用 CC0 授权。保留原模型的三块网格、桨座、法线与贴图坐标，拆成船体和两支可转动的船桨。加工脚本在 `Unreal/DeadAir/Tools/extract_launch.py`。浅滩复用潜水关已授权的礁石与黄桶。海滩和船上细节使用 [Poly Haven 的 CC0 扫描](https://polyhaven.com/license)。Rob Tuytel 提供[海滩航拍](https://polyhaven.com/a/aerial_beach_01)、[潮痕](https://polyhaven.com/a/coast_sand_03)、[珊瑚砾](https://polyhaven.com/a/coral_gravel)、[珊瑚地面](https://polyhaven.com/a/coral_ground_02)、[旧船板](https://polyhaven.com/a/distressed_painted_planks)与[绿漆锈蚀](https://polyhaven.com/a/green_metal_rust)，Dimitrios Savva 提供[湿沙](https://polyhaven.com/a/damp_beach_sand_02)与[海蚀岩](https://polyhaven.com/a/seaside_rock)，Amal Kumar 提供[浮桶锈迹](https://polyhaven.com/a/rusty_metal_04)。[源文件、原始作者与校验值](Unreal/DeadAir/Scans/Shallows/sources.json)。

栈桥和两座木屋的甲板使用 Dimitrios Savva 的 [Wood Floor Deck](https://polyhaven.com/a/wood_floor_deck)，按 [CC0](https://polyhaven.com/license) 使用。原始 2K 贴图、作者和校验值见[文件清单](Unreal/DeadAir/Scans/Shore/sources.json)。

[原文、音乐与实录海浪](#level-48--日落沙滩)沿用原版授权，音源来自本项目已有文件。[沙滩素材](public/coast/sources.json)与[灯塔素材](public/island/sources.json)记录了网格和材质的上游地址、许可和 SHA-256。UE 导入时保留贴图分辨率，合并网格并将轴心移到底部。地形和海面按本作的海图建网，海滩表面、天空、棕榈和近岸道具使用下列资源。

- Tevy（CC0）提供[banana plant](https://tevy.dev/models/banana-plant)、[beach umbrella](https://tevy.dev/models/beach-umbrella)、[bird of paradise plant](https://tevy.dev/models/bird-of-paradise-plant)、[bookshelf speaker](https://tevy.dev/models/bookshelf-speaker)、[bracken fern](https://tevy.dev/models/bracken-fern)、[coast at dusk painting](https://tevy.dev/models/coast-at-dusk-painting)、[coiled guitar cable](https://tevy.dev/models/coiled-guitar-cable)。
- Tevy（CC0）提供[cooler box](https://tevy.dev/models/cooler-box)、[corner sofa](https://tevy.dev/models/corner-sofa)、[crate of apples](https://tevy.dev/models/crate-of-apples)、[elephant ear plant](https://tevy.dev/models/elephant-ear-plant)、[fishing landing net](https://tevy.dev/models/fishing-landing-net)、[fishing trawler](https://tevy.dev/models/fishing-trawler)、[flat bottom boat](https://tevy.dev/models/flat-bottom-boat)。
- Tevy（CC0）提供[folded towel stack](https://tevy.dev/models/folded-towel-stack)、[galleon](https://tevy.dev/models/galleon)、[lighthouse](https://tevy.dev/models/lighthouse)、[open book](https://tevy.dev/models/open-book)、[reef rock large](https://tevy.dev/models/reef-rock-large)、[reef rock medium](https://tevy.dev/models/reef-rock-medium)、[reef rock small](https://tevy.dev/models/reef-rock-small)。
- Tevy（CC0）提供[rock outcrop](https://tevy.dev/models/rock-outcrop)、[rowboat](https://tevy.dev/models/rowboat)、[sailing yacht](https://tevy.dev/models/sailing-yacht)、[sea stack](https://tevy.dev/models/sea-stack)、[sea turtle](https://tevy.dev/models/sea-turtle)、[ship anchor](https://tevy.dev/models/ship-anchor)、[storm lantern](https://tevy.dev/models/storm-lantern)。
- Tevy（CC0）提供[sun lounger](https://tevy.dev/models/sun-lounger)、[surfboard](https://tevy.dev/models/surfboard)、[table lamp](https://tevy.dev/models/table-lamp)、[tree fern](https://tevy.dev/models/tree-fern)、[wooden apple bucket](https://tevy.dev/models/wooden-apple-bucket)、[wooden barrel](https://tevy.dev/models/wooden-barrel)、[wooden jetty](https://tevy.dev/models/wooden-jetty)。
- Mint（CC0）提供[palm tree](https://mint.gg/free-3d-models/palm-tree)。
- Poly Haven（CC0）提供[belfast sunset puresky](https://polyhaven.com/a/belfast_sunset_puresky)、[coast land rocks 01](https://polyhaven.com/a/coast_land_rocks_01)、[coast sand 03](https://polyhaven.com/a/coast_sand_03)、[coast sand rocks 02](https://polyhaven.com/a/coast_sand_rocks_02)、[damp beach sand](https://polyhaven.com/a/damp_beach_sand)、[damp beach sand 02](https://polyhaven.com/a/damp_beach_sand_02)、[forest leaves 02](https://polyhaven.com/a/forest_leaves_02)。
- Poly Haven（CC0）提供[palm tree bark](https://polyhaven.com/a/palm_tree_bark)、[qwantani sunset puresky](https://polyhaven.com/a/qwantani_sunset_puresky)、[sand 03](https://polyhaven.com/a/sand_03)。
- [three.js r182 水波法线](https://github.com/mrdoob/three.js/blob/r182/examples/textures/waternormals.jpg)来自 three.js authors。保留[原始 MIT 许可证](Unreal/DeadAir/Scans/Swell/LICENSE)和[原件校验值](Unreal/DeadAir/Scans/Swell/sources.json)。

## UE5 · Level 97 灯塔

墓园的发条闹钟使用 Poly Haven 的 [Alarm Clock 01](https://polyhaven.com/a/alarm_clock_01)，声音使用 PlayPauseAndRewind 的 [Old alarm clock (ticking and ringing)](https://freesound.org/people/PlayPauseAndRewind/sounds/132340/)。原录音采用 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)，保留走针、起铃、停振和收尾，作单声道及音量处理。

岛上使用 [Poly Haven 的 CC0 实拍扫描](https://polyhaven.com/license)。Amal Kumar 提供[黑岩](https://polyhaven.com/a/dark_rock_02)、[岛面](https://polyhaven.com/a/rocky_terrain_02)、[小径](https://polyhaven.com/a/rocky_trail_02)及[灯塔涂层](https://polyhaven.com/a/worn_mossy_plasterwall)。Rob Tuytel 与 Rico Cilliers 提供[潮石](https://polyhaven.com/a/coast_land_rocks_01)，两人分别提供[苔石](https://polyhaven.com/a/mossy_rock)和[地衣](https://polyhaven.com/a/lichen_rock)。Dario Barresi 提供[潮湿混凝土](https://polyhaven.com/a/wet_mossy_concrete_wall)。Dimitrios Savva 与 Rico Cilliers 提供[旧木板](https://polyhaven.com/a/weathered_brown_planks)，Dimitrios Savva 提供[掉漆木材](https://polyhaven.com/a/weathered_peeling_timber)。[原始文件信息与校验值](Unreal/DeadAir/Scans/Keeper/sources.json)。

- CutTheBirch 的 [Level 97](https://backrooms-wiki.wikidot.com/level-97) 及 anti-zey [中译](https://backrooms-wiki-cn.wikidot.com/level-97)提供了夜岛、求救信号和食尸鬼引光的设定。此部分改编遵循 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。本作另写了墓灯辨认、井边录音、两路接地和潜水供气。
- Elisey 的 [Crawling mutated human](https://sketchfab.com/3d-models/ce296f92e4fc4fefb48014aeb6363a97)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）提供食尸鬼的网格与动作。移除了比例异常的面部变形，重绑骨架，重排爬行、抓握、松手动作并调整皮肤反射。原始记录见[角色清单](public/cast/credits.txt)。
- 月面数据出自 [NASA GSFC / Arizona State University, LROC WAC, Ernie Wright](https://svs.gsfc.nasa.gov/4720/)，按 NASA 媒体使用指引标注。仅将月表颜色投影到球面。海浪法线与上一关共用。关卡音乐使用本项目已收录的 Kevin MacLeod《Unlight》，授权与出处见[曲目记录](public/audio/bonus-sources.txt)。
- [岛屿素材清单](public/island/sources.json)保存以下资源的地址、许可与摘要。导入时合并零件、换算米制坐标、统一轴心。地面使用原分辨率的颜色、法线和 ARM 图。白塔和帆船与海岸远景共用源文件。近景船拆除了简化炮架，换用同一批素材中的 iron naval cannon。甲板和舷板重新展开 UV，使用 Poly Haven 的 [Wood Planks Dirt](https://polyhaven.com/a/wood_planks_dirt) 与 [Weathered Brown Planks](https://polyhaven.com/a/weathered_brown_planks)（CC0）。
- Tevy（CC0）提供[galleon](https://tevy.dev/models/galleon)、[hanging moss long](https://tevy.dev/models/hanging-moss-long)、[iron naval cannon](https://tevy.dev/models/iron-naval-cannon)、[jungle temple ruin rubble pile](https://tevy.dev/models/jungle-temple-ruin-rubble-pile)、[leaning cracked gravestone](https://tevy.dev/models/leaning-cracked-gravestone)、[lighthouse](https://tevy.dev/models/lighthouse)。
- Tevy（CC0）提供[moss tufts](https://tevy.dev/models/moss-tufts)、[mossy rocks](https://tevy.dev/models/mossy-rocks)、[ship anchor](https://tevy.dev/models/ship-anchor)、[skeleton](https://tevy.dev/models/skeleton)、[stone wall](https://tevy.dev/models/stone-wall)、[weathered ledger gravestone](https://tevy.dev/models/weathered-ledger-gravestone)。
- Tevy（CC0）提供[weathered pointed top gravestone](https://tevy.dev/models/weathered-pointed-top-gravestone)、[weathered round top gravestone](https://tevy.dev/models/weathered-round-top-gravestone)、[weathered stone cross gravestone](https://tevy.dev/models/weathered-stone-cross-gravestone)、[wooden barrel](https://tevy.dev/models/wooden-barrel)。
- Poly Haven（CC0）提供[brown mud rocks 01](https://polyhaven.com/a/brown_mud_rocks_01)、[castle wall slates](https://polyhaven.com/a/castle_wall_slates)、[defense wall 02](https://polyhaven.com/a/defense_wall_02)、[gravelly sand](https://polyhaven.com/a/gravelly_sand)、[leafy grass](https://polyhaven.com/a/leafy_grass)、[lichen rock](https://polyhaven.com/a/lichen_rock)。
- Poly Haven（CC0）提供[mossy rock](https://polyhaven.com/a/mossy_rock)。

## UE5 · Level 0 夜间总机

双管日光灯采用 Ulan Cabanilla 的 [Mounted Fluorescent Lights](https://polyhaven.com/a/mounted_fluorescent_lights) 中的 F 型灯具。灯架和灯管沿用原模型的 UV 与 2K 贴图，灯管亮度由总机房电源控制。三部壁挂机的听筒取自 Tevy 的 [Office Desk Phone](https://tevy.dev/models/office-desk-phone)，保留原模型的法线和表面纹理。两项均为 CC0 1.0。[原文件、作者与转换记录](Unreal/DeadAir/Scans/Exchange/sources.json)。

## UE5 · Level 1 装卸仓库

护笼主灯和吊篮工作灯使用 Ulan Cabanilla 的 [Caged Hanging Light](https://polyhaven.com/a/caged_hanging_light)。应急灯使用 Kuutti Siitonen 的 [Hanging Industrial Lamp](https://polyhaven.com/a/hanging_industrial_lamp)。卷帘门采用 MP 的 [Rollershutter Door](https://polyhaven.com/a/rollershutter_door)，将帘片与固定导轨拆开，按三米开口调整。木箱来自 James Ray Cock 和 Jurita Burger 的 [Wooden Crate 02](https://polyhaven.com/a/wooden_crate_02)。

四组模型与原始 2K 贴图均按 [Poly Haven CC0](https://polyhaven.com/license) 使用。工作灯沿用护笼灯的贴图，卷轴沿用帘片的贴图。详见[原件、转换说明及校验值](Unreal/DeadAir/Scans/Gantry/sources.json)。

## UE5 · Level 35 停车楼

手动警铃采用 Slinc 的 [Fire Alarm](https://polyhaven.com/a/fire_alarm)，按原铰链拆分外壳与拉杆。灭火器采用 UM JOORIN 的 [Korean Fire Extinguisher 01](https://polyhaven.com/a/korean_fire_extinguisher_01)，防撞墩采用 Amal Kumar 的 [Concrete Road Barrier 02](https://polyhaven.com/a/concrete_road_barrier_02)，警铃上方的壁灯采用 Maximilian Schuster 的 [Security Light](https://polyhaven.com/a/security_light)。四组均来自 Poly Haven，按 [CC0 1.0](https://polyhaven.com/license) 使用。[原始文件、贴图和转换记录](Unreal/DeadAir/Scans/CallPoint/sources.json)。车道灯具与黄厅共用安装式日光灯，路锥沿用无垠城市的交通设施。

柱面楼层号采用 The Saira Stencil Project Authors 的 [Saira Stencil One](https://github.com/google/fonts/tree/main/ofl/sairastencilone)，将 1 至 5 的轮廓转为网格。附[字体许可](Unreal/DeadAir/Scans/CallPoint/Saira-OFL.txt)与[转换记录](Unreal/DeadAir/Scans/CallPoint/stencil.json)。

## UE5 · Level 3 发电站

天车、卷扬机来自 Timothy3D 的 [Overhead Crane](https://polyhaven.com/a/overhead_crane)。车间管线采用 Jorge Camacho 的 [Modular Industrial Pipes 01](https://polyhaven.com/a/modular_industrial_pipes_01) 和 James Ray Cock 的 [Modular Airduct Rectangular 01](https://polyhaven.com/a/modular_airduct_rectangular_01)。Kuutti Siitonen 的 [Modular Electric Cables](https://polyhaven.com/a/modular_electric_cables) 用于支路开关和电缆。同步箱使用 Rico Cilliers、Yann Kervran 的 [Power Box 01](https://polyhaven.com/a/power_box_01)，沿原铰链分离门板。油桶和管钳分别来自 Ulan Cabanilla 的 [Metal Jerrycan Green](https://polyhaven.com/a/metal_jerrycan_green) 和 Will Evarts 的 [Pipe Wrench](https://polyhaven.com/a/pipe_wrench)。

砖墙采用 Jan Burghardt 的 [Brick Wall 006](https://polyhaven.com/a/brick_wall_006)。地坪分别使用 Rob Tuytel 的 [Concrete Floor Damaged 01](https://polyhaven.com/a/concrete_floor_damaged_01) 和 [Concrete Floor Painted](https://polyhaven.com/a/concrete_floor_painted)。检修桥使用 Dimitrios Savva、Rob Tuytel 的 [Metal Grate Rusty](https://polyhaven.com/a/metal_grate_rusty)。上述模型和材质均按 [Poly Haven CC0](https://polyhaven.com/license) 使用，附[模型分件及原件校验值](Unreal/DeadAir/Scans/Switchroom/sources.json)和[表面扫描及尺寸记录](Unreal/DeadAir/Scans/Mill/sources.json)。

## UE5 · 队内通话

语音采集由 UE Voice 提供。实时编码和解码使用引擎附带的 [Opus](https://opus-codec.org/)，发行包保留 [BSD 许可和版权声明](Unreal/DeadAir/Notices/Opus.txt)。联机测试使用项目已有的开门录音，测试期间不开启麦克风。
