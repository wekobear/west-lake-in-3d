// All geographic coordinates enter as east/north metres. The GPU uses east/up/south.
import * as T from 'three';
import {atmosphere, season, sunlight, weather, skylight} from './sky.js';

const finish=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
`;
const uniforms={season,sunlight,weather};
const hash=`
 float seed(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
 }`;

function streets(data, parts, end){
 // Two vertices per edge, shared with the roof. Face normals are flat screen derivatives.
 let offset=10, nv=0, ni=0;
 while(offset<end){
  const n=data[offset+4], m=data[offset+5];
  nv+=2*n;ni+=6*n+m;
  offset+=6+data[offset+3]+2*n+m;
 }
 if(offset!==end)throw Error('城市索引异常');
 const xyz=new Float32Array(nv*3),meta=new Float32Array(nv*3),idx=new Uint32Array(ni);
 let k=10,v=0,t=0;
 for(let i=0;i<parts;i++){
  const base=data[k++]*.25,h=data[k++]*.25;
  k++; // height source
  const nr=data[k++],n=data[k++],nt=data[k++],start=v;
  let cursor=k+nr;
  const variation=(i*.618033989)%1;
  for(let r=0;r<nr;r++){
   const size=data[k++],first=v;
   for(let j=0;j<size;j++){
    const next=j===size-1?first:v+2;
    const x=data[cursor++]*.5,z=-data[cursor++]*.5;
    // Skirts bury the footprint on sloped waterfront blocks.
    for(let l=0;l<2;l++){
     const p=(v+l)*3;
     xyz[p]=x;xyz[p+1]=base+(l?h:-12);xyz[p+2]=z;
     meta[p]=l?h:-12;meta[p+1]=h;meta[p+2]=variation;
    }
    idx[t++]=v;idx[t++]=next;idx[t++]=v+1;
    idx[t++]=next;idx[t++]=next+1;idx[t++]=v+1;
    v+=2;
   }
  }
  k=cursor;
  for(let j=0;j<nt;j++)idx[t++]=start+2*data[k++]+1;
 }
 if(k!==end)throw Error('建筑记录不完整');
 const geo=new T.BufferGeometry();
 geo.setIndex(new T.BufferAttribute(idx,1));
 geo.setAttribute('position',new T.BufferAttribute(xyz,3));
 geo.setAttribute('floorInfo',new T.BufferAttribute(meta,3));
 const mat=new T.ShaderMaterial({
  uniforms,
  vertexShader:`
    attribute vec3 floorInfo; varying vec3 block,info;
    void main(){
      block=position;info=floorInfo;
      gl_Position=projectionMatrix*viewMatrix*vec4(block,1.);
    }`,
  fragmentShader:atmosphere+hash+`
   varying vec3 block,info;
   void main(){
    vec3 n=normalize(cross(dFdx(block),dFdy(block)));
    float top=step(.7,n.y);
    float light=max(dot(n,sunlight),0.);
    float sky=.39+.22*top+.59*light;
    float ao=.60+.4*smoothstep(-1.,min(info.y,17.),info.x);
    float glass=smoothstep(27.,100.,info.y)*smoothstep(.26,.92,info.z);
    vec3 wall=mix(vec3(.69,.678,.616),vec3(.95,.875,.726),info.z);
    wall=mix(wall,vec3(.208,.36,.436),glass);
    float metres=dot(block.xz,vec2(n.z,-n.x));
    vec2 cell=vec2(metres*.31,info.x*.296);
    vec2 win=abs(fract(cell)-.5);
    float far=smoothstep(390.,2400.,distance(block,cameraPosition));
    float panes=(1.-smoothstep(.31,.4,win.x))*(1.-smoothstep(.26,.36,win.y));
    float trim=smoothstep(.405,.495,win.y);
    float ledge=1.-smoothstep(.0,1.1,info.y-info.x);
    wall*=1.+mix((.10*trim-.33*panes),-.082,far)+.20*ledge;
    wall=mix(wall,vec3(.47,.484,.46)*(.82+.53*info.z),top);
    // In low light the unlit shore facades recede behind the pagoda.
    wall*=mix(vec3(1.),vec3(.22,.32,.44),season.z*(1.-.8*light));
    vec3 tint=mat3(vec3(1.09,.93,.78),vec3(1.,.996,1.),vec3(1.15,.66,.38))*season;
    vec3 rgb=climate(wall*(vec3(.09,.128,.15)+sky*ao*tint*.75));
    // Mip-like blend to stable lit floors as individual windows become subpixel.
    float occupied=seed(floor(cell)+info.z*57.);
    float lamps=mix(panes*step(.51,occupied),.13+.57*info.z,far);
    lamps*=mix(.12,1.,step(.18,info.z))*ao;
    vec3 gold=mix(vec3(1.8,.67,.15),vec3(1.22,.94,.55),info.z);
    float damp=humidity()*far;
    rgb*=mix(vec3(1.),mix(vec3(.58,.71,.80),vec3(.93,.96,1.),top),damp);
    rgb=aerial(rgb,block,1.)+weather.y*gold*((1.-top)*lamps+top*.12*pow(info.z,3.))
           *exp(-distance(block,cameraPosition)*.00014)
           *(1.-smoothstep(7100.,12300.,distance(block,cameraPosition)));
    gl_FragColor=vec4(rgb,1.);
    ${finish}
   }`
 });
 return new T.Mesh(geo,mat);
}

function forest(data,start,count){
 // A sunlit rounded crown impostor per sample. Analytic normals avoid millions of leaf faces.
 const geo=new T.PlaneGeometry(2,2);
 const mat=new T.ShaderMaterial({
  uniforms,
  vertexShader:`
   uniform vec3 weather;
   varying vec2 leaf;varying vec3 center; varying float kind;
   void main(){
    leaf=position.xy;
    center=instanceMatrix[3].xyz;
    kind=fract(dot(center.xz,vec2(.7351,.3767)));
    // Hand off to the original branches and leaves before a crown fills the frame.
    float h=instanceMatrix[1].y*smoothstep(90.,305.,distance(center,cameraPosition));
    vec4 local=viewMatrix*vec4(center,1.);
    float radius=min(h*.53,9.5);
    vec2 offset=position.xy*vec2(radius,h*.62);
    offset.x+=.19*(1.+position.y)*sin(weather.z*1.18+center.x*.17+center.z*.21);
    local.xy+=offset;
    gl_Position=projectionMatrix*local;
   }`,
  fragmentShader:atmosphere+hash+`
   varying vec2 leaf;varying vec3 center; varying float kind;
   void main(){
    float fleck=seed(floor(leaf*14.)+kind*19.);
    float twig=seed(floor(leaf*34.)+kind*53.);
    float r=dot(leaf,leaf);
    if(r>.60+.25*fleck+.14*twig)discard;
    vec3 n=normalize(vec3(leaf,sqrt(max(0.,1.-r)))*mat3(viewMatrix));
    float l=.44+.67*max(0.,dot(n,sunlight))+.26*n.y;
    vec3 green=mix(vec3(.026,.114,.078),vec3(.185,.287,.092),kind*kind);
    green=mix(green,vec3(.035,.127,.106),smoothstep(60.,320.,center.y)*.68);
    green*=mat3(vec3(1.,1.,.92),vec3(.90,1.,.98),vec3(1.45,.80,.53))*season;
    vec3 color=climate(green*l*(.73+.28*fleck+.23*twig)*(1.-.3*r));
    gl_FragColor=vec4(aerial(color,center),1.);
    ${finish}
   }`
 });
 const mesh=new T.InstancedMesh(geo,mat,count), matrix=new T.Matrix4();
 for(let i=0;i<count;i++){
  const j=start+i*4,h=data[j+3]*.25;
  matrix.makeScale(h,h,h).setPosition(data[j],data[j+2]*.25+h*.48,-data[j+1]);
  mesh.setMatrixAt(i,matrix);
 }
 mesh.frustumCulled=false;
 return mesh;
}

function hinterland(region){
 const geo=new T.PlaneGeometry(19200,19200,320,320);
 geo.rotateX(-Math.PI/2);geo.translate(1600,0,0);
 return new T.Mesh(geo,new T.ShaderMaterial({
  uniforms:{...uniforms,region},
  vertexShader:`
   uniform sampler2D region; varying vec3 point;varying vec2 tc;
   void main(){
    point=position;
    tc=(point.xz+vec2(8000.,9600.))/19200.;
    float edge=max(abs(point.x+550.)-6650.,abs(point.z-300.)-6500.);
    // Keep the far ground well below the GLB basin. At a 9 km camera
    // distance a one metre gap can quantize to the same depth as the lake.
    point.y=texture2D(region,tc).r*510.*smoothstep(-120.,150.,edge)
      -1.-225.*(1.-smoothstep(-280.,-30.,edge));
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,
  fragmentShader:atmosphere+`
   varying vec3 point;varying vec2 tc;uniform sampler2D region;
   void main(){
    vec3 a=texture2D(region,tc).rgb;
    vec3 rgb=mix(vec3(.09,.176,.106),vec3(.265,.272,.235),smoothstep(.32,.52,a.g));
    rgb=mix(rgb,vec3(.054,.196,.22),smoothstep(.72,.94,a.g));
    gl_FragColor=vec4(aerial(climate(rgb*(1.-.62*a.b)),point),1.);
    ${finish}
   }`
 }));
}

function shower(){
 const points=new Float32Array(2800*3);
 for(let i=0;i<points.length;i++)points[i]=((i+1)*.754877666*(1+i%19))%1;
 const geo=new T.InstancedBufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,1,0],3));
 geo.setAttribute('drop',new T.InstancedBufferAttribute(points,3));
 geo.instanceCount=points.length/3;
 const rain=new T.LineSegments(geo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,uniforms,
  vertexShader:`
   attribute vec3 drop;uniform vec3 weather;
   void main(){
    float t=weather.z*(.43+.63*drop.z);
    vec2 p=fract(drop.xy+vec2(t*.104,-t))*2.1-1.05;
    gl_Position=vec4(p+vec2(-.0021,.029)*position.y*drop.z,0.,1.);
   }`,
  fragmentShader:`uniform vec3 weather;void main(){gl_FragColor=vec4(.78,.9,.98,.18*weather.x);}`
 }));
 rain.frustumCulled=false;rain.renderOrder=900;rain.layers.set(1);
 return rain;
}

export async function addRegion(view){
 const [ab,tex]=await Promise.all([
  fetch('./hangzhou.bin').then(r=>r.arrayBuffer()),new T.TextureLoader().loadAsync('./region.png')
 ]);
 if(view.disposed){tex.dispose();return}
 tex.flipY=false;
 const [magic,buildings,parts,trees,bytes]=new Uint32Array(ab,0,5),offset=10+bytes/2;
 if(magic!==0x32304858||ab.byteLength!==offset*2+trees*8)throw Error('区域包不完整');
 const data=new Int16Array(ab), region={value:tex};
 const city=streets(data,parts,offset),woods=forest(data,offset,trees);
 const land=hinterland(region),sky=skylight(null,view),rain=shower();
 city.name='杭州 · OSM + CNBH';woods.name='环湖 · CHMv2';land.name='远山 · GLO30';
 view.camera.layers.enable(1);
 view.scene.add(sky,land,city,woods,rain);
 view.region={buildings,parts,trees,city,woods,land,region,ready:true,
  update(active,high){
   const solo=!!active&&!active.sky;
   city.visible=woods.visible=land.visible=!solo;
   woods.count=high?trees:Math.round(trees*.62);
   sky.visible=!active&&!view.song;rain.visible=!solo&&!view.song&&weather.value.x>.001;
   if(view.song)city.visible=view.song.layers.buildings;
  },
  dispose(){tex.dispose();sky.removeFromParent()}
 };
 view.dirty=true;
}
