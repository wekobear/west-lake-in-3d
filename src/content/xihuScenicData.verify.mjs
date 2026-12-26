#!/usr/bin/env node
/**
 * 「西湖入画」内容数据包校验。
 *
 *   node src/content/xihuScenicData.verify.mjs          输出逐项结果，失败时退出码为 1，数据结构不完整时退出码为 2
 *   node src/content/xihuScenicData.verify.mjs --json   标准输出只给一份机器可读 JSON，人读报告转到标准错误
 *   node src/content/xihuScenicData.verify.mjs --eraser 强制使用内置类型擦除器载入数据
 *
 * 零依赖、不联网。数据文件优先用 Node 原生类型擦除直接载入（Node 22.18、23.6 及以上），
 * 旧版本 Node 自动退回脚本内置的类型擦除器。
 *
 * 检查项
 *   1. 经纬度全部落在合法边界 [30.21, 30.28] × [120.11, 120.18] 内，源码里统一写成 5 位小数
 *   2. 各集合 ID 无重复，外键（景点、地标、诗词、机位）全部可解析
 *   3. 必填字段齐全，枚举取值合法，坐标来源与高程字段自洽
 *   4. 西湖十景齐全且顺序连续，每景至少 2 则诗词、1 个机位
 *   5. 诗词正文格式合规、无重复，SHA-256 摘要与 XIHU_SCENIC_META.classicalTextDigest 一致
 *   6. 机位的距离、方位角、俯仰角可由落点与取景点坐标重算
 *   7. 路线节点状态与坐标自洽，折线距离可重算
 *   8. R63 工程坐标与 OSM 锚点的偏差、Wikidata 交叉核对偏差在阈值内
 *   9. 文本无占位符，无繁体或异体字混入
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(HERE, 'xihuScenicData.ts');
const TASK_BOUNDS = { latMin: 30.21, latMax: 30.28, lonMin: 120.11, lonMax: 120.18 };
const COORDINATE_DECIMALS = 5;
const EARTH_RADIUS_M = 6371008.8;

const ENUMS = {
  season: ['spring', 'summer', 'autumn', 'winter'],
  weather: ['clear', 'mist', 'drizzle', 'rain', 'snow', 'after-rain', 'overcast'],
  goldenHour: ['sunrise', 'sunset', 'moonrise', 'night', 'any'],
  hourPreset: ['dawn', 'noon', 'late', 'dusk'],
  shot: ['wide', 'medium', 'close', 'aerial'],
  aspect: ['16:9', '9:16', '4:3', '1:1'],
  yuan: ['gaoyuan', 'shenyuan', 'pingyuan'],
  stand: ['shore', 'pier', 'island', 'bridge', 'causeway', 'water', 'hill', 'building'],
  coordinateStatus: ['osm', 'project', 'indicative'],
  nodeStatus: ['osm', 'project', 'indicative', 'text-only'],
  poemKind: ['诗', '词', '文', '语'],
  category: ['ten-scene', 'hill', 'island', 'pagoda', 'pavilion', 'bridge', 'causeway', 'gate', 'temple', 'garden', 'memorial', 'museum', 'district', 'park', 'pier', 'hotel', 'building'],
};
const HOUR_RULE = {
  sunrise: ['dawn'],
  sunset: ['late', 'dusk'],
  moonrise: ['dusk'],
  night: ['dusk'],
  any: ['dawn', 'noon', 'late', 'dusk'],
};
/** 只在繁体或旧异体字里出现的字形；规范简体文本不应出现。 */
const NON_SIMPLIFIED_CHARS = '們國來時風雲為說點對這裏裡後開關東門長問題會無發經過還將從給見當體現實際視覺藝術歷區畫軸嶺橋廳園偉傳備側個僅價萬與於並華葉樹燈樓閣龍鳳馬魚麗隱雙遠靜聲鐘蓮曉殘陽陰臺築巖廟觀餘馀曽䦨濛涼疎髙圗昬牕';
const PLACEHOLDERS = /TODO|TBD|FIXME|XXX|待补|待填|待定/;

/* ---------- 类型擦除（仅用于不支持原生类型擦除的旧版 Node） ---------- */

function eraseTypes(source) {
  let out = '';
  let i = 0;
  const n = source.length;
  const copyString = () => {
    const quote = source[i];
    out += source[i];
    i += 1;
    while (i < n) {
      const ch = source[i];
      out += ch;
      i += 1;
      if (ch === '\\') {
        out += source[i];
        i += 1;
      } else if (ch === quote) {
        return;
      }
    }
  };
  const skipString = () => {
    const quote = source[i];
    i += 1;
    while (i < n) {
      const ch = source[i];
      i += 1;
      if (ch === '\\') i += 1;
      else if (ch === quote) return;
    }
  };
  const skipComment = () => {
    if (source[i + 1] === '/') {
      while (i < n && source[i] !== '\n') i += 1;
      return;
    }
    const end = source.indexOf('*/', i + 2);
    i = end < 0 ? n : end + 2;
  };
  while (i < n) {
    const ch = source[i];
    if (ch === "'" || ch === '"') {
      copyString();
      continue;
    }
    if (ch === '`') throw new Error('内置类型擦除器不支持模板字符串');
    if (ch === '/' && (source[i + 1] === '/' || source[i + 1] === '*')) {
      skipComment();
      continue;
    }
    if (source.startsWith('export interface ', i)) {
      let depth = 0;
      let opened = false;
      while (i < n) {
        const c = source[i];
        if (c === "'" || c === '"') {
          skipString();
          continue;
        }
        if (c === '/' && (source[i + 1] === '/' || source[i + 1] === '*')) {
          skipComment();
          continue;
        }
        if (c === '{') {
          depth += 1;
          opened = true;
        } else if (c === '}' && opened) {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      continue;
    }
    if (source.startsWith('export type ', i)) {
      while (i < n && source[i] !== ';') {
        if (source[i] === "'" || source[i] === '"') skipString();
        else i += 1;
      }
      i += 1;
      continue;
    }
    if (source.startsWith('export const ', i)) {
      out += 'const ';
      i += 'export const '.length;
      while (i < n && /[\w$]/.test(source[i])) {
        out += source[i];
        i += 1;
      }
      while (i < n && source[i] === ' ') {
        out += ' ';
        i += 1;
      }
      if (source[i] === ':') {
        while (i < n && source[i] !== '=') i += 1;
      }
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

async function loadModule() {
  const source = fs.readFileSync(DATA_FILE, 'utf8');
  if (process.argv.includes('--eraser')) {
    // 强制走内置类型擦除器，用于在没有原生类型擦除的 Node 上自测。
    const code = eraseTypes(source);
    const names = [...code.matchAll(/^const (\w+)\s*=/gm)].map(match => match[1]);
    const data = vm.runInNewContext(code + '\n;({ ' + names.join(', ') + ' });', Object.create(null), { filename: 'xihuScenicData.erased.js' });
    return { source, data, loader: '内置类型擦除器（--eraser）' };
  }
  try {
    const data = await import(pathToFileURL(DATA_FILE).href);
    return { source, data, loader: 'Node 原生类型擦除' };
  } catch (error) {
    const code = eraseTypes(source);
    const names = [...code.matchAll(/^const (\w+)\s*=/gm)].map(match => match[1]);
    const data = vm.runInNewContext(code + '\n;({ ' + names.join(', ') + ' });', Object.create(null), { filename: 'xihuScenicData.erased.js' });
    return { source, data, loader: '内置类型擦除器', nativeError: error };
  }
}

/* ---------- 地理计算 ---------- */

const rad = degrees => (degrees * Math.PI) / 180;

function distanceM(a, b) {
  const lat1 = rad(a[0]);
  const lat2 = rad(b[0]);
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function bearingDeg(from, to) {
  const lat1 = rad(from[0]);
  const lat2 = rad(to[0]);
  const dl = rad(to[1] - from[1]);
  const y = Math.sin(dl) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dl);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

const angleDiff = (a, b) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

function pitchDeg(eye, target, eyeAltM, targetAltM) {
  return (Math.atan2(targetAltM - eyeAltM, distanceM(eye, target)) * 180) / Math.PI;
}

/* ---------- 校验 ---------- */

const failures = [];
const crossFailures = [];
const notes = [];
const sectionStart = {};
const sectionFailures = {};
const begin = key => {
  sectionStart[key] = failures.length;
};
const end = key => {
  sectionFailures[key] = failures.length - sectionStart[key];
};
const check = (ok, message) => {
  if (!ok) failures.push(message);
  return ok;
};
const checkCross = (ok, message) => {
  if (!ok) crossFailures.push(message);
  return ok;
};
const isCoord = value => Array.isArray(value) && value.length === 2 && value.every(number => typeof number === 'number' && Number.isFinite(number));
const sameCoord = (a, b) => isCoord(a) && isCoord(b) && a.every((number, index) => number === b[index]);
const isText = (value, minimum = 1) => typeof value === 'string' && value.trim().length >= minimum;
const isHttpsUrl = value => typeof value === 'string' && /^https:\/\/[^\s]+$/.test(value);
const idPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function walkStrings(value, visit, trail = '') {
  if (typeof value === 'string') {
    visit(value, trail);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => walkStrings(item, visit, `${trail}[${index}]`));
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key === 'url') continue;
      walkStrings(item, visit, trail ? `${trail}.${key}` : key);
    }
  }
}

// 数据结构不完整（缺字段、类型不符等）时，与其只剩一段堆栈，不如统一报成内部错误并以退出码 2 结束。
// 正常的数据问题仍走 failures 列表，退出码为 1。
const internalError = error => {
  console.error(`校验脚本内部错误：${error && error.message}`);
  console.error('数据结构可能不完整，堆栈如下，供定位。');
  console.error(error && error.stack);
  process.exit(2);
};
process.on('uncaughtException', internalError);
process.on('unhandledRejection', internalError);

const { source, data, loader } = await loadModule();
const {
  XIHU_SCENIC_META: meta,
  XIHU_PROJECT_FRAME: frame,
  XIHU_OUT_OF_BOUNDS_REFERENCES: outOfBounds,
  XIHU_LOOK_THEORY: lookTheory,
  XIHU_PERSPECTIVE_MODES: perspectiveModes,
  XIHU_SEASON_LOOKS: seasonLooks,
  XIHU_WATER_STATES: waterStates,
  XIHU_TEN_SCENES: scenes,
  XIHU_POEMS: poems,
  XIHU_LANDMARKS: landmarks,
  XIHU_CAMERAS: cameras,
  XIHU_CLASSIC_ROUTES: classicRoutes,
  XIHU_GUIDE_ROUTES: guideRoutes,
} = data;
const routes = [...classicRoutes, ...guideRoutes];
const landmarkById = new Map(landmarks.map(landmark => [landmark.id, landmark]));
const poemById = new Map(poems.map(poem => [poem.id, poem]));
const cameraById = new Map(cameras.map(camera => [camera.id, camera]));

begin('meta');
// 0. 元数据与集合规模
check(meta.bounds.latMin === TASK_BOUNDS.latMin && meta.bounds.latMax === TASK_BOUNDS.latMax && meta.bounds.lonMin === TASK_BOUNDS.lonMin && meta.bounds.lonMax === TASK_BOUNDS.lonMax, 'XIHU_SCENIC_META.bounds 必须等于任务规定的合法边界');
check(meta.coordinateDecimals === COORDINATE_DECIMALS, 'XIHU_SCENIC_META.coordinateDecimals 必须为 5');
check(Number.isFinite(meta.lakeSurfaceM), 'XIHU_SCENIC_META.lakeSurfaceM 必须是数字');
const expectedCounts = { tenScenes: scenes.length, landmarks: landmarks.length, poems: poems.length, cameras: cameras.length, classicRoutes: classicRoutes.length, guideRoutes: guideRoutes.length };
for (const [key, count] of Object.entries(expectedCounts)) {
  check(meta.counts[key] === count, `XIHU_SCENIC_META.counts.${key} 应为 ${count}，现为 ${meta.counts[key]}`);
}
check(Object.keys(expectedCounts).length === Object.keys(meta.counts).length, 'XIHU_SCENIC_META.counts 字段数不符');
check(/^[a-z]+(-[a-z0-9]+)*$/.test(meta.schemaVersion) || /^\d+\.\d+\.\d+$/.test(meta.schemaVersion), 'XIHU_SCENIC_META.schemaVersion 格式不合法');
check(/^\d{4}-\d{2}-\d{2}$/.test(meta.retrievedOn), 'XIHU_SCENIC_META.retrievedOn 必须是 YYYY-MM-DD');
check(frame.metersPerDegLat > 110000 && frame.metersPerDegLat < 111500 && frame.metersPerDegLon > 95000 && frame.metersPerDegLon < 97500, 'XIHU_PROJECT_FRAME 的每度米数超出杭州纬度的合理范围');

end('meta');
// 1. ID 唯一
begin('ids');
const allIds = new Map();
const registerIds = (items, label) => {
  const seen = new Set();
  for (const item of items) {
    check(idPattern.test(item.id), `${label} 的 ID 格式不合法：${item.id}`);
    check(!seen.has(item.id), `${label} 的 ID 重复：${item.id}`);
    seen.add(item.id);
    const owner = allIds.get(item.id);
    check(owner === undefined, `ID 在不同集合间重复：${item.id}（${owner} 与 ${label}）`);
    if (owner === undefined) allIds.set(item.id, label);
  }
};
// 十景的 id 与对应地标的 id 刻意相同，只检查集合内唯一，不参与跨集合查重。
check(new Set(scenes.map(scene => scene.id)).size === scenes.length && scenes.every(scene => idPattern.test(scene.id)), 'XIHU_TEN_SCENES 的 ID 重复或格式不合法');
registerIds(poems, 'XIHU_POEMS');
registerIds(landmarks, 'XIHU_LANDMARKS');
registerIds(cameras, 'XIHU_CAMERAS');
registerIds(routes, '路线');
registerIds(lookTheory, 'XIHU_LOOK_THEORY');
check(new Set(perspectiveModes.map(mode => mode.id)).size === perspectiveModes.length, 'XIHU_PERSPECTIVE_MODES 的 id 重复');

end('ids');
// 2. 坐标：边界与小数位
begin('coords');
const coordinatePoints = [];
const collect = (where, value) => coordinatePoints.push({ where, value });
for (const landmark of landmarks) {
  collect(`${landmark.id}.coord`, landmark.coord);
  if (landmark.proof && landmark.proof.wikidataCoord) collect(`${landmark.id}.proof.wikidataCoord`, landmark.proof.wikidataCoord);
}
for (const camera of cameras) collect(`${camera.id}.eye`, camera.eye);
for (const route of routes) {
  route.nodes.forEach((node, index) => {
    if (node.coord) collect(`${route.id}.nodes[${index}]`, node.coord);
  });
}
for (const point of coordinatePoints) {
  if (!check(isCoord(point.value), `${point.where} 不是合法的 [lat, lon] 数值对`)) continue;
  const [lat, lon] = point.value;
  check(lat >= TASK_BOUNDS.latMin && lat <= TASK_BOUNDS.latMax, `${point.where} 纬度 ${lat} 超出合法边界`);
  check(lon >= TASK_BOUNDS.lonMin && lon <= TASK_BOUNDS.lonMax, `${point.where} 经度 ${lon} 超出合法边界`);
}
const literalPattern = /(coord|eye|wikidataCoord): \[(-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\]/g;
const literals = [...source.matchAll(literalPattern)];
check(literals.length === coordinatePoints.length, `源码中的坐标字面量有 ${literals.length} 处，数据中有 ${coordinatePoints.length} 处，应一致`);
for (const literal of literals) {
  const decimals = text => (text.split('.')[1] || '').length;
  check(decimals(literal[2]) === COORDINATE_DECIMALS && decimals(literal[3]) === COORDINATE_DECIMALS, `${literal[1]} 的坐标未统一写成 5 位小数：[${literal[2]}, ${literal[3]}]`);
}
check(
  ![...source.matchAll(/\[(coord|eye|wikidataCoord):/g)].length,
  '存在未按「key: [lat, lon]」书写的坐标',
);
const boundsReport = coordinatePoints.length
  ? `纬度 ${Math.min(...coordinatePoints.map(point => point.value[0])).toFixed(5)}–${Math.max(...coordinatePoints.map(point => point.value[0])).toFixed(5)}，经度 ${Math.min(...coordinatePoints.map(point => point.value[1])).toFixed(5)}–${Math.max(...coordinatePoints.map(point => point.value[1])).toFixed(5)}`
  : '无坐标';

end('coords');
// 3. 地标
begin('fields');
for (const landmark of landmarks) {
  const tag = `地标 ${landmark.id}`;
  check(isText(landmark.name), `${tag} 缺少 name`);
  check(ENUMS.category.includes(landmark.category), `${tag} 的 category 不合法：${landmark.category}`);
  check(landmark.tier === 'core' || landmark.tier === 'supporting', `${tag} 的 tier 不合法`);
  check(isCoord(landmark.coord), `${tag} 缺少 coord`);
  check(isText(landmark.feature, 8), `${tag} 缺少地标特征 feature`);
  check(isText(landmark.intro, 12), `${tag} 缺少导览解说 intro`);
  check(!isText(landmark.feature, 8) || landmark.feature.includes('。') === false || landmark.feature.length <= 200, `${tag} 的 feature 过长`);
  check(!isText(landmark.intro, 12) || landmark.intro.length <= 160, `${tag} 的 intro 超过 160 字`);
  const proof = landmark.proof;
  check(proof && ENUMS.coordinateStatus.includes(proof.status), `${tag} 的 proof.status 不合法`);
  if (proof && proof.status === 'osm') {
    check(proof.osm && ['node', 'way', 'relation'].includes(proof.osm.kind) && Number.isInteger(proof.osm.id) && proof.osm.id > 0, `${tag} 的 proof.status 为 osm 时必须给出 proof.osm`);
  }
  if (proof && proof.status !== 'osm') {
    check(isText(proof.note, 6), `${tag} 的坐标为非 OSM 来源，须在 proof.note 说明`);
  }
  if (proof && proof.wikidata) {
    check(/^Q\d+$/.test(proof.wikidata), `${tag} 的 proof.wikidata 格式不合法`);
    if (proof.wikidataCoord !== undefined) check(isCoord(proof.wikidataCoord), `${tag} 的 proof.wikidataCoord 不合法`);
  }
  if (proof && proof.wikidataCoord !== undefined && !proof.wikidata) {
    check(false, `${tag} 给出 proof.wikidataCoord 时必须同时给出 proof.wikidata`);
  }
  const elevation = landmark.elevation;
  check(elevation && Number.isFinite(elevation.modelM) && elevation.modelM >= -20 && elevation.modelM <= 3000, `${tag} 的 elevation.modelM 不合法`);
  for (const key of ['officialM', 'structureM']) {
    if (elevation && elevation[key] !== undefined) {
      check(Number.isFinite(elevation[key]) && elevation[key] > 0 && elevation[key] <= 2000, `${tag} 的 elevation.${key} 不合法`);
    }
  }
  for (const poemId of landmark.poemIds) check(poemById.has(poemId), `${tag} 引用了不存在的诗词：${poemId}`);
  for (const cameraId of landmark.cameraIds) {
    const camera = cameraById.get(cameraId);
    check(camera !== undefined, `${tag} 引用了不存在的机位：${cameraId}`);
    if (camera) check(camera.subject === landmark.id, `机位 ${cameraId} 的 subject 应为 ${landmark.id}`);
  }
  check(new Set(landmark.cameraIds).size === landmark.cameraIds.length, `${tag} 的 cameraIds 有重复`);
  if (landmark.sceneId) check(scenes.some(scene => scene.id === landmark.sceneId), `${tag} 引用了不存在的景点：${landmark.sceneId}`);
  check((landmark.category === 'ten-scene') === Boolean(landmark.sceneId), `${tag} 的 category 与 sceneId 不一致`);
  if (landmark.guideKey) {
    check(['duan', 'ping', 'su', 'san', 'lei'].includes(landmark.guideKey), `${tag} 的 guideKey 不合法`);
    check(Array.isArray(landmark.projectLocalM) && landmark.projectLocalM.length === 2 && landmark.projectLocalM.every(number => Number.isFinite(number)), `${tag} 给出 guideKey 时必须给出 projectLocalM`);
  }
  if (landmark.wiki) {
    check(isText(landmark.wiki.title) && isHttpsUrl(landmark.wiki.url), `${tag} 的 wiki 来源不合法`);
  }
  if (proof && proof.wikidataCoord && isCoord(landmark.coord)) {
    const offset = distanceM(landmark.coord, proof.wikidataCoord);
    checkCross(offset <= 600, `${tag} 与 Wikidata 坐标偏差 ${offset.toFixed(0)} 米，超出 600 米阈值`);
    notes.push(`Wikidata 偏差 ${landmark.id.padEnd(18)} ${offset.toFixed(0).padStart(4)} 米`);
  }
  if (Array.isArray(landmark.projectLocalM)) {
    const [x, y] = landmark.projectLocalM;
    const converted = [frame.originLat + y / frame.metersPerDegLat, frame.originLon + x / frame.metersPerDegLon];
    const offset = distanceM(landmark.coord, converted);
    checkCross(offset <= 250, `${tag} 的 R63 工程坐标与本包锚点偏差 ${offset.toFixed(0)} 米，超出 250 米阈值`);
    notes.push(`R63 锚点偏差 ${landmark.id.padEnd(18)} ${offset.toFixed(1).padStart(6)} 米`);
  }
}

end('fields');
// 4. 西湖十景
begin('scenes');
const SCENE_IDS = ['su-di-chun-xiao', 'liu-lang-wen-ying', 'qu-yuan-feng-he', 'hua-gang-guan-yu', 'ping-hu-qiu-yue', 'san-tan-yin-yue', 'lei-feng-xi-zhao', 'shuang-feng-cha-yun', 'nan-ping-wan-zhong', 'duan-qiao-can-xue'];
check(scenes.length === 10, `西湖十景应为 10 景，现为 ${scenes.length}`);
check(new Set(scenes.map(scene => scene.id)).size === SCENE_IDS.length && SCENE_IDS.every(id => scenes.some(scene => scene.id === id)), '西湖十景的 ID 集合不完整');
check(scenes.every((scene, index) => scene.order === index + 1), '西湖十景的 order 必须从 1 起连续');
const SCENE_NAMES = ['苏堤春晓', '柳浪闻莺', '曲院风荷', '花港观鱼', '平湖秋月', '三潭印月', '雷峰夕照', '双峰插云', '南屏晚钟', '断桥残雪'];
check(scenes.every((scene, index) => scene.name === SCENE_NAMES[index]), '西湖十景的名称或顺序不符合约定');
for (const scene of scenes) {
  const tag = `景点 ${scene.id}`;
  const landmark = landmarkById.get(scene.landmarkId);
  check(landmark !== undefined, `${tag} 引用了不存在的地标`);
  if (landmark) {
    check(landmark.sceneId === scene.id, `${tag} 的地标未回指该景点`);
    check(landmark.poemIds.length >= 2, `${tag} 至少需要 2 则诗词`);
    check(landmark.cameraIds.length >= 1, `${tag} 至少需要 1 个机位`);
  }
  check(isText(scene.nameEn) && isText(scene.essence, 8), `${tag} 缺少 nameEn 或 essence`);
  check(scene.seasons.length > 0 && scene.seasons.every(season => ENUMS.season.includes(season)), `${tag} 的 seasons 不合法`);
  check(scene.weather.length > 0 && scene.weather.every(weather => ENUMS.weather.includes(weather)), `${tag} 的 weather 不合法`);
  check(ENUMS.goldenHour.includes(scene.goldenHour) && HOUR_RULE[scene.goldenHour].includes(scene.hourPreset), `${tag} 的 goldenHour 与 hourPreset 不匹配`);
}

end('scenes');
// 5. 诗词
begin('poems');
const canonicalPoems = JSON.stringify(poems.map(poem => ({ id: poem.id, author: poem.author, dynasty: poem.dynasty, title: poem.title, lines: poem.lines })));
const digest = 'sha256:' + createHash('sha256').update(canonicalPoems, 'utf8').digest('hex');
check(meta.classicalTextDigest === digest, '诗词正文摘要与 XIHU_SCENIC_META.classicalTextDigest 不一致：正文被改动后须重新校对并更新摘要');
const poemBodies = new Set();
for (const poem of poems) {
  const tag = `诗词 ${poem.id}`;
  check(isText(poem.author) && isText(poem.dynasty) && isText(poem.title) && isText(poem.gloss, 6), `${tag} 的 author、dynasty、title、gloss 须齐全`);
  check(ENUMS.poemKind.includes(poem.kind), `${tag} 的 kind 不合法`);
  check(typeof poem.excerpt === 'boolean', `${tag} 的 excerpt 须为布尔值`);
  check(Array.isArray(poem.lines) && poem.lines.length > 0, `${tag} 没有正文`);
  const body = poem.lines.join('');
  check(!poemBodies.has(body), `${tag} 与另一则诗词正文重复`);
  poemBodies.add(body);
  for (const line of poem.lines) {
    check(!/[^\p{Script=Han}，。、；？！]/u.test(line), `${tag} 的正文混入汉字与标点以外的字符：${line}`);
    check(/^\p{Script=Han}/u.test(line), `${tag} 的行首不是汉字：${line}`);
    check(!/[，、；]{2,}/u.test(line), `${tag} 的标点连用：${line}`);
    if (poem.kind === '诗' || poem.kind === '语') {
      check(!/[，。、；？！]/u.test(line), `${tag} 为${poem.kind}，正文中不应有标点：${line}`);
    } else {
      check(/[。？！]$/u.test(line) && !/[。？！]/u.test(line.slice(0, -1)), `${tag} 的行须以句末标点收尾且行内不含句末标点：${line}`);
    }
    if (poem.kind === '诗') check(line.length === 5 || line.length === 7, `${tag} 为诗，但行长不是 5 或 7 字：${line}`);
    else check(line.length >= 2 && line.length <= 40, `${tag} 的行长度不合法：${line}`);
  }
  if (poem.kind === '诗' || poem.kind === '语') {
    const lengths = new Set(poem.lines.map(line => line.length));
    check(lengths.size === 1, `${tag} 为${poem.kind}，但各行长短不一`);
    if (poem.kind === '诗') check(poem.lines.length === 4 || poem.lines.length === 8, `${tag} 为诗，应为 4 行或 8 行`);
  }
  check(Array.isArray(poem.sources) && poem.sources.length >= 1 && poem.sources.every(ref => isText(ref.title) && isHttpsUrl(ref.url)), `${tag} 至少需要 1 个合法的来源链接`);
  check(landmarks.some(landmark => landmark.poemIds.includes(poem.id)), `${tag} 没有被任何地标引用`);
  if (poem.excerpt) check(isText(poem.variants, 4), `${tag} 为节选，须在 variants 说明`);
}

end('poems');
// 6. 机位
begin('cameras');
const usedCameraIds = landmarks.flatMap(landmark => landmark.cameraIds).sort();
const definedCameraIds = cameras.map(camera => camera.id).sort();
check(JSON.stringify(usedCameraIds) === JSON.stringify(definedCameraIds), '机位清单与地标 cameraIds 的引用不一致');
for (const camera of cameras) {
  const tag = `机位 ${camera.id}`;
  check(isText(camera.label) && isText(camera.note, 8), `${tag} 缺少 label 或 note`);
  check(ENUMS.stand.includes(camera.stand), `${tag} 的 stand 不合法`);
  check(ENUMS.shot.includes(camera.shot) && ENUMS.aspect.includes(camera.aspect) && ENUMS.yuan.includes(camera.yuan), `${tag} 的 shot、aspect、yuan 不合法`);
  check(ENUMS.hourPreset.includes(camera.hourPreset) && ENUMS.goldenHour.includes(camera.goldenHour) && HOUR_RULE[camera.goldenHour].includes(camera.hourPreset), `${tag} 的 goldenHour 与 hourPreset 不匹配`);
  check(camera.seasons.length > 0 && camera.seasons.every(season => ENUMS.season.includes(season)), `${tag} 的 seasons 不合法`);
  check(camera.weather.length > 0 && camera.weather.every(weather => ENUMS.weather.includes(weather)), `${tag} 的 weather 不合法`);
  check(camera.fovDeg >= 20 && camera.fovDeg <= 100, `${tag} 的 fovDeg 须在 20 到 100 之间`);
  check(camera.yawDeg >= 0 && camera.yawDeg < 360, `${tag} 的 yawDeg 须在 [0, 360) 内`);
  check(camera.pitchDeg > -89 && camera.pitchDeg < 89, `${tag} 的 pitchDeg 须在 -89 到 89 之间`);
  check(camera.eyeHeightM > 0 && camera.eyeHeightM <= 100, `${tag} 的 eyeHeightM 不合法`);
  check(camera.eyeAltM > -100 && camera.eyeAltM <= 4000 && camera.targetAltM > -100 && camera.targetAltM <= 4000, `${tag} 的海拔字段不合法`);
  const target = landmarkById.get(camera.target);
  if (!check(target !== undefined, `${tag} 引用了不存在的取景点：${camera.target}`)) continue;
  const distance = distanceM(camera.eye, target.coord);
  check(camera.distanceM > 0 && Math.abs(camera.distanceM - distance) <= Math.max(2, distance * 0.005), `${tag} 的 distanceM 应为 ${distance.toFixed(1)}，现为 ${camera.distanceM}`);
  const yaw = (bearingDeg(camera.eye, target.coord) + 360) % 360;
  check(angleDiff(camera.yawDeg, yaw) <= 0.3, `${tag} 的 yawDeg 应为 ${yaw.toFixed(1)}，现为 ${camera.yawDeg}`);
  const pitch = pitchDeg(camera.eye, target.coord, camera.eyeAltM, camera.targetAltM);
  check(Math.abs(camera.pitchDeg - pitch) <= 0.3, `${tag} 的 pitchDeg 应为 ${pitch.toFixed(1)}，现为 ${camera.pitchDeg}`);
  const subject = landmarkById.get(camera.subject);
  check(subject !== undefined && subject.cameraIds.includes(camera.id), `${tag} 未被所服务景点的 cameraIds 引用`);
}

end('cameras');
// 7. 路线
begin('routes');
let polylineTotalKm = 0;
for (const route of routes) {
  const tag = `路线 ${route.id}`;
  check(isText(route.name) && isText(route.note, 8), `${tag} 缺少 name 或 note`);
  check(route.mode === 'walk' || route.mode === 'boat', `${tag} 的 mode 不合法`);
  check(typeof route.loop === 'boolean', `${tag} 的 loop 须为布尔值`);
  check(route.seasons.length > 0 && route.seasons.every(season => ENUMS.season.includes(season)) && ENUMS.goldenHour.includes(route.goldenHour), `${tag} 的 seasons 或 goldenHour 不合法`);
  check(Array.isArray(route.nodes) && route.nodes.length >= 2, `${tag} 至少需要 2 个节点`);
  const placed = [];
  route.nodes.forEach((node, index) => {
    const nodeTag = `${tag}.nodes[${index}]（${node.name}）`;
    check(isText(node.name), `${nodeTag} 缺少 name`);
    check(ENUMS.nodeStatus.includes(node.status), `${nodeTag} 的 status 不合法`);
    if (node.status === 'text-only') {
      check(node.coord === null, `${nodeTag} 为 text-only 时 coord 必须为 null`);
      check(isText(node.note, 4), `${nodeTag} 为 text-only 时须在 note 说明`);
    } else {
      if (!check(isCoord(node.coord), `${nodeTag} 缺少 coord`)) return;
      placed.push(node.coord);
    }
    if (node.landmarkId !== undefined) {
      const landmark = landmarkById.get(node.landmarkId);
      check(landmark !== undefined, `${nodeTag} 引用了不存在的地标：${node.landmarkId}`);
      if (landmark && node.status === 'osm') check(sameCoord(node.coord, landmark.coord), `${nodeTag} 标为 osm 并关联地标，但坐标与地标锚点不一致`);
    }
  });
  check(placed.length >= 2, `${tag} 至少需要 2 个已落图节点`);
  let metres = 0;
  for (let index = 1; index < placed.length; index += 1) metres += distanceM(placed[index - 1], placed[index]);
  if (route.loop) metres += distanceM(placed[placed.length - 1], placed[0]);
  polylineTotalKm += metres / 1000;
  check(Number.isFinite(route.polylineKm) && Math.abs(route.polylineKm - metres / 1000) <= 0.02, `${tag} 的 polylineKm 应为 ${(metres / 1000).toFixed(2)}，现为 ${route.polylineKm}`);
  const isGuide = guideRoutes.includes(route);
  if (isGuide) {
    check(['duan', 'ping', 'su', 'san', 'lei'].includes(route.guideScene) && [1, 2].includes(route.guideRouteIndex), `${tag} 须给出 guideScene 与 guideRouteIndex`);
    check(route.loop === false, `${tag} R63 既有游线不应当作环线`);
    check(route.mode === (route.guideScene === 'san' ? 'boat' : 'walk'), `${tag} 的方式与 R63 该景游线不符`);
  } else {
    check(route.guideScene === undefined && route.guideRouteIndex === undefined, `${tag} 非既有游线不应填写 guideScene`);
  }
}
check(guideRoutes.length === 10, `R63 既有游线应为 10 条，现为 ${guideRoutes.length}`);
for (const key of ['duan', 'ping', 'su', 'san', 'lei']) {
  for (let index = 1; index <= 2; index += 1) {
    check(guideRoutes.filter(route => route.guideScene === key && route.guideRouteIndex === index).length === 1, `R63 既有游线 ${key} 第 ${index} 线缺失或重复`);
  }
}

end('routes');
// 8. 画论、四时、水态与边界外参照
begin('extras');
check(Array.isArray(lookTheory) && lookTheory.length >= 1, 'XIHU_LOOK_THEORY 不应为空');
for (const quote of lookTheory) {
  check(isText(quote.author) && isText(quote.work) && isText(quote.text, 8) && isText(quote.source.title) && isHttpsUrl(quote.source.url), `画论引文 ${quote.id} 字段不齐全`);
}
check(perspectiveModes.map(mode => mode.id).join() === ENUMS.yuan.join() && perspectiveModes.every(mode => isText(mode.quote, 6) && isText(mode.hint, 6)), 'XIHU_PERSPECTIVE_MODES 必须依次覆盖高远、深远、平远');
for (const mode of perspectiveModes) {
  const quoted = lookTheory.some(quote => quote.text.includes(mode.quote));
  check(quoted, `XIHU_PERSPECTIVE_MODES.${mode.id} 的 quote 不是画论引文中的原句`);
}
check(seasonLooks.map(look => look.season).join() === ENUMS.season.join(), 'XIHU_SEASON_LOOKS 必须依次覆盖四季');
check(seasonLooks.every(look => isText(look.mountain) && isText(look.water) && isText(look.sky)), 'XIHU_SEASON_LOOKS 字段不齐全');
check(waterStates.length === 12 && new Set(waterStates.map(state => state.name)).size === 12 && waterStates.every(state => isText(state.name) && isText(state.hint, 6)), 'XIHU_WATER_STATES 应为 12 段且题名不重复');
check(outOfBounds.every(item => isText(item.name) && isText(item.note, 8)), 'XIHU_OUT_OF_BOUNDS_REFERENCES 字段不齐全');
check(!/北高峰/.test(JSON.stringify(landmarks.map(landmark => landmark.id))), '北高峰在合法边界之外，不应作为地标收录');

// 9. 文本：占位符与非简体字形
let stringCount = 0;
const offenders = new Map();
walkStrings({ meta, frame, outOfBounds, lookTheory, perspectiveModes, seasonLooks, waterStates, scenes, poems, landmarks, cameras, routes }, (text, trail) => {
  stringCount += 1;
  if (PLACEHOLDERS.test(text)) offenders.set(`占位符：${text.slice(0, 30)}（${trail}）`, true);
  // variants 字段本就要引录异体字形，不参与非简体字形检查。
  if (/\.variants(\[\d+\])?$/.test(trail)) return;
  for (const ch of text) {
    if (NON_SIMPLIFIED_CHARS.includes(ch)) offenders.set(`非简体字形「${ch}」：${text.slice(Math.max(0, text.indexOf(ch) - 8), text.indexOf(ch) + 8)}（${trail}）`, true);
  }
});
for (const message of offenders.keys()) failures.push(message);

end('extras');
failures.push(...crossFailures);

/* ---------- 输出 ---------- */

const clean = key => sectionFailures[key] === 0;
const lines = [
  `载入方式：${loader}（Node ${process.version}）`,
  `十景 ${scenes.length} · 地标 ${landmarks.length} · 诗词 ${poems.length} · 机位 ${cameras.length} · 路线 ${routes.length}（经典 ${classicRoutes.length}，既有 ${guideRoutes.length}）`,
  `1. 坐标边界与 5 位小数：${clean('coords') ? '通过' : '未通过'}（${coordinatePoints.length} 处，${boundsReport}）`,
  `2. ID 唯一与外键完整：${clean('ids') ? '通过' : '未通过'}`,
  `3. 必填字段、枚举与来源：${clean('fields') ? '通过' : '未通过'}`,
  `4. 西湖十景齐全：${clean('scenes') ? '通过' : '未通过'}`,
  `5. 诗词格式与正文摘要：${clean('poems') ? '通过' : '未通过'}（${digest}）`,
  `6. 机位几何重算：${clean('cameras') ? '通过' : '未通过'}（距离 ±2 米或 0.5%，方位 ±0.3 度，俯仰 ±0.3 度）`,
  `7. 路线节点与折线距离：${clean('routes') ? '通过' : '未通过'}（${routes.length} 条折线合计 ${polylineTotalKm.toFixed(2)} 公里，直线距离）`,
  `8. 工程坐标与 Wikidata 交叉核对：${crossFailures.length === 0 ? '通过' : '未通过'}`,
  `9. 文本占位符与非简体字形：${clean('extras') ? '通过' : '未通过'}（扫描 ${stringCount} 个字符串）`,
  `附. 元数据与画论、四时、水态：${clean('meta') && clean('extras') ? '通过' : '未通过'}`,
];
// --json 时标准输出只放一份 JSON，人读报告转到标准错误，便于管道取用。
const jsonMode = process.argv.includes('--json');
const report = jsonMode ? console.error : console.log;
for (const line of lines) report(line);
if (notes.length) {
  report('交叉核对明细：');
  for (const note of notes) report('  ' + note);
}
if (failures.length) {
  report(`\n未通过 ${failures.length} 项：`);
  for (const message of failures) report('  ✗ ' + message);
} else {
  report('\n全部校验通过。');
}
if (jsonMode) {
  console.log(JSON.stringify({ ok: failures.length === 0, loader: String(loader), node: process.version, digest, counts: expectedCounts, coordinatePoints: coordinatePoints.length, boundsReport, polylineTotalKm: +polylineTotalKm.toFixed(2), notes, failures }, null, 1));
}
process.exit(failures.length ? 1 : 0);
