import { importedEnemy } from './cast.js'
import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'

export function ensemble(stage, world, origin, level) {
  const count = 14
  const crew = Array.from({ length: count }, (_, k) => {
    const back = k >= 7
    const side = (k % 7) - 3
    return {
      x: origin + side * 3.35 + (back ? -0.695 : 0.787),
      z: (back ? 9.29 : 13.189) + random(k, 22, 3) * 0.91,
      offset: random(2, k, 78),
      scale: 0.913 + random(k, 68, 1) * 0.205,
      turn: (random(k, 31, 1) - 0.5) * 0.344,
    }
  })
  // 聚光灯里的灰尘只在台口出现。锥体边缘按观察角渐隐。
  const rise = world.env.h - 0.906 - level
  const depth = 5.5 * 2.6 + 0.111 - 13.12
  const mesh = new T.CylinderGeometry(0.09, 2.87, Math.hypot(rise, depth * 2), 42, 1, true)
  const mist = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.FrontSide,
    vertexShader: `varying vec2 q;varying vec3 n,p;void main(){
     q=uv;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 q;varying vec3 n,p;void main(){
     float edge=clamp(dot(normalize(n),-normalize(p)),0.,1.);
     float density=.11*pow(q.y,.68)*pow(edge,.91)*smoothstep(.0,.15,q.y);
     gl_FragColor=vec4(1.,.777,.51,density);}`,
  })
  for (const k of [-2, -1, 0, 1, 2]) {
    const cone = new T.Mesh(mesh, mist)
    cone.position.set(origin + k * 3.4, level + rise / 2, 13.12)
    cone.rotation.x = Math.atan2(2 * depth, rise)
    stage.add(cone)
  }
  // 演员和追兵用同一服装与面具，独立骨架按席位错开谢幕节拍。
  const actors = crew.map(({ x, z, scale, turn }, i) => {
    const actor = importedEnemy(world.map, i)
    actor.root.position.set(x, level, z)
    actor.root.scale.setScalar(scale * 0.91)
    actor.root.rotation.y = turn
    actor.root.userData.externalRole = 'ensemble'
    stage.add(actor.root)
    return actor
  })
  let last = -1
  return (p, time) => {
    const dt = last < 0 ? 1 / 30 : Math.min(0.09, time - last)
    if (dt < 1 / (p.z > 37 ? 15 : 29)) return
    last = time
    for (const [i, actor] of actors.entries()) {
      const { offset, turn, x, z } = crew[i]
      const beat = time + offset * 0.26 + (i % 7) * 0.071
      const bow = 0.5 + 0.5 * Math.cos(Math.max(-Math.PI, Math.min(Math.PI, ((beat % 13.8) - 11.2) * 2.3)))
      actor.update({ x, z, mode: 'walk' }, beat, dt * (0.8 + 0.35 * offset), 0.4 * Math.sin(beat * 1.23))
      actor.root.rotation.y = turn + 0.28 * Math.sin(beat * 0.83) + 0.22 * Math.sin(beat * 2.4)
      actor.root.rotation.x = bow * 0.39
    }
  }
}
