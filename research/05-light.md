# 《西湖入画》光照与水面依据

[Poly Haven · Syferfontein 6d Clear (Pure Sky)](https://polyhaven.com/a/syferfontein_6d_clear_puresky)，Greg Zaal 摄、Jarod Guest 清理地平线。[CC0](https://polyhaven.com/license) · [2K EXR](https://dl.polyhaven.org/file/ph-assets/HDRIs/exr/2k/syferfontein_6d_clear_puresky_2k.exr) · [清单](https://api.polyhaven.com/files/syferfontein_6d_clear_puresky)。本地 `syferfontein_6d_clear_puresky_2k.exr` 为 2048 × 1024、19,347,838 字节，MD5 与官方匹配 `2a42afcd0cfa8672aa3fb258f9a08d09`。仅作环境照明，非杭州的史料或风景底板。预览无异地建筑和山峰，下半球为镜像，需用真实水面、地形挡住。

Blender 5.2.0 LTS 已解码测量。Linear Rec.709 上半球亮度中位约 0.22，日心峰值约 139854。启用世界重要性采样，不叠加同方向强 Sun，以免双高光或过曝。FFmpeg 本机解码该压缩格式失效，以 Blender 实测为准。

正东 +X、正北 +Y、上方 +Z 下，World Texture Coordinate · Generated → Mapping · Point，Z 轴旋转 −49.45° → Environment Texture · Equirectangular · Linear → Background，强度从 0.7 试起。方位角为正北开始顺时针。未旋转最亮点方位 125.77° 仰角 5.89°。按上述旋转，Cycles 诊断相机对准方位 76.32° 仰角 5.89°、水平视角 12°，实际光斑在 384 × 216 画面像素 (193.33,106.79)，目标中心 (191.5,107.5)，相差约 0.06°。诊断刻意低曝光 14 档，只校验太阳角度。证据见 check_orientation.py、orientation.log、orientation.png。从本目录运行 `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -noaudio -t 2 -P check_orientation.py`。

## 同一天的摄影方位

以 2026 年 5 月 1 日的西湖 30.25° N、120.14° E 为美术定时样例，按 [NOAA 太阳几何近似公式](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) 估算，东八区，无折射、建筑和地形修正。此为设计假设，非当天天气或风向记录。只在明确切镜时跨越时段。

| 时刻 | 方位 / 仰角 | 对机位的影响 |
|---|---|---|
| 05:49 | 76° / 6° | 三镜共用同一光向和曝光。沿白堤向孤山走，早光在身后偏侧，树影向西南偏西伸展，勿让亮带横贯所有镜头。先校核东岸天际线遮日。 |
| 14:30 | 255° / 52° | 太阳位于西南偏西高处，低机位平视不应出现低太阳纵向倒影。需换用高太阳天空。 |
| 16:45 | 275° / 23° | 苏堤西侧亮边与树间落影应能对位。 |
| 17:45 | 282° / 10° | 从东岸偏南或东南湖面向西观察雷峰塔及西山，落日在塔旁另有方位。从苏堤向东南望塔，晚光应在摄影机后侧，不能挪日轮到塔旁。 |
| 17:57 | 283° / 7° | 山体或云层可能遮阳。先以地形判定可见性，保留冷蓝天与窄暖色地平线。 |

## 实拍观察

w0–w6.jpg 是 Commons 提供的预览尺寸，仅用于观察，未入模型或电影。时间取页面元数据，时区未核实。各片年代、季节、天气不同，不拼成同一镜头的实际记录。

- [w2 · 清晨雷峰塔及三层山脊](https://commons.wikimedia.org/wiki/File%3AHangzhou%60s_West_Lake_scenery_at_dawn.JPG)，Nongbulinqing，公有领域。前岸树林清楚，后方山体对比逐层减弱，水面仍有短波。标题为黎明，元数据不宜推断本地时刻。
- [w5 · 枝叶夹景](https://commons.wikimedia.org/wiki/File%3ASunrise_at_Xihu_%28Westlake%29%2C_Hangzhou_109.jpg)，Carsten Ullrich，[CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)。晨光下柳枝近黑，留出塔刹轮廓。只参考遮挡关系，冬日色温不作春晨依据。
- [w6 · 东岸城市与湖面](https://commons.wikimedia.org/wiki/File%3AHuanglong_%26_Broken_Bridge_-_Hangzhou_City_%26_Outer_West_Lake.jpg)，CatOnMars，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。向东看，树线之后有较高城市天际线，避免把整湖做成山谷。
- [w4 · 15:07 的三潭](https://commons.wikimedia.org/wiki/File%3AThree_Pools_Mirroring_the_Moon_20150623_150740.jpg)，Qa003qa003，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。近水低频缓起伏，远水波被压成细线，塔基附近反差明显，后山可见多层凹口。阴天参照，勿直接套用亮度。
- [w0 · 5 月三潭与雷峰塔同框](https://commons.wikimedia.org/wiki/File%3AThree_Pools_Mirroring_the_Moon.jpg)，Hangzhou West Lake, Ten Thousand Strangers，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。石塔与远处雷峰塔高度差在平视中显著缩小。画面较亮，宜参考比例和水纹，不取曝光。
- [w1 · 雷峰塔夕照](https://commons.wikimedia.org/wiki/File%3ASunset_with_Leifeng_Pagoda_on_West_Lake.jpg)、[w3 · 夕照柳枝与船](https://commons.wikimedia.org/wiki/File%3ASunset_with_Willow_and_Boats_on_West_Lake.jpg)，Yinweichen，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。日色集中在山口附近及纵向破碎高光，其他天空偏冷，塔与日轮横向分离。舟底有短小、稍延长的暗倒影。
- [杭州网白堤清晨组图](https://ori.hangzhou.com.cn/ornews/content/2025-07/01/content_9029575.htm)、[潮新闻断桥日出报道](https://tidenews.com.cn/news.html?cnl=SOHU&id=3229860&source=000038) 作为时段文字旁证。用户提供的[小红书短链](https://xhslink.com/o/1UrAPtuJi5Y) 在本次直连跳转登录页，未核验视频。

## 实施与验收

以下为艺术调整起点，波长与风速均非实地测量。水层用等比世界坐标与真实介质反射，折射率 1.333，粗糙度从 0.025–0.055 试起。水底或吸收层给近水少量暗绿，远处掠射主要反映天空与真实岸线。保持桥孔弧线在静帧中可识别。

先叠加 0.3–0.9 m 的低缓风波、0.07–0.19 m 的交叉短波，振幅约为波长的 0.1%–0.35%，小尺度细节在远处过滤。相位使用同一世界坐标与连续时间，不逐帧随机。长波沿主风，短波稍有方向展开，涟漪从船体接水位置展开衰减，系泊时无持续尾浪。船只升沉、系绳松紧与岸柳末梢共用风向，柳枝摆动相位可错开。

同机位连渲三帧查高光、船水交接与柳影是否跳变，再横移到非主机位看水线和倒影是否服从透视。风纹过重先降法线幅度，亮点闪烁先查过细细节、采样和高动态光源，不用雾或景深遮掩。此处尚未对项目母版或样片作审查。

