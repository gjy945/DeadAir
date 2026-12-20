import { pressure, masses } from '../public/sluice.js'
import assert from 'node:assert/strict'
export function weights(nonce) {
  const pairs = []
  for (const [i, a] of masses.entries())
    for (const [j, b] of masses.entries()) if (i !== j && a + 2 * b === pressure(nonce)) pairs.push([i, j])
  assert.equal(pairs.length, 1)
  return pairs[0]
}
