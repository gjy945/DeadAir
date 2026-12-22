# 失频 2.22.8 开发版

[四关八组同机位对照](index.html) · [30 关路线计时表](duration.md)

## Level 1 · 最后一车

[入口](warehouse/10-entry.jpg) · [轨道平面图](warehouse/10-map.jpg) · [收货磅](warehouse/10-hoist.jpg) · [冷藏库](warehouse/10-cold-store.jpg) · [清点台](warehouse/10-pipes.jpg)

首次装车要从货箱里取出电芯，接通两盏应急灯。装好后沿黄灯走。失控段允许抄近路，常规段可以换人跟车。货箱归库时北门仍有电，等自动断电或上检修桥拉闸。连续旅程保存吊箱里程和已放行的站点，重进时当前设备从第一步重做。旧档中已经拉开的北门仍然有效。

- 地图从 27 × 21 格扩为 155 × 134 格。7,111 个通行格彼此相通，轨道长约 2,764 米。光照贴图按 18,404 个建筑面、2,190 个光源重新烘焙。
- 1 至 4 人从出生点出发，使用移动、拾取、手电和 F 操作完成整段路线，保留追兵、死亡与断电。固定路线有 1 至 6 人次死亡。测试队员同行，尚未测过真人分工抢跑。
- 单人及双客户端浏览器抽测通过。浏览器测试移动到指定机位，关掉追兵，抽查收货磅、阀门交接、管道回声、掉电开门与存档隔离。截图为 1920 × 1080。完整路线由独立模拟测试覆盖。
- 仓库吊箱、货架、油桶与配电箱使用 Poly Haven 资产，管道回声与吊轨声复用游戏已有的实录音效。具体授权见[素材清单](../../CREDITS.md)。

## 画面

对照页左边是 79a4719，右边是本次改动。两次采集都使用种子 1717、68° 视场、电影档、同一机位、相同的手电状态，渲染分辨率为 1920 × 1080。页面用高质量 JPEG，预览包旁另存新版 PNG。画面来自游戏的 WebGL 渲染器，未做后期修图。

| 场景 | 之前 | 本次调整 |
|---|---|---|
| Level 0 黄厅 | 地毯磨损范围小，灯盘之间的阴影偏浅 | 用另一组角度与尺度采样实拍旧地毯，改变绒毛压痕和灯组明暗。天花板渗水沿吸音板边缘扩散 |
| Level 37 泳池 | 天窗直射和拱廊的亮度太接近 | 用采光井的上下开口、玻璃污迹和光照方向计算透光。暖色日光与背光处的青灰反射分开 |
| Level 27 岩体泉 | 石栏侧面 UV 拉伸，栏脚直接接地 | 按踏面、立面、侧面重投影 2K 石材。沿石栏嵌入已有石灰岩模型，书本与提灯前留空 |
| Level 34 下水道 | 灯和雾的参数已更新，合成时却未启用 | 在可见表面之前沿视线积分灯光和湿雾，保留水道反射与蒸汽提示 |

沿用项目中的授权素材。石梯和 [Poly Haven 大理石岩壁](https://polyhaven.com/a/marble_cliff_03) 见[岩体泉来源](../../public/springs/sources.json)，碎石见[岩洞来源](../../public/karst/sources.json)，墙纸、地毯、灯光与其余素材见[总署名](../../CREDITS.md)。

| 电影档参数 | 数值与用途 |
|---|---|
| 内部分辨率 | 窗口宽高的 150%，对照拍摄窗口为 1280 × 720 |
| 接触阴影 | 每像素 36 次采样，其中 12 次覆盖较大范围，半径上限 1.85 米。屏幕边缘淡出，反弹光只统计朝向接收面的部分 |
| 模型反射 | 不透明标准材质按每像素粗糙度 0.135–0.57 淡出。非金属和金属的遮罩上限分别为 0.39、0.88。最多走 32 步，命中后细分 4 次。水面反射另算 |
| 体积光 | 泳池天窗 52 步，岩洞与下水道湿雾 48 步，雾光最远 44 米。这个距离只限制散射积分，不裁剪场景 |
| 贴图载入 | 模型内嵌图直接解码，最多 4 个并发解码任务，离开场景后按共享位图去重释放。保留原始尺寸、法线和粗糙度贴图 |

## 验证范围

- 单人连续载入使用正式菜单、F 拾取、背包、存档、预读与交接。测试脚本触发出口，检查同一浏览器内的三十处入口和普通结局，30 关入口的 WebGL 错误码均为 0。没有在这次测试中手解全部谜题。
- 四人连续切关采用本机四个 WebSocket 客户端。每关先撤离三人，确认最后一人留场时不切关，再触发末人撤离。验证手电跟随、差分还原一致以及结局。该检查也跳过中间解谜。
- Level 34 四人回环运行 53 秒。来宾模拟 120 毫秒往返延迟，另加抖动和一次 630 毫秒停顿。对齐 795 个快照，解码 3124 个差分包。四端状态一致，取绳与敲管回声均触发。未通过蒲公英跨机器测试。
- Level 54 用手电逼退猎犬，走完 88 段楼梯和七组设备后撤离，1 至 4 人均约 20 分 20 秒。原十关和 Level 4 的已知路线仍偏短。Level 9 四种人数的完整脚本用时 21 分 09 秒到 22 分 33 秒，双人路线在前往第三台电台时绕开巡逻路口。详见计时表。
- 独显帧率与显存请以 Windows 正常全屏测试报告为准。隐藏窗口做功能检查时视口、采样帧数和同步方式不同。

## 复测命令

在项目根目录运行。Linux 上的 EGL 验证需要可用的显卡驱动和显示会话。

```sh
node --test tests/bitmaps.test.mjs tests/scene-frame.test.mjs tests/channel.test.mjs tests/campaign.test.mjs tests/threshold.test.mjs tests/action.test.mjs tests/interaction.test.mjs tests/spiral-route.test.mjs tests/shift-route.test.mjs tests/suburb-route.test.mjs
DA_GRAPHICS=egl FULLHD=1 FREIGHT=1 node tests/nightshift.mjs
DA_GRAPHICS=egl COOP=1 FREIGHT=1 node tests/nightshift.mjs
node --test tests/freight.test.mjs tests/irradiance.test.mjs
node tests/release-net.mjs
SIMULATE_RTT=120 node tests/soak.mjs 53 4 29
DA_GRAPHICS=egl QUALITY=1.5 PNG=1 node tests/camera-pass.mjs
DA_GRAPHICS=egl node tests/release-route.mjs
node tests/duration-report.mjs
```
