import * as T from 'three';
import {setCanopySun} from './grove.js';
// Upper hemispheres sampled from the four Blender world nodes after exposure and
// the AgX display transform. The reflection and eye sample the same directions.
// Only the sky is stored; all terrain, vegetation and buildings remain geometry.
const sun={"dawn": [0.9667379, 0.1025959, -0.2342902], "noon": [-0.7248018, 0.6817241, 0.0995725], "late": [-0.9420857, 0.3151379, -0.1147283], "dusk": [-0.9660146, 0.1025959, -0.237255]};
const sphere=new T.SphereGeometry(1,32,18),library=new Map();
const lightFor=spot=>({san:'noon',su:'late',lei:'dusk'}[spot]||'dawn');
export function solarDirection(spot){return sun[lightFor(spot)]}

// One set of weights for direct light, probes, atmospheric scattering and
// the reflected camera. Re-targeting a transition starts at its current value.
export const season={value:new T.Vector3(0,1,0)};
export const sunlight={value:new T.Vector3(...sun.noon)};
const profile={
 dawn:new T.Vector3(1,0,0), noon:new T.Vector3(0,1,0),
 late:new T.Vector3(0,.34,.66), dusk:new T.Vector3(0,0,1)
};
export function hourFor(guide){
 return guide.hour==='auto'?(guide.spot?lightFor(guide.spot):'noon'):guide.hour
}
export class Daylight{
 constructor(view,sunLamp,sky,fill){
  Object.assign(this,{view,sunLamp,sky,fill});
  this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
 }
 update(now,state){
  const v=this.view,id=hourFor(v.guide);
  if(id!==this.id){
   this.start=now;
   this.duration=this.id&&!this.reduced.matches?1150:0;
   this.from=season.value.clone();
   this.direction=sunlight.value.clone();
   this.to=new T.Vector3(...sun[id]).normalize();
   this.id=id;
  }else if(this.layer===state&&!this.duration)return;
  this.layer=state;
  const t=this.duration?T.MathUtils.smoothstep(now-this.start,0,this.duration):1;
  if(t===1)this.duration=0;
  const w=season.value.lerpVectors(this.from,profile[id],t);
  // Raise the sun on its arc at transit. Normalized linear interpolation
  // alone sends nearly opposite dawn/dusk vectors through the northern sky.
  const dir=sunlight.value.lerpVectors(this.direction,this.to,t);
  dir.y+=t*(1-t)*Math.max(0,-this.direction.dot(this.to))*1.65;
  dir.normalize();
  const {sky,fill,sunLamp:lamp}=this, {x:m,y:d,z:e}=w;
  const solo=!!state&&!state.sky;
  const power=state?.power||[1.35,1.05,.4];
  lamp.color.setRGB(1,.72*m+.946*d+.49*e,.46*m+.824*d+.22*e);
  lamp.intensity=power[0]*(1.18*m+1.05*d+1.36*e);
  sky.color.setRGB(.92*m+.77*d+.97*e,.985*m+.919*d+.73*e,1-.23*e);
  sky.groundColor.setRGB(.29,.295-.076*e,.21+.047*m);
  sky.intensity=power[1]*(1.31*m+1.08*d+1.04*e);
  fill.color.setRGB(.74+.20*e,.857-.10*e,1);
  fill.intensity=power[2]*(1.05+.25*m);
  if(!solo){
   lamp.position.copy(lamp.target.position).addScaledVector(dir,state?.arm||v.radius*2);
   setCanopySun(dir);
  }
  if(!state){
   const paper=v.scene.background;
   paper.setRGB(.78*m+.79*d+.968*e,.85*m+.844*d+.67*e,.81*m+.769*d+.462*e);
   v.scene.fog.color.copy(paper);
  }
  v.renderer.toneMappingExposure=solo?1.10:1.06+.065*m-.095*e;
  if(lamp.castShadow)v.renderer.shadowMap.needsUpdate=true;
  v.dirty=true;
 }
}

export function skylight(spot,view){
 const key=lightFor(spot);
 if(!library.has(key)){
  const material=new T.ShaderMaterial({
   uniforms:{map:{value:null},loaded:{value:false},sun:sunlight,season},
   vertexShader:`varying vec3 ray;
    void main(){
     ray=position;
     vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
     gl_Position=p.xyww;
    }`,
   fragmentShader:`varying vec3 ray;
    uniform sampler2D map;
    uniform bool loaded;
    uniform vec3 sun,season;
    void main(){
     vec3 d=normalize(ray);
     float u=.5-atan(-d.z,d.x)*.159154943092;
     float v=asin(clamp(d.y,0.,1.))*.636619772368;
     float low=exp(-4.8*max(0.,d.y));
     vec3 col=mix(vec3(.175,.315,.510),vec3(.67,.746,.814),low);
     if(loaded) col=texture2D(map,vec2(u,v)).rgb;
     else col+=pow(max(0.,dot(sun,d)),24.)*vec3(.22,.17,.12);
     // A cool, deeper zenith above a low, humid layer. The same optical
     // depth is evaluated in the mirror view, including forward scatter.
     float h=max(d.y,0.), air=exp(-h*6.2);
     float mu=max(dot(d,sun),0.);
     vec3 zenith=mat3(vec3(.178,.342,.449),vec3(.076,.259,.491),vec3(.147,.16,.31))*season;
     vec3 horizon=mat3(vec3(.949,.777,.564),vec3(.802,.905,.967),vec3(1.,.50,.195))*season;
     vec3 mist=mix(zenith,horizon,air);
     vec3 clouds=max(col-vec3(.33,.446,.58),vec3(0.));
     col=mix(col,mist,.68+.20*season.z)+clouds*(.14+.09*air);
     float halo=.30*pow(mu,6.)+.57*pow(mu,48.)+1.1*pow(mu,420.);
     col+=vec3(1.,.73,.43)*halo*(.42+.66*air);
     col+=vec3(1.,.79,.51)*smoothstep(.9999,1.,mu)*.78;
     gl_FragColor=vec4(col,1.);
     #include <colorspace_fragment>
    }`,
   side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false
  });
  const load=new T.TextureLoader().loadAsync(new URL('./detail/sky-'+key+'.png',import.meta.url).href)
   .then(tex=>{
     tex.colorSpace=T.SRGBColorSpace;
     tex.wrapS=T.RepeatWrapping;tex.wrapT=T.ClampToEdgeWrapping;
     tex.generateMipmaps=false;tex.minFilter=tex.magFilter=T.LinearFilter;
     material.uniforms.map.value=tex;material.uniforms.loaded.value=true;
   }).catch(()=>{library.delete(key);console.warn('天空未加载，使用基础天光')});
  library.set(key,{material,load})
 }
 const {material,load}=library.get(key);
 load.then(()=>{if(view)view.dirty=true});
 const obj=new T.Mesh(sphere,material);
 obj.name='天光';obj.frustumCulled=false;obj.renderOrder=-100;
 return obj
}
