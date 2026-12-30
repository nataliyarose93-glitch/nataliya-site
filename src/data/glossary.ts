export type Term = {
  id: string
  name: string
  meaning: string
  /** Basic electricity, listed after the power-supply terms. */
  basic?: boolean
}

export const GLOSSARY: Term[] = [
  { id: 'smps', name: '开关电源', meaning: '让开关管快速通断，再用电感或变压器搬运能量的电源。发热比线性电源小。' },
  { id: 'duty', name: '占空比', meaning: '一个开关周期里，开关管导通的时间占多少。常用字母 D 表示。' },
  { id: 'isolation', name: '隔离', meaning: '输入和输出之间没有直接的导线相连，能量靠变压器传过去。只有绝缘按安全标准设计并测试过，才能防触电。' },
  { id: 'primary', name: '原边与副边', meaning: '变压器接输入的一边叫原边，接输出的一边叫副边。这里的原边直接连着市电，带高压。' },
  { id: 'bus', name: '母线电压', meaning: '电源内部的直流高压，存在大电容上。示例设计里约 400 V，断电后不会马上消失。' },
  { id: 'pfc', name: 'PFC', meaning: '功率因数校正。让输入电流跟着输入电压走，减少电网里没有用处的电流。' },
  { id: 'dead-time', name: '死区', meaning: '桥臂上下两只管子都关断的一小段时间，用来防止两只同时导通。' },
  { id: 'soft-switching', name: '软开关', meaning: '在电压或电流接近零时开关，让开关损耗变小。' },
  { id: 'llc', name: 'LLC', meaning: '用两个电感和一个电容谐振的隔离变换电路，靠改变开关频率来调输出。' },
  { id: 'sync-rect', name: '同步整流', meaning: '用导通电阻很小的 MOSFET 代替二极管来整流，减少大电流下的发热。' },
  { id: 'flyback', name: '反激', meaning: '一种隔离的开关电源。导通时把能量存进变压器，关断时再放给输出。大功率电源里常用它做辅助电源。' },
  { id: 'saturation', name: '磁饱和', meaning: '磁芯能承受的磁密到头了。再加电流，电感量会急剧变小，电流猛增。' },
  { id: 'air-gap', name: '气隙', meaning: '磁芯里特意留的一小段空隙。它让磁芯更难饱和，代价是电感量变小。' },
  { id: 'litz', name: '利兹线', meaning: '由很多根互相绝缘的细线绞成的导线，用来减少高频下的铜损。' },
  { id: 'leakage', name: '漏感', meaning: '变压器里没有耦合到另一边的那部分电感。它的能量可能变成尖峰，在 LLC 里也可以拿来参与谐振。' },
  { id: 'voltage', name: '电压', meaning: '两个点之间推动电流的“劲”。单位伏特（V）。', basic: true },
  { id: 'current', name: '电流', meaning: '每秒流过多少电。单位安培（A），1 A = 1000 mA。', basic: true },
  { id: 'resistance', name: '电阻', meaning: '对电流的阻挡，也指专门起这个作用的零件。单位欧姆（Ω），1 kΩ = 1000 Ω。', basic: true },
  { id: 'loop', name: '回路', meaning: '从电池正极出发，经过各个零件，回到负极的完整一圈。', basic: true },
  { id: 'short', name: '短路', meaning: '电流绕开了零件，几乎不受阻挡地从正极直接回到负极。电流会很大，容易发烫。', basic: true },
  { id: 'led', name: 'LED', meaning: '发光二极管。只能单向通电，使用时要串联电阻来限制电流。', basic: true },
  { id: 'breadboard', name: '面包板', meaning: '不用焊接就能搭电路的插孔板。同一个数字旁的 a–e 五个孔互相连通。', basic: true },
  { id: 'capacitor', name: '电容', meaning: '储存电荷的器件，两端电压不能突变，断电后仍可能带电。单位法拉（F），常用 µF、nF、pF。' },
  { id: 'esr', name: 'ESR', meaning: '等效串联电阻，电容内部的损耗电阻。纹波电流流过它，会产生压降和发热。' },
  { id: 'ripple', name: '纹波', meaning: '叠在直流上的周期性起伏，通常用峰峰值表示。' },
  { id: 'buck', name: 'Buck', meaning: '降压型开关电源。快速开关，再用电感和电容滤平，得到更低的电压。' },
]
