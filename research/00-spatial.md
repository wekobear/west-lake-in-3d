# 西湖入画　空间底稿
**v0.1.0　2026-12-12　实景研究与艺术拟合**

以白堤为第一条样线。外湖在它的东南侧，北里湖位于西北侧，断桥向西南经锦带桥至孤山。苏堤由北向南依次是跨虹、东浦、压堤、望山、锁澜、映波。小瀛洲外的三塔在岛南水面，不能将码头、岛内湖和三座石塔合成一个点。东岸城市与西、南、北三侧的丘陵共同构成天际线。[西湖文化景观要素](https://www.china-npa.org/info/1382.jspx) · [杭州西湖](https://www.eco.gov.cn/news_info/40315.html)

![全湖底稿](01-lake.png)

## 空间基准

以 WGS84 东经 120.140°、北纬 30.245° 为原点。局部等距近似，1 单位为 1 米。X 向东，每经度 96,250 米，Y 向北，每纬度 110,857 米，Z 向上，湖面为零。GLB 轴序为 X、Z、−Y。未将高德或腾讯地图的偏移坐标混入。小数位只用于工程复现。

| 对象 | X m | Y m | 定位依据 |
|---|---:|---:|---|
| 断桥 | 676.67 | 1762.72 | [白堤桥段](https://www.openstreetmap.org/way/28538289)中心，含引道为 122.65 米 |
| 锦带桥 | 352.29 | 1331.84 | [道路中心线](https://www.openstreetmap.org/way/28538285)，含引道约 121.24 米 |
| 平湖秋月 | −14.10 | 866.00 | 孤山东南折角和航拍估配，平台角度 41° 为拟合 |
| 苏堤春晓 | −126.74 | −1335.25 | 交互点选映波桥。御碑亭另在压堤桥南 |
| 三潭印月 | 204.94 | −448.37 | 交互点选小瀛洲东侧码头 |
| 雷峰塔 | 482.67 | −1232.05 | [现存塔基外轮廓](https://www.openstreetmap.org/way/229726934)中心，底部高程为估值 |

以白堤交接点至北山街计，底图折线约 991.5 米，[道路设计文件](https://zjjcmspublic.oss-cn-hangzhou-zwynet-d01-a.internet.cloud.zj.gov.cn/jcms_files/jcms1/web3174/site/attach/-1/2307180920043833727.pdf)文字为 986 米。起算位置有数米差异，保留原图比例。苏堤所取路段约 2700 米，文献称全堤 2797 米，未把南北道路延长段无依据并入。三塔采用小瀛洲以南 OSM 轮廓 975360500、975360501、975360502 的中心，三边约 62.0、65.8、62.7 米。资料常写约 62 米，长边残差暂留，未强行校成正三角形。

## 资料与可信度

- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL](https://opendatacommons.org/licenses/odbl/) · [西湖水域关系 2308774](https://www.openstreetmap.org/relation/2308774)。使用 public Overpass 实例返回的 2026-07-28 底图。依外环和内环嵌套层级重建岛内水域。该关系面积约 6.015 km²，与公开湖面约 6.38 km² 的边界口径尚未完全对应。邻近独立水系另取，未对全图做面积拉伸。地理衍生数据遵循 ODbL。
- [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/) 的 N30 E120 瓦片，2026-12-12 读取。山脊使用约 30 米采样，远郊降采样至 100 米。湖心像元为 7.50 米，按此扣除基准，近岸压平过渡，局部堤面取约 0.51 米。DSM 含树冠、房屋，无法用于推定墙脚或单株树高。Contains modified Copernicus DEM data. © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA. All rights reserved.
- [Poly Haven](https://polyhaven.com/license) 的实拍材质、[带苔石块扫描模型](https://polyhaven.com/a/rock_moss_set_01)及无地景天空按 CC0 使用。只把它们当材质和照明，不作为杭州地貌或史料。白堤船位、当天天气、水位、草木个体、檐口细部均为艺术推定。未用 AI 图作为史料或底板。
- [歸藏的小红书原帖](https://xhslink.com/o/1UrAPtuJi5Y)在普通请求中跳转到登录页，通过本机 Chrome 已看到原视频中的两处构图。深蓝与青绿两段均保留了大片水面，横斜树冠压着小亭，画面下部有近叶和倒影。它只用于比较留白、遮挡与光影。实景断桥、孤山、苏堤和三塔的空间关系采用上列地理资料。
- [修缮开放后的正面](https://photo.zjol.com.cn/202308/t20230805_26062437.shtml)、[垂直航拍](https://photo.zjol.com.cn/202308/t20230805_26062437_2.shtml)、[庭院北入口](https://photo.zjol.com.cn/202308/t20230805_26062437_5.shtml)用于校正水院、格扇、石栏开孔、碑亭和月洞门。实景照片均仅观察，不作为背景贴片。题字采用本机楷体转网格模拟，未复刻原书法。桌椅、系舟及枝叶按美术需要布置，没有认定具体船位、设施或当日经营状态。
