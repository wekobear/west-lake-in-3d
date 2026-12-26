import { routePoints } from './routePoints.ts'

// R47 / cb8f16f data/alignment/r63_reference.json. The weather station is NOT the model origin.
export const XIHU_CENTER = { lon: 120.1489, lat: 30.2431 } as const
export const R47 = {
  origin_lonlat: [120.14, 30.245], metres_per_degree: [96250, 110857],
  lake_level_EGM2008_m: 7.5, axes: 'east,north,up', glb: 'X,Z,-Y',
  core: [120.10, 30.21, 120.18, 30.28], skyline: [120.03, 30.16, 120.30, 30.35],
} as const

/** Horizontal WGS84. Elevations are EGM2008 metres, defaulting to the model lake level. */
export interface Wgs84 { lon: number; lat: number; elevationM?: number }
export type ScenePoint = readonly [east: number, up: number, south: number]
type XY = readonly [east: number, north: number]
type LocalPoint = readonly [east: number, north: number, up?: number]

export function localToScene([east, north, up = 0]: LocalPoint): ScenePoint {
  if (![east, north, up].every(Number.isFinite)) throw new RangeError('Invalid R47 point')
  return [east, up, north === 0 ? 0 : -north]
}

export function wgs84ToScene({ lon, lat, elevationM = R47.lake_level_EGM2008_m }: Wgs84): ScenePoint {
  if (Math.abs(lon) > 180 || Math.abs(lat) > 90) throw new RangeError('Invalid WGS84 point')
  return localToScene([
    (lon - R47.origin_lonlat[0]) * R47.metres_per_degree[0],
    (lat - R47.origin_lonlat[1]) * R47.metres_per_degree[1],
    elevationM - R47.lake_level_EGM2008_m,
  ])
}

export function sceneToWgs84([east, up, south]: ScenePoint): Required<Wgs84> {
  if (![east, up, south].every(Number.isFinite)) throw new RangeError('Invalid scene point')
  return {
    lon: R47.origin_lonlat[0] + east / R47.metres_per_degree[0],
    lat: R47.origin_lonlat[1] - south / R47.metres_per_degree[1],
    elevationM: up + R47.lake_level_EGM2008_m,
  }
}

export interface Tile { z: number; x: number; y: number }

function checkTile({ z, x, y }: Tile, max: number, min = 0) {
  if (![x, y, z].every(Number.isInteger) || z < min || z > max ||
      Math.min(x, y) < 0 || Math.max(x, y) >= 2 ** z) throw new RangeError('Invalid XYZ tile')
}

export function tileAt({ lon, lat }: Wgs84, z: number): Tile {
  checkTile({z, x: 0, y: 0}, 24)
  if (!(Math.abs(lon) <= 180 && Math.abs(lat) <= 90)) throw new RangeError('Invalid WGS84 point')
  const phi = Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI / 180
  const n = 2 ** z
  const index = (f: number) => Math.max(0, Math.min(n - 1, Math.floor(f * n)))
  return { z, x: index((lon + 180) / 360), y: index((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) }
}

/** Decode Terrarium RGB to source height, without assuming the local vertical datum. */
export function terrariumMeters(r: number, g: number, b: number) {
  if (![r, g, b].every(v => Number.isInteger(v) && v >= 0 && v <= 255)) throw new RangeError('Invalid RGB')
  return r * 256 + g + b / 256 - 32768
}

/** Decoded skyline_10m.npz dsm_z is already lake-relative, rows run southward. */
export interface DsmGrid {
  affine: ArrayLike<number>
  width: number
  height: number
  dsm_z: ArrayLike<number>
}
export function sampleDsm(grid: DsmGrid, [east, , south]: ScenePoint): number | null {
  const { width, height, dsm_z: data, affine: a } = grid
  if (a.length !== 6 || a[1] !== 0 || a[3] !== 0 || a[0] <= 0 || a[4] >= 0 ||
      data.length !== width * height) throw new RangeError('Expected north-up R47 dsm_z')
  const x = (east - a[2]) / a[0] - .5
  const y = (-south - a[5]) / a[4] - .5
  if (!(x >= 0 && y >= 0 && x <= width - 1 && y <= height - 1)) return null
  const i = Math.floor(x), j = Math.floor(y)
  const u = x - i, v = y - j
  let result = 0
  for (const [dx, wx] of [[0, 1 - u], [1, u]]) {
    for (const [dy, wy] of [[0, 1 - v], [1, v]]) {
      if (wx * wy > 0) result += data[(j + dy) * width + i + dx] * wx * wy
    }
  }
  return Number.isFinite(result) ? result : null
}

type Water = readonly (readonly (readonly XY[])[])[]
type Spots = Readonly<Record<string, LocalPoint>>
export type LocalLayerData = {
  water: Water; spots: Spots; su: readonly XY[]; bai: readonly XY[]
} | {
  crs: { origin_lonlat: readonly number[]; metres_per_degree: readonly number[]; lake_level_EGM2008_m: number; glb: string }
  osm_relation_2308774_xy: { type: 'MultiPolygon'; coordinates: Water }
  axis_xy: Readonly<Record<string, readonly XY[]>>
  r47_spots: Spots
}

/** Decode either existing guide/data.json or the sibling's local-metre reference, preserving holes. */
export function adaptLocalLayers(data: LocalLayerData) {
  if ('crs' in data) {
    const c = data.crs
    if (c.origin_lonlat.join() !== R47.origin_lonlat.join() ||
        c.metres_per_degree.join() !== R47.metres_per_degree.join() ||
        c.lake_level_EGM2008_m !== R47.lake_level_EGM2008_m || c.glb !== R47.glb ||
        data.osm_relation_2308774_xy.type !== 'MultiPolygon') throw new RangeError('R47 CRS/geometry mismatch')
  }
  const water = 'water' in data ? data.water : data.osm_relation_2308774_xy.coordinates
  const spots = 'spots' in data ? data.spots : data.r47_spots
  const axes = 'su' in data ? {su: data.su, bai: data.bai} : data.axis_xy
  return {
    water: water.map(polygon => polygon.map(ring => ring.map(localToScene))),
    pois: Object.entries(spots).map(([id, point]) => ({id, point: localToScene(point)})),
    greenways: Object.entries(axes).map(([id, path]) => ({id, path: path.map(localToScene)})),
  }
}

export interface LayerEnvironment {
  AMAP_JS_KEY?: string
  TIANDITU_KEY?: string
  MAPBOX_PUBLIC_TOKEN?: string
  CESIUM_ION_TOKEN?: string
  CESIUM_ION_ASSET_ID?: string
}
const osm = '© OpenStreetMap contributors · https://www.openstreetmap.org/copyright'
function xyz(base: string, extension: string, max: number) {
  return (tile: Tile) => {
    checkTile(tile, max)
    return base + '/' + tile.z + '/' + tile.x + '/' + tile.y + (extension ? '.' + extension : '')
  }
}

/** Supplying credentials configures a provider, never loads its SDK or verifies an account. */
export function createLayerRegistry(env: LayerEnvironment = {}) {
  const amap = env.AMAP_JS_KEY?.trim()
  const tdt = env.TIANDITU_KEY?.trim()
  const mapbox = env.MAPBOX_PUBLIC_TOKEN?.trim()
  const ion = env.CESIUM_ION_TOKEN?.trim()
  const assetId = Number(env.CESIUM_ION_ASSET_ID)
  const validAsset = Number.isSafeInteger(assetId) && assetId > 0
  const missing = (name: keyof LayerEnvironment) => ({status: 'skipped', reason: 'missing-or-invalid', variable: name} as const)
  const vector = xyz('https://vector.openstreetmap.org/shortbread_v1', 'mvt', 14)
  const styleTile = xyz('https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/256', '', 22)
  return {
    osm: {status: 'keyless', attribution: osm, url: xyz('https://tile.openstreetmap.org', 'png', 19)},
    terrain: {
      status: 'keyless', attribution: 'Mapzen terrain · https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
      url: xyz('https://s3.amazonaws.com/elevation-tiles-prod/terrarium', 'png', 15), decode: terrariumMeters,
    },
    // One shared MVT per tile. Filter streets by type/access in the consuming renderer.
    vector: {status: 'keyless', attribution: osm, url: vector,
      layers: {water: ['water_polygons', 'water_lines'], poi: ['pois'], greenway: ['streets']}},
    amap: !amap ? missing('AMAP_JS_KEY') : {
      status: 'configured', crs: 'GCJ-02', sdkOptions: () => ({key: amap, version: '2.0'}),
    },
    tianditu: !tdt ? missing('TIANDITU_KEY') : {
      status: 'configured', crs: 'CGCS2000 / Web Mercator',
      url(tile: Tile) {
        checkTile(tile, 18, 1)
        const params = new URLSearchParams({
          SERVICE: 'WMTS', REQUEST: 'GetTile', VERSION: '1.0.0', LAYER: 'vec', STYLE: 'default',
          TILEMATRIXSET: 'w', FORMAT: 'tiles', TILEMATRIX: String(tile.z), TILEROW: String(tile.y),
          TILECOL: String(tile.x), tk: tdt,
        })
        return 'https://t0.tianditu.gov.cn/vec_w/wmts?' + params
      },
    },
    mapbox: !mapbox?.startsWith('pk.') ? missing('MAPBOX_PUBLIC_TOKEN') : {
      status: 'configured',
      url: (tile: Tile) => styleTile(tile) + '?access_token=' + encodeURIComponent(mapbox),
    },
    cesiumIon: !ion ? missing('CESIUM_ION_TOKEN') : !validAsset ? missing('CESIUM_ION_ASSET_ID') : {
      status: 'configured', format: '3d-tiles', resourceOptions: () => ({assetId, accessToken: ion}),
    },
  } as const
}

export const ROUTES = {
  boat: ['湖滨', '三潭印月（小瀛洲西泊位）', '花港观鱼', '岳庙'],
  walk: ['苏堤', '北山街东行', '白堤', '孤山', '西泠桥', '北山街'],
  cycle: ['北山街（断桥北侧）', '西泠桥', '孤山路', '白堤西口'],
} as const
export type RouteId = keyof typeof ROUTES

const distance = (a: ScenePoint, b: ScenePoint) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2])
function mix(a: ScenePoint, b: ScenePoint, t: number): ScenePoint {
  return [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t]
}

/** Non-uniform Catmull–Rom, alpha=1/2. Extrapolate the two phantom endpoints. */
function segment(a: ScenePoint, b: ScenePoint, c: ScenePoint, d: ScenePoint) {
  const l = Math.sqrt(distance(a,b)), m = Math.sqrt(distance(b,c)), r = Math.sqrt(distance(c,d))
  return (t: number): ScenePoint => {
    const u = t*m
    const mid = mix(b,c,t)
    const left = mix(mix(a,b,1+u/l), mid, (u+l)/(l+m))
    const right = mix(mid, mix(c,d,(u-m)/r), u/(m+r))
    const [x,y,z] = mix(left,right,t)
    // A long flat embankment must not inherit a steep bridge's descending slope.
    return [x, Math.max(Math.min(b[1],c[1]), Math.min(Math.max(b[1],c[1]),y)), z]
  }
}

function buildRoute(id: RouteId) {
  const points: ScenePoint[] = []
  for (const point of routePoints[id]) {
    const end = localToScene(point), start = points.at(-1)
    if (!start) { points.push(end); continue }
    // Additional collinear control points limit overshoot between distant survey vertices.
    const n = Math.ceil(distance(start,end) / (id === 'boat' ? 60 : 25))
    for (let i = 1; i <= n; i++) points.push(i === n ? end : mix(start,end,i/n))
  }
  const curves: ReturnType<typeof segment>[] = []
  const lengths = [0], steps = 24
  let previous = points[0], lengthM = 0
  for (let i = 0; i < points.length-1; i++) {
    const b = points[i], c = points[i+1]
    const curve = segment(points[i-1] ?? mix(b,c,-1), b, c, points[i+2] ?? mix(b,c,2))
    curves.push(curve)
    for (let j = 1; j <= steps; j++) {
      const point = curve(j/steps)
      lengthM += distance(previous,point)
      lengths.push(lengthM)
      previous = point
    }
  }
  function sample(progress: number): ScenePoint {
    if (!Number.isFinite(progress)) throw new RangeError('Invalid route progress')
    if (progress <= 0) return [...points[0]]
    if (progress >= 1) return [...points[points.length-1]]
    const s = progress * lengthM
    let lo = 0, hi = lengths.length - 1
    while (hi - lo > 1) {
      const mid = (lo+hi) >>> 1
      if (lengths[mid] < s) lo = mid
      else hi = mid
    }
    const fraction = (s-lengths[lo])/(lengths[hi]-lengths[lo])
    return curves[Math.floor(lo/steps)]((lo%steps + fraction)/steps)
  }
  return Object.freeze({id, stops: ROUTES[id], lengthM, sample})
}

const curves = new Map<RouteId, ReturnType<typeof buildRoute>>()
/** Arc length lookup is built lazily once per route. Progress is clamped to [0,1]. */
export function getRoute(id: RouteId) {
  let route = curves.get(id)
  if (!route) { route = buildRoute(id); curves.set(id,route) }
  return route
}

export function sampleRoute(id: RouteId, progress: number) {
  return getRoute(id).sample(progress)
}

/** Clip local POIs and causeway segments to an XYZ tile. Inputs from adaptLocalLayers() can be reused. */
export function sliceLocalTile(layers: ReturnType<typeof adaptLocalLayers>, tile: Tile) {
  checkTile(tile,24)
  const {x,y,z} = tile, n = 2 ** z
  const corner = (i: number, j: number) => wgs84ToScene({
    lon: i/n*360-180, lat: Math.atan(Math.sinh(Math.PI*(1-2*j/n)))*180/Math.PI,
  })
  const min = corner(x,y), max = corner(x+1,y+1)
  const inside = (p: ScenePoint) => p[0] >= min[0] && p[0] < max[0] && p[2] >= min[2] && p[2] < max[2]
  function clip(a: ScenePoint, b: ScenePoint): [ScenePoint,ScenePoint] | null {
    let start = 0, end = 1
    for (const k of [0,2]) {
      const delta = b[k]-a[k]
      if (!delta) {
        if (a[k] < min[k] || a[k] >= max[k]) return null
        continue
      }
      const p = (min[k]-a[k])/delta, q = (max[k]-a[k])/delta
      start = Math.max(start,Math.min(p,q))
      end = Math.min(end,Math.max(p,q))
      if (end <= start) return null
    }
    return [mix(a,b,start),mix(a,b,end)]
  }
  const greenways: {id: string; path: ScenePoint[]}[] = []
  for (const {id,path} of layers.greenways) {
    let run: ScenePoint[] | undefined
    for (let i = 1; i < path.length; i++) {
      const pair = clip(path[i-1],path[i])
      if (!pair) { run = undefined; continue }
      if (!run || !inside(path[i-1])) {
        run = [pair[0]]
        greenways.push({id,path:run})
      }
      run.push(pair[1])
    }
  }
  return {pois:layers.pois.filter(poi => inside(poi.point)), greenways}
}
