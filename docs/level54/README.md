# Level 54 · 螺旋楼梯间

连续路线从 Level 5 旅馆下楼，转到 Level 109 急诊。独立试玩从章节选择进入「支线录像」。按住 Tab 看本层平面图、值班表和队友所在楼层。蓝灯下是能走进去的值班走廊，按 F 操作设备。断栏外是贯通楼底的井。

![梯道](walk.jpg)

[井底方向](well.jpg) · [海窗](sea.jpg) · [摆钟](clock.jpg) · [泵房](valves.jpg) · [潮眼](tide.jpg) · [急诊门](exit.jpg)

## 材质与光线

| 部位 | 处理 |
| --- | --- |
| 踏步、平台、扶手 | 分别使用 Stair Planks、Old Planks 02、Weathered Peeling Timber，漫反射、法线、环境遮蔽与粗糙度、高度均来自原始 2K 扫描。按米取样，近处 12 步视差，在 3 至 13 米间过渡。 |
| 井壁与支架 | 剥落漆墙、锈蚀金属，沿高度调整水迹和反光。高低灯位按每段 1.56 米落差对齐。 |
| 临海窗 | Secluded Beach 实拍 HDR 提供窗景与环境反射，强度 0.085。窗框投影与雾中光束共用窗洞位置。 |
| 照明 | 远处沿梯道计算局部漫反射。近处七盏聚光灯，其中三盏投动态阴影，手电单独投影。五盏邻灯参与 24 步薄雾积分，深度截止到首个可见表面。 |
| 视距 | 远裁面覆盖完整地图和井深，所有楼板始终留在场景里。 |

素材作者、原页、授权和游戏原创部分见[署名](../../CREDITS.md)。照片均取自游戏渲染器，未经过绘图软件润色。

## 复核范围

- 22 圈、88 段梯道、880 级台阶，起终点高差 137.28 米。按 30 Hz 输入，用普通步速走完中心线、绕入 16 间侧室并返回，累计 1,327 秒，约 22 分 7 秒。这条路线没有模拟玩家解谜、走错路、冲刺或联机分工，不能当作真人通关时长。
- 服务端分别以一人、两人和四人检查七处设备和撤离。测试定位到交互点，单人绞盘另用真实跑动逐帧复核。另测隔层判定、失去目标、交替照灯、断栏坠落和连续存档。
- Linux 上以 AMD Radeon Graphics 和 Chrome EGL 拍摄七个机位，随后在同一渲染器进入急诊。单页与同机双页检查选关、进入、地图、海窗和主线存档隔离。未覆盖跨机器蒲公英联机、Windows 真机或多人完整计时。

```sh
node --test tests/spiral.test.mjs tests/assets.test.mjs tests/campaign.test.mjs
DA_GRAPHICS=egl QUALITY=1.5 node tests/shaft-render.mjs
DA_GRAPHICS=egl SPIRAL=1 node tests/nightshift.mjs
DA_GRAPHICS=egl SPIRAL=1 COOP=1 node tests/nightshift.mjs
```
