import { shoot } from '../scripts/studio.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.env.SHOT_DIR || '.work/stands'
mkdirSync(dir, { recursive: true })
await shoot({ width: 1152, height: 648 }, async (page) => {
  for (const id of [0, 4, 12]) {
    const shots = await page.evaluate(async (id) => {
      await sceneData(id, -1)
      const { supplies } = await import('/supplies.js')
      const { Vector3, Matrix4 } = await import('/vendor/three.module.min.js')
      const lamp = supplies(m)[0]
      p.pitch = -0.61
      p.yaw = face(p, lamp)
      p.bag = []
      const result = []
      for (const taken of [0, 1]) {
        p.taken = taken
        for (let k = 0; k < 5; k++) draw(3 + k * 0.1)
        let hasStand = false
        w.scene.traverseVisible((node) => {
          if (!node.isInstancedMesh) return
          const matrix = new Matrix4(),
            pos = new Vector3()
          for (let j = 0; j < node.count; j++) {
            node.getMatrixAt(j, matrix)
            pos.setFromMatrixPosition(matrix.premultiply(node.matrixWorld))
            if (Math.hypot(pos.x - lamp.x, pos.z - lamp.z) < 0.001 && pos.y < 0.56) {
              hasStand = true
              break
            }
          }
        })
        const torch = w.scene.children.find(
          (c) =>
            c.isGroup &&
            c.children.length &&
            c.position.x === lamp.x &&
            c.position.z === lamp.z &&
            c.children.some((n) => n.isGroup),
        )
        result.push({
          img: expose(0.93),
          hasStand,
          torch: torch?.visible,
          error: w.renderer.getContext().getError(),
        })
      }
      return result
    }, id)
    for (const [n, shot] of shots.entries()) {
      writeFileSync(dir + '/' + id + '-' + n + '.jpg', Buffer.from(shot.img, 'base64'))
      assert.ok(shot.hasStand, '箱体丢失 ' + id)
      assert.equal(shot.torch, n === 0)
      assert.equal(shot.error, 0)
    }
    console.log(id, '拾取前后箱体保留，手电已移走')
  }
})
