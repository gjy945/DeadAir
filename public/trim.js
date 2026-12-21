// 原站的 NormalGL 与粗糙度是线性数据。金属度由实际零件指定，保留原漆和塑料键帽的颜色。
export const trimAssets = [
  'Metal032',
  'Plastic018B',
  'Carpet015',
  'Carpet016',
  'OfficeCeiling001',
  'Wallpaper6',
  'Wallpaper10',
]
export async function trimMaps(loader, name, tex, shared, repeat) {
  const patterned = name.startsWith('Wallpaper')
  const resolution = name === 'OfficeCeiling001' ? '4K' : '2K'
  const channels = patterned
    ? [
        ['', 'diffuse'],
        ['-n', 'normal'],
        ['-height', 'displacement'],
        ['-spec', 'specular'],
      ]
    : [
        ['', 'Color'],
        ['-n', 'NormalGL'],
        ['-arm', 'Roughness'],
      ]
  if (name.startsWith('Carpet') || name === 'OfficeCeiling001') channels.push(['-height', 'Displacement'])
  await Promise.all(
    channels.map(async ([suffix, channel]) => {
      const key = name + suffix
      if (shared[key]) {
        tex[key] = shared[key]
        return
      }
      const t = await loader.loadAsync('/tex/trim/' + name + '_' + resolution + '-JPG_' + channel + '.jpg')
      t.wrapS = t.wrapT = repeat
      t.anisotropy = 16
      tex[key] = t
    }),
  )
}
