import {SongWorld} from './song/world.js';
import {bindDialogs} from './focus.js';
import {Excursion} from './tour.js';
import {addRegion} from './city.js';
import {Daylight,weather} from './sky.js';
import {basinLayer} from './basin.js';
/*!
 * 西湖入画 · 湖山志 R63
 * 三维导览（Three.js 本地依赖）+ 静态 SVG 底图回退，共用同一份 data.json / facts.json。
 * 坐标：data.json 为 Blender 米（东 X 北 Y 天 Z，原点 WGS84 120.14,30.245），
 * GLB 已按 Three 轴向导出 [x, z, -y]，本页不再改轴，仅做同构变换 toThree()。
 */
import {mountCinema} from './cinema.js';
import {InteractiveLake} from './detail.js';
import {batchGuide} from './batch.js';
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const SPOT_IDS = ['duan', 'ping', 'su', 'san', 'lei'];
const SPOT_FALLBACK_NAMES = {
  duan: '断桥残雪', ping: '平湖秋月', su: '苏堤春晓', san: '三潭印月', lei: '雷峰夕照',
};
function routeLeg(route) {
  const stops=route?.stops || [];
  const transfer=route?.mode==='boat' ? stops.indexOf('小瀛洲') : -1;
  if(transfer>0) return {line:[...stops.slice(0,transfer),'小瀛洲泊位（示意）'],island:stops.slice(transfer+1)};
  return {line:stops,island:[]};
}
// 地图可能只覆盖部分游程，路线卡仍保留完整的停留点。
function mapEndpoints(route) {
  const {line} = routeLeg(route);
  return {
    start: route?.mapStart || line[0] || '起点',
    end: route?.mapEnd || line[line.length - 1]?.replace('（示意）', '') || '终点',
  };
}
function routeDescription(route) {
  const {line,island}=routeLeg(route);
  if(!island.length)return line.join('<b> · </b>');
  return '<span class="leg"><strong>图中船段</strong>'+line.join(' → ')+'</span><span class="leg"><strong>上岛步行</strong>'+island.join(' · ')+'</span>';
}
const MODE_LABEL = { walk: '步行', boat: '船行' };
/** 路线取景统一北向视角：相机在路线南侧偏东，画面上方为北，与底图一致 */
const ROUTE_DIR = new THREE.Vector3(-.087, 0, .996).normalize();
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (sel) => document.querySelector(sel);

/** Blender [x,y,z] → Three [x,z,-y]（与 GLB 导出一致，不改轴） */
// 三塔的视觉重心与岛上的登岸点分开，航线仅到码头。
function viewSpot(data,id) {
  if(id==='san' && data.towers?.length===3)
    return [0,1].map(j=>data.towers.reduce((sum,t)=>sum+t[j],0)/3).concat([1.2]);
  return data.spots[id];
}
const toThree = (p) => new THREE.Vector3(p[0], p[2], -p[1]);

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function toast(msg, ms = 4200) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, ms);
}

function bootProgress(frac, msg) {
  const bar = $('#boot-bar');
  const percent=Math.round(clamp(frac,0,1)*100);
  bar.style.width=percent+'%';
  bar.parentElement.setAttribute('aria-valuenow',percent);
  $('#boot-percent').textContent=percent+'%';
  if (msg !== undefined) $('#boot-msg').textContent = msg;
}

function bootFail(msg) {
  bootProgress(1, msg);
  const btn = $('#boot-retry');
  btn.hidden = false;
  btn.onclick = () => location.reload();
}

let localWeather = false;
const fetchJSON = (url) => fetch(url).then((r) => {
  if(r.headers.get('X-Westlake-Weather')==='local')localWeather=true;
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
});

/* ================================================================== */
/* UI 控制器：3D 与静态底图共用                                        */
/* ================================================================== */

class Guide {
  constructor(data, facts) {
    this.data = data;
    this.facts = facts || {};
    this.view = null;          // ThreeView 或 FlatView
    this.mode = null;          // 'three' | 'flat'
    this.spot = null;          // 当前景点 id 或 null（全湖）
    this.route = null;         // 当前选中的路线序号
    this.forceFlat = new URLSearchParams(location.search).get('flat') === '1';
    this.hour='auto';
    this.high=innerWidth>960;
    try {
      const saved=localStorage.getItem('westlake.hour');
      if([...$('#hours').children].some(b=>b.dataset.hour===saved))this.hour=saved;
    } catch {}
    for(const choice of $('#hours').children)choice.setAttribute('aria-pressed',String(choice.dataset.hour===this.hour));
    bindDialogs();
    this.bindChrome();
    mountCinema(this);
    this.assets=new InteractiveLake(this);
    this.trip=new Excursion(this);
  }

  spotName(id) {
    const f = this.facts[id];
    return (f && f.name) || SPOT_FALLBACK_NAMES[id] || id;
  }

  fold(flag) {
    $('#panel').classList.toggle('folded',flag);
    // The short-screen body has no scroll box until it is first expanded.
    if (!flag && this.resetReading) {
      $('#panel-body').scrollTop = 0;
      this.resetReading = false;
    }
    $('#fold').textContent=flag?'读景':'收起';
    $('#fold').setAttribute('aria-label',flag?'展开景点介绍':'收起景点介绍');
    $('#fold').setAttribute('aria-expanded',String(!flag));
    this.view?.resize?.();
    if(this.route!=null&&this.mode==='three'){
      this.view.tween=null;
      this.view.frameRouteInstant(this.data.routes[this.spot][this.route].map(toThree));
    }
    else this.assets?.applyLens();
  }

  bindChrome() {
    $('#hours').addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      this.hour=b.dataset.hour;
      try{localStorage.setItem('westlake.hour',this.hour)}catch{}
      for(const choice of $('#hours').children)choice.setAttribute('aria-pressed',String(choice===b));
    });
    $('#fold').onclick=()=>this.fold(!$('#panel').classList.contains('folded'));
    $('#catalog').onclick=()=>{
      history.replaceState(null,'','#catalog');
      this.assets.library(true);
    };
    for(const id of ['show-still','to-routes']){
      $('#'+id).addEventListener('click',()=>this.fold(false));
    }
    $('#spotnav').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-spot]');
      if (btn) this.go(btn.dataset.spot);
    });
    $('#panel-close').addEventListener('click', () => {
      this.go('overview', true);
    });
    $('#btn-flat').addEventListener('click', () => this.toggleMode());
    const still=$('#still');
    $('#show-still').addEventListener('click',()=>{
      if(!this.spot)return;
      const n=this.spotName(this.spot);
      $('#still-name').textContent=n+'　'+({duan:'清晨 · 断桥',ping:'清晨 · 御书楼',su:'斜阳 · 映波桥',san:'午后 · 三塔',lei:'傍晚 · 夕照山'})[this.spot];
      const im=still.querySelector('img');
      const k=this.assets.key,matched=this.assets.hasStill(k);
      if(matched)$('#still-name').textContent=n+'　'+$('#lens').selectedOptions[0].textContent+' · 原始机位';
      const edition=matched&&['B5','390'].includes(k)?'R62':matched&&['100','258','A2','A3','A5','455','560'].includes(k)?'R61':matched&&['G1','G2','G3','G4'].includes(k)?'R55':'R47';
      $('#still-name').textContent+=' · '+edition+' 试拍';
      im.alt=$('#still-name').textContent+'三维试拍'; im.src='./frames/'+(matched?k:this.spot)+'.png';
      still.showModal();
    });
    still.addEventListener('click',e=>{if(e.target===still)still.close()});
    $('#to-sources').addEventListener('click',()=>{
      const heading = $('#p-sources').closest('section').querySelector('h3');
      heading.scrollIntoView({block:'start'});
      heading.focus({preventScroll:true});
    });
    $('#to-routes').addEventListener('click',()=>{
      const list=$('#p-routes');
      // 卡片已全部可见时保留标题，避免为底部留白滚动整个面板。
      if (list.getBoundingClientRect().bottom > $('#panel-body').getBoundingClientRect().bottom) {
        list.closest('section').scrollIntoView({block:'start'});
      }
      list.firstElementChild?.focus({preventScroll:true});
    });
    $('#btn-north').addEventListener('click', () => this.go('overview'));

    window.addEventListener('keydown', (e) => {
      if (document.querySelector("dialog[open]") || e.target?.matches("select") || (e.target && /input|textarea/i.test(e.target.tagName))) return;
      if(this.view?.song){
        if(!e.defaultPrevented)this.view.song.key(e);
        return;
      }
      if (e.key >= '1' && e.key <= '5') this.go(SPOT_IDS[+e.key - 1]);
      else if (e.key === '0' || e.key === 'Escape') this.go('overview');
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const cur = this.spot && this.spot !== 'overview' ? SPOT_IDS.indexOf(this.spot) : -1;
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        this.go(SPOT_IDS[(cur + dir + SPOT_IDS.length) % SPOT_IDS.length]);
      } else if (e.key === 'f' || e.key === 'F') this.toggleMode();
    });
  }

  async toggleMode() {
    if(this.switching)return;
    this.switching=true;
    try{
      if(this.mode==='three'){
        this.setView('flat',new FlatView(this,$('#flat-svg'),$('#flat-labels'),$('#flat')));
      }else{
        if(!hasWebGL()){toast('当前浏览器无法开启三维，保留底图');return;}
        $('#stage').style.display='';
        let next;
        try{
          next=new ThreeView(this,$('#gl'),$('#labels'),'./lake.glb');
          await next.loadGLB(); this.setView('three',next);next.start();
        }catch(e){next?.dispose();$('#stage').style.display='none';toast('三维暂时不可用，保留底图')}
      }
    }finally{this.switching=false;}
  }

  setView(mode, view) {
    this.assets.clear();
    if (this.view) this.view.dispose();
    $('#stage').style.display = mode === 'three' ? '' : 'none';
    $('#flat').hidden = mode !== 'flat';
    $('#btn-flat').setAttribute('aria-pressed', mode === 'flat' ? 'true' : 'false');
    $('#btn-flat').textContent = mode === 'flat' ? '三维' : '底图';
    this.mode = mode;
    $('#hours').hidden=mode==='flat';
    document.body.classList.toggle('is-flat',mode==='flat');
    this.view = view;
    this.reapply();this.view.syncSong?.();
  }

  /** 视图切换或重建后恢复当前景与路线 */
  reapply() {
    if (this.spot && this.spot !== 'overview') {
      this.view.focusSpot(this.spot, true);
      if (this.route != null) this.view.showRoute(this.spot, this.route, true);
    } else {
      this.view.overview(true);
    }
    this.syncNav();
    this.assets.sync();
  }

  go(id, fromPanel = false, destination = null) {
    if (!this.view) return;
    const panel = $('#panel');
    // Move focus before folding or hiding the focused subtree. A pointer
    // activation of the close button need not focus it in every browser.
    if (id === 'overview' && this.spot && (fromPanel || panel.contains(document.activeElement))) {
      const button = $(`#spotnav [data-spot="${this.spot}"]`);
      (button?.getClientRects().length ? button : $('#btn-north')).focus({preventScroll:true});
    }
    this.view.song?.dispose();
    this.assets.clear(this.trip?.playing && id !== 'overview');
    this.spot = id === 'overview' ? null : id;
    this.route = null;
    panel.hidden = !this.spot;
    // The HUD owns a fixed canvas during a flight. Rebuild the hidden
    // reading panel only if the user takes control at a stop.
    if (!this.trip?.playing) this.syncReading();
    if (this.spot) {
      if (this.trip?.playing && destination?.key) {
        // enter() already has the recorded camera. Avoid a second terrain
        // raycast and throwaway tween for the generic spot camera.
        this.view.clearRoute();
        this.view.syncTagActive(id);
      } else this.view.focusSpot(this.spot);
    } else {
      this.view.overview();
      this.view.clearRoute();
    }
    this.syncNav();
    this.assets.sync(destination);this.view.syncSong?.();if(!this.spot||this.mode!=='three')this.assets.remember();
  }

  syncReading() {
    this.resetReading = !!this.spot;
    if (this.spot) this.renderPanel(this.spot);
    this.fold(matchMedia('(max-width:960px) and (max-height:680px)').matches);
  }

  selectRoute(idx) {
    if (!this.spot || !this.view) return;
    this.assets.clear();
    if(this.route==null&&$('#panel').classList.contains('folded'))this.fold(false);
    this.view.dirty=true;this.route = this.route === idx ? null : idx;
    if (this.route != null) this.view.showRoute(this.spot, this.route);
    else { this.view.clearRoute(); this.view.focusSpot(this.spot); }
    this.assets.sync();this.assets.remember();
    document.querySelectorAll('.route-item').forEach((el,i)=>{
      el.classList.toggle('sel',this.route===i);
      el.setAttribute('aria-pressed',String(this.route===i));
      if(this.route===i)el.scrollIntoView({block:'nearest'});
    });
  }

  syncNav() {
    document.querySelectorAll('.spot-btn').forEach((b) => {
      const active = this.spot ? b.dataset.spot === this.spot : b.dataset.spot === 'overview';
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed',String(active));
    });
  }

  renderPanel(id) {
    $('#toast').hidden=true;
    const f = this.facts[id] || {};
    $('#folio').textContent='湖山志　／　'+['壹','贰','叁','肆','伍'][SPOT_IDS.indexOf(id)];
    $('#p-name').textContent = this.spotName(id);
    $('#p-history').textContent = f.history || '史实资料整理中。';
    $('#p-legend').textContent = f.legend || '';$('#p-legend').closest('section').hidden=!f.legend;
    const ul = $('#p-sources');
    ul.innerHTML = '';
    (f.sources || []).forEach((s) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = s.url; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = s.title || s.url;
      li.appendChild(a);
      ul.appendChild(li);
    });
    if (!(f.sources || []).length) {
      const li = document.createElement('li');
      li.textContent = '来源整理中。';
      ul.appendChild(li);
    }

    const legend = $('#p-mode-legend');
    legend.innerHTML = '<i class="lg-walk"></i>步行<i class="lg-boat"></i>船行';

    const box = $('#p-routes');
    box.innerHTML = '';
    const routes = f.routes || [];
    const paths = (this.data.routes && this.data.routes[id]) || [];
    routes.forEach((r, i) => {
      const mode = r.mode === 'boat' ? 'boat' : 'walk';
      const item = document.createElement('div');
      item.className = 'route-item' + (this.route === i ? ' sel' : '');
      item.setAttribute('role', 'button');
      item.tabIndex = 0; item.setAttribute('aria-pressed', String(this.route===i));
      item.innerHTML = `
        <div class="route-head">
          <span class="route-name">${r.name || `路线${i + 1}`}</span>
          <span class="mode-badge ${mode}">${MODE_LABEL[mode]}</span>
        </div>
        <div class="route-stops">${routeDescription(r)}</div>
        ${r.note ? `<div class="route-note">${r.note}</div>` : ''}
        ${(r.sources || []).length ? `<div class="route-src">${r.sources.map((u) => {
          let host = '来源';
          try { host = new URL(u).hostname; } catch { /* 保持默认 */ }
          return `<a href="${u}" target="_blank" rel="noopener">${host}</a>`;
        }).join(' · ')}</div>` : ''}
        ${paths[i] ? '' : '<div class="route-note">（该路线暂无路径数据，仅作参考）</div>'}
      `;
      const act = () => this.selectRoute(i);
      item.addEventListener('click', e=>{if(!e.target.closest('a'))act()});
      item.addEventListener('keydown', (e) => { if (e.target===item && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(); } });
      box.appendChild(item);
    });
    if (!routes.length) box.innerHTML = '<p style="font-size:.85rem;color:var(--ink-faint)">游线整理中。</p>';
  }
}

/* ================================================================== */
/* 三维视图                                                            */
/* ================================================================== */

class ThreeView {
  constructor(guide, canvas, labelsEl, glbURL) {
    this.guide = guide;
    this.canvas = canvas;
    this.labelsEl = labelsEl;
    this.glbURL = glbURL;
    this.raf = 0;
    this.tween = null;
    this.routeGroup = null;
    this.occlTimer = 0;
    this.disposed = false;
    this.groundCache = new Map();
    this.overviewAz = THREE.MathUtils.degToRad(-36);
    this.overviewEl = THREE.MathUtils.degToRad(24.7);

    this.initRenderer();
    this.initScene();
    this.initLabels();
    this.initPicking();
    this.northNeedle = document.getElementById('north-needle'); // 三维北标（随相机方位旋转）
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    // Keep the same program key when returning from a shadowed close-up.
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const gl=this.renderer.getContext();
    this.samples=gl.getParameter(gl.SAMPLES);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.guide.high?2:1.35));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.onResize = () => {
      this.resize();
      const g=this.guide;
      if(this.song)this.song.resize();
      else if(!g.spot)this.overview(true);
      else if(g.route!=null){this.tween=null;this.frameRouteInstant(g.data.routes[g.spot][g.route].map(toThree))}
      else g.assets.applyLens();
    };
    window.addEventListener('resize', this.onResize);
    this.resize();
  }

  initScene() {
    const { data } = this.guide;
    const b = data.bounds;
    const spanX = b[2] - b[0], spanY = b[3] - b[1];
    this.radius = Math.max(spanX, spanY) / 2;
    this.center = new THREE.Vector3((b[0] + b[2]) / 2, 0, -(b[1] + b[3]) / 2);

    // 水面高度：取岸上景点的最低高度略降，保证 GLB 未含水面时也有水
    const zs = SPOT_IDS.map((k) => (data.spots[k] ? data.spots[k][2] : Infinity));
    this.waterLevel = Math.max(Math.min(...zs) - 1.2, -8);
    this.center.y = this.waterLevel;

    this.scene = new THREE.Scene();
    const paper = new THREE.Color(0xe9e4d4);
    this.scene.background = paper;

    this.camera = new THREE.PerspectiveCamera(46, 1, 2, this.radius * 12 + 4000);
    this.resize();
    const fit = this.fitDistance();
    // 远雾：全湖俯瞰仍清晰，数公里外的山影渐入纸色（随取景距离缩放）
    this.scene.fog = new THREE.Fog(paper, fit * 0.75, fit * 1.9);

    // 柔光：天光 + 低角度暖阳 + 冷补光
    this.scene.add(new THREE.HemisphereLight(0xf8f3e4, 0x8e9a88, 1.05));
    const sun = new THREE.DirectionalLight(0xffeed6, 1.35);
    sun.position.set(this.radius * 0.9, this.radius * 0.75, this.radius * 1.15);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xdfe8ef, 0.4);
    fill.position.set(-this.radius, this.radius * 0.5, -this.radius * 0.6);
    this.scene.add(fill);
    this.daylight=new Daylight(this,sun,this.scene.children.find(o=>o.isHemisphereLight),fill);

    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, {
      enableDamping: true, dampingFactor: 0.08,
      minDistance: 42, maxDistance: this.radius * 3.4,
      minPolarAngle: 0.1, maxPolarAngle: 1.42,
      screenSpacePanning: false, panSpeed: 0.8, rotateSpeed: 0.75,
    });
    this.controls.target.copy(this.center);
    this.controls.addEventListener('change',()=>{this.dirty=true;});
    this.controls.addEventListener('start', () => {
      if(this.song)this.song.interrupt();
      else if(this.guide.trip.playing)this.guide.trip.stop();
      else if(this.guide.assets.pendingView)this.guide.assets.takeOver();
      else this.tween=null;
    });

    this.raycaster = new THREE.Raycaster();
    this.hitSpheres = [];
    SPOT_IDS.forEach((id) => {
      const p = viewSpot(data,id);
      if (!p) return;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(16, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      m.position.copy(toThree(p));
      m.userData.spotId = id;
      this.scene.add(m);
      this.hitSpheres.push(m);
    });
  }

  initLabels() {
    this.labelEls = {};
    this.tagObstacles = [...document.querySelectorAll('#rail,#brand,#hours,#viewnav,#map-back,#spotnav,#foot,#foot a')];
    SPOT_IDS.forEach((id) => {
      const p = viewSpot(this.guide.data,id);
      if (!p) return;
      const el = document.createElement('button');
      el.className = 'spot-tag';
      el.type = 'button';
      el.dataset.poi=id;el.textContent = this.guide.spotName(id);
      el.setAttribute('aria-label', `前往${this.guide.spotName(id)}`);
      el.addEventListener('click', () => this.guide.go(id));
      this.labelsEl.appendChild(el);
      this.labelEls[id] = { el, pos: toThree(p) };
    });
  }

  initPicking() {
    let downX = 0, downY = 0, downT = 0, tap = null, pendingPart = null;
    this.events=new AbortController();this.canvas.addEventListener('pointerdown', (e) => {
      pendingPart=null;tap=e.isPrimary&&e.button===0?e.pointerId:null;
      downX = e.clientX; downY = e.clientY; downT = performance.now();
    },{signal:this.events.signal});
    this.canvas.addEventListener('pointermove', e=>{
      if(tap===e.pointerId&&Math.hypot(e.clientX-downX,e.clientY-downY)>(this.guide.spot?3:7))tap=null
    },{signal:this.events.signal});
    this.canvas.addEventListener('pointercancel',()=>{tap=null},{signal:this.events.signal});
    this.canvas.addEventListener('pointerup', (e) => {
      if(tap!==e.pointerId)return;
      tap=null;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 7 || performance.now() - downT > 600) return;
      if(this.guide.spot){
        if(moved<=3)pendingPart={x:e.clientX,y:e.clientY,ticket:this.guide.assets.ticket};
        return
      }
      const hit = this.pick(e.clientX, e.clientY, this.hitSpheres);
      if (hit) {const id=hit.object.userData.spotId; if(this.song)this.song.ui.selectScene(id);else this.guide.go(id)}
    },{signal:this.events.signal});
    // A touch generates click after pointerup. Wait until it has a stable target
    // so that a label cannot also activate on the very tap that requested it.
    this.canvas.addEventListener('click', () => {
      const pt=pendingPart;pendingPart=null;
      if(pt&&pt.ticket===this.guide.assets.ticket&&this.guide.spot)this.guide.assets.inspect.hit(pt.x,pt.y);
    },{signal:this.events.signal});
  }

  pick(cx, cy, objects) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((cx - rect.left) / rect.width) * 2 - 1,
      -((cy - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(objects, false);
    return hits[0] || null;
  }

  syncSong(){
    if(this.disposed||this.guide.view!==this||!this.basin?.ready||this.guide.spot||
       this.guide.trip.playing||new URLSearchParams(location.search).has('classic'))return;
    this.song??=new SongWorld(this);
  }

  loadGLB(onProgress) {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      loader.load(this.glbURL, (gltf) => {
        if (this.disposed) return reject(new Error('disposed'));
        this.glb = gltf.scene;
        this.glb.traverse(mesh=>{
          if(!mesh.isMesh||!mesh.material.name.startsWith('林带')&&!mesh.material.name.startsWith('山林'))return;
          const xyz=mesh.geometry.attributes.position;
          const col=new Float32Array(xyz.count*3);
          const palette=[[.51,.52,.382],[.30,.393,.247],[.165,.284,.199],[.067,.170,.161],[.048,.112,.118]];
          const levels=[0,8,32,110,205];
          for(let i=0;i<xyz.count;i++){
            const z=clamp(xyz.getY(i),0,205);
            let k=1;while(z>levels[k])k++;
            const t=(z-levels[k-1])/(levels[k]-levels[k-1]);
            for(let j=0;j<3;j++)col[i*3+j]=palette[k-1][j]*(1-t)+palette[k][j]*t;
          }
          mesh.geometry.setAttribute('color',new THREE.BufferAttribute(col,3));
          mesh.material.color.setRGB(1,1,1);mesh.material.vertexColors=true;mesh.material.needsUpdate=true;
        });
        this.batchStats=batchGuide(this.glb);
        this.scene.add(this.glb);
        // Omit subpixel detail in both passes, keeping the original mesh available for picking.
        this.small=[];
        this.glb.traverseVisible(m=>{
          if(!m.isMesh)return;
          if(!m.boundingSphere&&!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
          const r=(m.boundingSphere||m.geometry.boundingSphere).radius*m.matrixWorld.getMaxScaleOnAxis();
          if(r<75)this.small.push([m,r,m.layers.mask]);
        });
        this.dirty=true;
        this.groundCache.clear();
        addRegion(this).then(()=>{
          if(!this.disposed){this.basin=basinLayer(this);return this.basin.loaded}
        }).catch(err=>console.warn('杭州区域层不可用，保留原始全湖',err)).finally(()=>{this.syncSong();resolve(gltf)});
      }, onProgress, (err) => reject(err || new Error('GLB 加载失败')));
    });
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    // Reassigning canvas.width clears the last frame even if unchanged.
    const size=this.renderer.getSize(new THREE.Vector2());
    if(size.x!==w||size.y!==h){
      this.renderer.setSize(w,h,false);this.painted=false;
    }
    this.dirty=true;
    if (this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (this.scene && this.scene.fog) {
      const fit = this.fitDistance();
      this.scene.fog.near = fit * 0.75;
      this.scene.fog.far = fit * 1.9;
    }
  }

  /** 全湖取景距离：按当前屏幕纵横比与俯视角，把整个湖区收进画面 */
  fitDistance() {
    const vHalf = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * this.camera.aspect);
    const b = this.guide.data.bounds;
    const spanX = b[2] - b[0], spanY = b[3] - b[1];
    const az = this.overviewAz, el = this.overviewEl;
    // 相机方位下投影到屏幕的宽度与深度
    const projW = spanX * Math.abs(Math.cos(az)) + spanY * Math.abs(Math.sin(az));
    const projD = spanX * Math.abs(Math.sin(az)) + spanY * Math.abs(Math.cos(az));
    const distH = (projW / 2) / Math.tan(hHalf) * 1.14;
    const distV = ((projD / 2) * Math.sin(el) + 140) / Math.tan(vHalf) * 1.225;
    return Math.max(distH, distV, this.radius * 1.2);
  }

  /* ---------- 相机 ---------- */

  tweenCamera(toPos, toTarget, dur = 1600) {
    if (REDUCED) dur = 1;
    const span=toPos.distanceTo(this.camera.position);
    const rise=span>95?Math.min(820,span*.26):0;
    const drift=new THREE.Vector3(toPos.z-this.camera.position.z,0,this.camera.position.x-toPos.x).normalize().multiplyScalar(rise*.4);
    drift.y=rise;
    this.dirty=true;this.tween = {
      t0: performance.now(), dur, drift,
      fromPos: this.camera.position.clone(), toPos: toPos.clone(),
      fromTgt: this.controls.target.clone(), toTgt: toTarget.clone(),
    };
  }

  stepTween(now) {
    const tw = this.tween;
    if (!tw) return;
    const k = clamp((now - tw.t0) / tw.dur, 0, 1);
    const e = k*k*(3-2*k);
    // Quadratic Bézier: the rising arc has zero velocity at both ends.
    this.camera.position.lerpVectors(tw.fromPos,tw.toPos,e).addScaledVector(tw.drift,4*e*(1-e));
    this.controls.target.lerpVectors(tw.fromTgt, tw.toTgt, e);
    if(tw.fromFov!=null){
      if(k===1)this.camera.near=this.song?clamp(tw.toPos.y*.01,.12,2):.048;
      this.camera.fov=THREE.MathUtils.lerp(tw.fromFov,tw.toFov,e);
      this.camera.updateProjectionMatrix();
    }
    if (k >= 1) this.tween = null;
  }

  /** 从湖心指向该景的水平方向（镜头从水面上看向岸） */
  outwardDir(pos) {
    const d = pos.clone().sub(this.center); d.y = 0;
    if (d.lengthSq() < 1) d.set(0.55, 0, 0.83);
    return d.normalize();
  }

  /** GLB 上该点地面高度（向下射线，缓存）。景点锚点可能在塔顶等高处，取景需贴地 */
  groundAt(x, z) {
    const key = `${Math.round(x)},${Math.round(z)}`;
    if (this.groundCache.has(key)) return this.groundCache.get(key);
    let gy = null;
    if (this.glb) {
      this.raycaster.set(new THREE.Vector3(x, 900, z), new THREE.Vector3(0, -1, 0));
      this.raycaster.far = 2400;
      const hits = this.raycaster.intersectObject(this.glb, true);
      if (hits.length) gy = hits[0].point.y;
    }
    this.groundCache.set(key, gy);
    return gy;
  }

  spotPose(id) {
    const p = viewSpot(this.guide.data,id);
    if (!p) return;
    const pos = toThree(p);
    const dir = this.outwardDir(pos);
    const dist = clamp(this.radius * 0.5, 280, 720);
    const el = THREE.MathUtils.degToRad(38);
    const look=this.glb?.getObjectByName('LOOK_'+id);
    const anchor=this.glb?.getObjectByName('CAM_'+id);
    const target = look ? look.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(pos.x,pos.y+8,pos.z);
    const camPos = anchor ? anchor.getWorldPosition(new THREE.Vector3()) : target.clone()
      .add(dir.clone().multiplyScalar(dist * Math.cos(el)))
      .add(new THREE.Vector3(0, dist * Math.sin(el), 0));
    return [camPos,target];
  }

  focusSpot(id,instant=false) {
    const [camPos,target]=this.spotPose(id);
    this.clearRoute();
    this.syncTagActive(id);this.dirty=true;
    if (instant) { this.camera.position.copy(camPos); this.controls.target.copy(target); }
    else this.tweenCamera(camPos, target);
  }

  overview(instant = false) {
    this.clearRoute();
    this.syncTagActive(null);this.dirty=true;
    const portrait=this.camera.aspect<1;
    const target = new THREE.Vector3(portrait?-80:50,0,-200);
    const dist = portrait?Math.min(10300,3730/this.camera.aspect):4000;
    const az=portrait?-.31:this.overviewAz,el=portrait?.91:this.overviewEl;
    const camPos = target.clone().add(new THREE.Vector3(
      Math.sin(az) * dist * Math.cos(el),
      dist * Math.sin(el),
      Math.cos(az) * dist * Math.cos(el),
    ));
    this.controls.maxDistance = Math.max(this.radius * 3.4, dist * 1.15);
    if (instant) { this.camera.position.copy(camPos); this.controls.target.copy(target); }
    else this.tweenCamera(camPos, target, 1800);
  }

  resetNorth() { this.overview(); }

  frameRoute(points) {
    const box = new THREE.Box3();
    points.forEach((p) => box.expandByPoint(p));
    const sph = new THREE.Sphere();
    box.getBoundingSphere(sph);
    const fov = Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov)*.5)*Math.min(1,this.camera.aspect));
    const dist = clamp(sph.radius / Math.sin(fov) * (this.guide.spot==='san' && this.camera.aspect>1 ? 1.58 : 1.32), 370, this.radius * 5);
    const c = sph.center;
    const dir = ROUTE_DIR.clone();
    const el = THREE.MathUtils.degToRad(56);
    const target = c.clone();
    const camPos = target.clone()
      .add(dir.multiplyScalar(dist * Math.cos(el)))
      .add(new THREE.Vector3(0, dist * Math.sin(el), 0));
    this.tweenCamera(camPos, target, 1700);
  }

  /* ---------- 路线 ---------- */

  showRoute(spotId, routeIdx, instant = false) {
    this.clearRoute();
    const paths = (this.guide.data.routes || {})[spotId] || [];
    const factsRoutes = (this.guide.facts[spotId] || {}).routes || [];
    if (!paths[routeIdx]) return;
    if (!this.routeGroup) {
      this.routeGroup = new THREE.Group();
      this.scene.add(this.routeGroup);
    }
    // 只显示选中的一条路线：深色细描边管在下层，主色细管在上层
    const sel = paths[routeIdx];
    if (Array.isArray(sel) && sel.length >= 2) {
      const mode = ((factsRoutes[routeIdx] || {}).mode) === 'boat' ? 'boat' : 'walk';
      const pts = sel.map((p) => toThree(p).add(new THREE.Vector3(0, 3.5, 0)));
      const curve = new THREE.CurvePath();
      for(let j=1;j<pts.length;j++)if(pts[j-1].distanceTo(pts[j])>.01)curve.add(new THREE.LineCurve3(pts[j-1],pts[j]));
      const span = new THREE.Box3().setFromPoints(pts).getSize(new THREE.Vector3()).length();
      // 细线：上限收窄到桥面实宽以内（白堤/苏堤桥面约 7 米），描边略宽保证纸底上可读
      const radius = clamp(span * (this.canvas.clientWidth<680 ? .003:.0022), 1.2, 3);
      const segs = clamp(sel.length * 6, 120, 1024);
      const dashMat = (mat) => {
        if(mode!=='boat')return;
        mat.onBeforeCompile=(shader)=>{
          shader.vertexShader='varying float progress;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nprogress=uv.x;');
          shader.fragmentShader='varying float progress;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (fract(progress*19.0)>.71) discard;');
        };
      };
      const edgeMat = new THREE.MeshBasicMaterial({
        color: 0x3a332b, transparent: true, opacity: .9,
        toneMapped: false, depthTest:false,depthWrite:false,
      });
      const mainMat = new THREE.MeshBasicMaterial({
        color: mode === 'boat' ? 0xffca6a : 0xc44628,
        transparent: true, opacity: .95,
        toneMapped: false, depthTest:false,depthWrite:false,
      });
      dashMat(edgeMat); dashMat(mainMat);
      const edge = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius + .9, 8, false), edgeMat);
      edge.renderOrder = 8; this.routeGroup.add(edge);
      const main = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, radius, 8, false), mainMat);
      main.renderOrder = 9; main.userData.mainTube = true; this.routeGroup.add(main);
    }
    // 起终点小柱（米白=起、墨黑=终），并配简短地名标签
    const {start, end} = mapEndpoints(factsRoutes[routeIdx]);
    const dotR = clamp(new THREE.Box3().setFromPoints(sel.map(p=>toThree(p))).getSize(new THREE.Vector3()).length()*.012,6,16);
    const mk = (p, color) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(dotR,16,10),
        new THREE.MeshBasicMaterial({ color, toneMapped: false,transparent:true,depthTest:false,depthWrite:false }),
      );
      m.position.copy(toThree(p)).add(new THREE.Vector3(0, 8, 0));
      m.renderOrder=12;this.routeGroup.add(m);
    };
    mk(sel[0], 0xffefbf);
    mk(sel[sel.length - 1], 0x2b2620);
    this.endLabels = [
      { p: sel[0], cls: 'start', tag: '起', name: start },
      { p: sel[sel.length - 1], cls: 'end', tag: '终', name: end },
    ].map(({ p, cls, tag, name }) => {
      const el = document.createElement('div');
      el.className = `endpoint-tag ${cls}`;
      el.style.opacity = '0';
      el.setAttribute('role', 'note');
      const b = document.createElement('b'); b.textContent = tag;
      const s = document.createElement('span'); s.textContent = name;
      el.appendChild(b); el.appendChild(s);
      this.labelsEl.appendChild(el);
      return { el, inset: el.offsetWidth / 2 + 6, pos: toThree(p).add(new THREE.Vector3(0, dotR * 2 + 26, 0)) };
    });

    const pts3 = sel.map((p) => toThree(p));
    if (instant) this.frameRouteInstant(pts3); else this.frameRoute(pts3);
  }

  frameRouteInstant(points) {
    const box = new THREE.Box3();
    points.forEach((p) => box.expandByPoint(p));
    const sph = new THREE.Sphere();
    box.getBoundingSphere(sph);
    const fov = Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov)*.5)*Math.min(1,this.camera.aspect));
    const dist = clamp(sph.radius / Math.sin(fov) * (this.guide.spot==='san' && this.camera.aspect>1 ? 1.58 : 1.32), 370, this.radius * 5);
    const dir = ROUTE_DIR.clone();
    const el = THREE.MathUtils.degToRad(56);
    this.controls.target.copy(sph.center);
    this.camera.position.copy(sph.center)
      .add(dir.multiplyScalar(dist * Math.cos(el)))
      .add(new THREE.Vector3(0, dist * Math.sin(el), 0));
  }

  clearRoute() {
    (this.endLabels || []).forEach(({ el }) => el.remove());
    this.endLabels = null;
    if (!this.routeGroup) return;
    this.routeGroup.traverse((o) => {
      if(o.isInstancedMesh)o.dispose();
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this.scene.remove(this.routeGroup);
    this.routeGroup = null;
  }

  syncTagActive(id) {
    Object.entries(this.labelEls).forEach(([k, v]) => {
      v.el.classList.toggle('active', k === id);
    });
  }

  /* ---------- 逐帧 ---------- */

  start() {
    this.clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    const camDir = new THREE.Vector3();


    const loop = (now) => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const follow=this.guide.assets.followCtl;
      if(this.tween?.fromFov!=null){
        const near=Math.max(.048,Math.min(2,this.camera.position.y/320));
        if(this.camera.near!==near){this.camera.near=near;this.camera.updateProjectionMatrix()}
      }
      if(!follow?.state){
        this.stepTween(now);this.guide.trip.frame(now);
        this.controls.update();
      }
      const waterClock=this.guide.assets.active?.clock;
      if(document.hidden || document.querySelector('dialog[open]:not(#atlas)')){
        if(waterClock)waterClock.last=0;
        if(follow?.state)follow.state.last=0;
        this.dirty=true;return
      }
      if(follow?.state)follow.frame(this,now);else waterClock?.tick(now);
      // Keep the preceding completed frame until the new draw list is ready.
      if(this.guide.assets.pendingView&&this.painted&&!this.tween)return;
      const assets=this.guide.assets;
      // Zooming or panning away from a mounted scene must restore the full
      // basin before selecting lights, foliage, reflection and LOD for this draw.
      if(assets.active?.site&&!assets.nearSite(this,assets.active.site))assets.takeOver();
      const active=assets.active;
      if(this.song)this.song.update(now);else this.daylight.update(now,active);
      if(!REDUCED&&(!active||weather.value.x>0)){
        weather.value.z=now*.001;this.dirty=true;
      }
      this.region?.update(active,this.guide.high);
      if(!this.dirty&&!this.tween)return;
      this.dirty=false;
      // No labels are projected during the flight. Reading clientWidth here
      // would force layout after the caption and compass writes.
      const projecting = !this.guide.trip.playing;
      const w = projecting ? this.canvas.clientWidth : 0, h = projecting ? this.canvas.clientHeight : 0;
      this.camera.getWorldDirection(camDir);
      // Place first, then read the actual transformed rectangles in one layout pass.
      const projected=[];
      Object.values(this.labelEls).forEach(({ el, pos }) => {
        tmp.copy(pos).sub(this.camera.position);
        const dist = tmp.length();
        const front = tmp.dot(camDir) > 0;
        const show=!this.song&&front&&dist>=480&&!this.guide.spot&&!this.guide.trip.playing;
        if(show){
          tmp.copy(pos).project(this.camera);
          el.style.left = `${((tmp.x * 0.5 + 0.5) * w).toFixed(1)}px`;
          el.style.top = `${((-tmp.y * 0.5 + 0.5) * h).toFixed(1)}px`;
        }
        projected.push({el,show});
      });
      const blocked=projected.some(p=>p.show)?
        this.tagObstacles.map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height):[];
      for(const p of projected)if(p.show)p.rect=p.el.getBoundingClientRect();
      for(const {el,rect:r} of projected){
        const clear=gap=>r&&r.left>=gap&&r.top>=gap&&r.right<=w-gap&&r.bottom+24<=h-gap&&
          !blocked.some(b=>r.left<b.right+gap&&r.right>b.left-gap&&r.top<b.bottom+gap&&r.bottom+24>b.top-gap);
        const safe=clear(0),visible=safe&&clear(6);
        if(visible)blocked.push({left:r.left,right:r.right,top:r.top,bottom:r.bottom+24});
        // Fade in the safety margin, but never paint or hit-test under a control.
        el.classList.toggle('hidden',!safe);
        el.style.opacity=visible?'1':'0';el.style.pointerEvents=visible?'auto':'none';
        el.tabIndex=visible?0:-1;
      }

      // 北标随动：箭头指向世界北方在屏幕上的投影（画面上方为北时角度为 0）
      if (this.northNeedle) {
        const northAng = Math.atan2(camDir.x, -camDir.z);
        this.northNeedle.style.transform = `rotate(${(-northAng).toFixed(4)}rad)`;
      }

      // 路线起终点标签投影
      const boxes=[];
      (this.endLabels || []).forEach(({ el, pos, inset }) => {
        tmp.copy(pos).sub(this.camera.position);
        if (tmp.dot(camDir) <= 0) { el.style.opacity = 0; return; }
        tmp.copy(pos).project(this.camera);
        const x = (tmp.x * 0.5 + 0.5) * w;
        if (x < 0 || x > w) { el.style.opacity = 0; return; }
        const xSafe=clamp(x,inset,w-inset), rawY=(.5-tmp.y*.5)*h;
        const top=Math.max($('#hours').getBoundingClientRect().bottom,$('#viewnav').getBoundingClientRect().bottom)+el.offsetHeight+6;
        let y=clamp(rawY,top,h-5);
        for(const other of boxes){
          if(Math.abs(xSafe-other.x)<inset+other.inset&&Math.abs(y-other.y)<other.height+6){
            y=other.y+el.offsetHeight+6<h-5?other.y+el.offsetHeight+6:other.y-other.height-6;
          }
        }
        boxes.push({x:xSafe,y,inset,height:el.offsetHeight});
        el.style.left=xSafe+'px';el.style.top=y+'px';
        el.style.opacity = 1;
      });

      const cutoff=active?0:Math.min(42,Math.floor(this.camera.position.y/66)*2);
      if(this.small&&this.cutoff!==cutoff){
        this.cutoff=cutoff;
        for(const [mesh,r,mask] of this.small)mesh.layers.mask=r<cutoff?0:mask;
      }
      this.guide.assets.before(this);
      this.basin?.paint(!active);

      try {
        if(this.song)this.song.draw(now);
        else{
          this.basin?.reflect(now,this.guide.high);
          this.renderer.render(this.scene, this.camera);
        }
        this.painted=true;
      }
      finally {this.basin?.paint(false)}
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.clearRoute();
    this.song?.dispose();
    this.region?.dispose();this.basin?.dispose();this.controls && this.controls.dispose();
    this.scene && this.scene.traverse((o) => {
      if(o.isInstancedMesh)o.dispose();
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      }
    });
    this.events?.abort();
    if (this.renderer) {
      // 静态底图返回三维会复用画布。新渲染器创建 3D 纹理前需恢复像素上传默认值。
      const gl = this.renderer.getContext();
      this.renderer.dispose();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    this.labelsEl.innerHTML = '';
  }
}

/* ================================================================== */
/* 静态 SVG 底图视图（?flat=1 / 无 WebGL / GLB 失败时）                 */
/* ================================================================== */

class FlatView {
  constructor(guide, svg, labelsEl, host) {
    this.guide = guide;
    this.svg = svg;
    this.labelsEl = labelsEl;
    this.host = host;
    this.vbTween = null;
    this.raf = 0;
    this.disposed = false;
    this.build();
    this.flatSize = new ResizeObserver(() => {
      this.updateZoomStyles();
      this.updateScale();
    });
    this.flatSize.observe(this.svg);
  }

  build() {
    const { data } = this.guide;
    const [xmin, ymin, xmax, ymax] = data.bounds;
    const pad = Math.max(xmax - xmin, ymax - ymin) * 0.12;
    this.fullVB = { x: xmin - pad, y: -(ymax + pad), w: (xmax - xmin) + pad * 2, h: (ymax - ymin) + pad * 2 };
    this.vb = { ...this.fullVB };
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs) => {
      const el = document.createElementNS(NS, tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      return el;
    };

    this.svg.setAttribute('viewBox', `${this.vb.x} ${this.vb.y} ${this.vb.w} ${this.vb.h}`);
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    this.zoomParts = [];

    // 纸面湖区范围（细边如图纸）
    this.svg.appendChild(mk('rect', {
      x: this.fullVB.x, y: this.fullVB.y, width: this.fullVB.w, height: this.fullVB.h,
      fill: '#efe9d9', stroke: '#d8cfba', 'stroke-width': 2,
    }));
    // 水域（外环 + 内环岛）
    (data.water || []).forEach((poly) => {
      if (!Array.isArray(poly) || !poly.length) return;
      const d = poly.map((ring, ri) => {
        if (!Array.isArray(ring) || ring.length < 3) return '';
        const pts = ring.map((p) => `${p[0].toFixed(1)},${(-p[1]).toFixed(1)}`).join(' ');
        return `${ri === 0 ? 'M' : 'M'}${pts} Z`;
      }).join(' ');
      const el = mk('path', { d, fill: '#d3e3da', 'fill-rule': 'evenodd', stroke: '#7d968b' });
      this.svg.appendChild(el);
      this.zoomParts.push({ el, kind: 'water' });
    });

    // 堤线与石塔（data 可选增强字段，缺失即跳过）
    const lineD = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${(-p[1]).toFixed(1)}`).join(' ');
    [['bai', '白堤'], ['su', '苏堤']].forEach(([key, label]) => {
      const pts = data[key];
      if (!Array.isArray(pts) || pts.length < 2) return;
      const el = mk('path', { d: lineD(pts), fill: 'none', stroke: '#a99a78', 'stroke-linecap': 'round', opacity: 0.85 });
      this.svg.appendChild(el);
      this.zoomParts.push({ el, kind: 'ridge' });
      const mid = pts[Math.floor(pts.length / 2)];
      const t = mk('text', {
        x: mid[0], y: -mid[1], 'text-anchor': 'middle',
        fill: '#8b8272', 'font-family': 'inherit', 'letter-spacing': 2,
      });
      t.textContent = label;
      this.svg.appendChild(t);
      this.zoomParts.push({ el: t, kind: 'ridgeLabel' });
    });
    (data.towers || []).forEach((t) => {
      if (!Array.isArray(t) || t.length < 2) return;
      const el = mk('circle', { cx: t[0], cy: -t[1], fill: 'none', stroke: '#8b8272' });
      this.svg.appendChild(el);
      this.zoomParts.push({ el, kind: 'tower' });
    });

    // 路线（只显示选中一条：深色细描边在下层，主色细线在上层）
    this.routeEls = {};
    SPOT_IDS.forEach((id) => {
      const paths = (data.routes || {})[id] || [];
      const fr = (this.guide.facts[id] || {}).routes || [];
      this.routeEls[id] = paths.map((path, i) => {
        if (!Array.isArray(path) || path.length < 2) return null;
        const mode = ((fr[i] || {}).mode) === 'boat' ? 'boat' : 'walk';
        const d = path.map((p, pi) => `${pi ? 'L' : 'M'}${p[0].toFixed(1)},${(-p[1]).toFixed(1)}`).join(' ');
        const g = mk('g', { class: `flat-route-g ${mode}` });
        const edge = mk('path', { d, class: 'flat-route-edge '+mode });
        const main = mk('path', { d, class: `flat-route ${mode}` });
        g.appendChild(edge); g.appendChild(main);
        g.style.display = 'none';
        this.svg.appendChild(g);
        this.zoomParts.push({ el: edge, kind: 'routeEdge' });
        this.zoomParts.push({ el: main, kind: 'route' });
        return g;
      });
    });
    // 端点按需创建，但整个标注层始终在可交互景点的下方。
    this.endLayer = mk('g', { class: 'flat-ends' });
    this.svg.appendChild(this.endLayer);
    this.endEls = { start: null, end: null };
    this._mk = mk;

    // 景点
    this.spotEls = {};
    SPOT_IDS.forEach((id) => {
      const p = viewSpot(data,id);
      if (!p) return;
      const g = mk('g', { class: 'flat-spot', transform: `translate(${p[0]},${-p[1]})`, tabindex: 0, role: 'button' });
      g.setAttribute('aria-label', this.guide.spotName(id));
      g.appendChild(mk('circle', { class: 'hit' }));   // 扩大命中区
      g.appendChild(mk('circle', { class: 'halo' }));
      g.appendChild(mk('circle', { class: 'dot' }));
      const t = mk('text', { 'text-anchor': 'middle' });
      t.textContent = this.guide.spotName(id);
      g.appendChild(t);
      const act = () => this.guide.go(id);
      g.addEventListener('click', act);
      g.addEventListener('keydown', (e) => { if (e.target===g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(); } });
      this.svg.appendChild(g);
      this.spotEls[id] = g;
    });

    // 指北与比例尺（HTML 覆盖）
    const north = document.createElement('div');
    north.style.cssText = 'position:absolute;top:64px;right:18px;font-size:.8rem;color:var(--ink-soft);text-align:center;letter-spacing:.2em;';
    north.innerHTML = '<div style="font-size:1rem">▲</div>北';
    this.north = north;
    this.host.appendChild(north);
    this.scalebar = document.createElement('div');this.scalebar.id='scale';
    this.scalebar.style.cssText = 'position:absolute;bottom:12px;left:18px;font-size:.72rem;color:var(--ink-soft);';
    this.host.appendChild(this.scalebar);
    this.updateZoomStyles();
    this.updateScale();
  }

  setVB(vb, animate = false) {
    if (!animate || REDUCED) {
      this.vb = { ...vb };
      this.svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
      this.updateZoomStyles();
      this.updateScale();
      return;
    }
    cancelAnimationFrame(this.vbTween);
    const from = { ...this.vb }, t0 = performance.now(), dur = 900;
    const step = (now) => {
      if (this.disposed) return;
      const k = clamp((now - t0) / dur, 0, 1);
      const e = easeInOut(k);
      const cur = {
        x: from.x + (vb.x - from.x) * e, y: from.y + (vb.y - from.y) * e,
        w: from.w + (vb.w - from.w) * e, h: from.h + (vb.h - from.h) * e,
      };
      this.vb = cur;
      this.svg.setAttribute('viewBox', `${cur.x} ${cur.y} ${cur.w} ${cur.h}`);
      this.updateZoomStyles();
      if (k < 1) this.vbTween = requestAnimationFrame(step);
      else this.updateScale();
    };
    this.vbTween = requestAnimationFrame(step);
  }

  /** 世界尺寸随视野换算，保持屏幕上恒定可读 */
  updateZoomStyles() {
    const u = this.vb.w;
    const dot = u * 0.0075;
    const area=this.svg.getBoundingClientRect();
    const scale=Math.min(area.width/u,area.height/this.vb.h)||1;
    Object.values(this.spotEls).forEach((g) => {
      g.querySelector('circle.hit').setAttribute('r',Math.max(dot*4.2,22.01/scale));
      g.querySelector('circle.dot').setAttribute('r', dot);
      g.querySelector('circle.halo').setAttribute('r', dot * 2.6);
      g.querySelector('circle.halo').setAttribute('stroke-width', dot * 0.45);
      const t = g.querySelector('text');
      const rel=(g.transform.baseVal.getItem(0).matrix.e-this.vb.x)/u;
      t.setAttribute('text-anchor',rel<.09?'start':rel>.91?'end':'middle');
      g.style.display='';
      if(!this.guide.spot&&innerWidth<641){
       const id=Object.keys(this.spotEls).find(k=>this.spotEls[k]===g);
       if(id==='su'||id==='lei'){
        t.setAttribute('text-anchor',id==='su'?'end':'start');
       }
      }
      t.setAttribute('font-size', Math.max(13/(scale||1),u * (innerWidth<641?.031:.017)));
      t.setAttribute('y', -dot * 2.4);t.style.paintOrder='stroke';t.style.stroke='#f7f3e5';t.style.strokeWidth=u*.004;
    });
    // A meet viewBox may expose points beyond its nominal bounds. Measure the
    // complete label + disk against the rendered SVG after folds and resizes.
    const points=Object.values(this.spotEls).map(g=>[g,g.getBoundingClientRect()]);
    const obstacles=[$('#viewnav'),$('#brand'),this.north,$('#spotnav'),$('#foot'),this.scalebar]
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
    for(const [g,r] of points){
      const active=g.classList.contains('active');
      const visible=(this.guide.route==null||active)&&r.width>0&&
        r.left>=area.left+2&&r.right<=area.right-2&&r.top>=area.top+2&&r.bottom<=area.bottom-2&&
        !obstacles.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top);
      if(!visible)g.style.display='none';
      g.setAttribute('aria-hidden',String(!visible));
      g.setAttribute('tabindex',visible?'0':'-1');
    }
    (this.zoomParts || []).forEach(({ el, kind }) => {
      if (kind === 'ridge') el.setAttribute('stroke-width', u * 0.004);
      else if (kind === 'ridgeLabel') { el.setAttribute('font-size', u * 0.012); }
      else if (kind === 'tower') {
        el.setAttribute('r', u * 0.0032);
        el.setAttribute('stroke-width', u * 0.0012);
      } else if (kind === 'water') el.setAttribute('stroke-width', u * 0.0016);
      else if (kind === 'route' || kind === 'routeEdge') {
        // 细线 + 细描边：主线约 0.004u，描边略宽（旧选中线 0.009u 过宽，桥段外溢）
        el.setAttribute('stroke-width', u * (kind === 'route' ? 0.0042 : 0.0062));
        if (el.classList.contains('boat')) el.setAttribute('stroke-dasharray', `${u * 0.045} ${u * 0.022}`);
      } else if (kind === 'endLabel') {
        const role = el.getAttribute('data-role');
        el.setAttribute('font-size',Math.max(12.5/(this.svg.getScreenCTM()?.a||1),u * (innerWidth < 641 ? .028 : .013)));
        let dy = role === 'start' ? -.05 : .035;
        // 同侧的景点题签保留原位，端点文字避开题签与窄屏顶栏。
        if (el.hasAttribute('data-at-spot')) {
          if (role === 'end') dy = innerWidth < 641 ? .095 : .07;
          else if (innerWidth < 641) dy = -.008;
        }
        el.setAttribute('dx', 0);
        el.setAttribute('dy',u * dy);
        el.style.strokeWidth = u * .005;
      }
    });
    if (this.guide.route != null && innerWidth < 641) this.fitEnds();
  }

  fitEnds() {
    // SVG 采用等比居中布局。按实际文字框避开景名、路线另一端和浮动工具栏。
    const px = this.svg.getScreenCTM()?.a;
    if (!px) return;
    const area = this.svg.getBoundingClientRect();
    const boxes = [$('#viewnav'), this.north, this.svg.querySelector('.flat-spot.active text'),
      this.svg.querySelector('.flat-spot.active .hit')]
      .filter(Boolean).map(node => node.getBoundingClientRect());
    for (const t of Object.values(this.endEls)) {
      if (!t || t.style.display === 'none') continue;
      const r = t.getBoundingClientRect();
      const dy = Number(t.getAttribute('dy'));
      const bound = r.top < boxes[1].bottom+4 ? boxes[1].left-4 : area.right;
      const dx = Math.min(bound - r.right - 6, Math.max(0, area.left - r.left + 6));
      const candidates = [0, .25, -.25, 1, -1, 2, -2, 3, -3].map(n => n * (r.height + 5));
      const shift = candidates.find(y =>
        r.top+y >= area.top+4 && r.bottom+y <= area.bottom-4 &&
        boxes.every(b => r.right+dx+4 < b.left || r.left+dx-4 > b.right ||
          r.top+y-4 > b.bottom || r.bottom+y+4 < b.top));
      t.setAttribute('dx', dx/px);
      if (shift != null) t.setAttribute('dy', dy+shift/px);
      boxes.push(t.getBoundingClientRect());
    }
  }

  updateScale() {
    if (!this.scalebar) return;
    const pxPerM = Math.min(this.svg.clientWidth/this.vb.w,this.svg.clientHeight/this.vb.h);
    let m = 200;
    for (const cand of [100, 200, 500, 1000, 2000]) if (cand * pxPerM <= 150) m = cand;
    this.scalebar.innerHTML = `<span style="display:inline-block;border-top:2px solid var(--ink-soft);width:${(m * pxPerM).toFixed(0)}px"></span><br>${m} 米`;
  }

  routeVisible(spotId, selIdx) {
    SPOT_IDS.forEach((id) => {
      (this.routeEls[id] || []).forEach((g, i) => {
        if (!g) return;
        const show = this.guide.spot === id && selIdx != null && i === selIdx;
        g.style.display = show ? '' : 'none';
      });
    });
    [this.endEls && this.endEls.start, this.endEls && this.endEls.end].forEach((t) => {
      if (t) t.style.display = this.guide.spot === spotId && selIdx != null ? '' : 'none';
    });
    this.updateZoomStyles();
  }

  focusSpot(id, instant = false) {
    const p = viewSpot(this.guide.data,id);
    if (!p) return;
    this.routeVisible(id, null);
    Object.entries(this.spotEls).forEach(([k, g]) => g.classList.toggle('active', k === id));
    // Reserve space on both sides of the local frame for the neighbouring
    // 白堤 markers even in the 222 px left above the expanded reading panel.
    const w = clamp(this.fullVB.w * (innerWidth<641?.52:.4), 420, this.fullVB.w);
    const h = w * (this.fullVB.h / this.fullVB.w);
    this.setVB({ x: p[0] - w / 2, y: -p[1] - h / 2, w, h }, !instant);
  }

  overview(instant = false) {
    this.routeVisible(null, null);
    Object.values(this.spotEls).forEach((g) => g.classList.remove('active'));
    this.setVB({ ...this.fullVB }, !instant);
  }

  showRoute(spotId, routeIdx) {
    this.routeVisible(spotId, routeIdx);
    const pts=this.guide.data.routes[spotId][routeIdx];
    if(!pts?.length)return;
    const fr=((this.guide.facts[spotId]||{}).routes||[])[routeIdx]||{};
    const {start, end} = mapEndpoints(fr);
    const mkEnd=(role,p,name)=>{
      let t=this.endEls[role];
      if(!t){
        t=this._mk('text',{class:'flat-end','data-role':role,'text-anchor':'middle'});
        t.textContent='';
        this.endLayer.appendChild(t);
        this.zoomParts.push({el:t,kind:'endLabel'});
        this.endEls[role]=t;
      }
      t.textContent=`${role==='start'?'起':'终'} · ${name}`;
      const stop = role === 'start' ? fr.stops?.[0] : fr.stops?.at(-1);
      t.toggleAttribute('data-at-spot', Boolean(fr.mapEnd && stop && this.guide.spotName(spotId).startsWith(stop)));
      t.setAttribute('x',p[0].toFixed(1));
      t.setAttribute('y',(-p[1]).toFixed(1));
    };
    mkEnd('start',pts[0],start);
    mkEnd('end',pts[pts.length-1],end);
    const region=[...pts,viewSpot(this.guide.data,spotId)];
    const X=region.map(p=>p[0]),Y=region.map(p=>-p[1]);
    const w=Math.max(350,Math.max(...X)-Math.min(...X),Math.max(...Y)-Math.min(...Y))*1.42;
    this.setVB({x:(Math.min(...X)+Math.max(...X)-w)/2,y:(Math.min(...Y)+Math.max(...Y)-w)/2,w,h:w},true)
  }
  clearRoute() { this.routeVisible(null, null); }
  resetNorth() { this.overview(); }

  dispose() {
    this.disposed = true;
    this.flatSize.disconnect();
    cancelAnimationFrame(this.vbTween);
    cancelAnimationFrame(this.raf);
    this.svg.innerHTML = '';
    this.labelsEl.innerHTML = '';
    this.host.querySelectorAll('div').forEach((d) => { if (d !== this.labelsEl) d.remove(); });
  }
}

/* ================================================================== */
/* 启动                                                                */
/* ================================================================== */

async function main() {
  let data, facts;
  try {
    bootProgress(0.1);
    [data, facts] = await Promise.all([fetchJSON('./data.json'), fetchJSON('./facts.json')]);
    bootProgress(0.25, '湖山数据已就位…');
  } catch (err) {
    bootFail('数据未就绪（等待 data.json / facts.json 写入）');
    return;
  }
  for (const id of SPOT_IDS) {
    if (!data.spots || !data.spots[id]) {
      bootFail(`data.json 缺少景点 ${id} 坐标`);
      return;
    }
  }

  const guide = new Guide(data, facts);
  guide.localWeather=localWeather;
  window.__guide = guide; // 调试/验收钩子
  const canvas = $('#gl');
  const useFlat = guide.forceFlat || !hasWebGL();

  if (useFlat) {
    const view = new FlatView(guide, $('#flat-svg'), $('#flat-labels'), $('#flat'));
    guide.setView('flat', view);
    if (guide.forceFlat) bootProgress(1,'底图已就绪');
    if (!hasWebGL()) toast('当前环境不支持 WebGL，已切换静态底图');
    finishBoot();
    return;
  }

  try {
  const view = new ThreeView(guide, canvas, $('#labels'), './lake.glb');
  guide.setView('three', view);
  view.start();
    await view.loadGLB((e) => {
      if (e && e.lengthComputable && e.total) bootProgress(0.25 + (e.loaded / e.total) * 0.7, e.loaded===e.total?'正在描绘湖岸…':'正在载入全湖 · '+(e.loaded/1048576).toFixed(1)+' MB');
      else bootProgress(0.5, '正在载入湖山模型…');
    });
    bootProgress(1, '');
    finishBoot();
  } catch (err) {
    // GLB 缺失或损坏 → 同一份数据切静态底图
    const fb = new FlatView(guide, $('#flat-svg'), $('#flat-labels'), $('#flat'));
    guide.setView('flat', fb);
    toast('已切换底图，点「三维」重试');
    finishBoot();
  }
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function finishBoot() {
  bootProgress(1,'湖山已就绪');
  $('#boot').classList.add('done');
}

// Mobile keyboards can resize or pan the visual viewport without a layout
// resize. Keep fixed overlays inside it, leaving browser pinch zoom alone.
function trackViewport(){
  const root=document.documentElement, viewport=window.visualViewport;
  let frame=0;
  function measure(){
    frame=0;
    const normal=viewport && Math.abs(viewport.scale-1)<.01;
    const height=normal?viewport.height:innerHeight;
    const top=normal?Math.min(viewport.offsetTop,innerHeight-height):0;
    root.style.setProperty('--visual-height',height+'px');
    root.style.setProperty('--visual-top',Math.max(0,top)+'px');
    root.toggleAttribute('data-short-view',height<480);
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(measure);
  }
  measure();
  viewport?.addEventListener('resize',schedule);
  viewport?.addEventListener('scroll',schedule);
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
}

trackViewport();
main().then(()=>{
  const g=window.__guide;
  if(!g)return;
  const openLink=()=>{
    const [id,key]=(location.hash||'').replace(/^#/,'').split('/');
    if(id!=='catalog'&&$('#library').open)$('#library').close();
    if(id==='catalog'&&g.mode==='three'){
      if($('#entrance').open)$('#entrance').close();
      if(g.spot){g.go('overview');history.replaceState(null,'','#catalog')}
      if(!$('#library').open)g.assets.library(true);
      return
    }
    if(id==='models'&&g.mode==='three'){
      if(g.spot)g.go('overview');
      if(!$('#entrance').open)$('#walk-in').click();
      return
    }
    if($('#entrance').open)$('#entrance').close();
    if(!SPOT_IDS.includes(id)){if(!id&&g.spot)g.go('overview');return}
    // Preserve the current GPU pages on same-scene deep links (e.g. B5 → 390).
    if(g.mode==='three'&&g.spot===id&&g.route==null&&key&&[...$('#lens').options].some(o=>o.value===key&&key!=='item')){
      g.closeup(key);return
    }
    g.go(id);
    if(g.mode==='three'&&/^mesh-\d+(?:-\d+)?$/.test(key)){
      const ticket=g.assets.ticket;
      g.assets.init().then(()=>{if(g.assets.ticket!==ticket)return;const [id,n=0]=key.slice(5).split('-').map(Number),item=g.assets.items.get(id);if(item&&n<item[4])g.assets.enter('item',item,n)});
      return
    }
    if(key==='route1'||key==='route2')g.selectRoute(key==='route1'?0:1);
    else if(key&&g.mode==='three'&&[...document.querySelector('#lens').options].some(o=>o.value===key))g.closeup(key);
  };
  openLink();window.addEventListener('hashchange',openLink);
});
