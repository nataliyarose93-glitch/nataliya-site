import { EXAMPLE_BOARD } from './board'
import { BOARD_TESTS, type MainsLevel } from './safety'
import type { StageId } from './workflow'

export type LessonSectionKey = 'figure' | 'key' | 'example' | 'do' | 'exercise' | 'mistakes'

export const LESSON_SECTION_LABELS: Record<LessonSectionKey, string> = {
  figure: '互动图',
  key: '重点',
  example: '公式算例',
  do: '动手做',
  exercise: '练习',
  mistakes: '常见错误',
}

export const LESSON_SECTION_ORDER = Object.keys(LESSON_SECTION_LABELS) as LessonSectionKey[]

export type LessonVideoSource = {
  src: string
  poster: string
  /** WebVTT, Chinese. */
  captions: string
}

export type Lesson = {
  id: string
  title: string
  /** Completes the sentence 学完你能…… */
  can: string
  /** The stage this lesson belongs to comes first. */
  stages: StageId[]
  /** Bench tests that check what this lesson designs, on the example board. */
  tests?: string[]
  /** Set on every lesson that touches the mains side. */
  mains?: MainsLevel
  video?: LessonVideoSource
  /** One line per section, shown as a plan until the section is written. */
  outline: Record<LessonSectionKey, string>
}

export type CoursePart = {
  id: string
  name: string
  note: string
  /** Optional parts sit outside the numbering and the progress count. */
  optional?: boolean
  /** Background parts are linked to stages, but stage pages do not list them back. */
  background?: boolean
  lessons: Lesson[]
}

/** Old lesson addresses that no longer have a page of their own, and the closest lesson now. */
export const MOVED_LESSONS: Record<string, string> = {
  'circuit-design': 'controller',
  'component-selection': 'mosfet-rcd',
}

/** Lesson numbers, previous/next and counts all follow this order. Move an entry to reorder the course. */
export const COURSE: CoursePart[] = [
  {
    id: 'foundation',
    name: '基础篇',
    note: '不接市电，先弄懂四件事',
    background: true,
    lessons: [
      {
        id: 'how-smps-works',
        title: '开关电源怎么工作',
        can: '说清开关电源和线性电源差在哪里',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动输入电压，比较两种电源的发热',
          key: '线性电源把多余的电压变成热，开关电源快速开关，一份一份地搬运能量',
          example: `同样输出 ${EXAMPLE_BOARD.output}，比较两种电源的损耗`,
          do: '用仿真对比两种电源的输入功率',
          exercise: '什么场合仍然适合用线性电源',
          mistakes: '以为开关电源没有损耗',
        },
      },
      {
        id: 'capacitor',
        title: '电容',
        can: '算出电容上的纹波，并选对电容',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动容量、ESR 和开关频率，看纹波怎么变',
          key: '电压不能突变，变多快由电流和容量决定',
          example: '用 i = C·dv/dt，算电容在一个周期里掉多少电压',
          do: '用电池、秒表和万用表，量出一条充电曲线',
          exercise: '给定纹波上限，反推电容的 ESR',
          mistakes: '按标称容量算陶瓷电容',
        },
      },
      {
        id: 'inductor',
        title: '电感与续流',
        can: '算出电感电流的起伏和峰值，说清续流是怎么回事',
        stages: ['circuit-design', 'component-selection'],
        outline: {
          figure: '拖动电感量和输入电压，看电流三角波怎么变',
          key: '电流不能突变，断开时一定要给它留一条路',
          example: '用 V = L·di/dt，算电感电流的起伏和峰值',
          do: '用电池给电感通电，断开的瞬间看反接的 LED 闪一下',
          exercise: '电感量减半，峰值电流怎么变',
          mistakes: '只看平均电流，忘了核对饱和电流',
        },
      },
      {
        id: 'mosfet-pwm',
        title: 'MOSFET 与 PWM',
        can: '估算开关管的导通损耗和开关损耗',
        stages: ['component-selection'],
        outline: {
          figure: '拖动占空比和频率，看平均电压和两种损耗怎么变',
          key: '要么全开，要么全关，发热才小',
          example: '分别算导通损耗和开关损耗，看谁更大',
          do: '用低压 PWM 调 LED 亮度，滤波后量出平均电压',
          exercise: '频率翻倍，总损耗增加多少',
          mistakes: '把常温下的导通电阻，当成发热以后的数值',
        },
      },
    ],
  },
  {
    id: 'topologies',
    name: '拓扑篇',
    note: '从 Buck 出发，一步步推到反激',
    background: true,
    lessons: [
      {
        id: 'buck',
        title: 'Buck 降压',
        can: '由输入和输出算出占空比，并用仿真核对',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动占空比，看电感电流和输出电压',
          key: '开关、电感和电容合在一起，把高电压切碎再抹平',
          example: '用伏秒平衡推出占空比公式',
          do: '在浏览器仿真器里调占空比，核对手算',
          exercise: '负载变轻以后，占空比公式什么时候不再成立',
          mistakes: '轻载时仍然直接套用 Vout ÷ Vin',
        },
      },
      {
        id: 'buck-boost',
        title: 'Boost 与 Buck-Boost',
        can: '说清能量怎么先存进电感，再放给负载',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动占空比，看两种电路的输出电压',
          key: '先存能，再放能。反激就是从 Buck-Boost 变来的',
          example: '用伏秒平衡推出两种电路的占空比公式',
          do: '在仿真里改占空比，核对手算',
          exercise: '占空比一样时，两种电路的输出差多少',
          mistakes: 'Boost 空载又没有反馈，输出电压会一直升高',
        },
      },
      {
        id: 'flyback',
        title: '反激（一）：工作原理',
        can: '画出一个周期里原边和副边的电流',
        stages: ['circuit-design'],
        mains: 'study',
        outline: {
          figure: '切换开关状态，看能量怎么进变压器、怎么出来',
          key: '反激变压器其实是带两组线圈的电感：先存能，再放能',
          example: '由匝比算反射电压和开关管承受的电压',
          do: '在仿真里看原边和副边的电流怎么交替',
          exercise: '原边匝数相对变多，开关管要承受的电压怎么变',
          mistakes: '把它当成普通变压器，忘了留气隙',
        },
      },
      {
        id: 'flyback-modes',
        title: '反激（二）：DCM 与 CCM',
        can: '判断一个反激电源工作在哪种模式，并说出各自的代价',
        stages: ['circuit-design'],
        mains: 'study',
        outline: {
          figure: '拖动负载，看电流什么时候降到零',
          key: '每个周期电流有没有降到零，会影响峰值电流、损耗和环路',
          example: '算出两种模式分界处的负载',
          do: '在仿真里改负载，找到分界点',
          exercise: '同样的输出功率，哪种模式的峰值电流更大',
          mistakes: '只核对满载，没发现轻载时模式已经变了',
        },
      },
      {
        id: 'isolated-topologies',
        title: '正激、桥式与 LLC 概览',
        can: '说出什么时候该换掉反激',
        stages: ['circuit-design'],
        mains: 'study',
        outline: {
          figure: '切换拓扑，比较能量在什么时候传到副边',
          key: '功率变大以后，反激的峰值电流和变压器会先吃不消',
          example: '比较几种拓扑里开关管承受的电压',
          do: '只看仿真波形，不搭电路',
          exercise: '给三种需求各选一个拓扑',
          mistakes: '只按功率大小选，不看输入电压范围',
        },
      },
    ],
  },
  {
    id: 'design',
    name: '设计篇',
    note: `按反激电源的设计顺序，算完整块 ${EXAMPLE_BOARD.name}`,
    lessons: [
      {
        id: 'spec',
        title: '规格书',
        can: `把“想要一个 ${EXAMPLE_BOARD.outputVolts} 电源”写成能验收的数字`,
        stages: ['requirements'],
        outline: {
          figure: '改动效率，看输入功率和总损耗怎么变',
          key: '每条指标都写清数值、条件和测法，绝缘等级也在这里定',
          example: '由输出功率和目标效率，算输入功率和总损耗',
          do: '填一页规格表，没定的先写待定',
          exercise: '找出一份规格里互相矛盾的两条',
          mistakes: '只写标称值，不写范围和条件',
        },
      },
      {
        id: 'controller',
        title: '控制芯片选择',
        can: '比较几颗反激控制芯片，并说明选择的理由',
        stages: ['circuit-design', 'component-selection'],
        mains: 'study',
        outline: {
          figure: '切换控制方式，看开关频率和电流怎么变',
          key: '先定工作模式和反馈方式，再选芯片。开关管放在芯片里还是外面，也在这里定',
          example: '核对启动电流和辅助绕组供电',
          do: '填一张三颗芯片的对比表',
          exercise: '从手册里找出最大占空比和限流阈值',
          mistakes: '只看手册的推荐功率，不看它对应的散热条件',
        },
      },
      {
        id: 'input-rectifier',
        title: '输入整流与母线电容',
        can: '算出母线电压的最低点，并选好母线电容',
        stages: ['circuit-design', 'component-selection'],
        mains: 'study',
        outline: {
          figure: '拖动电容量，看母线电压的最低点',
          key: '后面的设计，都按母线电压的最低点和最高点来算',
          example: `算 ${EXAMPLE_BOARD.input}整流后的峰值电压`,
          do: '在仿真里看整流波形和上电瞬间的电流',
          exercise: '电容减半，母线电压的最低点会怎样',
          mistakes: '把交流有效值，当成整流后的直流电压',
        },
      },
      {
        id: 'flyback-transformer',
        title: '反激变压器设计',
        can: '定下匝比、电感量、匝数和气隙，并核对饱和',
        stages: ['circuit-design', 'component-selection'],
        tests: ['current-ripple'],
        mains: 'study',
        outline: {
          figure: '拖动匝比，看占空比和开关管电压怎么变',
          key: '匝比影响电压应力，电感量影响峰值电流，气隙用来存能和防止饱和',
          example: '由峰值电流和匝数，核对最大磁密',
          do: '绕一只练习用的变压器，只用电桥量电感和漏感，不接电源',
          exercise: '磁密超标时，可以改哪几个量',
          mistakes: '绕完才发现绝缘层和爬电距离没留够',
        },
      },
      {
        id: 'mosfet-rcd',
        title: 'MOSFET 与 RCD 吸收',
        can: '选出耐压和损耗都合适的开关管，并压住关断尖峰',
        stages: ['component-selection', 'circuit-design'],
        tests: ['switching-spike'],
        mains: 'study',
        outline: {
          figure: '拖动漏感和吸收电容，看关断尖峰',
          key: '漏感里的能量传不到副边，关断时会变成尖峰，由 RCD 吸收',
          example: '把最高母线电压、反射电压和尖峰加起来，核对耐压',
          do: '在仿真里改 RCD 参数，看尖峰和损耗',
          exercise: '尖峰降下来以后，能量去了哪里',
          mistakes: '只按母线电压选耐压，忘了反射电压和尖峰',
        },
      },
      {
        id: 'output-rectifier',
        title: '输出整流与输出电容',
        can: '选好副边二极管和输出电容，并估算纹波',
        stages: ['component-selection', 'circuit-design'],
        tests: ['voltage-ripple'],
        outline: {
          figure: '拖动电容量和 ESR，看输出纹波',
          key: '副边电流是一段一段的，其余时间全靠输出电容供电',
          example: '算二极管的反向电压和电容的纹波电流',
          do: '从两份电容手册里，找出纹波电流额定值',
          exercise: '为什么反激的输出电容比 Buck 更吃力',
          mistakes: '只看容量，不看纹波电流额定值',
        },
      },
      {
        id: 'feedback-loop',
        title: '光耦与 TL431 反馈和环路补偿',
        can: '说清输出电压的误差怎么送回原边，并让环路稳定',
        stages: ['circuit-design'],
        tests: ['dynamic-response'],
        mains: 'study',
        outline: {
          figure: '拖动补偿参数，看穿越频率和相位裕量',
          key: 'TL431 负责比较输出电压，光耦把误差送过绝缘边界',
          example: '算分压电阻和光耦的工作电流',
          do: '在仿真里做一次负载突变，看输出怎么恢复',
          exercise: '光耦的传输比变低，环路会怎样',
          mistakes: '没有按光耦传输比的最小值和最大值各算一遍',
        },
      },
      {
        id: 'protection',
        title: '保护电路',
        can: '列出每种故障会发生什么，以及由谁来切断',
        stages: ['circuit-design', 'schematic'],
        tests: ['ocp'],
        mains: 'study',
        outline: {
          figure: '切换故障，看保护在哪一刻动作',
          key: '保护点要高于正常峰值，又要低于器件和变压器的极限',
          example: '由采样电阻算峰值限流点',
          do: '填一张故障和保护的对照表',
          exercise: '光耦坏了，输出会怎样',
          mistakes: '只防输出短路，忘了反馈也会断开',
        },
      },
      {
        id: 'schematic',
        title: '原理图绘制',
        can: '画出别人看得懂、检查能通过的原理图',
        stages: ['schematic'],
        mains: 'study',
        outline: {
          figure: '点开原理图的每个模块，看它负责什么',
          key: '原边和副边要一眼分清，滤波器的位置也要先留好',
          example: '在图上标出每一颗跨越绝缘边界的器件',
          do: '画完整张图，把规则检查清零',
          exercise: '在一张图里找出三处问题',
          mistakes: '规则检查没有报错，就以为电路是对的',
        },
      },
    ],
  },
  {
    id: 'layout',
    name: '版图与可靠性篇',
    note: '先定隔离距离和散热，再画板',
    lessons: [
      {
        id: 'safety-spacing',
        title: '安规与隔离距离',
        can: '找出绝缘边界，并查出两侧要留多远',
        stages: ['pcb-layout', 'requirements'],
        tests: ['hipot'],
        mains: 'study',
        outline: {
          figure: '在板上移动两个点，看电气间隙和爬电距离怎么量',
          key: '电气间隙走空气，爬电距离沿表面，两个都要够',
          example: '按工作电压、污染等级和材料，从标准表格里查爬电距离',
          do: '在打印出来的版图上，标出原边、副边和绝缘边界',
          exercise: '开一条槽以后，哪个距离变长了',
          mistakes: '变压器和光耦够远，板上的走线却靠得太近',
        },
      },
      {
        id: 'thermal',
        title: '损耗与散热',
        can: '算清损耗，并估算最热的器件有多烫',
        stages: ['component-selection', 'pcb-layout'],
        tests: ['efficiency', 'thermal-rise'],
        mains: 'study',
        outline: {
          figure: '拖动损耗和热阻，看结温怎么变',
          key: '先算清热从哪里来，再决定铜皮和散热片要多大',
          example: '由损耗和热阻算结温',
          do: '把每颗器件的损耗填进一张表',
          exercise: '环境温度升高后，还剩多少余量',
          mistakes: '用常温参数算发热以后的损耗',
        },
      },
      {
        id: 'pcb-layout',
        title: 'PCB 布局布线',
        can: '先圈出绝缘边界和高频回路，再摆零件',
        stages: ['pcb-layout'],
        mains: 'study',
        outline: {
          figure: '拖动母线电容的位置，看高频回路的面积怎么变',
          key: '高频回路要小，绝缘边界两侧要干净',
          example: '按电流和温升估算走线宽度',
          do: '完成布局，导出生产文件',
          exercise: '两种布局，哪一种更好',
          mistakes: '为了走线方便，让铜皮伸进隔离带',
        },
      },
      {
        id: 'emi',
        title: 'EMI',
        can: '说出噪声从哪里来，以及滤波器的每个零件管什么',
        stages: ['pcb-layout', 'validation'],
        mains: 'study',
        outline: {
          figure: '切换差模和共模，看噪声电流走哪条路',
          key: '差模在两根输入线之间流，共模经过寄生电容流向大地',
          example: '估算开关节点经寄生电容漏出的电流',
          do: '在版图上画出噪声电流的路径',
          exercise: 'Y 电容加大，哪些指标变好，哪些变差',
          mistakes: '测试不过才发现没给滤波器留位置',
        },
      },
    ],
  },
  {
    id: 'verification',
    name: '验证篇',
    note: '先学安全，再让板子通电',
    lessons: [
      {
        id: 'mains-safety',
        title: '市电安全',
        can: '说出给这块板子通电之前，必须做到的每一件事',
        stages: ['bring-up'],
        mains: 'study',
        outline: {
          figure: '切换接法，看示波器的地夹什么时候会造成短路',
          key: '用隔离变压器供电，首次上电要限流，不要一个人做',
          example: '算母线电容要放电多久，再用万用表确认',
          do: '断电练习：给低压电容放电，再用万用表确认',
          exercise: '哪些地方必须用高压差分探头来量',
          mistakes: '把接地的示波器地夹，夹到原边',
        },
      },
      {
        id: 'soldering',
        title: '打样与焊接',
        can: '下单打样，并焊好一块板',
        stages: ['bring-up'],
        outline: {
          figure: '点选零件，看焊接顺序',
          key: '先焊小的、矮的，再焊大的、高的',
          example: '核对下单参数：板厚、铜厚和开槽',
          do: '先拿一块空板练手，再焊正式板。这一课不通电',
          exercise: '看照片，判断焊点是否合格',
          mistakes: '整流桥、电解电容或光耦装反',
        },
      },
      {
        id: 'first-power-up',
        title: '首次上电',
        can: '说出首次上电的顺序，以及出现什么情况要马上停',
        stages: ['bring-up'],
        mains: 'on-site',
        outline: {
          figure: '按步骤推进，看每一步该测哪里',
          key: '先断电检查，再限流上电，一步一步加负载',
          example: '算出上电时该怎样限流',
          do: '通电步骤要先通过独立安全复核，再写出来',
          exercise: '一上电就限流，先查哪里',
          mistakes: '断电以后没有放电，就伸手去摸',
        },
      },
      {
        id: 'validation',
        title: '测试验证',
        can: '用测量数据回答规格书里的每一条',
        stages: ['validation'],
        tests: BOARD_TESTS,
        mains: 'on-site',
        outline: {
          figure: '改动读数误差，看效率结果的误差有多大',
          key: '没有写明条件的数据，不能算结论',
          example: '由输入和输出功率，算出效率和误差',
          do: '接线和步骤要先通过独立安全复核，再写出来',
          exercise: '判断一组数据是否满足规格',
          mistakes: '示波器地线太长，把噪声当成纹波',
        },
      },
      {
        id: 'review',
        title: '评审与量产导入',
        can: '判断板子算不算做完，并写出下一版要改什么',
        stages: ['production'],
        outline: {
          figure: '逐条对照规格，看哪些还没有证据',
          key: '每一条规格都要有对应的实测结论',
          example: '用一组实测数据估算过程能力',
          do: '写出下一版要改的三件事',
          exercise: '哪些问题必须改完才能量产',
          mistakes: '样板能用，就当成可以量产',
        },
      },
    ],
  },
  {
    id: 'basics',
    name: '零基础补课',
    background: true,
    note: '选学。欧姆定律还不熟，就从这里开始',
    optional: true,
    lessons: [
      {
        id: 'first-led',
        title: '点亮你的第一颗 LED',
        can: '说清电压、电流和电阻，并会用面包板',
        stages: [],
        outline: {
          figure: '换不同的电阻，看电流和亮度怎么变',
          key: '',
          example: '',
          do: '',
          exercise: '',
          mistakes: '',
        },
      },
    ],
  },
]

export const LESSONS = COURSE.flatMap((part) => part.lessons)
export const MAIN_LESSONS = COURSE.filter((p) => !p.optional).flatMap((p) => p.lessons)
export const OPTIONAL_LESSONS = COURSE.filter((p) => p.optional).flatMap((p) => p.lessons)
export const LESSON_BY_ID = new Map(LESSONS.map((l) => [l.id, l]))

export const partOf = (lesson: Lesson) => COURSE.find((p) => p.lessons.includes(lesson))!

export function lessonCode(lesson: Lesson) {
  const at = MAIN_LESSONS.indexOf(lesson)
  return at < 0 ? '选学' : `第 ${at + 1} 课`
}

/** Optional lessons lead into the main line instead of into each other's part. */
export function neighbours(lesson: Lesson): { prev?: Lesson; next?: Lesson } {
  const list = MAIN_LESSONS.includes(lesson) ? MAIN_LESSONS : [...OPTIONAL_LESSONS, MAIN_LESSONS[0]]
  const at = list.indexOf(lesson)
  return { prev: list[at - 1], next: list[at + 1] }
}

/** The lessons that do this stage's work on the example board. */
export const lessonsForStage = (id: StageId) =>
  COURSE.filter((p) => !p.background)
    .flatMap((p) => p.lessons)
    .filter((l) => l.stages[0] === id)

export const lessonsForTest = (testId: string) => LESSONS.filter((l) => l.tests?.includes(testId))
