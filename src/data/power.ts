import { EXAMPLE_SPECS } from './example.ts'

/**
 * How a 48 V supply is usually built at the power a visitor picks on the home page. No React here.
 * Every limit is a typical choice with a reason and a public source, not a rule and not a design.
 * The levels keep their own 3 kW example (`example.ts`); at 3 kW both have to agree, and `npm test` checks it.
 */
export const MAINS = 220
export const VOUT = 48
/** Power factor of a supply with PFC, as in level 6. */
const PF = 0.99
/**
 * 供电营业规则, article 57: a 220 V supply may sit 10 % low. The mains is judged there, as if the supply
 * still gave full power. One that gives less at low voltage, like the levels' example, draws less.
 */
export const LOW_MAINS = MAINS * 0.9

export const LIMITS = {
  /** Flyback up to here, in W. */
  flyback: 150,
  /** Half-bridge LLC up to here, full bridge above. */
  halfBridge: 1000,
  /** One converter up to here, modules in parallel above. */
  oneModule: 4000,
  /** One PFC phase up to here, two interleaved phases above. Per module. */
  onePhase: 1500,
  /** No fan up to here. */
  noFan: 250,
  /** Diodes up to here, in A of output current per module, synchronous rectification above. */
  diodes: 5,
  /** Mains current at `LOW_MAINS`, in A. */
  socket10: 10,
  socket16: 16,
  onePhaseMains: 32,
} as const

/** Full-load efficiency at 220 V: about what public 48 V datasheets give. Straight lines on a log scale between. */
const EFFICIENCY: [watts: number, share: number][] = [
  [100, 0.9],
  [1000, 0.94],
  [3000, 0.95],
  [10000, 0.95],
]

export function efficiencyAt(watts: number) {
  const i = Math.max(1, EFFICIENCY.findIndex(([w]) => w >= watts))
  const [w0, e0] = EFFICIENCY[i - 1]
  const [w1, e1] = EFFICIENCY[i]
  return e0 + ((e1 - e0) * Math.log(watts / w0)) / Math.log(w1 / w0)
}

const run = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step)

/** Every power the slider can stop at, in W. The steps grow with the power. */
export const POWERS = [
  ...run(100, 500, 10),
  ...run(500, 1000, 25),
  ...run(1000, 5000, 100),
  ...run(5000, 10000, 250),
  10000,
]
export const PRESETS = [
  { watts: 100, like: '笔记本充电器' },
  { watts: 500, like: '台式电脑' },
  { watts: 1000, like: '服务器电源' },
  { watts: 3000, like: '基站电源模块' },
  { watts: 6000, like: '通信机柜' },
  { watts: 10000, like: '机房电源柜' },
]
/** The levels' example. Never preselected: the page is about the visitor's own choice. */
export const EXAMPLE_POWER = 3000
/** The example's input range and where its full power starts. Written only in `example.ts`; empty until settled there. */
export const exampleInputRange = () => EXAMPLE_SPECS.find((s) => s.label === '输入电压范围')?.value

/** The nearest power on the slider, or nothing when `value` is not a number. */
export function snapPower(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return POWERS.reduce((best, w) => (Math.abs(w - value) < Math.abs(best - value) ? w : best))
}

export type Mains = 'socket10' | 'socket16' | 'dedicated' | 'three'
export type Topology = 'flyback' | 'half' | 'full'
export type Plan = {
  watts: number
  mains: Mains
  /** At 220 V and full load. Per line with a three-phase supply. */
  inputAmps: number
  outputAmps: number
  heat: number
  /** Equal converters side by side. With three-phase mains there is one on each line. */
  modules: 1 | 2 | 3
  moduleAmps: number
  topology: Topology
  /** Interleaved PFC phases in each module. */
  phases: 1 | 2
  switches: 1 | 2 | 4
  diodes: boolean
  fan: boolean
}

export function planAt(watts: number): Plan {
  const efficiency = efficiencyAt(watts)
  const ampsFrom = (volts: number) => watts / (efficiency * volts * PF)
  const worst = ampsFrom(LOW_MAINS)
  const mains: Mains =
    worst <= LIMITS.socket10 ? 'socket10'
    : worst <= LIMITS.socket16 ? 'socket16'
    : worst <= LIMITS.onePhaseMains ? 'dedicated'
    : 'three'
  const modules = mains === 'three' ? 3 : watts > LIMITS.oneModule ? 2 : 1
  const each = watts / modules
  const topology: Topology = each <= LIMITS.flyback ? 'flyback' : each <= LIMITS.halfBridge ? 'half' : 'full'
  const outputAmps = watts / VOUT
  return {
    watts,
    mains,
    inputAmps: ampsFrom(MAINS) / (mains === 'three' ? 3 : 1),
    outputAmps,
    heat: watts / efficiency - watts,
    modules,
    moduleAmps: outputAmps / modules,
    topology,
    phases: each <= LIMITS.onePhase ? 1 : 2,
    switches: ({ flyback: 1, half: 2, full: 4 } as const)[topology],
    diodes: outputAmps / modules <= LIMITS.diodes,
    fan: watts > LIMITS.noFan,
  }
}

export const powerParts = (watts: number): [value: string, unit: string] =>
  watts < 1000 ? [String(watts), 'W'] : [String(watts / 1000), 'kW']
export const powerText = (watts: number) => powerParts(watts).join(' ')
export const ampsText = (amps: number) => `${amps < 100 ? Number(amps.toFixed(1)) : Math.round(amps)} A`
/** Two figures: the efficiency behind it is a round number too. */
export const heatText = (watts: number) => `${Number(watts.toPrecision(2))} W`

export const TOPOLOGY_NAME: Record<Topology, string> = { flyback: '反激', half: '半桥 LLC', full: '全桥 LLC' }

/** What to say about the mains. Short: the number stands above it. */
export function mainsNote({ mains, inputAmps }: Plan) {
  if (mains === 'socket10') {
    return inputAmps * (MAINS / LOW_MAINS) > 0.8 * LIMITS.socket10
      ? '10 A 插座余量不多。要长时间满载，最好由电工接一路 16 A 插座'
      : '10 A 插座够用，别和其他大电器挤一路'
  }
  if (mains === 'socket16') {
    return inputAmps < LIMITS.socket10
      ? '电压偏低时会超过 10 A，普通墙插不够。由电工接一路 16 A 插座，别用插线板或转换插头凑'
      : '普通墙插只有 10 A，不够。由电工接一路 16 A 插座，别用插线板或转换插头凑'
  }
  if (mains === 'three') return '一根相线太吃力，要由电工接三相专用回路，不能分开插三个插座'
  return inputAmps < LIMITS.socket16
    ? '接近 16 A，电压偏低时要少输出一些。由电工接专用回路'
    : '超过了 16 A 插座，要由电工接专用回路'
}

/** The one sentence under the drawing. `whyOf` has the reason. */
export function gistOf({ topology, modules, phases, mains }: Plan) {
  if (mains === 'three') return '三台一样的模块，各接在一根相线和零线之间，每台还是 220 V，输出并在一起。'
  if (modules === 2) return '两台一样的模块并在一起，各出一半力。'
  if (topology === 'flyback') return '功率小，隔离这一步用一只开关和一个变压器就够，零件最少。'
  if (topology === 'half') return '两只开关轮流推，变压器不用先存能量。'
  if (phases === 1) return '四只开关轮流推，每只的电流只有两只时的一半。'
  return 'PFC 分成两路，错开时间干活，每路只管一半。'
}

/** Why it is built this way. */
export function whyOf({ topology, modules, phases, mains }: Plan) {
  if (mains === 'three') return '电流大到要三根相线来分。三台一样的模块，各接在一根相线和零线之间，每台还是 220 V，输出并在一起。'
  if (modules === 2) return '一台做到这么大，又挤又热。两台一样的模块并在一起，各出一半力。'
  if (topology === 'flyback') return '功率小，隔离这一步用一只开关和一个变压器就够，零件最少。'
  if (topology === 'half') return '反激要先把能量存进变压器，功率一大，变压器就太大。换成两只开关轮流推，不用先存。'
  if (phases === 1) return '用四只开关轮流推。同样的功率，每只流过的电流只有两只开关时的一半。'
  return '输入电流大，PFC 分成两路，错开时间干活，每路只管一半。隔离变换再用四只开关来分担。'
}

export type Choice = {
  name: string
  /** Where this page draws the line. */
  here: string
  /** Where designers really differ. */
  range: string
  why: string
  sources: { name: string; url: string }[]
}

export const CHOICES: Choice[] = [
  {
    name: '反激还是半桥',
    here: `${LIMITS.flyback} W`,
    range: '常见 100~200 W',
    why: '反激的变压器要先存下每一份能量，功率越大，它越大越热。',
    sources: [{ name: 'TI SNVA603', url: 'https://www.ti.com/lit/an/snva603/snva603.pdf' }],
  },
  {
    name: '半桥还是全桥 LLC',
    here: '1 kW',
    range: '常见 500 W~1.5 kW',
    why: '母线电压和功率相同，全桥开关里的电流是半桥的一半，但要多两只管子和驱动。',
    sources: [
      { name: 'TI LLC 讲座', url: 'https://www.ti.com/content/dam/videos/transcripts/en-us/5/6323258819112_en-us.txt' },
    ],
  },
  {
    name: 'PFC 一路还是两路',
    here: `每台 ${LIMITS.onePhase / 1000} kW`,
    range: '常见 1~3 kW。也有 3 kW 只用一路，或 3.3 kW 用三路的',
    why: '每路电流小一点，电感小一点。两路错开，纹波互相抵消一部分。',
    sources: [
      { name: 'onsemi AND8355', url: 'https://www.onsemi.com/download/application-notes/pdf/and8355-d.pdf' },
      { name: 'TI 3 kW 单路', url: 'https://www.ti.com/lit/ug/tidt257a/tidt257a.pdf' },
      { name: 'TI 3.3 kW 三路', url: 'https://www.ti.com/lit/ug/tidud61e/tidud61e.pdf' },
    ],
  },
  {
    name: '一台还是几台并联',
    here: `${LIMITS.oneModule / 1000} kW`,
    range: '常见 3~7 kW',
    why: '48 V 输出时，4 kW 已经超过 80 A。分成小模块，电流和热都好处理，坏了也只换一台。',
    sources: [
      { name: '明纬 3 kW 可并联三台', url: 'https://www.meanwell.com/Upload/PDF/catalog_s.pdf' },
      { name: 'TI 7.4 kW 单台', url: 'https://www.ti.com/lit/ug/tiduf18a/tiduf18a.pdf' },
    ],
  },
  {
    name: '插座还是专用回路',
    here: `${LOW_MAINS} V、满功率时超过 ${LIMITS.socket16} A`,
    range: '看当地规范和线路，由电工定。电源也可以在电压偏低时少输出，把电流压住',
    why: '单相供电允许比 220 V 低 10%，那时电流最大。普通墙插是 10 A，大一号的是 16 A。插线板和转换插头一般也只有 10 A，不能拿来凑。换大插座时，电线和断路器要一起换。',
    sources: [
      { name: '供电营业规则 第五十七条', url: 'https://www.gov.cn/zhengce/202403/content_6940033.htm' },
      { name: 'GB 1002-2024', url: 'https://openstd.samr.gov.cn/bzgk/std/newGbInfo?hcno=F8C9E208891B7BB5AF1B3E64933693C2' },
    ],
  },
  {
    name: '单相还是三相',
    here: `${LOW_MAINS} V、满功率时超过 ${LIMITS.onePhaseMains} A`,
    range: '常见 6~12 kW。也可以不用三台单相模块，做成一台三相 PFC，那时母线更高',
    why: '单相插座标准最大到 32 A。供电规则里，单相设备合计 12 kW 以下可以用 220 V。三台单相模块要接在相线和零线之间。两根相线之间是 380 V，接上去可能当场炸裂。零线断了，也可能有模块分到接近 380 V，所以还要有过压保护。',
    sources: [
      { name: 'ABB 零线断开的后果', url: 'https://library.e.abb.com/public/f76d65081d5d887148257ac9001bdd30/Effect%20of%20neutral%20loss%20in%20LV%20networks.pdf' },
      { name: '供电营业规则 第九条', url: 'https://www.gov.cn/zhengce/202403/content_6940033.htm' },
      { name: 'Infineon 充电机功率分级', url: 'https://www.infineon.com/product-information/ev-charging-levels-explained' },
    ],
  },
  {
    name: '二极管还是同步整流',
    here: `每台 ${LIMITS.diodes} A`,
    range: '常见 5~10 A',
    why: '二极管每安培要丢掉半瓦到一瓦。电流一大，换成 MOSFET 更凉。',
    sources: [{ name: 'Diodes AN69', url: 'https://www.diodes.com/assets/App-Note-Files/an69_v3.pdf' }],
  },
  {
    name: '要不要风扇',
    here: `${LIMITS.noFan} W`,
    range: '常见 200~350 W，看外壳和环境温度',
    why: '热少的时候，靠外壳和空气自然散掉就行。',
    sources: [{ name: '明纬产品目录', url: 'https://www.meanwell.com/Upload/PDF/catalog_s.pdf' }],
  },
]
