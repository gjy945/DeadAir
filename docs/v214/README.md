# 失频 2.14 · 停业清点

[十关同机位对照](../v210/index.html)　·　[配电盘](new/cinema/frame1.jpg)　·　[档案架](new/cinema/frame5.jpg)　·　[储气罐](new/cinema/frame6.jpg)　·　[礼堂后排](new/cinema/frame8.jpg)

![仰泳标志绳与拱券](new/cinema/frame2.jpg)

2026-12-20。基线为 2.13.0（`8dedf49`）。对照页可切换「入口」「近景」「泳池侧窗」。运行时直接绘制物件和环境，原图均为 1920 × 1080。近景两版的机位、视野、手电开关和预热帧数一致，关闭界面，保留手和镜头效果。

## 十个取景点

| 层级 | 2.13 | 2.14 | 观察位置 |
| --- | --- | --- | --- |
| Level 0 | [原图](old/cinema/frame0.jpg) | [原图](new/cinema/frame0.jpg) | 收发室的日光灯。端头有暗边，扩散罩带有压纹，右侧封箱能看见封签。 |
| Level 3 | [原图](old/cinema/frame1.jpg) | [原图](new/cinema/frame1.jpg) | 主配线架上六只表的刻度印在表盘，指针与玻璃边框有不同深度。 |
| Level 37 | [原图](old/cinema/frame2.jpg) | [原图](new/cinema/frame2.jpg) | 入口双鲤画下的仰泳标志绳。缺旗位置露出悬链线，布面有撕裂与折痕。 |
| Level 35 | [原图](old/cinema/frame3.jpg) | [原图](new/cinema/frame3.jpg) | 后场钢柜的漆层和把手，抽屉卡框间或缺签。 |
| Level 109 | [原图](old/cinema/frame4.jpg) | [原图](new/cinema/frame4.jpg) | 手电关闭。床尾的夹板与记录单、金属栏杆、被角和轮毂。 |
| Level 115 | [原图](old/cinema/frame5.jpg) | [原图](new/cinema/frame5.jpg) | 库房货架。箱盖、抽手、封条和纸张边缘的光泽不同。 |
| Level 2 | [原图](old/cinema/frame6.jpg) | [原图](new/cinema/frame6.jpg) | 储气罐的圆肩、铜管、检验牌和压力表。 |
| Level 5 | [原图](old/cinema/frame7.jpg) | [原图](new/cinema/frame7.jpg) | 客房木床，手电关闭，能看到床头靠垫、枕芯与垂边。 |
| Level 74 | [原图](old/cinema/frame8.jpg) | [原图](new/cinema/frame8.jpg) | 后排软包、皮背和带排号的铜牌。全场 20 排，每排 24 个座位。 |
| Level 6 | [原图](old/cinema/frame9.jpg) | [原图](new/cinema/frame9.jpg) | 只用游戏原有的回声轮廓观察柜架与箱盖。 |

[台前回望](cinema/audience.jpg)　·　[过道侧面](cinema/profile.jpg)

479 位观众共用头部、翻领、上衣和手掌网格，每人按座位分配头部比例、三种发型之一、朝向和拍手节拍。前排保留剧情空座。近看仍可辨认重复脸型，眼睑和嘴唇用网格起伏与顶点明暗表现。

## 材质与几何

| 表面 | 参数与做法 |
| --- | --- |
| 清漆木材 | 粗糙度限制在 0.217–0.88，依据扫描图粗糙度、污渍及磨边提高散射。 |
| 织物与皮面 | 织物粗糙度 0.647–0.934，皮革 0.248–0.745。被褥 48 × 40 分格，床沿和垂边共用顶点。布料褶皱与旗面为固定造型。 |
| 纸箱 | 粗糙度 0.79–0.96，用现有浅色皮面扫描提取细粒度变化，叠加纤维与瓦楞起伏。纸箱材料属于近似。 |
| 设备与印刷 | 用米制面宽、面高和屏幕导数计算折边法线。金属铭牌与表玻璃分开计算反光。表盘与档案签使用运行时绘制的 4 × 4 图集，极高和电影档 2048²，其他档 1024²。固定表针和刻度属于布景。 |
| 光照 | 全十层重新烘焙，共 99,238 个建筑面，漫反射两次，64 和 32 个样本。动态观众和座椅细节只参与实时绘制。[反射、阴影和镜头参数](../v213/README.md)。 |
| 占地 | 病床、柜体和储罐沿用原碰撞边界，绳旗位于玩家上方。单元测试检查网格范围、顶点数据、旗面净空和印刷图坐标。 |

## 电影档回归

Linux、Ryzen 5 5600G 核显、Chromium、ANGLE EGL。1280 × 720 视口，150% 内部 1920 × 1080，亮度 0.94，视野 70°。每个机位预热 42 帧，摇镜 180 帧，逐帧同步读取一个像素。VRAM 和 GTT 是 GPU 进程每 180 毫秒分别采到的峰值，核显使用共享内存。左为 2.13，右为 2.14。

| 关卡 | FPS | P95 毫秒 | VRAM MiB | GTT MiB |
| --- | ---: | ---: | ---: | ---: |
| [Level 0](cinema/frame0.jpg) | 16.6 → 18.4 | 66.7 → 66.7 | 1744 → 1913 | 26 → 26 |
| [Level 3](cinema/frame1.jpg) | 7.4 → 7.5 | 150 → 133.4 | 2010 → 2125 | 28 → 28 |
| [Level 37](cinema/frame2.jpg) | 9.8 → 9.4 | 116.6 → 116.7 | 2067 → 2224 | 28 → 28 |
| [Level 35](cinema/frame3.jpg) | 7.9 → 7.8 | 133.4 → 133.4 | 1915 → 2009 | 28 → 28 |
| [Level 109](cinema/frame4.jpg) | 8.1 → 7.9 | 133.4 → 133.4 | 1907 → 2039 | 34 → 34 |
| [Level 115](cinema/frame5.jpg) | 8.5 → 8.3 | 133.4 → 133.4 | 1992 → 2118 | 28 → 28 |
| [Level 2](cinema/frame6.jpg) | 8.3 → 8.2 | 133.4 → 133.4 | 1978 → 2041 | 28 → 28 |
| [Level 5](cinema/frame7.jpg) | 8.8 → 8.8 | 116.8 → 116.7 | 2036 → 2277 | 28 → 28 |
| [Level 74](cinema/frame8.jpg) | 10.4 → 9.8 | 100.1 → 116.7 | 2128 → 2058 | 26 → 28 |
| [Level 6](cinema/frame9.jpg) | 23.1 → 23.6 | 50.1 → 50.1 | 1290 → 1366 | 24 → 24 |

[泳池侧窗](cinema/gallery.jpg) 单测为 7.4 FPS，P95 为 150 ms，GPU 进程显存采样峰值 2113 MiB，GTT 采样峰值 26 MiB。各入口中央 80% 宽高区域的新旧亮度中位数最大相差 3 级，亮度范围 0–255。近景用于观察物件，未纳入入口性能数据。短测结果不能代替独显长时间游玩、Windows 原生设备和跨机网络验收。

[旧实测](../v213/cinema/metrics.json)　·　[新实测](cinema/metrics.json)　·　[侧窗](side.json)　·　[亮度分布](exposure.json)

```sh
DA_GRAPHICS=egl QUALITY=1.5 npm run check:immersion -- 0 1 2 3 4 5 6 7 8 9
DA_GRAPHICS=egl QUALITY=1.5 SHOT_POINT=gallery npm run check:immersion
DA_GRAPHICS=egl QUALITY=1.5 node tests/frames.mjs 0,r0,-.11,0 1,8:7,-.18,.18,1 2,12:19,.24 3,80:9,-.14,-.21,1 4,9:9,-.28,.089 5,3:3,-.21,.175,1 6,58:3,-.17,.12,1 7,2:3,-.26,.03 8,10:9,-.28,.19 9,55:32,-.096,0
node tests/exposure.mjs docs/v213/cinema docs/v214/cinema
```
