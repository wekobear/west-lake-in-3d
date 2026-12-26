import {
  DoubleSide, HalfFloatType, Matrix4, PerspectiveCamera, Plane, ShaderMaterial,
  UnsignedByteType, Vector3, WebGLRenderTarget,
  type Mesh, type Scene, type Texture, type WebGLRenderer,
} from 'three'
import { airGLSL, noiseGLSL, type Atmosphere } from './skyAtmosphere.js'

export interface WaterOptions {
  /** guide/detail/basin.png (NoColorSpace, default flipY), blue = bank proximity. */
  basin?: Texture
  /** Centre and radius in metres. Use radius 0 to disable this local shelter. */
  lotus?: { x: number; z: number; radius: number }
  /** Optional existing guide LakeReflection.rt.texture and .projection, both borrowed. */
  reflection?: { texture: Texture; projection: Matrix4 }
  /** Width of the optional internal mirror pass in pixels. */
  reflectionWidth?: number
}

const waves = /* glsl */`
  // Horizontal orbit and vertical displacement, with deep-water dispersion.
  // Re-evaluate the derivative per fragment on the irregularly triangulated R47 mesh.
  void wave(vec2 p, vec2 d, float wavelength, float a, float footprint,
            inout vec3 offset, inout vec2 slope) {
    float k=6.2831853/wavelength;
    float phase=dot(p,d)*k-elapsed*sqrt(9.81*k)*(.67+.11*windSpeed);
    float resolved=1.-smoothstep(.18,.65,footprint/wavelength);
    float crest=a*cos(phase);
    offset+=vec3(.52*crest*d.x,a*sin(phase),.52*crest*d.y);
    slope+=resolved*k*crest*d/(1.-.52*k*a*sin(phase));
  }
  vec3 gerstner(vec2 p, float span, out vec2 slope) {
    vec3 offset=vec3(0.);
    slope=vec2(0.);
    wave(p,vec2(.96,.28),  9.8,.021,span,offset,slope);
    wave(p,vec2(.60,-.80), 4.1,.013,span,offset,slope);
    wave(p,vec2(.28,.96), 1.87,.006,span,offset,slope);
    wave(p,vec2(-.80,.60),.72,.003,span,offset,slope);
    return offset;
  }
  uniform vec3 lotus;
  float shelter(vec2 p) {
    return (1.-smoothstep(.22,1.,distance(p,lotus.xy)/max(.01,lotus.z)))*step(.01,lotus.z);
  }
  float energy(vec2 p) {
    return (.14+.86*smoothstep(0.,4.,windSpeed)+.34*min(windSpeed,9.)/9.)*(1.-.68*shelter(p));
  }
`
const vertexShader = /* glsl */`
  uniform float windSpeed, elapsed;
  varying vec3 vLake;
  ${waves}
  void main() {
    vLake=(modelMatrix*vec4(position,1.)).xyz;
    vec2 slope;
    vec3 offset=gerstner(vLake.xz,0.,slope);
    vLake+=offset*energy(vLake.xz);
    gl_Position=projectionMatrix*viewMatrix*vec4(vLake,1.);
  }
`
const fragmentShader = /* glsl */`
  ${airGLSL}
  ${noiseGLSL}
  ${waves}
  uniform sampler2D basin, mirror;
  uniform bool useBasin, useMirror;
  uniform mat4 mirrorProjection;
  varying vec3 vLake;

  // Derivative of cubic value noise. Rotating the octave basis avoids aligned ripples.
  vec2 noiseSlope(vec2 p) {
    vec2 i=floor(p), f=fract(p), w=f*f*(3.-2.*f);
    float a=hash21(i), b=hash21(i+vec2(1,0)), c=hash21(i+vec2(0,1)), d=hash21(i+1.);
    return 6.*f*(1.-f)*vec2(mix(b-a,d-c,w.y),mix(c-a,d-b,w.x));
  }
  vec2 fbmSlope(vec2 p,float span) {
    mat2 basis=mat2(.8,.6,-.6,.8);
    vec2 total=vec2(0.);
    float f=.76, a=.034;
    for (int i=0;i<4;i++) {
      vec2 q=basis*p*f+vec2(.17,-.35)*elapsed*(.55+.12*windSpeed);
      float band=1.-smoothstep(.25,1.35,span*f);
      total+=(noiseSlope(q)*basis)*a*band;
      basis*=mat2(.6,.8,-.8,.6);
      f*=2.09; a*=.71;
    }
    return total;
  }
  vec3 reflection(vec3 ray,vec3 normal,float dist) {
    vec3 sky=atmosphereRadiance(ray);
    vec3 color=mix(mistColor*vec3(.31,.48,.42),sky,smoothstep(-.08,.13,ray.y));
    if (useMirror) {
      vec4 q=mirrorProjection*vec4(vLake,1.);
      vec2 base=.5+.5*q.xy/max(.0001,q.w);
      vec2 edge=min(base,1.-base);
      vec2 tilt=(mat3(viewMatrix)*vec3(normal.x,0.,normal.z)).xz;
      vec2 uv=base+tilt*vec2(.083,.39)*smoothstep(.0,5.,dist);
      float weight=smoothstep(-.012,.0,min(edge.x,edge.y))*step(0.,q.w);
      vec3 image=texture2D(mirror,clamp(uv,.002,.998)).rgb;
      image=mix(image,mistColor,.27*(1.-exp(-dist*.002)));
      color=mix(color,image,weight);
    }
    return color;
  }
  void main() {
    vec2 p=vLake.xz;
    vec3 view=cameraPosition-vLake;
    float dist=max(.001,length(view));
    view/=dist;
    float span=sqrt(length(dFdx(p))*length(dFdy(p)));
    float edge=0.;
    if (useBasin) {
      vec2 uv=.5+p*vec2(1.,-1.)/7680.;
      edge=texture2D(basin,uv).b;
    }
    float garden=shelter(p);
    float rain=1.-step(.5,weather);
    float golden=1.-step(.5,abs(weather-2.));
    float amplitude=energy(p)*(1.-.52*edge);
    vec2 slope;
    gerstner(p,span,slope);
    float wind=elapsed*(.1+.045*windSpeed);
    vec2 rough=fbmSlope(p-vec2(wind,.26*wind),span);
    float patchiness=noise2D(p*.095-.16*wind);
    slope+=rough*(.74+.73*patchiness+rain*.55);
    slope+=noiseSlope(p*.084-.21*wind)*.017*(1.-smoothstep(3.,16.,span));
    vec3 n=normalize(vec3(-slope.x*amplitude,1.,-slope.y*amplitude));
    float incidence=clamp(dot(n,view),0.,1.);
    float fresnel=.02037+.97963*pow(1.-incidence,5.);
    vec3 ray=reflect(-view,n);
    vec3 image=reflection(ray,n,dist);

    // Turquoise shallows and ochre-green submerged leaves under sheltered water.
    float shallow=clamp(.17+.84*edge+.32*garden+.16*patchiness,0.,1.);
    vec3 body=mix(vec3(.006,.063,.072),vec3(.048,.235,.174),shallow);
    body=mix(body,vec3(.064,.155,.069),.43*garden);
    body*=mix(vec3(.10,.16,.28),vec3(1.,1.,.96),daylight());
    body*=.93+.07*cos((timeOfDay-12.)*.261799);
    vec3 water=mix(body,image,fresnel)+image*.066*(1.-fresnel);

    // A narrow reflected core plus a broader anisotropic glitter path at low sun.
    vec3 sun=sunDirection;
    float direct=smoothstep(-.012,.05,sun.y)*(1.-.86*haze);
    float mu=clamp(dot(ray,sun),0.,1.);
    float spread=1.+.055*windSpeed+smoothstep(.25,2.,span);
    float core=pow(mu,1700./spread);
    float scatter=pow(mu,87.);
    float across=ray.x*sun.z-ray.z*sun.x;
    float along=ray.y-sun.y;
    float streak=exp(-across*across*680.-along*along*10.)*smoothstep(.56,.96,mu);
    float glitter=patchiness*.83+dot(rough,vec2(5.,-13.))+dot(slope,vec2(4.,13.));
    float flashes=smoothstep(.48,.94,glitter);
    float tail=golden*dusk()*streak*(.09+5.2*flashes);
    vec3 light=sunlightColor()*direct*(core*3.7+.16*scatter);
    light+=vec3(1.,.35,.029)*tail*direct;
    float moon=clamp(dot(ray,moonDirection),0.,1.);
    light+=vec3(.4,.65,1.)*smoothstep(0.,.09,moonDirection.y)
           *(.09*pow(moon,90.)+.71*pow(moon,1150./spread));
    water+=light*(1.-.62*garden);

    float rim=smoothstep(.87,.995,edge);
    float threads=noise2D(p*1.57+rough*2.+vec2(wind,-wind));
    float foam=rim*smoothstep(.42,.8,threads+.15*sin(elapsed*1.72+edge*49.));
    water=mix(water,mistColor*1.24,.29*foam*(1.-garden)*(1.-smoothstep(.38,2.,span)));
    gl_FragColor=vec4(water,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function createWaterShader(atmosphere: Atmosphere, options: WaterOptions = {}) {
  const lotus = options.lotus ?? { x: -860, z: -920, radius: 195 }
  const projection = options.reflection?.projection ?? new Matrix4()
  const uniforms = {
    ...atmosphere.uniforms,
    lotus: { value: new Vector3(lotus.x, lotus.z, lotus.radius) },
    basin: { value: options.basin ?? null }, useBasin: { value: !!options.basin },
    mirror: { value: options.reflection?.texture ?? null },
    mirrorProjection: { value: projection }, useMirror: { value: !!options.reflection },
  }
  const material = new ShaderMaterial({
    name: 'WestLake.Water', uniforms, vertexShader, fragmentShader, side: DoubleSide,
  })
  let surface: Mesh | undefined
  let original: Mesh['material'] | undefined
  let mirror: WebGLRenderTarget | undefined
  const eye = new PerspectiveCamera()
  const overscan = new Matrix4().makeScale(.91, .89, 1)
  const forward = new Vector3()
  const clip = new Plane(new Vector3(0, 1, 0), .012)
  function detach() {
    if (surface?.material === material && original) surface.material = original
    surface = original = undefined
  }
  function attach(mesh: Mesh) {
    detach()
    surface = mesh
    original = mesh.material
    surface.material = material
  }

  // Explicit pass so a static view can reuse its last mirror between camera/light changes.
  function renderReflection(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    if (options.reflection) throw new Error('Update the supplied reflection in its owning pass.')
    if (!surface) throw new Error('Attach the water mesh before rendering a reflection.')
    camera.updateWorldMatrix(true, false)
    eye.position.setFromMatrixPosition(camera.matrixWorld)
    if (eye.position.y < .02) { uniforms.useMirror.value = false; return }
    eye.position.y *= -1
    camera.getWorldDirection(forward)
    forward.y *= -1
    eye.up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
    eye.up.y *= -1
    eye.lookAt(forward.add(eye.position))
    eye.layers.mask = camera.layers.mask
    eye.near = camera.near
    eye.far = camera.far
    // Overscan keeps the disturbed rays at the lake edges inside the mirror.
    eye.projectionMatrix.multiplyMatrices(overscan, camera.projectionMatrix)
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    eye.updateMatrixWorld()
    projection.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    const width = Math.max(1, Math.round(options.reflectionWidth ?? 640))
    const height = Math.max(1, Math.round(width / Math.max(.5, camera.aspect)))
    mirror ??= new WebGLRenderTarget(width, height, {
      type: renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType,
    })
    mirror.setSize(width, height)
    const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel()
    const { clippingPlanes, autoClear } = renderer
    const visible = surface.visible
    try {
      surface.visible = false
      renderer.clippingPlanes = [...clippingPlanes, clip]
      renderer.autoClear = true
      renderer.setRenderTarget(mirror)
      renderer.render(scene, eye)
      uniforms.mirror.value = mirror.texture
      uniforms.useMirror.value = true
    } finally {
      surface.visible = visible
      renderer.clippingPlanes = clippingPlanes
      renderer.autoClear = autoClear
      renderer.setRenderTarget(target, face, level)
    }
  }
  function dispose() {
    detach()
    mirror?.dispose()
    mirror = undefined
    uniforms.mirror.value = null
    uniforms.basin.value = null
    material.dispose()
  }
  return { material, attach, renderReflection, dispose }
}
