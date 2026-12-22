// A chapter can request hundreds of GLB images in the same tick. Bound the
// compressed blobs and decoder scratch buffers, without resizing any image.
const waiting = []
let available = 4
export async function decodeEmbedded(bytes, type, options) {
  if (available) available--
  else await new Promise((resolve) => waiting.push(resolve))
  try {
    const blob = new Blob([bytes], { type })
    return await createImageBitmap(blob, { ...options, colorSpaceConversion: 'none' })
  } finally {
    if (waiting.length) waiting.shift()()
    else available++
  }
}

// Only for a retired scene's own assets. A cloned texture can share the
// underlying ImageBitmap with its albedo / roughness / occlusion siblings.
export function releaseTextures(textures) {
  const images = new Set()
  for (const t of textures) {
    t.dispose()
    if (t.image?.close) images.add(t.image)
  }
  for (const image of images) image.close()
  textures.clear()
}
