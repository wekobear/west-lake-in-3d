# 西湖入画 · 水面、天光和风物

入口为 `index.ts`。运行时只导入 `three`，沿用 `guide/index.html` 的 import map 和 `guide/vendor/three.module.js` r160。世界坐标为米，东是 +X，北是 −Z，湖面是 Y=0。以下用法适配现有透视相机、WebGL2、ACES 和 sRGB 输出。

## 接入

`guide/` 是原生 ESM 项目。在本目录执行 `npx tsc` 会将四个 JS 模块写到 `.evidence/esm/`。合流时由入口所在分支将这些相邻模块放到导览可访问的目录，或直接在已有的构建流程中导入 `index.ts`。本分支没有修改导览入口、静态服务器或原场景。

```js
import {
  createAtmosphere, createSkyAtmosphere, createWaterShader,
  createWeatherParticles, createScrollPostFx,
} from './atmosphere/index.js'

// lakeMesh 对应 lake.glb 中材质名以「湖水  |  近涟」开头的网格。
// basin 是使用 TextureLoader 加载的 detail/basin.png，可省略。
const air = createAtmosphere({ weather: 'sunset-leifeng' })
const sky = createSkyAtmosphere(air)
const water = createWaterShader(air, { basin })
const particles = createWeatherParticles(air)
const scroll = createScrollPostFx(air, { tiltShift: 1.4 })
scene.add(sky.mesh, particles.mesh)
water.attach(lakeMesh)

function draw(seconds, reflectionDirty, change) {
  air.update(seconds, change)
  // 首帧以及机位、几何、光照或天气变化时刷新。静态镜头可降低刷新频率。
  if (reflectionDirty) water.renderReflection(renderer, scene, camera)
  scroll.render(renderer, scene, camera)
}

function dispose() {
  scroll.dispose()
  particles.dispose()
  water.dispose()
  sky.dispose()
}
```

同一画面只保留一个穹顶和一个湖面材质写入者。若复用导览的 `LakeReflection`，创建水面时传入 `reflection: { texture: existing.rt.texture, projection: existing.projection }`，用原有的 `existing.update()` 更新倒影。若无需额外镜像绘制，可以跳过两种镜像更新，水面会改采程序天空。已有地形雾时可设 `scroll.settings.fog = 0`。只用水面、天空或粒子时，仍可调用 `renderer.render(scene, camera)`。

## API

| 导出 | 返回与约定 |
| --- | --- |
| `PRESETS` | `spring-mist` 烟雨苏堤、`summer-lotus` 晴湖荷风、`sunset-leifeng` 雷峰夕照、`winter-snow` 断桥残雪 |
| `createAtmosphere(options?: AtmosphereOptions)` | `{ uniforms, update(seconds: number, patch?: AtmosphereOptions) }`。传入绝对秒数。换预设会采用相应的太阳时和风速，同次传入的值优先。 |
| `getHeightFogParameters(weather: Weather, sunHeight: number)` | 输入太阳方向的 Y 分量，返回线性 `color`、每米消光系数 `density`、米制 `scaleHeight` 和光束强度 `shafts`。 |
| `createSkyAtmosphere(air: Atmosphere)` | `{ mesh, dispose() }`。随相机旋转，天空与水面共享日月方向。 |
| `createWaterShader(air: Atmosphere, options?: WaterOptions)` | `{ material, attach(mesh), renderReflection(renderer, scene, camera), dispose() }`。卸载时恢复原材质，外部传入的网格、湖盆纹理和倒影归调用者所有。 |
| `createWeatherParticles(air: Atmosphere, options?: ParticleOptions)` | `{ mesh, dispose() }`。可指定 `density` 为 `desktop` 或 `mobile`，`kind` 为 `auto`、`rain`、`petals`、`fireflies` 或 `snow`。 |
| `createScrollPostFx(air: Atmosphere, options?: ScrollOptions)` | `{ settings, render(renderer, scene, camera), dispose() }`。将场景渲染到带深度的中间纹理，再将全屏三角形绘制到调用者的目标。 |

- `AtmosphereOptions` 可设置 `weather`、`timeOfDay`（按 24 小时循环）、`windSpeed`（0–20 m/s）、`sunDirection`（世界方向 Vector3）和 `reducedMotion`。太阳轨迹按西湖纬度与预设季节计算，月亮采用艺术化的满月轨迹。传入新的时辰、换预设或传 `sunDirection: null` 恢复轨迹。默认读取系统减弱动态偏好，开启时固定波纹、云层时间并停绘粒子。需要同步系统偏好变更时，由宿主传入新的值。
- `WaterOptions.basin` 使用原湖盆纹理的蓝色通道生成浅水和岸沫，保留 `NoColorSpace` 和默认 `flipY`。省略后没有岸线数据。`lotus: { x, z, radius }` 控制荷塘静水区域，半径为零时关闭。`reflectionWidth` 默认 640 像素。
- `scroll.settings` 可实时修改 `bloom`、`paper`、`vignette`、`tiltShift`（像素）、`focus`（从画面底部计的 0–1 高度）、`fog`、`shafts`。移轴采用屏幕焦带，层雾按深度重建视线，光束沿日光方向采样深度遮挡。`samples` 在创建时指定为 0、2 或 4，默认 0。

## 独立复核

仓库根目录没有 npm 工程。以下仅在当前子目录准备类型声明和验证工具，无需另装 Three.js 运行时。已有工具时跳过安装。

```sh
cd src/visuals/atmosphere
npm install --prefix "$PWD" --no-save --no-package-lock --ignore-scripts typescript@5.9.3 @types/three@0.160.0 playwright@1.65.2
npx tsc --noEmit
cd ../../..
node src/visuals/atmosphere/atmosphere.verify.mjs
```

脚本使用本机 Chrome、独立上下文和 Playwright 内存路由，不监听端口。它要求 WebGL2 返回 Apple Metal 硬件标识。用固定机位分别比较天空、水面、颗粒、跨预设和各后处理参数的像素，记录实例绘制及 GPU 对象创建与删除。报告和四张 PNG 在本目录的 `.evidence/`，由本地复核生成。

独立测试默认检查仓库的 `guide/`，使用只读归档时请设置 `WESTLAKE_ARCHIVE_GUIDE` 指向卷内的 `outputs/guide`。找到 `lake.glb` 时还会用原模型渲染四个机位。缺少模型时只保存对照场景，报告中 `lake` 为空。手机档在桌面 Chrome 调整视口和密度验证。
