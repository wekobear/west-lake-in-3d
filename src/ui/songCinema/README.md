# 西湖入画 · 导览外壳

从 TypeScript 导入 `src/ui/songCinema/index.ts`，原生浏览器从同目录的 `mount.js` 导入。二者使用同一份实现。将这个目录作为静态资源提供，保留 `song.css` 的相对路径。现有 `guide/local.py` 只提供 `guide/` 下的资源，本分支没有改动它或挂接旧入口。

```js
import { mountSongCinemaUI } from './songCinema/mount.js'

const ui = mountSongCinemaUI(renderer.domElement.parentElement, {
  onFlyTo(scene, flight) {
    // 由宿主按 scene.id、flight.view 选取机位，保存当前姿态和目标姿态。
    cameraRig.prepare(scene.id, flight.view, flight.signal)
  },
  onFlightFrame(scene, progress) {
    cameraRig.interpolate(progress)
  },
  onViewChange: view => cameraRig.changeView(view),
  onTimeChange: minutes => world.setMinutes(minutes),
  onAtmosphereChange: preset => world.setPreset(preset),
  onLayerChange: (key, visible) => world.setLayerVisible(key, visible),
  captureFrame() {
    renderer.render(scene, camera)
    return renderer.domElement
  }
})
// 宿主退出场景时调用 ui.destroy()
```

`cameraRig` 和 `world` 代表宿主自己的相机与场景控制器。容器应具有明确宽高并包住画布。组件使用开放的 Shadow DOM，仅控件接收指针事件。重复挂载会卸载旧实例。默认不巡游，手动选景会退出巡游。Esc 先关面板，再退出巡游。键盘支持 Tab、Shift+Tab、方向键及 Home、End。

- `scenes` 按巡游顺序导出十景。前五个 ID 沿用导览的 `duan / su / lei / san / ping`。新增 `qu / hua / liu / shuang / nan` 依次对应曲院、花港、柳浪、双峰和南屏。宿主提供实际机位。可调用 `ui.selectScene(id)` 或 `ui.setTour(true)`。
- `onFlightFrame` 给出已缓动的 0 到 1 进度。宿主若自带补间，仅用 `onFlyTo`，遵循 `durationMs` 与中断信号即可。减弱动效时直接到终点。每景默认 9 秒，播放至末景后停止。时刻单位为杭州当地午夜起算的分钟数。其余回调、可选初值和枚举见 [types.ts](./types.ts)。
- 默认显示离线预设。点击「更新天气」才请求杭州西湖的 [Open-Meteo 当前模型数据](https://open-meteo.com/en/docs)。可传 `getWeather: false` 关闭联网，也可传入宿主的 `getWeather: getWeatherAstro` 或调用 `ui.setWeather(snapshot)`。缓存单列，跨日、超 90 分钟或无效资料回退到离线预设。气象变化由 `onWeatherChange` 交给宿主，画中时刻与手选气氛独立。
- 下载按钮生成 1920×1080 PNG。`ui.exportPostcard()` 直接返回 Blob，独立合成可用 `composeSongPostcard(frame, { scene, coordinates })`。画面等比居中裁剪，使用无跨域污染的画布。对于 Three.js 默认的非保留缓冲，像示例一样在 `captureFrame` 内同步重绘并返回画布。未传 `getCoordinates` 时注明「西湖原点」，采用项目 WGS84 原点，不推测相机位置。

## 独立验收

以下命令在本目录执行。测试工具沿用 [现有 Playwright 环境](../../../tests/README.md) 与 Chrome，TypeScript 需支持 `checkJs` 和 ES2022。无项目依赖时也可使用 `npx --package typescript@5.9.3 tsc --noEmit`。

```sh
npx tsc --noEmit
node selftest.cjs
```

脚本仅监听本机，默认自动选空闲端口，结束时关闭。可用 `SONG_PORT=5228` 指定端口，`SONG_EVIDENCE` 保存截图，`SONG_LAKE` 指向已有的 lake.glb。默认使用项目本地 Three.js 的确定色 WebGL 帧核对下载像素。天气使用受控响应，不依赖外网。四个视口分别验证触摸或鼠标、键盘与滚动、各面板热区和重叠、飞镜和巡游、天气切换、PNG 下载及卸载。手机为浏览器模拟。
