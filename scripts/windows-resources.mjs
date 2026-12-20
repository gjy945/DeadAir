import { readFileSync, writeFileSync, openSync, closeSync, readSync, fstatSync } from 'node:fs'
import { Data, Resource, NtExecutable, NtExecutableResource } from 'resedit'
import assert from 'node:assert/strict'

const icon = Data.IconFile.from(readFileSync(new URL('../desktop/icon.ico', import.meta.url)))
const images = icon.icons.map((item) => item.data)
assert.deepEqual(
  icon.icons.map((item) => item.width || 256),
  [16, 20, 24, 32, 40, 48, 64, 96, 128, 256],
)
assert.ok(
  Buffer.from(images.at(-1).bin).equals(readFileSync(new URL('../desktop/icon.png', import.meta.url))),
  '窗口图标与程序图标不一致',
)
const icons = Resource.IconGroupEntry
export function brand(source, target, version) {
  // 一律从已核验的原始发行包生成，不修改已安装程序，也不沿用运行时的签名。
  const exe = NtExecutable.from(readFileSync(source), { ignoreCert: true })
  const res = NtExecutableResource.from(exe)
  const groups = icons.fromEntries(res.entries)
  assert.ok(groups.length, '找不到 Windows 图标组')
  for (const group of groups) icons.replaceIconsForResource(res.entries, group.id, group.lang, images)
  for (const vi of Resource.VersionInfo.fromEntries(res.entries)) {
    for (const lang of vi.getAllLanguagesForStringValues()) {
      vi.setStringValues(lang, {
        ProductName: 'Dead Air',
        FileDescription: '失频 · Dead Air',
        InternalName: 'DeadAir',
        OriginalFilename: 'DeadAir.exe',
        CompanyName: 'Dead Air',
      })
      vi.setFileVersion(version, lang.lang)
      vi.setProductVersion(version, lang.lang)
    }
    vi.outputToResourceEntries(res.entries)
  }
  res.outputResource(exe)
  writeFileSync(target, Buffer.from(exe.generate()))
}

export function verifyWindowsIcon(file) {
  // NSIS 拼接了整包游戏，按节表仅读取 PE 部分，避免再装入几百 MB 数据。
  const fd = openSync(file, 'r')
  let exe
  try {
    const header = Buffer.alloc(4096)
    readSync(fd, header, 0, header.length, 0)
    const pe = header.readUInt32LE(60),
      count = header.readUInt16LE(pe + 6)
    const table = pe + 24 + header.readUInt16LE(pe + 20)
    let stop = 0
    for (let i = 0; i < count; i++) {
      const start = table + i * 40
      stop = Math.max(stop, header.readUInt32LE(start + 16) + header.readUInt32LE(start + 20))
    }
    assert.ok(stop > 0 && stop <= fstatSync(fd).size)
    const bytes = Buffer.alloc(stop)
    let pos = 0
    while (pos < stop) {
      const n = readSync(fd, bytes, pos, stop - pos, pos)
      assert.ok(n > 0)
      pos += n
    }
    exe = NtExecutable.from(bytes, { ignoreCert: true })
  } finally {
    closeSync(fd)
  }
  const { entries } = NtExecutableResource.from(exe)
  const groups = icons.fromEntries(entries)
  assert.ok(groups.length, '找不到 Windows 图标组')
  for (const group of groups) {
    const actual = group.getIconItemsFromEntries(entries)
    assert.equal(actual.length, images.length, '图标数量不符')
    // NSIS 按资源长度重排，Electron 保留 ICO 顺序。
    const data = (item) => Buffer.from(item.isIcon() ? item.generate() : item.bin)
    for (const expected of images) {
      const bytes = data(expected)
      assert.ok(
        actual.some((item) => data(item).equals(bytes)),
        file + ' 图标内容不匹配',
      )
    }
  }
  console.log(file, '已核对', images.length, '种尺寸的声波图标')
}
