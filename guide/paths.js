// Metric coordinates: x east, n north, z above lake datum. The mesh is baked
// from lake.glb, the on-foot itineraries and the aligned shoreline/footprints.
import mesh from './pathdata/walk.js';

const viewpoints = {
  duan: [676.671, 1762.7205, 3.782],
  ping: [-13.56, 865.38, -.7156],
  su: [-126.742, -1335.2615, -.3683],
  lei: [478, -1325, .0502],
  san: [-40.1, -525.243, 2.894],
};

const stride = .15;
const cell = x => Math.floor(x / 16);
const key = (i, j) => i * 65536 + j;

function face(a, b, c) {
  const bx = b.x-a.x, bn = b.n-a.n;
  const cx = c.x-a.x, cn = c.n-a.n;
  const det = bx*cn - bn*cx;
  return {
    a, b, c, ux: cn/det, un: -cx/det, vx: -bn/det, vn: bx/det,
    x0: Math.min(a.x,b.x,c.x), x1: Math.max(a.x,b.x,c.x),
    n0: Math.min(a.n,b.n,c.n), n1: Math.max(a.n,b.n,c.n),
  };
}

function project(faces, x, n) {
  let d2 = Infinity, best;
  function edge(a,b) {
    const bx = b.x-a.x, bn = b.n-a.n;
    const t = Math.max(0,Math.min(1,((x-a.x)*bx+(n-a.n)*bn)/(bx*bx+bn*bn)));
    const px = a.x + t*bx, pn = a.n + t*bn;
    const dist = (px-x)**2 + (pn-n)**2;
    if (dist < d2) {
      d2 = dist;
      best = {x:px,n:pn,z:a.z+t*(b.z-a.z)};
    }
  }
  for (const f of faces) {
    const dx = Math.max(0,f.x0-x,x-f.x1), dn = Math.max(0,f.n0-n,n-f.n1);
    if (dx*dx+dn*dn >= d2) continue;
    const {a,b,c} = f;
    const u = (x-a.x)*f.ux + (n-a.n)*f.un;
    const v = (x-a.x)*f.vx + (n-a.n)*f.vn;
    if (u>=-1e-9 && v>=-1e-9 && u+v<=1+1e-9)
      return {x,n,z:a.z+u*(b.z-a.z)+v*(c.z-a.z)};
    edge(a,b);
    edge(b,c);
    edge(c,a);
  }
  return best;
}

export function createPaths(data) {
  const {vertices,indices,lines} = mesh;
  const points = [], faces = [], grid = new Map();
  for (let i=0; i<vertices.length; i+=3)
    points.push({x:vertices[i], n:vertices[i+1], z:vertices[i+2]});
  for (let i=0; i<indices.length; i+=3) {
    const f=face(points[indices[i]],points[indices[i+1]],points[indices[i+2]]);
    faces.push(f);
    // Overlapping buckets include the whole step even at seams.
    for (let j=cell(f.n0-stride); j<=cell(f.n1+stride); j++)
      for (let k=cell(f.x0-stride); k<=cell(f.x1+stride); k++) {
        const id=key(k,j);
        if (!grid.has(id)) grid.set(id,[]);
        grid.get(id).push(f);
      }
  }

  function nearest(x,n) {
    const bucket = grid.get(key(cell(x),cell(n)));
    if (bucket) {
      const p = project(bucket,x,n);
      if ((p.x-x)**2+(p.n-n)**2 <= stride**2) return p;
    }
    return project(faces,x,n);
  }

  function spawn(id) {
    const [x,n,yaw] = viewpoints[id] ?? viewpoints.duan;
    return {...nearest(x,n),yaw};
  }

  function move(state,dx,dn) {
    const distance = Math.hypot(dx,dn);
    if (!distance) return {...state};
    const count = Math.ceil(distance / stride);
    const limit = distance/count;
    let p = state;
    for (let i=0; i<count; i++) {
      // Nearest-point projection leaves the component along a rail intact.
      // Use the 3D length so climbing can't produce extra travel per second.
      const target = t => nearest(p.x+dx*t/count,p.n+dn*t/count);
      const travel = q => Math.hypot(q.x-p.x,q.n-p.n,q.z-p.z);
      let next = target(1);
      if (travel(next) > limit + 1e-10) {
        let lo = 0, hi = 1;
        next = p;
        for (let k=0; k<17; k++) {
          const t = (lo+hi)/2, q = target(t);
          if (travel(q)<=limit) { lo=t; next=q; }
          else hi=t;
        }
      }
      if (travel(next)<1e-10) break;
      p = next;
    }
    return {...state,x:p.x,n:p.n,z:p.z};
  }

  return {spawn,nearest,move,lines};
}
