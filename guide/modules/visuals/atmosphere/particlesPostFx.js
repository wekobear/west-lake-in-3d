/* Generated from src/visuals/atmosphere/particlesPostFx.ts by scripts/build_guide.mjs */
import { BufferGeometry, DepthTexture, Float32BufferAttribute, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, NoBlending, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector4, WebGLRenderTarget } from 'three';
import { airGLSL, noiseGLSL } from './skyAtmosphere.js';
const particleVertex = `
  attribute vec4 seed;
  uniform float elapsed, weather, windSpeed, overrideKind, viewportHeight;
  uniform vec3 sunDirection;
  varying vec2 coord;
  varying vec4 pigment;
  varying float kind;
  void main() {
    kind=overrideKind<0.?weather:overrideKind;
    if (overrideKind<0. && kind==1. && sunDirection.y<.08) kind=2.;
    bool rain=kind==0., petal=kind==1., insect=kind==2.;
    float t=elapsed, phase=seed.w*100.+t*(.63+seed.x);
    float speed=rain?11.+seed.w*4.:(petal?.52:1.19)*(.75+seed.w*.62);
    vec2 wind=vec2(1.,.26)*windSpeed*(insect?.07:.52);
    float span=insect?62.:48.;
    // Toroidal world-space distribution. Rotation and translation of the
    // viewer do not rotate the field or carry individual flakes with them.
    vec2 xz=seed.xz*span+t*wind;
    if (!rain) xz+=vec2(sin(phase),cos(phase*.79))*(insect?1.23:.47);
    vec2 delta=mod(xz-cameraPosition.xz+span*.5,span)-span*.5;
    float h=mod(seed.y*26.-t*speed-cameraPosition.y+13.,26.)-13.;
    float fade=1.-smoothstep(span*.32,span*.5,length(delta));
    float y=h+cameraPosition.y;
    if (insect) y=.34+seed.y*2.13+sin(phase)*.27;
    else fade*=1.-smoothstep(10.,13.,abs(h));
    vec4 eye=viewMatrix*vec4(cameraPosition.x+delta.x,y,cameraPosition.z+delta.y,1.);
    float dist=-eye.z;
    fade*=smoothstep(.8,3.,dist)*smoothstep(.01,.25,y);
    float pixel=2.*dist/(projectionMatrix[1][1]*viewportHeight);
    vec2 q=position.xy;
    coord=q;
    float size=.017+.019*seed.z;
    if (rain) {
      vec2 velocity=(mat3(viewMatrix)*vec3(wind.x,-speed,wind.y)).xy;
      vec2 dir=normalize(velocity+vec2(.0001));
      q=dir*q.y*.014*length(velocity)+vec2(dir.y,-dir.x)*q.x*max(.004,.77*pixel);
      pigment=vec4(.68,.83,.92,.26);
    } else if (insect) {
      q*=max(.105,3.2*pixel);
      pigment=vec4(2.3,1.65,.32,(.29+.71*pow(.5+.5*sin(phase*2.3),4.)));
    } else if (petal) {
      q*=vec2(1.,.31+.45*abs(sin(phase*1.29)))*max(size*1.35,1.65*pixel);
      q=mat2(cos(phase),-sin(phase),sin(phase),cos(phase))*q;
      pigment=seed.y<.56?vec4(1.18,1.06,.89,.67):vec4(1.18,.48,.49,.85);
    } else {
      q*=max(size*.81,1.28*pixel);
      pigment=vec4(.98,1.15,1.3,.46+.48*seed.w);
    }
    pigment.a*=fade;
    eye.xy+=q;
    gl_Position=projectionMatrix*eye;
  }
`;
export function createWeatherParticles(atmosphere, options = {}) {
    const mobile = options.density ? options.density === 'mobile' : typeof matchMedia !== 'undefined' && matchMedia('(max-width: 960px)').matches;
    const capacity = mobile ? 1536 : 4608;
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([
        -1,
        -1,
        0,
        1,
        -1,
        0,
        1,
        1,
        0,
        -1,
        1,
        0
    ], 3));
    geometry.setIndex([
        0,
        1,
        2,
        0,
        2,
        3
    ]);
    const seeds = new Float32Array(capacity * 4);
    let state = 22436;
    for(let i = 0; i < seeds.length; i++){
        state = Math.imul(1664525, state) + 1013904223 >>> 0;
        seeds[i] = state / 4294967296;
    }
    geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = capacity;
    const kind = {
        auto: -1,
        rain: 0,
        petals: 1,
        fireflies: 2,
        snow: 3
    }[options.kind ?? 'auto'];
    const viewport = new Vector4();
    const viewportHeight = {
        value: 1
    };
    const material = new ShaderMaterial({
        name: 'WestLake.Particles',
        transparent: true,
        depthWrite: false,
        uniforms: {
            ...atmosphere.uniforms,
            overrideKind: {
                value: kind
            },
            viewportHeight
        },
        vertexShader: particleVertex,
        fragmentShader: `
      varying vec2 coord;
      varying vec4 pigment;
      varying float kind;
      void main() {
        float r2=dot(coord,coord);
        float shape=1.-smoothstep(.09,1.,r2);
        if (kind==0.) shape=(1.-abs(coord.x))*(1.-coord.y*coord.y);
        if (kind==1.) shape=1.-smoothstep(.50,.98,r2+.21*coord.x*coord.y+.17*coord.y);
        if (kind==2.) shape=.85*exp(-r2*56.)+.22*exp(-r2*4.);
        gl_FragColor=vec4(pigment.rgb,pigment.a*shape);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
    });
    const mesh = new Mesh(geometry, material);
    mesh.name = '西湖 · 风物';
    mesh.frustumCulled = false;
    mesh.raycast = ()=>{};
    mesh.onBeforeRender = (renderer, _scene, camera)=>{
        viewportHeight.value = Math.max(1, renderer.getCurrentViewport(viewport).w);
        const u = atmosphere.uniforms;
        const active = kind < 0 ? u.weather.value : kind;
        const fraction = active === 0 ? 1 : active === 3 ? .61 : active === 1 ? .16 : .08;
        geometry.instanceCount = u.reducedMotion.value || camera.matrixWorld.elements[13] < 0 ? 0 : Math.floor(capacity * fraction);
    };
    return {
        mesh,
        dispose () {
            mesh.removeFromParent();
            geometry.dispose();
            material.dispose();
        }
    };
}
const scrollFragment = `
  ${airGLSL}
  ${noiseGLSL}
  varying vec2 texCoord;
  varying vec3 sunClip;
  uniform sampler2D picture, sceneDepth;
  uniform mat4 unproject;
  uniform vec2 pixel;
  uniform float mistDensity, scaleHeight, shafts, fogStrength, rayStrength;
  uniform float bloom, paper, vignette, tiltShift, focus;

  vec3 aerialPerspective(vec3 base, vec2 uv) {
    float depth=texture2D(sceneDepth,uv).r;
    vec4 p=unproject*vec4(uv*2.-1.,depth*2.-1.,1.);
    vec3 ray=(p.xyz/max(.000001,p.w))*mat3(viewMatrix);
    float path=max(.001,length(ray));
    float mu=max(0.,dot(ray/path,sunDirection));
    if (depth<1.) {
      // Exact segment average of an exponential height profile. Evaluate
      // from the lower endpoint for stability when looking down from the overview.
      float y0=max(0.,cameraPosition.y), y1=max(0.,cameraPosition.y+ray.y);
      float delta=abs(y1-y0)/scaleHeight;
      float avg=delta<.001?1.-.5*delta:(1.-exp(-delta))/delta;
      float mass=avg*exp(-min(y0,y1)/scaleHeight);
      float tau=path*mistDensity*mass*smoothstep(8.,92.,path);
      // Broken snow on upward-facing terrain and roofs above the lake.
      if (weather>2.5) {
        vec3 normal=cross(dFdx(ray),dFdy(ray));
        float slope=abs(normal.y)/max(.000001,length(normal));
        vec3 p=cameraPosition+ray;
        float snow=smoothstep(.38,.9,slope)*smoothstep(.38,2.2,p.y);
        snow*=.38+.47*noise2D(.14*p.xz);
        base=mix(base,vec3(.75,.85,.93)*(.18+.82*daylight()),snow);
      }
      float opacity=1.-exp(-tau*fogStrength);
      vec3 mist=mix(mistColor*vec3(.64,.87,.90),mistColor*1.16,smoothstep(.06,1.9,tau));
      mist+=sunlightColor()*(.13+.41*dusk())*pow(mu,7.)*daylight();
      base=mix(base,mist,opacity);
    }
    // Depth-occluded radial samples cast shafts from gaps in the actual skyline.
    if (sunClip.z>.05 && mu>.58 && rayStrength*shafts>.0) {
      vec2 light=.5+.5*sunClip.xy/sunClip.z;
      float visible=0.;
      float jitter=hash21(gl_FragCoord.xy);
      for (int i=0;i<12;i++) {
        vec2 q=mix(uv,light,(float(i)+jitter)*.051);
        if (all(greaterThan(q,vec2(0.))) && all(lessThan(q,vec2(1.))))
          visible+=step(1.,texture2D(sceneDepth,q).r);
      }
      float phase=pow(mu,6.)*smoothstep(.58,.81,mu);
      base+=sunlightColor()*phase*shafts*rayStrength*visible/12.*smoothstep(16.,480.,path);
    }
    return base;
  }
  void main() {
    vec2 uv=texCoord;
    vec4 sample0=texture2D(picture,uv);
    float defocus=smoothstep(.09,.49,abs(uv.y-focus))*tiltShift;
    vec3 soft=vec3(0.), halo=vec3(0.);
    if (bloom>0. || defocus>0.) {
      vec2 golden=vec2(1.,0.);
      for (int i=0;i<12;i++) {
        vec2 offset=golden*sqrt((float(i)+.5)/12.)*pixel;
        golden=mat2(-.73737,.67549,-.67549,-.73737)*golden;
        if (defocus>0.) soft+=texture2D(picture,uv+offset*defocus).rgb;
        if (bloom>0.) {
          vec3 glint=texture2D(picture,uv+offset*7.).rgb;
          float intensity=dot(glint,vec3(.2126,.7152,.0722));
          halo+=glint*smoothstep(.66,1.64,intensity);
        }
      }
    }
    vec3 c=mix(sample0.rgb,soft/12.,smoothstep(0.,1.7,defocus))+halo*bloom/12.;
    c=aerialPerspective(c,uv);
    // Mineral blue in shaded ridges, ochre only in the sunlit passages.
    float value=dot(c,vec3(.2126,.7152,.0722));
    float cool=1.-smoothstep(.025,.49,value);
    float ember=1.-step(.5,abs(weather-2.));
    c*=mix(vec3(1.),vec3(.62,.88,1.15),cool*daylight()*(.73+.27*ember));
    c*=mix(vec3(1.),vec3(1.12,.84,.63),smoothstep(.25,.88,value)*dusk()*ember);
    c=pow(max(c,vec3(0.)),vec3(1.+.105*daylight()));
    vec2 px=gl_FragCoord.xy;
    float fibre=(noise2D(px*vec2(.081,.65))-.5)*.55+(hash21(px)-.5);
    c*=1.+paper*fibre;
    c*=mix(vec3(1.),vec3(1.045,1.,.91),paper);
    vec2 edge=(uv-.5)*vec2(1.34,1.6);
    c*=1.-vignette*smoothstep(.12,1.06,dot(edge,edge));
    gl_FragColor=vec4(c,sample0.a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
export function createScrollPostFx(atmosphere, options = {}) {
    const settings = {
        bloom: options.bloom ?? .125,
        paper: options.paper ?? .042,
        vignette: options.vignette ?? .18,
        tiltShift: options.tiltShift ?? 1.4,
        focus: options.focus ?? .51,
        fog: options.fog ?? 1,
        shafts: options.shafts ?? 1
    };
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([
        -1,
        -1,
        0,
        3,
        -1,
        0,
        -1,
        3,
        0
    ], 3));
    const uniforms = {
        ...atmosphere.uniforms,
        picture: {
            value: null
        },
        sceneDepth: {
            value: null
        },
        pixel: {
            value: new Vector2()
        },
        unproject: {
            value: new Matrix4()
        },
        bloom: {
            value: 0
        },
        paper: {
            value: 0
        },
        vignette: {
            value: 0
        },
        tiltShift: {
            value: 0
        },
        focus: {
            value: 0
        },
        fogStrength: {
            value: 0
        },
        rayStrength: {
            value: 0
        }
    };
    const material = new ShaderMaterial({
        name: 'WestLake.Scroll',
        uniforms,
        depthTest: false,
        depthWrite: false,
        blending: NoBlending,
        vertexShader: `
      varying vec2 texCoord;
      varying vec3 sunClip;
      uniform vec3 sunDirection;
      void main() {
        texCoord=position.xy*.5+.5;
        sunClip=(projectionMatrix*vec4(mat3(viewMatrix)*sunDirection,0.)).xyw;
        gl_Position=vec4(position.xy,0.,1.);
      }
    `,
        fragmentShader: scrollFragment
    });
    const screen = new Mesh(geometry, material);
    screen.frustumCulled = false;
    screen.layers.enableAll();
    const viewport = new Vector4();
    let capture;
    function render(renderer, scene, camera) {
        const target = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
        const { autoClear } = renderer;
        const { z: width, w: height } = renderer.getCurrentViewport(viewport);
        if (!width || !height) return;
        capture ??= new WebGLRenderTarget(width, height, {
            type: renderer.extensions.has('EXT_color_buffer_float') ? HalfFloatType : UnsignedByteType,
            samples: renderer.capabilities.isWebGL2 ? options.samples ?? 0 : 0,
            depthTexture: new DepthTexture(width, height, UnsignedIntType)
        });
        capture.setSize(width, height);
        uniforms.picture.value = capture.texture;
        uniforms.sceneDepth.value = capture.depthTexture;
        uniforms.unproject.value.copy(camera.projectionMatrixInverse);
        uniforms.pixel.value.set(1 / width, 1 / height);
        uniforms.bloom.value = settings.bloom;
        uniforms.paper.value = settings.paper;
        uniforms.vignette.value = settings.vignette;
        uniforms.tiltShift.value = settings.tiltShift;
        uniforms.focus.value = settings.focus;
        uniforms.fogStrength.value = settings.fog;
        uniforms.rayStrength.value = settings.shafts;
        try {
            renderer.setRenderTarget(capture);
            renderer.autoClear = true;
            renderer.render(scene, camera);
        } finally{
            renderer.setRenderTarget(target, face, level);
            renderer.autoClear = autoClear;
        }
        renderer.render(screen, camera);
    }
    function dispose() {
        capture?.dispose();
        capture = undefined;
        uniforms.picture.value = null;
        uniforms.sceneDepth.value = null;
        material.dispose();
        geometry.dispose();
    }
    return {
        settings,
        render,
        dispose
    };
}
