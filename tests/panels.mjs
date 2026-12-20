import { task } from '../public/districts.js'
import { startWork, handleWork } from '../public/workbench.js'
import { choose } from './operator.mjs'
import assert from 'node:assert/strict'
export function audit(rounds, log) {
  const counts = {}
  for (let i = 0; i < 10; i++)
    for (let n = 0; n < 3; n++) {
      const z = task(i, n)
      if (!z.family) continue
      let max = 0
      for (let k = 0; k < z.labels.length; k++)
        for (let h = 1; h <= rounds; h++) {
          const a = startWork(z, k, h * 712777, 0)
          let result,
            moves = 0
          for (let j = 0; j < 150 && result !== 'ok'; j++) {
            const key = choose(z, a, j * 0.21)
            if (!key) continue
            assert.notEqual(key, 'reset')
            moves++
            result = handleWork(z, a, key, j * 0.21)
            assert.ok(
              result && !['fault', 'blocked', 'dry', 'rate', 'incomplete'].includes(result),
              JSON.stringify([i, n, k, h, result, key, a]),
            )
          }
          assert.equal(result, 'ok', JSON.stringify([i, n, k, h, a]))
          max = Math.max(max, moves)
          counts[z.family] = (counts[z.family] || 0) + 1
        }
      if (log) console.log(z.type, z.script, max)
    }
  return counts
}
if (process.argv[1]?.endsWith('/panels.mjs')) console.log(audit(+process.argv[2] || 5, true))
