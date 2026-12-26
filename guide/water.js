import * as T from 'three';
import {season,sunlight,weather} from './sky.js';
// The only receiving surface is the Blender GLB's lake. A mirrored pass is rebuilt when orbit or geometry changes.
export class LakeReflection{
 constructor(v,water,terrace=false){
  this.v=v;this.surface=water;this.original=water.material;
  this.rt=new T.WebGLRenderTarget(576,360,{depthBuffer:true,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:4});
  this.eye=new T.PerspectiveCamera();
  this.projection=new T.Matrix4();
  this.mat=new T.ShaderMaterial({
    defines:terrace?{TERRACE_VIEW:1}:{},
    uniforms:{weather,roamPhase:{value:0},skyTime:season,skyDir:sunlight,
     towers:{value:v.guide.data.towers.map(([x,y])=>new T.Vector2(x,-y))},
     vessel:{value:new T.Vector4(529.576,-1540.185,.594,-.805)},mirror:{value:this.rt.texture},clip:{value:this.projection}},
    side:T.DoubleSide,
    vertexShader:`uniform mat4 clip; varying vec3 point; varying vec4 reflected;
    #ifdef BRIDGE_WAVE
     attribute vec3 key0,key1,key2,key3,key4,key5;
     // Pack the symmetric XZ covariance as (xx, xz, zz).
     vec3 tensor(vec2 g){ return vec3(g.x*g.x,g.x*g.y,g.y*g.y); }
     uniform vec3 c0,c1;
     varying vec2 lakeSlope;
     varying vec3 slopeRateCov;
    #endif
    void main(){vec4 w=modelMatrix*vec4(position,1.0);
     #ifdef BRIDGE_WAVE
      vec3 wave=key0*c0.x+key1*c1.x+key2*c0.y+key3*c1.y+key4*c0.z+key5*c1.z;
      w.y+=.032*(wave.x-key0.x-key2.x-key4.x);
      lakeSlope=.256*wave.yz;
      // The quadrature amplitudes give the mean squared slope change per
      // film frame at a fixed point. Frequencies match the modes in ripples.js.
      // This is a spatial field, independent of phase and playback speed.
      const vec3 omega=vec3(.316243281,.396696839,.498860329);
      vec3 energy=.5*.256*.256*omega*omega;
      slopeRateCov=energy.x*(tensor(key0.yz)+tensor(key1.yz))
                  +energy.y*(tensor(key2.yz)+tensor(key3.yz))
                  +energy.z*(tensor(key4.yz)+tensor(key5.yz));
     #endif
     point=w.xyz;reflected=clip*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:rainGLSL+`uniform float roamPhase; uniform vec3 skyTime,skyDir;
    uniform vec2 towers[3];
    uniform vec4 vessel;
    uniform mat4 clip; uniform mat4 projectionMatrix; uniform sampler2D mirror; varying vec3 point; varying vec4 reflected;
    #ifdef BRIDGE_WAVE
     varying vec2 lakeSlope;
     varying vec3 slopeRateCov;
     uniform float phase;
     // Local wave scattering on the sixteen real fender piles. Physical
     // coordinates use Blender XY. Gradients return to web XZ at the end.
     vec2 bend(vec2 dir,float k,float omega,float offset,float amp,
               vec2 axis,vec2 radial,float r,float ratio){
       float width=length(radial-dir);
       float path=dot(axis,dir)+r-.105*width;
       vec2 tangent=dir-radial*dot(radial,dir);
       return -.5*amp*cos(k*path-omega*phase+offset)*(width*radial+ratio*tangent);
     }
     vec2 post(vec2 p,vec2 axis){
      vec2 d=p-axis;
      float r=length(d);
      if(r>=1.51)return vec2(0.);
      float ratio=.105/max(.105,r);
      vec2 radial=d/max(.0001,r),change=vec2(0.);
      change+=bend(vec2(0.224951054,0.974370065),28.559933214,16.789089150,0.000000000,0.014592000,axis,radial,r,ratio);
      change+=bend(vec2(0.629320391,0.777145961),36.318990215,18.968039532,6.711346910,0.009520000,axis,radial,r,ratio);
      change+=bend(vec2(-0.390731128,0.920504853),44.879895051,21.139318200,-8.943219033,0.011193000,axis,radial,r,ratio);
      float a=clamp((r-.24)/1.27,0.,1.);
      return change*sqrt(ratio)*(1.-a*a*a*(10.+a*(6.*a-15.)));
     }
     vec2 pierSlope(vec2 world,float footprint){
      vec2 p=world*vec2(1.,-1.)-vec2(676.671,1762.7205);
      if(footprint>.58 || dot(p,p)>74.)return vec2(0.);
      vec2 X=vec2(.59758778,.80180349),Y=vec2(-.80180349,.59758778);
      X*=sign(dot(p,X));Y*=sign(dot(p,Y));
      vec2 v=vec2(0.);
      v+=post(p,X*3.180000000+Y*4.656000000);
      v+=post(p,X*3.710000000+Y*4.650000000);
      v+=post(p,X*3.190000000+Y*5.292000000);
      v+=post(p,X*3.707000000+Y*5.295000000);
      return vec2(-1.,1.)*2.600000000*(1.-smoothstep(.067,.58,footprint))*v;
     }

    #endif
    float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      vec4 v=vec4(i.xy,i.xy+1.);
      vec4 n=fract(sin(vec4(dot(v.xy,vec2(13.17,46.89)),dot(v.zy,vec2(13.17,46.89)),dot(v.xw,vec2(13.17,46.89)),dot(v.zw,vec2(13.17,46.89))))*4371.512);
      return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y)*2.-1.;
    }
    // A camera below the surface sees an empty half-space below the
    // mirrored horizon. Back-facing facets there produce stray sky flecks.
    // Let the valid rays approach grazing incidence smoothly instead.

    #ifdef BRIDGE_WAVE
    // Scene-space phase. The wave gradients and the water height use
    // the same clock. Average subpixel wavelengths over a pixel footprint.
    vec2 lakeBand(vec2 p, vec2 axis, float k, float rate, float offset, float amp, float coverage, vec2 sight, inout float energy){
      float width=coverage*k;
      float atten=exp(-.051*width*width);
      // Project the extra mean square angular rate onto the horizontal sightline.
      float speed=dot(sight,axis)*amp*atten*rate*(1./24.);
      energy+=.5*speed*speed;
      return amp * axis * atten * cos(k*dot(p,axis)-rate*phase+offset);
    }
    vec2 northWind(vec2 world, float footprint, vec2 sight, out float energy){
      energy=0.;
      sight.y=-sight.y;
      vec2 p=world*vec2(1.,-1.)-vec2(676.67102051,1762.72045898);
      float rr=dot(p,p);
      if(rr>1936.||footprint>1.25)return vec2(0.);
      vec2 slope=vec2(0.);
      slope+=lakeBand(p,vec2(0.615661475,0.788010754),8.595328738,9.185125551,2.1300000,0.01240000,footprint,sight,energy);
      slope+=lakeBand(p,vec2(0.970295726,0.241921896),11.160187047,10.468185365,-1.7900000,0.01630000,footprint,sight,energy);
      slope+=lakeBand(p,vec2(-0.573576436,0.819152044),14.646119597,11.996156840,3.9300000,0.01390000,footprint,sight,energy);
      slope+=lakeBand(p,vec2(0.156434465,0.987688341),17.309050433,13.045319145,1.5900000,0.01260000,footprint,sight,energy);
      slope+=lakeBand(p,vec2(0.829037573,0.559192903),21.517757901,14.553917189,-3.5500000,0.01140000,footprint,sight,energy);
      slope+=lakeBand(p,vec2(0.999847695,-0.017452406),25.335424626,15.802774142,0.4200000,0.00870000,footprint,sight,energy);

      vec2 wind=p+phase*vec2(-.078,-.361);
      float modulation=.93+.26*noise2(wind*.73)+.08*noise2(wind*1.46+4.9);
      float gain=(1.-smoothstep(256.,1936.,rr))*modulation*0.319000;
      energy*=gain*gain;
      return vec2(1.,-1.)*slope*gain;
    }
    #endif
    vec3 lakeRay(vec2 uv, float horizon, float soft){
      float edge = uv.y-horizon;
      uv.y -= .5 * (edge + sqrt(edge*edge + soft*soft));
      return texture2D(mirror,clamp(uv,vec2(.003),vec2(.997))).rgb;
    }
    void main(){
      vec3 eye=normalize(cameraPosition-point);
      vec2 q=point.xz;
      float dist=distance(cameraPosition,point);
      float fade=1./(1.+.016*dist);
      float N=dot(q,vec2(.33,.94))+roamPhase*.24,T=dot(q,vec2(.94,-.33))-roamPhase*.071;
      #ifdef BRIDGE_WAVE
       N+=phase*.32; T-=phase*.093;
       q+=phase*vec2(-.078,.361);
      #endif
      // Wind speed varies across the reach. Bend the short-wave field
      // in basin coordinates, before screen-space filtering.
      float envelope=noise2(q*.119+vec2(.57,1.8));
      float warp=noise2(q*.92+.32*envelope);
      N+=.67*envelope+.143*warp;
      T+=.51*noise2(q*.36)-.25*envelope;
      float swell=.64*sin(4.6*N+.62*sin(2.3*T)+1.8*warp)+.54*sin(7.8*T+1.65*N+warp);
      float micro=1.-smoothstep(.1,1.,fwidth(N)*15.);
      float chop=.62*sin(18.2*N-6.2*T+3.4*swell)+.54*sin(29.7*N+13.8*T+.9*sin(8.1*T));
      float a=.33*swell+.31*sin(11.7*N+1.7*T+3.2*sin(2.4*T))+.91*chop;
      float b=.63*cos(11.3*N-9.2*T+3.71*sin(4.6*T))+.48*cos(19.6*N+12.5*T+.9*swell);
      float shortWave=noise2(q*vec2(16.8,25.7)+warp*.67+roamPhase*.7);
      float ripple=micro*(sin(52.71*N+23.64*T+3.43*a)+.5*cos(72.5*N-24.6*T+4.6*b));
      #ifdef TERRACE_VIEW
      // Filter frequencies once a pixel spans a significant fraction of a wavelength.
      // Keep long waves in world metres so that the crests stay on the water as the lens turns.
      float footprint=length(fwidth(q));
      float capillary=1.-smoothstep(.014,.083,footprint);
      float middle=1.-.81*smoothstep(.048,.38,footprint);
      float gravity=1.-smoothstep(.32,2.1,footprint);
      float wide=noise2(q*vec2(.17,.21))*.86+sin(.95*N+.37*sin(.71*T))*.34;
      float band=1.-smoothstep(1.3,9.,footprint);
      a=mix(.53*gravity*swell+.42*wide*band,a,middle);
      b=mix((.63*cos(2.1*T+1.19*N)+.33*warp)*gravity+.22*wide*band,b,middle);
      shortWave*=capillary;
      ripple*=capillary;
      // Wind patches modulate the aggregate slope. Keep the reflected shore legible.
      float wind=.64*noise2(vec2(T*.071,N*.128))+.36*sin(.354*N+.085*T);
      float reach=(1.-smoothstep(5.,25.,footprint))*(1.-middle);
      a+=wind*reach*1.07;
      b+=.43*wind*reach;
      warp*=gravity;
      #endif
      // Integrate wavelengths below one pixel into the reflection lobe rather
      // than letting them alias. Distances and wave vectors are in scene metres.
      float pixelSpan=length(fwidth(q));
      vec2 rings=rainSlope(point.xz);
      a+=rings.x*1.8;b+=rings.y*1.8;
      float resolved=1.-smoothstep(.052,.27,pixelSpan);
      float nearBand=1.-smoothstep(.018,.09,pixelSpan);
      float gravityBand=1.-smoothstep(.18,1.1,pixelSpan);
      #ifndef TERRACE_VIEW
       a=mix(.59*swell*gravityBand,a,resolved);
       b=mix(.46*cos(3.4*T+2.1*N)*gravityBand,b,resolved);
       ripple*=nearBand;
       shortWave*=nearBand;
      #endif
      float roughness=fade*(.36+.49*smoothstep(1.,16.,dist)+.15*warp)*(.92+.33*envelope);
      // Signed distance to the waterline, in metres. Tower centres are
      // read from the route model; the mooring follows the hull transform.
      float bank=min(length(point.xz-towers[0]),min(length(point.xz-towers[1]),length(point.xz-towers[2])))-.58;
      vec2 offsetHull=point.xz-vessel.xy;
      vec2 boat=vec2(dot(offsetHull,vessel.zw),dot(offsetHull,vec2(-vessel.w,vessel.z)));
      bank=min(bank,(length(boat/vec2(3.32,.802))-1.)*.802);
      vec2 pier=point.xz-vec2(676.671,-1762.7205);
      vec2 dPier=abs(vec2(dot(pier,vec2(.598,-.802)),dot(pier,vec2(.802,.598))));
      float pile=length(max(abs(dPier-vec2(3.445,4.97))-vec2(.318,.354),vec2(0.)));
      bank=min(bank,pile);
      float contact=exp(-4.3*max(bank,0.))*(1.-smoothstep(.08,.47,pixelSpan));
      roughness*=1.-.51*contact;
      // A facet tilting toward the eye mostly changes the vertical ray.
      // Preserve that anisotropy near grazing incidence. Convert radians to UV.
      vec2 lens=clamp(.5*vec2(projectionMatrix[0][0],projectionMatrix[1][1]),vec2(.42),vec2(1.28));
      // Small angular excursions from the wind field carry long reflections
      // across broad, oblique water. The crest phase remains in lake space.
      float facing=smoothstep(.07,.24,abs(eye.y));
      float gust=gravityBand*(.68*sin(9.6*N+2.3*T+1.35*warp+.42*swell)+.32*sin(17.3*N-6.9*T+.72*warp));
      float crest=.015*a+.0035*shortWave+.0016*ripple;
      #ifdef BRIDGE_WAVE
        crest+=.011*contact*sin(22.*bank-5.*phase+warp*.41);
      #endif
      crest=mix(crest,crest*.74+.019*gust,facing);
      vec2 duv=lens*vec2(.0028*b+.0015*shortWave,crest)*roughness;
      float slope=0.;
      #ifdef BRIDGE_WAVE
       vec2 planar=eye.xz/max(.001,length(eye.xz));
       float windPower;
       vec2 gustSlope=northWind(point.xz,pixelSpan,planar,windPower);
       vec2 surfaceGrade=lakeSlope+gustSlope+pierSlope(point.xz,length(fwidth(point.xz)));
       float along=dot(surfaceGrade,planar),across=dot(surfaceGrade,vec2(planar.y,-planar.x));
       // Reduce the resolved normal as a pixel spans several ripples.
       float waveBand=1.-.68*smoothstep(.095,.65,pixelSpan);
       along*=waveBand;
       across*=waveBand;
       slope=along*(1.-.38*contact);
       vec2 ordinary=lens*vec2(-.14*across,1.32*along);
       // Project two rays into the same reflected camera. The lateral
       // component is attenuated at grazing angles, and follows lens roll.
       vec3 facet=normalize(vec3(-surfaceGrade.x*waveBand,1.,-surfaceGrade.y*waveBand));
       vec4 flatClip=clip*vec4(reflect(-eye,vec3(0.,1.,0.)),0.);
       vec4 bentClip=clip*vec4(reflect(-eye,facet),0.);
       vec2 rayShift=.5*(bentClip.xy/max(.15,bentClip.w)-flatClip.xy/max(.15,flatClip.w));
       vec2 localXZ=point.xz-vec2(676.67102051,-1762.72045898);
       float partial=1.-smoothstep(256.,1936.,dot(localXZ,localXZ));
       // The mirror lacks per-ray receiver depth. Use a conservative
       // finite-path factor to bound the angular response of nearby masonry.
       vec2 angular=mix(ordinary,rayShift*0.55,partial);
       duv+=angular*fade*(.89-.31*contact);
      #endif
      vec2 uv=reflected.xy/max(reflected.w,0.01)*0.5+0.5;
      vec3 axis=viewMatrix[1].xyz;
      float horizon=.5+.5*projectionMatrix[1][1]*(axis.z-axis.x*(2.*uv.x-1.)/projectionMatrix[0][0])/max(axis.y,.02);
      horizon=mix(1.2,horizon,smoothstep(.05,.2,axis.y));
      // Average unresolved angular variance in the moving reflection.
      // The lobe widens in choppier patches and with pixel footprint.
      float windPatch=noise2(q*vec2(.44,.59))*.58+.42*warp;
      // Angular footprint of the reflected ray in the local frustum.
      // duv carries the resolved normal slope in projected coordinates.
      vec2 px=vec2(length(dFdx(eye)),length(dFdy(eye)));
      float ray=max(px.x,px.y);
      vec2 offset=duv / lens;
      vec2 spreadRay=vec2(length(dFdx(offset)),length(dFdy(offset)));
      float scatter=length(spreadRay);
      // A steep facet sweeping the horizon can alternately catch sky
      // and the shaded shore. Keep these rays within the earlier support.
      // Stable, oblique reflections need only their pixel-sized aperture.
      float sweep=abs(offset.y)/max(abs(eye.y),ray);
      float rayWidth=ray*.65+.29*scatter;
      float cap=mix(.005,.015,smoothstep(.022,.34,pixelSpan));
      float variance=mix(clamp(rayWidth,.00045,cap),cap,smoothstep(.075,.36,sweep));
      #ifdef BRIDGE_WAVE
       // Project the local wave energy onto the view direction. Widen only
       // the angular footprint of a moving normal, using this frame's mirror.
       float rate2=dot(slopeRateCov,vec3(planar.x*planar.x,2.*planar.x*planar.y,planar.y*planar.y));
       float rayRate=1.32*fade*waveBand*sqrt(max(rate2+windPower,0.));
       // One frame's projected angular excursion is bounded on steep facets.
       vec2 relative=point.xz-vec2(676.67102051,-1762.72045898);
       float nearBridge=1.-smoothstep(256.,1936.,dot(relative,relative));
       float motionWidth=mix(min(.024,rayRate*.92),min(.029,rayRate*1.08),nearBridge);
       variance=length(vec2(variance,motionWidth));
      #endif
      float farWater=smoothstep(16.,115.,dist);
      variance=length(vec2(variance,.012*farWater*(.8+.3*envelope)));
      vec2 lobe=lens*vec2(.238,1.)*variance*(1.+.23*windPatch);
      duv+=lens*vec2(.003*warp,.008*envelope)*farWater*gravityBand;
      vec2 centerRay=uv+duv*.85;
      float soft=lobe.y*.36;
      vec3 reflectedLight=.3*lakeRay(centerRay,horizon,soft)
        +.23*(lakeRay(centerRay-lobe*.74,horizon,soft)+lakeRay(centerRay+lobe*.74,horizon,soft))
        +.12*(lakeRay(centerRay-lobe*vec2(-1.,1.56),horizon,soft)+lakeRay(centerRay+lobe*vec2(-1.,1.56),horizon,soft));
      vec3 tail=lakeRay(uv+duv*.53+vec2(.002*a,.012*b)*roughness,horizon,soft);
      reflectedLight=mix(reflectedLight,tail,.135);
      // Collapse the reflected mountain silhouette into the long-wave lobe.
      vec3 broad=textureLod(mirror,clamp(uv+.4*duv,vec2(.005),vec2(.995)),3.35).rgb;
      reflectedLight=mix(reflectedLight,broad,.39*farWater);
      #ifdef TERRACE_VIEW
      vec2 spread=vec2(.0005,.0054)*(1.-middle);
      vec2 center=uv+.52*duv;
      reflectedLight=.40*reflectedLight+.20*(texture2D(mirror,center+spread).rgb+texture2D(mirror,center-spread).rgb)
        +.10*(texture2D(mirror,center+2.*spread).rgb+texture2D(mirror,center-2.*spread).rgb);
      #endif
      float up=abs(eye.y);
      // Schlick approximation for the air/water interface (n=1.333).
      // Body scattering follows the master's muted green diffuse return,
      // attenuated under banks and trees by the angularly averaged light.
      vec3 filmNormal=normalize(vec3(-.012*b*roughness,1.,-.008*a*roughness)
          -vec3(eye.x,0.,eye.z)*(crest+.007*gust+.002*shortWave+.75*slope)*fade);
      float incidence=clamp(dot(eye,filmNormal),.0,1.);
      float fresnel=.0204+.9796*pow(1.-incidence,5.);
      float irradiance=dot(reflectedLight,vec3(.213,.715,.072));
      vec3 body=mix(vec3(.0102,.032,.021),vec3(.0231,.054,.032),.5+.46*noise2(q*.032));
      float shade=smoothstep(.006,.25,irradiance);
      body*=vec3(.81,.70,1.04)*mix(1.,1.15,shade);
      // Mirror target is linear SDR. Compensate its missing specular headroom
      // in broad sky patches, keeping shaded shores on the low return branch.
      float sky=smoothstep(.245,.6,irradiance);
      vec3 water=mix(body,reflectedLight,fresnel*mix(.61,.96,sky));
      water+=sky*reflectedLight*(.127-.03*incidence);
      vec3 halo=mat3(vec3(.77,.696,.545),vec3(.52,.712,.79),vec3(.91,.427,.177))*skyTime;
      float sunpath=pow(max(0.,dot(reflect(-eye,filmNormal),skyDir)),72.);
      water+=halo*(sunpath*.38+.012)*(.23+.77*shade)*(1.-weather.x)*(1.-weather.y);
      water+=.018*length(rings);
      halo=mix(mix(halo,vec3(.34,.46,.51),weather.x),vec3(.018,.034,.076),weather.y);
      water=mix(water,water*vec3(.43,.62,.94)+vec3(.015,.008,.001)*shade,weather.y);
      // Near the mirrored horizon, retain a dark bank at its true
      // contact line; the broader sky lobe belongs on the open water.
      float distanceHaze=.15*farWater*mix(.52,1.,shade);
      water=mix(water,halo,distanceHaze);
      water*=1.-.34*contact;
      water+=vec3(.0008,.0016,.0035)*(1.-shade);
      #ifdef ROAM
       float overlook=smoothstep(9.,180.,cameraPosition.y);
       float clouds=0.5+0.5*noise2(point.xz*.002);
       vec3 lake=mix(vec3(.023,.109,.090),vec3(.079,.239,.221),clouds);
       float sunlight=pow(max(0.,dot(reflect(-eye,filmNormal),skyDir)),380.);
       water=mix(water,lake,overlook*incidence*.76);
       water+=vec3(1.,.87,.55)*sunlight*1.6;
       water=mix(water,halo,1.-exp(-dist*.000115));
      #endif
      gl_FragColor=vec4(water,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  water.material=this.mat;this.count=0;
 }
 update(){
  // Reproject the last mirror in world coordinates during slow moving shots.
  // Keep real-time updates on fast turns, light changes and the final frame.
  const {camera,guide,daylight}=this.v, now=performance.now();
  const capture=guide.trip.playing||guide.assets.active?.clock?.running;
  const step=guide.high?82:116;
  if(capture&&this.count&&now-this.last<step&&!daylight.duration&&this.hour===daylight.id&&
     this.pos.distanceToSquared(camera.position)<Math.max(.022,camera.position.y**2*.004)&&
     this.rotation.angleTo(camera.quaternion)<.043&&this.fov===camera.fov&&this.aspect===camera.aspect)return;
  reflectScene(this);
  this.last=now;this.hour=daylight.id;this.fov=camera.fov;this.aspect=camera.aspect;
  this.pos??=new T.Vector3();this.rotation??=new T.Quaternion();
  this.pos.copy(camera.position);this.rotation.copy(camera.quaternion);
 }
 dispose(release=resource=>resource.dispose()){
  this.surface.material=this.original;
  release(this.rt);release(this.mat)
 }
}

export function reflectScene(pass){
  const {scene,camera,renderer}=pass.v;if(camera.position.y<.2)return;
  const c=pass.eye;c.position.copy(camera.position);c.position.y*=-1;
  const dir=camera.getWorldDirection(new T.Vector3());dir.y*=-1;
  const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;c.up.copy(up);
  c.lookAt(dir.add(c.position));c.projectionMatrix.copy(camera.projectionMatrix);c.updateMatrixWorld();
  pass.projection.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
  pass.surface.visible=false;
  try{
   renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),.012)];
   renderer.setRenderTarget(pass.rt);renderer.render(scene,c);pass.count++
  }finally{
   renderer.clippingPlanes=planes;renderer.setRenderTarget(old);pass.surface.visible=true;
  }
 }


// A staggered ring in each rain cell, with a random phase and radial derivative.
export const rainGLSL=`
 uniform vec3 weather;
 vec2 rainSlope(vec2 point){
  vec2 p=point*2.65;
  float resolved=1.-smoothstep(.19,1.1,length(fwidth(p)));
  if(weather.x<.002||resolved==0.)return vec2(0.);
  vec2 uv=fract(p)-.5;
  float phase=fract(dot(fract(floor(p)*vec2(.329,.177)),vec2(17.57,29.13)) + weather.z*1.36);
  float r=length(uv),dr=r-.47*phase;
  return weather.x*resolved*uv/max(.02,r)*sin(dr*85.)*exp(-dr*dr*350.)*(1.-phase);
 }`;
