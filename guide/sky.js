import * as T from 'three';
import {setCanopySun} from './grove.js';
// Upper hemispheres sampled from the four Blender world nodes after exposure and
// the AgX display transform. The reflection and eye sample the same directions.
// Only the sky is stored; all terrain, vegetation and buildings remain geometry.
const sun={"dawn": [0.9667379, 0.1025959, -0.2342902], "noon": [-0.7248018, 0.6817241, 0.0995725], "late": [-0.9420857, 0.3151379, -0.1147283], "dusk": [-0.9660146, 0.1025959, -0.237255]};
sun.rain=[-.22,.82,-.54];
sun.night=[.48,.32,-.82];
// Weather components are rain, night, and elapsed water/wind seconds.
export const weather={value:new T.Vector3()};
export const atmosphere=`
 uniform vec3 weather, sunlight, season;
 vec3 mistColor(vec3 direction){
   float sunward=max(0.,dot(direction,sunlight));
   vec3 haze=mat3(vec3(.60,.634,.612),vec3(.413,.631,.792),vec3(.93,.52,.283))*season;
   haze+=vec3(.34,.225,.12)*(1.-.47*season.x)*pow(sunward,7.);
   return mix(mix(haze,vec3(.46,.585,.61),weather.x),vec3(.033,.068,.141),weather.y);
 }
 float humidity(){return min(1.,season.x+weather.x);}
 vec3 aerial(vec3 rgb,vec3 p,float relief){
   vec3 ray=p-cameraPosition;
   float dist=length(ray);
   float h=exp(-max(p.y,0.)*.006);
   float elevated=smoothstep(20.,1900.,abs(cameraPosition.y));
   float nearAir=mix(.000215,.000029,elevated);
   float path=max(0.,dist-abs(cameraPosition.y)*.87-210.);
   // A shallow humid layer skims the water. Above it, facades and ridges
   // retain their silhouette; the far boundary still fades completely.
   float wet=humidity();
   float depth=path*nearAir*(.59+.41*h)*(.71+.23*wet+.045*weather.x-.40*weather.y);
   depth+=wet*.067*exp(-max(p.y,0.)*.028)*smoothstep(90.,1400.,path);
   depth*=1.-relief*wet*(.21+.16*(1.-h));
   depth+=3.7*smoothstep(6250.+wet*1200.,11800.,path);
   vec2 border=min(p.xz+vec2(8000.,9600.),vec2(11200.,9600.)-p.xz);
   depth+=6.*(1.-smoothstep(0.,1230.,min(border.x,border.y)));
   return mix(rgb,mistColor(normalize(ray)),1.-exp(-depth));
 }
 vec3 aerial(vec3 rgb,vec3 p){return aerial(rgb,p,0.);}
 vec3 climate(vec3 rgb){
   return rgb*mix(mix(vec3(1.),vec3(.53,.685,.83),weather.x),vec3(.043,.079,.155),weather.y);
 }`;
const sphere=new T.SphereGeometry(1,32,18),library=new Map();
const lightFor=spot=>({san:'noon',su:'late',lei:'dusk'}[spot]||'dawn');
export function solarDirection(spot){return sun[lightFor(spot)]}

// One set of weights for direct light, probes, atmospheric scattering and
// the reflected camera. Re-targeting a transition starts at its current value.
export const season={value:new T.Vector3(0,1,0)};
export const sunlight={value:new T.Vector3(...sun.noon)};
const profile={
 dawn:new T.Vector3(1,0,0), noon:new T.Vector3(0,1,0),
 rain:new T.Vector3(.32,.68,0), night:new T.Vector3(0,.94,.06),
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
   this.previous=weather.value.clone();
   this.duration=this.id&&!this.reduced.matches?1150:0;
   this.from=season.value.clone();
   this.direction=sunlight.value.clone();
   this.to=new T.Vector3(...sun[id]).normalize();
   this.id=id;
  }else if(this.layer===state&&!this.duration)return;
  this.layer=state;
  const t=this.duration?T.MathUtils.smoothstep(now-this.start,0,this.duration):1;
  if(t===1)this.duration=0;
  weather.value.x=T.MathUtils.lerp(this.previous.x,+(id==='rain'),t);
  weather.value.y=T.MathUtils.lerp(this.previous.y,+(id==='night'),t);
  const {x:rain,y:night}=weather.value;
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
   lamp.intensity*=1-.81*rain-.93*night;
   sky.intensity*=1-.14*rain-.77*night;
   sky.color.lerp(new T.Color(.21,.38,.72),night);
   fill.intensity*=1-.79*night;
   if(state)v.scene.fog.color.setHex(0xbccdd0).lerp(new T.Color(.02,.043,.095),night);
   lamp.position.copy(lamp.target.position).addScaledVector(dir,state?.arm||v.radius*2);
   setCanopySun(dir);
  }
  if(!state){
   const paper=v.scene.background;
   paper.setRGB(.78*m+.79*d+.968*e,.85*m+.844*d+.67*e,.81*m+.769*d+.462*e);
   paper.lerp(new T.Color(.4,.56,.61),rain).lerp(new T.Color(.018,.039,.089),night);
   v.scene.fog.color.copy(paper);
  }
  v.renderer.toneMappingExposure=solo?1.10:1.06+.065*m-.095*e;
  if(lamp.castShadow)v.renderer.shadowMap.needsUpdate=true;
  v.dirty=true;
 }
}

export function skylight(spot,view){
 const key=spot?lightFor(spot):'noon';
 if(!library.has(key)){
  const material=new T.ShaderMaterial({
   uniforms:{sunlight,map:{value:null},loaded:{value:false},sun:sunlight,season,weather},
   vertexShader:`varying vec3 ray;
    void main(){
     ray=position;
     vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
     gl_Position=p.xyww;
    }`,
   fragmentShader:atmosphere+`varying vec3 ray;
    uniform sampler2D map;
    uniform bool loaded;
    uniform vec3 sun;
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
     // Forward scattering on humid days and a blue-hour moon disk.
     float g=.76;
     float mie=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
     col+=vec3(.027,.021,.016)*mie*(.55+air);
     col=mix(col,mix(vec3(.123,.195,.237),vec3(.512,.625,.66),air)+clouds*.18,weather.x);
     vec3 moon=mix(vec3(.003,.01,.037),vec3(.035,.075,.155),air)
              +vec3(.12,.166,.22)*pow(mu,52.)+smoothstep(.99990,.99995,mu)*vec3(.88,.89,.73);
     col=mix(col,moon,weather.y);
     gl_FragColor=vec4(mistColor(d),1.);
     #include <tonemapping_fragment>
     gl_FragColor.rgb=mix(gl_FragColor.rgb,col,smoothstep(.001,.17,d.y));
     #include <colorspace_fragment>
    }`,
   side:T.BackSide,depthWrite:false,depthTest:false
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
