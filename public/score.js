// 外部完整曲目。文件来源与原始校验值见 audio/sources.txt 与 audio/bonus-sources.txt。
export const score = [
  [0, 'Hazy Darkness'],
  [3, 'Factory Ambiance'],
  [37, 'Ancient Caverns'],
  [35, 'Dark Factory'],
  [109, 'A Lurking Evil'],
  [115, 'Echoes of the Past'],
  [2, 'Dark Cavern Ambient'],
  [5, 'Creepy Ambient Loop'],
  [74, 'Horror Loop'],
  [6, 'Abandoned Passages'],
  [1, 'Post Apocalyptic Wastelands'],
  [4, 'Overture'],
  [9, 'Last House on the Left'],
  [54, 'Lost in a Bad Place'],
  [69, 'The Dread'],
  [10, 'Long Note Three'],
  [94, 'Olde Timey'],
]
export const trackName = (idx) =>
  idx === -2 ? 'the-hive' : idx < 0 ? 'long-note-two' : 'level-' + score[idx][0]
