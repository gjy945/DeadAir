import { films } from '../public/films.js'
export function wire(nonce) {
  const { points, turns, ring } = films(nonce)
  return points.findIndex((p) => p.turns === turns && p.ring === ring)
}
export async function aimGlass(page, nonce, wrong = false) {
  const k = (wire(nonce) + Number(wrong)) % 6
  await page.waitForFunction(
    () => document.getElementById('plate')?.getContext('2d').getImageData(400, 450, 1, 1).data[3] === 255,
  )
  const { x, y } = films(nonce).points[k]
  const b = await page.locator('#plate').boundingBox()
  await page.mouse.move(b.x + b.width * x, b.y + b.height * y)
  await page.waitForTimeout(250)
}
