import * as T from 'three';
// Upper hemispheres sampled from the four Blender world nodes after exposure and
// the AgX display transform. The reflection and eye sample the same directions.
// Only the sky is stored; all terrain, vegetation and buildings remain geometry.
const sun={"dawn": [0.9667379, 0.1025959, -0.2342902], "noon": [-0.7248018, 0.6817241, 0.0995725], "late": [-0.9420857, 0.3151379, -0.1147283], "dusk": [-0.9660146, 0.1025959, -0.237255]};
const sphere=new T.SphereGeometry(1,32,18),library=new Map();
const lightFor=spot=>({san:'noon',su:'late',lei:'dusk'}[spot]||'dawn');
export function solarDirection(spot){return sun[lightFor(spot)]}
export function skylight(spot,view){
 const key=lightFor(spot);
 if(!library.has(key)){
  const material=new T.ShaderMaterial({
   uniforms:{map:{value:null},loaded:{value:false},sun:{value:new T.Vector3(...sun[key])}},
   vertexShader:`varying vec3 ray;
    void main(){
     ray=position;
     vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
     gl_Position=p.xyww;
    }`,
   fragmentShader:`varying vec3 ray;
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
