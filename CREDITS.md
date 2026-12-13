# 《西湖入画》素材与署名

下列许可分别适用于对应的素材、数据和软件。项目自行制作的模型、代码、文字和影片不因使用这些素材而统一采用同一许可。

## 湖岸、道路与山体

- 水域、路网、桥位和部分建筑轮廓来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，取自 2026 年 7 月 28 日的 [西湖及周边数据](https://www.openstreetmap.org/relation/2308774)。项目将坐标换算为局部米制坐标，重建水域边界并调整游线。导览 `data.json` 等文件中的 OSM 衍生地理数据库按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。
- 地形取自 [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) 的 N30 E120 瓦片，经过重采样、湖面归零与近岸过渡处理。按[数据许可](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)标注如下。

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 版本与素材

精细网页、断桥复拍和北岸八张检查图对应 R61。御书楼四张检查图对应 R55。60 秒新版影片以 R61 拍摄。全湖底图与旧版工程对应 R47。网页中树枝、石材着色、台阶、室内陈设和水波均包含视觉拟合。外部摄影对照原片未随网页分发。

## 场景与陈设

[Poly Haven](https://polyhaven.com/license) 的模型、材质和环境光素材采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。场景使用了 Kless Gyzen 的[苔石扫描](https://polyhaven.com/a/rock_moss_set_01)，Rico Cilliers、Rob Tuytel 参与制作的[灌木](https://polyhaven.com/a/shrub_02)与[海岛树](https://polyhaven.com/a/island_tree_02)叶片，以及 Greg Zaal、Jarod Guest 参与制作的 [Kloofendal](https://polyhaven.com/a/kloofendal_43d_clear_puresky)、[Syferfontein 18°](https://polyhaven.com/a/syferfontein_18d_clear_puresky)、[Syferfontein 6°](https://polyhaven.com/a/syferfontein_6d_clear_puresky) 和 [Kloppenheim](https://polyhaven.com/a/kloppenheim_06_puresky) 天空。石材、瓦、树皮、草地、木材、灰泥与织物贴图也来自该素材库。

御书楼内的三幅画采用纽约大都会艺术博物馆 [Open Access](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access) 提供的公版作品图像（CC0）。佚名《[Landscape](https://www.metmuseum.org/art/collection/search/51538)》、王翚《[Landscape in the Style of Juran and Yan Wengui](https://www.metmuseum.org/art/collection/search/49157)》及《[Autumn Landscape](https://www.metmuseum.org/art/collection/search/51417)》仅作布展示意，实际展品尚未核实。

## 网页与参考资料

- 三维导览使用 [Three.js r160](https://github.com/mrdoob/three.js/tree/r160) 及其 OrbitControls、GLTFLoader、BufferGeometryUtils。Copyright © 2010–2023 three.js authors。完整 [MIT 许可](https://github.com/mrdoob/three.js/blob/r160/LICENSE)随网页保存在 `vendor/LICENSE`。
- 匾额题字由系统字体转成模型几何。网页文字使用设备字体，项目未附带系统字库。
- 景点与路线的文献链接见导览中的「来源」和 `facts.json`。外部实景照片、设计图和视频只用于考察建筑、植被和构图，原作权利归各自权利人。
