import * as T from 'three';
// The only receiving surface is the Blender GLB's lake. A mirrored pass is rebuilt when orbit or geometry changes.
export class LakeReflection{
 constructor(v,water){
  this.v=v;this.surface=water;this.original=water.material;
  this.rt=new T.WebGLRenderTarget(576,360,{depthBuffer:true});
  this.eye=new T.PerspectiveCamera();
  this.projection=new T.Matrix4();
  this.mat=new T.ShaderMaterial({
    uniforms:{mirror:{value:this.rt.texture},clip:{value:this.projection}},
    side:T.DoubleSide,
    vertexShader:`uniform mat4 clip; varying vec3 point; varying vec4 reflected;
    void main(){vec4 w=modelMatrix*vec4(position,1.0);point=w.xyz;reflected=clip*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform sampler2D mirror; varying vec3 point; varying vec4 reflected;
    float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      vec4 v=vec4(i.xy,i.xy+1.);
      vec4 n=fract(sin(vec4(dot(v.xy,vec2(13.17,46.89)),dot(v.zy,vec2(13.17,46.89)),dot(v.xw,vec2(13.17,46.89)),dot(v.zw,vec2(13.17,46.89))))*4371.512);
      return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y)*2.-1.;
    }
    void main(){
      vec3 eye=normalize(cameraPosition-point);
      vec2 q=point.xz;
      float dist=distance(cameraPosition,point);
      float fade=1./(1.+.016*dist);
      float N=dot(q,vec2(.33,.94)),T=dot(q,vec2(.94,-.33));
      float warp=noise2(q*.92);
      float swell=.64*sin(4.6*N+.62*sin(2.3*T)+1.8*warp)+.54*sin(7.8*T+1.65*N+warp);
      float micro=1.-smoothstep(.1,1.,fwidth(N)*15.);
      float chop=.62*sin(18.2*N-6.2*T+3.4*swell)+.54*sin(29.7*N+13.8*T+.9*sin(8.1*T));
      float a=.33*swell+.31*sin(11.7*N+1.7*T+3.2*sin(2.4*T))+.91*chop;
      float b=.63*cos(11.3*N-9.2*T+3.71*sin(4.6*T))+.48*cos(19.6*N+12.5*T+.9*swell);
      float shortWave=noise2(q*vec2(16.8,25.7)+warp*.67);
      float ripple=micro*(sin(52.71*N+23.64*T+3.43*a)+.5*cos(72.5*N-24.6*T+4.6*b));
      float roughness=fade*(.39+.57*smoothstep(1.,16.,dist)+.20*warp);
      vec2 duv=vec2(.0082*b+.005*shortWave,.021*a+.017*shortWave+.006*ripple)*roughness;
      vec2 uv=reflected.xy/max(reflected.w,0.01)*0.5+0.5;
      vec3 reflectedLight=texture2D(mirror,clamp(uv+duv,vec2(.003),vec2(.997))).rgb;
      vec3 secondary=texture2D(mirror,clamp(uv+duv*.48+vec2(0,ripple*.009),vec2(.003),vec2(.997))).rgb;
      vec3 tail=texture2D(mirror,clamp(uv+vec2(.006*a,.016*b)*roughness,vec2(.003),vec2(.997))).rgb;
      reflectedLight=.53*reflectedLight+.28*secondary+.19*tail;
      float up=abs(eye.y);
      float edge=pow(clamp(1.-up+(.029*a+.012*ripple+.024*shortWave)*fade,0.,1.),3.);
      vec3 base=mix(vec3(.068,.114,.137),vec3(.021,.064,.059),smoothstep(.02,.42,up));
      base*=1.+(.061*a+.044*ripple+.046*shortWave)*fade;
      vec3 water=mix(base,reflectedLight,.17+.58*edge);
      water+=vec3(.18,.21,.22)*pow(max(0.,min(.95,.62+.12*a+.109*ripple+.055*shortWave)),22.)*fade;
      gl_FragColor=vec4(water,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  water.material=this.mat;this.count=0;
 }
 update(){
  const {scene,camera,renderer}=this.v;if(camera.position.y<.2)return;
  const c=this.eye;c.position.copy(camera.position);c.position.y*=-1;
  const dir=camera.getWorldDirection(new T.Vector3());dir.y*=-1;
  const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion);up.y*=-1;c.up.copy(up);
  c.lookAt(dir.add(c.position));c.projectionMatrix.copy(camera.projectionMatrix);c.updateMatrixWorld();
  this.projection.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
  this.surface.visible=false;
  try{
   renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),.012)];
   renderer.setRenderTarget(this.rt);renderer.render(scene,c);this.count++
  }finally{
   renderer.clippingPlanes=planes;renderer.setRenderTarget(old);this.surface.visible=true;
  }
 }
 dispose(){this.surface.material=this.original;this.rt.dispose();this.mat.dispose()}
}
