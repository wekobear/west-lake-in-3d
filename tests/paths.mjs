/** Run from any working directory with Node 22+ via node tests/paths.mjs. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPaths} from '../guide/paths.js';

const data = JSON.parse(readFileSync(new URL('../guide/data.json', import.meta.url)));
const {spawn, move, nearest, lines} = createPaths(data);
const dist = (a,b) => Math.hypot(a.x-b.x,a.n-b.n,a.z-b.z);
function walk(s,dx,dn) {
  const q=move(s,dx,dn);
  assert(dist(s,q)<=Math.hypot(dx,dn)+1e-7,'3D speed limit');
  assert(dist(q,nearest(q.x,q.n))<1e-4,'standing on walkable surface');
  return q;
}

for (const [id,h] of Object.entries({duan:3.63,ping:.72,su:3.832,san:.51,lei:15.18})) {
  const p=spawn(id);
  assert(Math.abs(p.z-h)<.02,id+' deck height');
  const q=walk(p,Math.sin(p.yaw),Math.cos(p.yaw));
  assert(dist(q,p)>.99,id+' free to take first step');
}
for (const fps of [15,30,60,120]) {
  let p=spawn('duan'), metres=0;
  for(let i=0;i<fps*10;i++) {
    const q=walk(p,Math.sin(p.yaw)*1.4/fps,Math.cos(p.yaw)*1.4/fps);
    metres+=dist(q,p);
    p=q;
  }
  assert(metres>13.999 && metres<=14.000001);
  assert(p.x<spawn('duan').x && p.n<spawn('duan').n && p.z<3.25);
  console.log(fps+' fps, 10 s, descent',metres.toFixed(5)+' m');
}
for (const [name,x,n,az,halfLength,width] of data.bridges) {
  const a=az*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
  for (const sign of [-1,1]) {
    const start=nearest(x,n);
    const rail=walk(start,-sign*s*25,sign*c*25);
    const lateral=q=>sign*(-s*(q.x-x)+c*(q.n-n));
    assert(lateral(rail)>2 && lateral(rail)<width-.7,name+' rail');
    const slide=walk(rail,3*c-sign*s,3*s+sign*c);
    assert(dist(rail,slide)>2.6 && lateral(slide)<width-.7,name+' slide');
    assert(walk(start,sign*c*halfLength,sign*s*halfLength).z < start.z-.7,name+' crown');
  }
}
assert(walk(spawn('ping'),-15,17.25).z<1.1);
assert(dist(spawn('ping'),walk(spawn('ping'),-15,17.25))<7.8,'stop at Yushulou');
assert(walk(nearest(-15,-535),0,-200).n > -538.8,'stop before water');
const island=spawn('san');
for (const [x,n] of [[11.785,-609.16],[-43.354,-580.757],[-38.597,-646.407]]) {
  const heading=Math.atan2(x-island.x,n-island.n);
  assert(Math.cos(heading-island.yaw)>Math.cos(18*Math.PI/180),'frame the three pagodas');
}
assert(walk(spawn('lei'),3,60).z>27.4,'climb to upper landing');
for (const [x,n] of [[0,0],[-174,-1205],[1542.628,819.932],[0,2000]]) {
  const landed=nearest(x,n);
  assert(Math.hypot(x-landed.x,n-landed.n)>10,'ferry or open water');
  assert(dist(landed,nearest(landed.x,landed.n))<1e-5);
}

// Nearest landing must stay outside the close-up tree trunks, even for
// plants added after the original landscape mesh was exported.
const trees=JSON.parse(readFileSync(new URL('../guide/craft/garden.json', import.meta.url)));
for (const [x,,z,,scale] of trees) {
  const ground=nearest(x,-z);
  assert(Math.hypot(ground.x-x,ground.n+z)>.215*scale+.24,'tree collision at '+[x,z]);
}
console.log(trees.length,'tree positions checked.');

// Follow every mapped line at short steps. Check mesh heights against real
// geometry sampled separately along the centreline at bake time.
function follow(line) {
  let p=nearest(...line[0]), metres=0;
  for (const [x,n,z] of line) {
    for (let ticks=0;ticks<5000;ticks++) {
      const dx=x-p.x,dn=n-p.n, d=Math.hypot(dx,dn);
      if (d<.001) break;
      const k=Math.min(.37/d,1);
      const q=walk(p,dx*k,dn*k);
      if (dist(p,q)<1e-8) break;
      metres+=dist(q,p);
      p=q;
    }
    assert(Math.hypot(p.x-x,p.n-n)<.002,'discontinuity at '+[x,n]);
    if (z!==undefined) assert(Math.abs(z-p.z)<.125,'height off at '+[x,n]);
  }
  return metres;
}
for (const line of lines) follow(line);
const bai=follow(data.bai),su=follow(data.su);
assert(bai>1100 && su>2650);
console.log('Passed five starting points, eight bridges, landing, climbing and',lines.length,'walks.');
console.log('Bai and Su Causeways',bai.toFixed(1),'m and',su.toFixed(1),'m');
