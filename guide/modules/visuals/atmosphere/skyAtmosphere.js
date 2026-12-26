/* Generated from src/visuals/atmosphere/skyAtmosphere.ts by scripts/build_guide.mjs */
import { BackSide, Color, MathUtils, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
export const PRESETS = {
    'spring-mist': {
        id: 0,
        timeOfDay: 7.1,
        windSpeed: 1.6,
        declination: 8,
        haze: 0.82,
        scaleHeight: 83,
        density: 0.00115,
        shafts: 0.13,
        tint: 0xbcd3ca
    },
    'summer-lotus': {
        id: 1,
        timeOfDay: 10.2,
        windSpeed: 2.5,
        declination: 21,
        haze: 0.12,
        scaleHeight: 174,
        density: 0.00034,
        shafts: 0.08,
        tint: 0x98c4cd
    },
    'sunset-leifeng': {
        id: 2,
        timeOfDay: 18.12,
        windSpeed: 2.1,
        declination: 15,
        haze: 0.28,
        scaleHeight: 112,
        density: 0.00048,
        shafts: 0.34,
        tint: 0x93b5b7
    },
    'winter-snow': {
        id: 3,
        timeOfDay: 9.6,
        windSpeed: 3.3,
        declination: -21,
        haze: 0.93,
        scaleHeight: 121,
        density: 0.00092,
        shafts: 0.05,
        tint: 0xc8d9e4
    }
};
const latitude = MathUtils.degToRad(30.245);
function orbit(out, hourAngle, declination) {
    const meridian = Math.cos(declination) * Math.cos(hourAngle);
    const pole = Math.sin(declination);
    return out.set(-Math.cos(declination) * Math.sin(hourAngle), Math.sin(latitude) * pole + Math.cos(latitude) * meridian, Math.sin(latitude) * meridian - Math.cos(latitude) * pole);
}
export function getHeightFogParameters(weather, sunHeight) {
    const p = PRESETS[weather];
    const day = MathUtils.smoothstep(sunHeight, -0.16, 0.1);
    const twilight = (1 - MathUtils.smoothstep(sunHeight, 0, 0.4)) * (1 - p.haze);
    const color = new Color(p.tint).lerp(new Color(0xffb27c), twilight * 0.79);
    color.lerp(new Color(0x1c324e), 1 - day);
    return {
        color,
        density: p.density,
        scaleHeight: p.scaleHeight,
        shafts: p.shafts * day
    };
}
export function createAtmosphere(options = {}) {
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let weather = options.weather ?? 'summer-lotus';
    const uniforms = {
        elapsed: {
            value: 0
        },
        timeOfDay: {
            value: PRESETS[weather].timeOfDay
        },
        weather: {
            value: PRESETS[weather].id
        },
        windSpeed: {
            value: PRESETS[weather].windSpeed
        },
        haze: {
            value: PRESETS[weather].haze
        },
        reducedMotion: {
            value: reduce
        },
        sunDirection: {
            value: new Vector3()
        },
        moonDirection: {
            value: new Vector3()
        },
        mistColor: {
            value: new Color()
        },
        mistDensity: {
            value: 0
        },
        scaleHeight: {
            value: 0
        },
        shafts: {
            value: 0
        }
    };
    function update(seconds, patch) {
        const u = uniforms;
        if (patch) {
            const changed = patch.weather !== undefined && patch.weather !== weather;
            weather = patch.weather ?? weather;
            const p = PRESETS[weather];
            u.weather.value = p.id;
            u.haze.value = p.haze;
            u.reducedMotion.value = patch.reducedMotion ?? u.reducedMotion.value;
            u.windSpeed.value = MathUtils.clamp(patch.windSpeed ?? (changed ? p.windSpeed : u.windSpeed.value), 0, 20);
            if (changed || patch.timeOfDay !== undefined || patch.sunDirection !== undefined || !u.sunDirection.value.lengthSq()) {
                const hour = patch.timeOfDay ?? (changed ? p.timeOfDay : u.timeOfDay.value);
                u.timeOfDay.value = MathUtils.euclideanModulo(hour, 24);
                const angle = (u.timeOfDay.value - 12) * Math.PI / 12;
                const tilt = MathUtils.degToRad(p.declination);
                if (patch.sunDirection?.lengthSq()) u.sunDirection.value.copy(patch.sunDirection).normalize();
                else orbit(u.sunDirection.value, angle, tilt);
                orbit(u.moonDirection.value, angle + Math.PI, -tilt + 0.08);
                const fog = getHeightFogParameters(weather, u.sunDirection.value.y);
                u.mistColor.value.copy(fog.color);
                u.mistDensity.value = fog.density;
                u.scaleHeight.value = fog.scaleHeight;
                u.shafts.value = fog.shafts;
            }
        }
        if (!u.reducedMotion.value) u.elapsed.value = seconds;
    }
    update(0, options);
    return {
        uniforms,
        update
    };
}
export const noiseGLSL = `
float hash21(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y)*q.z);
}
float noise2D(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
             mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
}
`;
export const airGLSL = `
uniform vec3 sunDirection, moonDirection, mistColor;
uniform float timeOfDay, weather, windSpeed, elapsed, haze;
float daylight() { return smoothstep(-.16,.10,sunDirection.y); }
float dusk() { return (1.-smoothstep(.02,.43,sunDirection.y))*daylight()*(1.-haze); }
vec3 sunlightColor() {
  return mix(vec3(1.,.93,.76),vec3(1.,.29,.048),min(1.,dusk()*1.46));
}
vec3 atmosphereRadiance(vec3 d) {
  float h = max(0.,d.y), mu = clamp(dot(d,sunDirection),-1.,1.);
  float rayleigh = .75*(1.+mu*mu);
  float g = mix(.83,.66,haze);
  float mie = (1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
  vec3 beta = vec3(.113,.235,.48);
  vec3 transmittance = exp(-beta/(h+.145));
  vec3 high = (1.-transmittance)*rayleigh*vec3(.57,.81,1.28);
  high = mix(high, vec3(.30,.40,.47),.90*haze);
  high = mix(high,vec3(.072,.084,.236),dusk());
  vec3 horizon = mix(mistColor*1.31,vec3(1.24,.30,.054),dusk()*(.48+.62*max(mu,0.)));
  vec3 daySky = mix(high,horizon,exp(-5.4*h));
  float moon = max(0.,dot(d,moonDirection));
  vec3 night = mix(vec3(.003,.009,.032),vec3(.037,.065,.10),exp(-5.*h));
  night += vec3(.29,.56,.99)*(.11*pow(moon,38.)+.3*pow(moon,380.));
  vec3 sky = mix(night,daySky,daylight());
  sky += sunlightColor()*(.026*mie+.105*pow(max(mu,0.),12.))*(1.-.67*haze)*daylight();
  float sunset=1.-step(.5,abs(weather-2.));
  sky*=mix(vec3(1.),vec3(.94,.54,.32),dusk()*sunset);
  return sky;
}
`;
export function createSkyAtmosphere(atmosphere) {
    const material = new ShaderMaterial({
        name: 'WestLake.Sky',
        uniforms: atmosphere.uniforms,
        side: BackSide,
        depthWrite: false,
        vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position = p.xyww;
      }
    `,
        fragmentShader: `
      ${airGLSL}
      ${noiseGLSL}
      varying vec3 vRay;
      float cirrus(vec2 p) {
        float f=0., a=.54;
        for (int i=0; i<5; i++) {
          f += a*noise2D(p);
          p = mat2(1.78,-.98,.98,1.78)*p+7.6;
          a *= .49;
        }
        return f;
      }
      void main() {
        vec3 d=normalize(vRay);
        float h=max(0.,d.y), mu=max(dot(d,sunDirection),0.);
        vec3 sky=atmosphereRadiance(d);
        // Two sheared cloud strata, drifting at different speeds in world space.
        vec2 p=d.xz/(.14+h)*vec2(1.17,2.31);
        vec2 drift=vec2(.003,.001)*windSpeed*elapsed;
        float veil=cirrus(p*.71-drift*.44);
        float f=cirrus(p+vec2(1.34*veil,.16*veil)-drift);
        float cover=smoothstep(.49-.22*haze,.76-.13*haze,f+.11*veil);
        float glow=smoothstep(.02,.31,h)*dusk();
        sky=mix(sky,vec3(.157,.126,.23),glow*.87);
        cover*=smoothstep(.0,.14,h)*(.72+.24*haze);
        float scatter=pow(mu,5.)*(.38+.62*dusk());
        vec3 cloud=mix(vec3(.48,.59,.68),vec3(1.08,1.13,1.12),veil);
        cloud=mix(cloud,vec3(.087,.04,.12)+vec3(1.64,.45,.098)*pow(veil,2.),min(1.,1.41*dusk()));
        cloud+=sunlightColor()*scatter*(.3+.9*veil);
        cloud=mix(vec3(.034,.05,.073),cloud,daylight());
        float moon=length(d-moonDirection);
        float sun=length(d-sunDirection);
        float aa=max(fwidth(sun),.0001);
        float disc=1.-smoothstep(.010-aa*.65,.010+aa*.65,sun);
        float lunar=1.-smoothstep(.009-fwidth(moon),.009+fwidth(moon)+.0001,moon);
        vec3 light=sunlightColor()*disc*8.*smoothstep(-.015,.02,sunDirection.y);
        light+=vec3(.89,1.05,1.36)*lunar*smoothstep(0.,.08,moonDirection.y);
        sky=mix(sky+light*(1.-.94*haze),cloud,cover);
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
    });
    const mesh = new Mesh(new SphereGeometry(1, 32, 16), material);
    mesh.name = '西湖 · 天光';
    mesh.frustumCulled = false;
    mesh.renderOrder = -100;
    mesh.raycast = ()=>{};
    return {
        mesh,
        dispose () {
            mesh.removeFromParent();
            mesh.geometry.dispose();
            material.dispose();
        }
    };
}
