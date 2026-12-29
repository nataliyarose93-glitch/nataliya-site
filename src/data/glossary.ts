export type Term = { id: string; name: string; meaning: string }

export const GLOSSARY: Term[] = [
  { id: 'voltage', name: '电压', meaning: '两个点之间推动电流的“劲”。单位伏特（V）。' },
  { id: 'current', name: '电流', meaning: '每秒流过多少电。单位安培（A），1 A = 1000 mA。' },
  { id: 'resistance', name: '电阻', meaning: '对电流的阻挡，也指专门起这个作用的零件。单位欧姆（Ω），1 kΩ = 1000 Ω。' },
  { id: 'loop', name: '回路', meaning: '从电池正极出发，经过各个零件，回到负极的完整一圈。' },
  { id: 'short', name: '短路', meaning: '电流绕开了零件，几乎不受阻挡地从正极直接回到负极。电流会很大，容易发烫。' },
  { id: 'led', name: 'LED', meaning: '发光二极管。只能单向通电，使用时要串联电阻来限制电流。' },
  { id: 'breadboard', name: '面包板', meaning: '不用焊接就能搭电路的插孔板。同一个数字旁的 a–e 五个孔互相连通。' },
  { id: 'capacitor', name: '电容', meaning: '储存电荷的器件，两端电压不能突变。单位法拉（F），常用 µF、nF、pF。' },
  { id: 'esr', name: 'ESR', meaning: '等效串联电阻，电容内部的损耗电阻。纹波电流流过它，会产生压降和发热。' },
  { id: 'ripple', name: '纹波', meaning: '叠在直流上的周期性起伏，通常用峰峰值表示。' },
  { id: 'buck', name: 'Buck', meaning: '降压型开关电源。快速开关，再用电感和电容滤平，得到更低的电压。' },
]
