export type SceneId = 'duan' | 'su' | 'lei' | 'san' | 'ping' | 'qu' | 'hua' | 'liu' | 'shuang' | 'nan'
export type View = 'aerial' | 'boat' | 'walk'
export type Atmosphere = 'rain' | 'lotus' | 'sunset' | 'snow'
export type Layer = 'landmarks' | 'buildings' | 'routes' | 'particles' | 'depth'
export interface Scene {
  readonly id: SceneId
  readonly name: string
  readonly essence?: string
  readonly verse: readonly [string, string]
}
export interface Flight {
  readonly source: 'manual' | 'tour'
  readonly view: View
  readonly durationMs: number
  /** Aborted on interruption, replacement or unmount. */
  readonly signal: AbortSignal
}
export interface Weather {
  readonly temperature: number
  readonly condition: string
  /** Local HH:mm in Hangzhou. */
  readonly sunrise: string
  readonly sunset: string
  /** Epoch milliseconds for the current conditions. */
  readonly observedAt: number
  readonly source: string
  readonly cached?: boolean
}
/** Structural subset of xihuApi.getWeatherAstro(), without importing its implementation. */
export interface WeatherAstro {
  readonly source: 'live' | 'cached' | 'offline-fallback'
  readonly weather: {
    readonly temperatureC: number
    readonly weatherCode: number
    readonly observedAt: number
    readonly sunrise: number
    readonly sunset: number
  } | null
}
export type WeatherInput = Weather | WeatherAstro | null
export interface Coordinates {
  readonly latitude: number
  readonly longitude: number
}
export type Frame = HTMLCanvasElement | ImageBitmap | OffscreenCanvas
export interface Postcard {
  scene?: Scene
  coordinates?: Coordinates
}
export interface SongCinemaCallbacks {
  chapters?: readonly Scene[]
  onRead?(): void
  onHome?(): void
  onFlyTo?(scene: Scene, flight: Flight): void
  /** Optional eased progress. Interpolate from the pose saved by onFlyTo. */
  onFlightFrame?(scene: Scene, progress: number, flight: Flight): void
  onTourChange?(playing: boolean): void
  onViewChange?(view: View): void
  /** Minutes after midnight in Hangzhou, 0 to 1439. */
  onTimeChange?(minutes: number): void
  onAtmosphereChange?(atmosphere: Atmosphere): void
  onLayerChange?(layer: Layer, visible: boolean): void
  onWeatherChange?(weather: Weather | null): void
  /** Inject a provider or disable network access. No request until explicitly activated. */
  getWeather?: ((signal: AbortSignal) => Promise<WeatherInput>) | false
  weather?: WeatherInput
  /** Render immediately before returning the canvas for non-preserved WebGL buffers. */
  captureFrame?(): Frame | Promise<Frame>
  getCoordinates?(): Coordinates | undefined
  tourIntervalMs?: number
  initial?: {
    scene?: SceneId
    view?: View
    minutes?: number
    atmosphere?: Atmosphere
    layers?: Partial<Record<Layer, boolean>>
  }
}
export interface SongCinemaUI {
  readonly element: HTMLElement
  home(): void
  setSky(key: Atmosphere, minute: number, sunrise: string, sunset: string, follow?: boolean): void
  selectScene(id: SceneId): void
  setTour(playing: boolean): void
  setWeather(weather: WeatherInput): void
  exportPostcard(): Promise<Blob>
  destroy(): void
}
