import { shoot } from '../scripts/studio.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('.work/highway', { recursive: true })
await shoot({ width: 1152, height: 648 }, async (page) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.evaluate(async () => {
    await sceneData(14)
    const { startRoad, nextBreak } = await import('/highway.js')
    s.nonce = 147274
    s.road = { ...startRoad(), driver: 1, started: true }
    window.nextBreak = nextBreak
  })
  for (const [name, d] of [
    ['start', 0],
    ['rear', 318],
    ['bridge', 317],
    ['barrier', 100],
    ['mist', 8040],
    ['wash', 8000],
    ['shadow', 14900],
    ['rider', 27899],
    ['exit', 27962],
    ['turn', 27996],
    ['straight', 27996],
    ['join', 27996],
    ['vehicle', 1550],
    ['tunnel', 1100],
    ['foot', 1550],
  ]) {
    const img = await page.evaluate(
      ([name, d]) => {
        Object.assign(s.road, {
          driver: name === 'rider' ? 2 : 1,
          wet: name === 'mist' ? 0.55 : 0,
          entry: -4.75,
          pressure: name === 'rear' ? 0.91 : 0,
          speed: name === 'start' ? 0 : 25,
          distance: d,
          turn: name === 'tunnel' ? 1 : 0,
          tunnel: name === 'tunnel' || name === 'foot' ? d : 0,
          parked: name === 'foot',
          high: name === 'barrier',
        })
        if (name === 'barrier') s.road.distance = nextBreak(s).at - 34
        if (['turn', 'straight', 'join'].includes(name))
          Object.assign(s.road, {
            speed: 0,
            turn: -1,
            tunnel: { turn: 4.6, straight: 15.95, join: 16.05 }[name],
          })
        if (name === 'vehicle') Object.assign(s.road, { parked: true, tunnel: 1550 })
        if (name === 'wash') {
          while (nextBreak(s).kind !== 'wash') s.road.distance += 364
          s.road.distance = nextBreak(s).at - 24
        }
        if (name === 'shadow') {
          while (nextBreak(s).kind !== 'shadow') s.road.distance += 364
          s.road.distance = nextBreak(s).at - 14
        }
        s.open = s.road.parked
        Object.assign(p, {
          x: m.spawn.x,
          z: m.spawn.z - (s.open ? 8 : 0),
          seated: !s.open,
          yaw: name === 'rear' ? 1.76 : name === 'vehicle' ? Math.PI : 0,
          pitch: 0,
        })
        for (let i = 0; i < 4; i++) draw(9 + i / 20)
        if (w.renderer.getContext().getError()) throw Error('WebGL error ' + name)
        if (!w.rt?.texture || w.stream.floors.length !== 2) throw Error('反射未启用')
        return expose(0.94)
      },
      [name, d],
    )
    writeFileSync('.work/highway/' + name + '.jpg', Buffer.from(img, 'base64'))
  }
  if (errors.length) throw Error(errors.join('\n'))
})
