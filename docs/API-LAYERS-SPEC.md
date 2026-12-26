# 西湖入画 · 气象、光照与地理图层

入口为 [src/services/xihuApi/index.ts](../src/services/xihuApi/index.ts)。导入模块不会发起请求。服务无运行时依赖，兼容 R47 数据和 R63 光影预设。当前提交只交付服务和验证代码，尚未挂到 `guide/` 的界面、定时器或渲染循环。

## 最小接入

```ts
import {
  getWeatherAstro, getScenicTelemetry, xihuTime, getRoute,
  adaptLocalLayers, createLayerRegistry, tileAt, XIHU_CENTER,
} from './src/services/xihuApi/index.ts'

const state = await getWeatherAstro()   // 页面进入或低频刷新时调用
const label = state.weather ? state.weather.temperatureC + ' °C' : '暂无气象数据'
const preview = getScenicTelemetry(xihuTime('2026-09-25', 17 * 60 + 10), {
  weather: state.weather,
})
const lightVector = preview.sun.direction   // THREE.Vector3.fromArray(lightVector)
const boat = getRoute('boat')
const position = boat.sample(0.35)         // 按弧长进度取 Three 坐标
const registry = createLayerRegistry()
const mvtUrl = registry.vector.url(tileAt(XIHU_CENTER, 14))
// 已由页面读入的 guide/data.json 可直接传给 adaptLocalLayers(data)
```

现有静态网页需要先把 TS 编成浏览器 ESM，由整合分支安排输出路径和入口。可在本服务目录运行 `npm exec --yes --package=typescript@5.9.3 -- tsc --noEmit false --outDir <输出目录>`，生成的相对导入会改写成 `.js`。浏览器需允许访问所用服务的 HTTPS 域名。时间参数为 `Date` 或 Unix **毫秒**，方位从真北顺时针，角度为度，长度为米。

## 天气与场景驱动

| 导出 | 用途 |
| --- | --- |
| `getWeatherAstro()` | 共享客户端，返回 `Promise<AtmosphereDriveState>`。同一时刻的刷新共享一次请求。 |
| `createWeatherClient({fetcher?, storage?, now?})` | 返回独立的读取函数。默认使用 fetch、浏览器 localStorage 和 Date.now，可用 `storage: null` 禁用持久缓存。 |
| `driveAtmosphere(at, result)` | 用已有天气来源和快照重新计算场景状态。调整历史时间时用下文的本地天文接口，避免把此刻天气标为历史实况。 |
| `OPEN_METEO_URL`、`WEATHER_TIMEOUT_MS` | 完整免 Key 请求地址和 3,500 ms 总截止时间，覆盖等待响应与解析 JSON。 |
| 类型 | `WeatherSnapshot`、`WeatherClientOptions`、`AtmosphereDriveState`。 |

[Open-Meteo Forecast](https://open-meteo.com/en/docs) 查询点为 30.2431°N、120.1489°E，`Asia/Shanghai`，一日，`timeformat=unixtime`。读取当前模式值和今日升落。公开接口返回的 current 是模式计算值，界面须显示来源与时间。使用时注明 [Weather data by Open-Meteo](https://open-meteo.com/) 并遵守[免费接口使用条件](https://open-meteo.com/en/terms)，免费托管服务限非商业使用。

- `live` 表示本次请求成功且数据通过时效、时区和数值范围检查。快照含 `observedAt`、`fetchedAt`、`temperatureC`、`weatherCode`、`windSpeedMs`、`cloudCoverPct`、`visibilityM`、`humidityPct`、`precipitationMm`、`sunrise`、`sunset`。降水为接口当前时段的累积毫米数。
- `cached` 表示复用内存或本地快照。10 分钟内直接读取。刷新失败可复用同一上海自然日、抓取不超过 3 小时的快照，同时返回 `reason`。只缓存气象值，每次重新计算太阳角度。
- `offline-fallback` 返回 `weather: null`，保留本地太阳、光照窗口及中性渲染系数。页面应明确显示气象不可用。失败原因含 `network`、`timeout`、`invalid-response`、`stale-response` 或 `http-状态码`。普通失败冷却 1 分钟，429 冷却 15 分钟。存储被禁用、缓存损坏或超出配额时仍可使用内存。
- `preset` 对应 `guide/sky.js` 的 `dawn | noon | late | dusk`，另有 `isNight`。夜间关闭直射光。渲染器可直接使用 `sun.direction` 和 0–1 的 `directLight`、`windFactor`、`cloudFactor`、`precipitation`、`fogDensity`。风速 12 m/s、当前时段降水 2 mm 对应各自满量程，雾结合能见度、湿度和 WMO 45/48。系数仅控制画面。`daylightSource` 区分 `open-meteo` 和 `calculated`。

## 光照与机位

| 导出 | 约定 |
| --- | --- |
| `xihuTime('YYYY-MM-DD', minute)` | 固定 UTC+8，允许小数分钟。0 为当日零时，1440 为次日零时，不依赖设备时区。 |
| `solarPosition(at, point?)`、`lunarPosition(at, point?)` | 默认西湖中心。返回 `altitudeDeg`、`azimuthDeg`、指向天体的 Three 单位向量 `direction`。月球另含距离和亮面比例。 |
| `getLightWindows(at)` | 按上海自然日缓存最近计算的 16 天。返回升落时刻、早晚黄金时段、`leifengSunset`、`sudiMistWindow`、`pinghuMoonrise`。时间窗为 `{start,end}`。当日无月升时返回 null，否则含 `at` 和 `azimuthDeg`。 |
| `getScenicTelemetry(at, {weather?, crowd?, lakeLevel?})` | 同步计算西湖太阳、平湖秋月月亮、当日时间窗、机位建议、雷峰塔西向竖直面法线入射角、晨雾条件及日月排列。 |
| 类型 | `Instant`、`SkyPosition`、`ScenicInput`。 |

[NOAA 太阳算法](https://gml.noaa.gov/grad/solcalc/calcdetails.html)和 Meeus 截断月球周期项，月球包含站心视差。[升落定义](https://aa.usno.navy.mil/faq/RST_defs)采用平地平线，太阳中心 −0.8333°，月球按上缘和 34′ 折射。没有引入远山、建筑遮挡或当日折射观测。黄金时段以太阳高度 −4° 至 +6° 取窗，雷峰夕照用傍晚 +6° 至 0°，晨雾候选用早晨 −3° 至 +8°。45 分钟内湿度 ≥90%、风速 ≤3 m/s、能见度 <5 km 时，窗口内 `sudiMistLikely` 为 true。没有同期天气时为 null。

客流和水位由宿主传入 `{provider, observedAt, count}` 和 `{provider, observedAt, heightM}`，均须可追溯且不晚于所选时间。未接通实测源或超过 15 分钟时标为 `unavailable`，数值为 null。`tidalAlignment` 为日月角距余弦平方，朔望附近趋近 1，上下弦附近趋近 0。这里只表达[日月排列关系](https://oceanservice.noaa.gov/facts/springtide.html)，不据此预测西湖水位、涨落时刻或潮高。

## 地理、切片与路线

基准为 `guide/app.js`、`guide/data.json` 和 `feat-geo-api-setup@cb8f16f1e30edd92889d6e1299016b1b0ce6e2d9` 的 `data/alignment/r63_reference.json`。沿用工程线性近似，核心框及天际线框见 `R47`。数值往返误差只表征数学可逆性，现场测量精度另计。

| 导出 | 用途 |
| --- | --- |
| `R47`、`XIHU_CENTER` | 区分工程原点 120.14°E、30.245°N 与气象中心。 |
| `wgs84ToScene`、`sceneToWgs84`、`localToScene` | WGS84 水平经纬度 `{lon,lat,elevationM?}`。高程为 EGM2008，默认湖面 7.5 m。东向 X=(lon−120.14)×96250，北向 Y=(lat−30.245)×110857，上向 Z=高程−7.5。Blender [X,Y,Z] 转 Three [X,Z,−Y]。 |
| `adaptLocalLayers(data)` | 读取已有 guide 数据或上述局部米制参考 JSON，返回保留岛孔的 `water`、`pois`、`greenways`。轴线仅有 XY，Y-up 高度归零。不要再把这些局部值按经纬度投影。 |
| `tileAt(point,z)`、`sliceLocalTile(layers,tile)` | 计算 Web Mercator XYZ，按瓦片筛选 POI、裁剪堤轴线。水系保留全湖多边形或使用远程 MVT。 |
| `sampleDsm(grid,scenePoint)`、`terrariumMeters(r,g,b)` | 前者读取已解包的 `skyline_10m.npz` 六元 affine、width、height 和按行展平的 `dsm_z`，按像元中心双线性采样。无值或越界返回 null。已减湖面基准。后者仅解码源高程，接入场景前须核实垂直基准。 |
| `createLayerRegistry(env?)` | 生成图层描述、地址生成器及可选 SDK 参数。不会自动下载、解码 MVT/PNG/NPZ 或安装 SDK。 |
| `ROUTES`、`getRoute(id)`、`sampleRoute(id,progress)` | 惰性构造向心 Catmull–Rom，按弧长查表。返回 `lengthM`、`stops` 和 `sample(progress)`，进度限制在 [0,1]。 |
| 类型 | `Wgs84`、`ScenePoint`、`Tile`、`DsmGrid`、`LocalLayerData`、`LayerEnvironment`、`RouteId`。 |

免 Key 的 `osm` 为 [OSM 栅格](https://operations.osmfoundation.org/policies/tiles/) z0–19，`terrain` 为 [Mapzen Terrarium](https://registry.opendata.aws/terrain-tiles/) z0–15，`vector` 为 [OSM Shortbread](https://vector.openstreetmap.org/shortbread_v1/tilejson.json) z0–14。按同一 MVT 复用 `water_polygons`、`water_lines`、`pois` 和 `streets`，宿主需再按类型及通行属性筛选道路。遵守[矢量瓦片政策](https://operations.osmfoundation.org/policies/vector/)与各源缓存要求，保留来源标识和有效 Referer，不批量预取。显示 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 及[地形来源署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。

可选变量由宿主显式注入，例如服务端 `createLayerRegistry(process.env)`。缺失或无效时返回 `skipped` 和变量名，`configured` 仅表示具备配置，未做联网鉴权。注册表序列化不含凭据。不要记录含凭据的最终 URL 或 SDK 参数，前端只使用受限公开凭据。

| 服务 | 变量与调用 | 边界 |
| --- | --- | --- |
| 高德 | `AMAP_JS_KEY`，`amap.sdkOptions()` | 官方 JS API 2.0，使用[服务端安全代理](https://lbs.amap.com/api/javascript-api-v2/guide/abc/jscode)。GCJ-02 不可直接套用 WGS84，未启用非官方公开瓦片地址。 |
| 天地图 | `TIANDITU_KEY`，`tianditu.url(tile)` | vec_w WMTS z1–18，按服务授权使用。 |
| Mapbox | `MAPBOX_PUBLIC_TOKEN`，`mapbox.url(tile)` | [Styles API](https://docs.mapbox.com/api/maps/styles/) 256 px，仅接受公开 token。 |
| Cesium ion | `CESIUM_ION_TOKEN`、`CESIUM_ION_ASSET_ID`，`cesiumIon.resourceOptions()` | 用资产号和受限 token 创建 IonResource，交给 [Cesium3DTileset](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html)。 |

路线控制点见 [routePoints.ts](../src/services/xihuApi/routePoints.ts)，基于 © OpenStreetMap contributors，ODbL 1.0。船线以浙江 PBF 中 [639363691](https://www.openstreetmap.org/way/639363691)、[133420140](https://www.openstreetmap.org/way/133420140) 和 [1060403263](https://www.openstreetmap.org/way/1060403263) 组合，泊位、桥洞和花港换线处作水面内平滑。覆盖湖滨、三潭印月西泊位、花港观鱼、岳庙。上岛与[环湖游](https://mdaily.hangzhou.com.cn/dskb/2025/03/26/article_detail_2_20250326A165.html)为分段游程，未核实同船直达或实时班次。步行线从苏堤南端往北，经北山街东行、白堤、孤山和西泠桥回到北山街。两堤多段标有 `bicycle=no`，骑行线只沿北山街和孤山路到白堤西口。均为场景演示轨迹，桥高、接驳与转弯经过拟合。

## 复验

当前仓库根目录无 package.json 和 tsconfig.json。类型检查在本服务目录执行，编译器由 npm 临时提供，不修改主工程配置。Node 24.13.1 下运行以下命令。

```sh
(cd src/services/xihuApi && npm exec --yes --package=typescript@5.9.3 -- sh -c 'npx tsc --noEmit')
node src/services/xihuApi/xihuApi.verify.mjs
# 需要强制收到实时数据时使用
node src/services/xihuApi/xihuApi.verify.mjs --require-live
```

2026-12-26 本机类型检查及 ESM 编译导入通过。验证 13 组，12 通过，0 失败，1 跳过。北京时间 17:34:58，真实 Open-Meteo 请求在 1,259 ms 返回 HTTP 429，源站提示当日额度已满。验证了 `offline-fallback`，未取得当日实时数值。默认遇到网络、超时或服务不可用会显式跳过在线成功断言，错误请求或响应结构异常仍会失败。严格模式将不可用也记为失败。

- 10,201 个坐标往返，最大浮点误差约 8.88×10⁻¹⁶ m。另读兄弟分支原始参考文件，得到 2 个多边形、33 个内环、5 个景点、20 条堤桥轴线。
- 各路线 10,001 点连续性检查通过。船行 7,344.09 m，步行 6,648.27 m，骑行 2,491.88 m。船线在现有水面内，另以 Shapely 对同批采样折线和新旧水域求差，两者均为空。Terrarium z14/13660/6746 返回 HTTP 200、PNG，Shortbread 图层名经在线 TileJSON 核对。
- 与独立 PyEphem 参考值对比，春分前后、夏至、中秋、冬至四组正午太阳角和升落时刻通过。9 月 25 日平湖秋月月升相差约 4 秒，9 月 6 日当日无月升。1,440 帧本地计算约 5 ms，不含 GPU 与 UI。
- 模拟断网、429、并发、缓存过期、跨日、存储失败、畸形 JSON、过时或未来数据均按预期处理。请求无响应和响应体不结束并行测试约 3,501 ms 触发中止。未接入真实客流、水位、付费服务或场景入口。
