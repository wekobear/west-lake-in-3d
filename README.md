# 西湖入画

**[进入三维西湖](https://wekobear.github.io/west-lake-in-3d/)　·　[按图选模型](https://wekobear.github.io/west-lake-in-3d/#catalog)　·　[观看 60 秒漫游](https://wekobear.github.io/west-lake-in-3d/film/lake.mp4)　·　[下载 Blender 工程](https://github.com/wekobear/west-lake-in-3d/releases)**

[![清晨白堤与系舟的 Blender 试拍](frames/455.png)](https://wekobear.github.io/west-lake-in-3d/#duan/455)

以杭州西湖今天的岸线、岛屿与山体为底稿，从断桥、白堤出发，走进平湖秋月，继而在船上看三潭石塔，经苏堤映波桥望向雷峰塔。五景导览采用 v0.1.1 的 R62 精细模型，完整的 60 秒低分辨率漫游和断桥试拍来自 R61。全湖总览保留 R47 地形。

从[白堤长椅](https://wekobear.github.io/west-lake-in-3d/#duan/B5)绕到椅背后，或沿[白堤柳影](https://wekobear.github.io/west-lake-in-3d/#duan/390)看湖岸。近处的枝干和坐凳取自同一套工程。

**[直接走近断桥](https://wekobear.github.io/west-lake-in-3d/#duan/258)**　轻点桥栏，选「单独看」。长构件会先停在触点附近，选「全件」看完整轮廓。按「回到整景」回到原来的位置。也可以点「跟拍」，或[播放 12 秒复拍](https://wekobear.github.io/west-lake-in-3d/film/bridge-r61.mp4)。

| 看什么 | 从这里进入 |
| --- | --- |
| 五景与路线 | [全湖导览](https://wekobear.github.io/west-lake-in-3d/) · [静态底图](https://wekobear.github.io/west-lake-in-3d/?flat=1) |
| 51 个观察点 | [按机位选景](https://wekobear.github.io/west-lake-in-3d/#models) · [断桥拱券](https://wekobear.github.io/west-lake-in-3d/#duan/258) · [白堤](https://wekobear.github.io/west-lake-in-3d/#duan/390) |
| 室内和临水建筑 | [穿月门](https://wekobear.github.io/west-lake-in-3d/#ping/G1) · [从室内望湖](https://wekobear.github.io/west-lake-in-3d/#ping/G2) · [门窗木作](https://wekobear.github.io/west-lake-in-3d/#ping/G4) |
| 湖面与南岸 | [石塔近景](https://wekobear.github.io/west-lake-in-3d/#san/760) · [映波桥石栏](https://wekobear.github.io/west-lake-in-3d/#su/E7) · [湖湾望塔](https://wekobear.github.io/west-lake-in-3d/#lei/F6) |
| 精细构件 | [图鉴](https://wekobear.github.io/west-lake-in-3d/#catalog) · [石塔球腹单件](https://wekobear.github.io/west-lake-in-3d/#san/mesh-7865) · [石缝新芽局部](https://wekobear.github.io/west-lake-in-3d/#duan/mesh-5714) |
| 影片 | [全片](https://wekobear.github.io/west-lake-in-3d/film/lake.mp4) · [北岸 27 秒](https://wekobear.github.io/west-lake-in-3d/film/north.mp4) · [逐镜记录](checks/film.md) |

## 如何使用

进入景点，拖动旋转视角，滚轮或双指缩放。看单件时可以回到整景。图鉴展示 531 种独立网格，切到「全部对象」可以检索 12,747 项具名对象。成组分布的细小物件可在「局部」与「全件」间切换。

按 1 到 5 切景，画布获得焦点后按 Enter 选取中央构件，Esc 返回，0 回全湖。每景两条游览路线，朱红实线表示步行，金色虚线表示船行。入口、开放与渡船安排请现场核实。

## 本地运行

下载仓库，在仓库根目录启动静态服务。

```sh
python3 -m http.server 8787 --bind 127.0.0.1
```

在浏览器打开 `http://127.0.0.1:8787/`。推荐使用支持 WebGL 2 与 DecompressionStream 的近期浏览器。项目没有远程脚本和在线制图依赖。点景时按区域取回精细资产，建议在 Wi-Fi 下浏览。三维不可用时仍可查看静态地图、目录、历史和路线。

## 工程和验证

R62 母版已用 Blender 5.2 LTS 重开检查，包含 14,220 个对象、45 台摄影机和 51 张已打包图片。公开工程经过本机路径清理，文件指纹与网页记录的原始母版指纹不同。

- **[v0.1.0 · R47 历史附件](https://github.com/wekobear/west-lake-in-3d/releases/tag/v0.1.0)**　母版采用 Blender 5.2 LTS，14,203 个场景对象、45 台摄影机、49 张打包图像。公开副本已移除本地文件路径，另行重开检查。[重开结果](checks/reopen.json) · [副本校验值](checks/master.sha256)
- **v0.1.1 · R62** 的精模以母版首帧为基准，共 109 个精细 GLB，531 种网格共 25,996,970 个三角面。151,195 个放置位置复用这些网格，按画幅和距离加载。全景与局部相机共用坐标。为避开前景遮挡，网页 F5、F6 分别抬高或向湖面移动了观察点。地标位置保持原位。节点材质、反射、水面和林冠采用网页近似。水面动画、系舟、拱腹反光和 288 帧跟拍轨迹在对应机位按需载入。
- **数据完整性**　124 个二进制文件（含 4 段用于近景的原始枝干数据）使用 gzip 无损压缩，文件以 `.pack` 结尾。需要单独的 GLB 时可运行 `python3 tools/unpack.py ../west-lake-assets`，逐件核对 SHA-256 后写出。见[当前清单](assets.json)。以下三项是旧版 R47 的记录，包括[浏览器解码记录](checks/models.json)、[手机视口](checks/catalog-390.png)和[桌面截图](checks/catalog-1440.png)。手机测试为 Chrome 触控模拟。
- **画面边界**　全片输出 640 × 360、24 fps，共 1,440 帧。断桥新试拍以 960 × 540 算图，远处树冠按三维可见性做时间抗锯齿，再缩至 640 × 360，共 288 帧。仓库内的复现脚本和 checks 目录对应 R47 历史版。室内展陈、岸边器物、部分树位与立面是艺术拟合。石材、树木和镜头运动仍有渲染痕迹。三维试拍不能用作历史照片或测绘成果。

[空间底稿](research/00-spatial.md) · [路线与史料](research/02-routes.md) · [路径核验](research/06-路径核验.md) · [建筑研究](research/03-architecture.md) · [材质参考](research/04-surfaces.md) · [光线参考](research/05-light.md) · [数据与素材许可](CREDITS.md)
