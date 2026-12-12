import * as T from 'three';
// Procedural clear-sky gradient. Both the viewing and reflection cameras sample
// this sphere by direction. No scenery, imagery or objects are placed on it.
const sphere=new T.SphereGeometry(1,32,18),materials=new Map();
export function skylight(period){
 const mood=period==='lei'?2:period==='su'?1:0;
 if(!materials.has(mood)){
  const material=new T.ShaderMaterial({
   uniforms:{warm:{value:mood*.5}},
   vertexShader:`varying vec3 ray;
    void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;}`,
   fragmentShader:`varying vec3 ray;
    uniform float warm;
    void main(){
      vec3 d=normalize(ray);
      float k=max(.0,d.y);
      vec3 high=vec3(.175,.315,.510);
      vec3 horizon=mix(vec3(.75,.805,.85),vec3(.99,.745,.49),warm);
      float glare=pow(max(0.,dot(d,normalize(vec3(.92,.16,.5)))),8.);
      vec3 col=mix(high,horizon,exp(-4.8*k))+(1.+warm)*glare*vec3(.22,.17,.12);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
   side:T.BackSide,depthWrite:false,depthTest:false
  });
  materials.set(mood,material)
 }
 const obj=new T.Mesh(sphere,materials.get(mood));obj.name='天光';obj.frustumCulled=false;obj.renderOrder=-100;
 return obj
}
