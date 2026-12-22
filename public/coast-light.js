import * as T from './vendor/three.module.min.js'
import { villas } from './coast.js'
import { matchOutput } from './optics.js'

// Bake broad contact shadows into a shared ground attribute. Keep the directional
// shadows separate so the sand can still catch light between overlapping leaves.
export function canopyMap(world) {
  const w = 3073,
    h = 1025,
    data = new Uint8Array(w * h).fill(255)
  const dab = (x, z, rx, rz, strength) => {
    for (let j = Math.max(0, Math.floor(z - rz)); j <= Math.min(h - 1, z + rz); j++)
      for (let i = Math.max(0, Math.floor(x - rx)); i <= Math.min(w - 1, x + rx); i++) {
        const u = (i - x) / rx,
          v = (j - z) / rz,
          d = Math.max(0, 1 - u * u - v * v)
        data[j * w + i] = Math.max(38, Math.round(data[j * w + i] * (1 - strength * d * d)))
      }
  }
  for (const a of world.map.palms) {
    dab(a.x, a.z, 1.3 + a.k * 0.6, a.k * 0.54, 0.63)
    dab(a.x - 0.63 * a.k, a.z + 2 * a.k, a.k * 0.83, a.k * 1.65, 0.27)
  }
  for (const a of villas) dab(a.x, a.z - 1, 19, 17, 0.84)
  return (x, z) => data[z * w + Math.max(0, Math.min(w - 1, x))]
}

// The open sky probe is too bright under a roof. Attenuate its indirect light
// by depth from the glazing. Preserve the moving sun patches on the back wall.
export function shelter(root) {
  matchOutput(root)
  const centers = villas.map((a) => new T.Vector3(a.x, a.y, a.z))
  root.traverse((o) => {
    const mat = o.material
    if (!mat?.isMeshStandardMaterial || mat.userData.shelter || o.isInstancedMesh || mat.transparent) return
    mat.userData.shelter = true
    const encode = mat.onBeforeCompile
    mat.customProgramCacheKey = () => 'coast-house-v2'
    mat.onBeforeCompile = (s, r) => {
      encode.call(mat, s, r)
      s.uniforms.centers = { value: centers }
      s.vertexShader =
        'varying vec3 housePos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nhousePos=(modelMatrix*vec4(transformed,1.)).xyz;',
        )
      s.fragmentShader =
        'varying vec3 housePos; uniform vec3 centers[3];\n' +
        s.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
 #include <lights_fragment_end>
 vec3 h=housePos-centers[0];
 for(int k=1;k<3;k++){vec3 c=housePos-centers[k];if(abs(c.x)<abs(h.x))h=c;}
 float inside=(1.-smoothstep(11.65,12.1,abs(h.x)))*(1.-smoothstep(5.72,6.06,abs(h.z)))*(1.-smoothstep(4.04,4.28,h.y));
 float canopy=(1.-smoothstep(11.6,13.4,abs(h.x)))*smoothstep(-8.8,-5.1,h.z)*(1.-smoothstep(5.8,6.4,h.z))*(1.-smoothstep(4.,4.38,h.y));
 float sky=mix(1.,.59,canopy)*mix(1.,mix(.54,.13,smoothstep(-6.,4.6,h.z)),inside);
 float sidewall=min(abs(abs(h.x)-11.73),abs(abs(h.z)-5.87));
 if(h.z<1.23)sidewall=min(sidewall,abs(abs(h.x)-5.));
 float floorD=abs(h.y-.02);
 float toe=1.-exp(-6.*(sidewall+floorD));
 float corner=1.-exp(-3.6*(sidewall+abs(4.08-h.y)));
 float ao=mix(1.,.28+.72*toe*corner,canopy);
 reflectedLight.indirectDiffuse*=sky*ao*mix(vec3(1.),vec3(.89,.95,1.04),inside);
 reflectedLight.indirectSpecular*=mix(.19,1.,sky)*ao;
 reflectedLight.directDiffuse*=mix(1.,.76,inside)*ao;
 `,
        )
    }
  })
}
