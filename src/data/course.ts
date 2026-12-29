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
  stages: StageId[]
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
  lessons: Lesson[]
}

/** Lesson numbers, previous/next and counts all follow this order. Move an entry to reorder the course. */
export const COURSE: CoursePart[] = [
  {
    id: 'principles',
    name: '原理篇',
    note: '看懂一个降压电源是怎么工作的',
    lessons: [
      {
        id: 'capacitor',
        title: '电容',
        can: '算出一块电源板的输出纹波，并选对电容',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动容量、ESR 和开关频率，看输出纹波怎么变',
          key: '电压不能突变，变多快由电流和容量决定',
          example: '用 RC 时间常数和纹波公式，算 12 V 转 5 V 板子的输出电容',
          do: '用秒表和万用表，量出一条充电曲线',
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
          example: '用 V = L·di/dt，算 15 µH 电感的纹波电流和峰值',
          do: '断开电感的瞬间，看反接的 LED 闪一下',
          exercise: '换一颗电感量减半的电感，峰值电流变成多少',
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
          example: '分别算导通损耗和开关损耗，再和线性降压比一比',
          do: '用 PWM 调 LED 亮度，滤波后量出平均电压',
          exercise: '频率翻倍，总损耗增加多少',
          mistakes: '把常温下的导通电阻，当成发热以后的数值',
        },
      },
      {
        id: 'buck',
        title: 'Buck 原理与仿真',
        can: '由输入和输出算出占空比，并用仿真核对',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动占空比和负载，看开关节点、电感电流和输出电压',
          key: '开关、电感和电容合在一起，把高电压切碎再抹平',
          example: '算 9 V、12 V、15 V 输入时的占空比',
          do: '在浏览器仿真器里调占空比，核对手算',
          exercise: '负载变轻以后，占空比公式什么时候不再成立',
          mistakes: '轻载时仍然直接套用 Vout ÷ Vin',
        },
      },
    ],
  },
  {
    id: 'practice',
    name: '实战篇',
    note: '跟着一块 12 V 转 5 V 的板子，走完工作流程的每个阶段',
    lessons: [
      {
        id: 'spec',
        title: '需求与规格',
        can: '把“想要一个 5 V 电源”写成能验收的数字',
        stages: ['requirements'],
        outline: {
          figure: '改动负载和效率，看输入电流和总损耗怎么变',
          key: '每条指标都要写清数值、条件和测量方法',
          example: '由输出功率和目标效率，算最大输入电流',
          do: '填一页规格表',
          exercise: '找出一份规格里互相矛盾的两条',
          mistakes: '只写标称值，不写范围和条件',
        },
      },
      {
        id: 'circuit-design',
        title: '电路设计',
        can: '定下电感、电容和分压电阻，并核对最坏情况',
        stages: ['circuit-design'],
        outline: {
          figure: '改动两只分压电阻，看输出电压和最坏误差',
          key: '标称值算对只是一半，还要算最坏情况',
          example: '用 110 kΩ 和 15 kΩ 设定输出电压，并核对误差',
          do: '用网站的计算器核对自己的手算',
          exercise: '换一组分压电阻，判断是否还满足规格',
          mistakes: '照抄手册示例，不验算误差',
        },
      },
      {
        id: 'component-selection',
        title: '器件选型',
        can: '从数据手册里找到关键的几行，并留够余量',
        stages: ['component-selection'],
        outline: {
          figure: '拖动工作电压，看陶瓷电容的有效容量怎么变',
          key: '先写需要多少，再看器件能到多少，最后算余量',
          example: '核对电感的饱和电流和芯片限流',
          do: '填一张选型表',
          exercise: '在两颗电感里选一颗，并说明理由',
          mistakes: '只看首页的大字参数',
        },
      },
      {
        id: 'schematic',
        title: '原理图绘制',
        can: '画出别人看得懂、检查能通过的原理图',
        stages: ['schematic'],
        outline: {
          figure: '点开原理图的每个模块，看它负责什么',
          key: '原理图是写给下一个人看的',
          example: '核对使能脚的耐压，决定它怎么接',
          do: '画完整张图，把规则检查清零',
          exercise: '在一张图里找出三处问题',
          mistakes: '规则检查没有报错，就以为电路是对的',
        },
      },
      {
        id: 'pcb-layout',
        title: 'PCB 布局布线',
        can: '先摆对最关键的几个零件，再开始连线',
        stages: ['pcb-layout'],
        outline: {
          figure: '拖动输入电容的位置，看高频回路的面积怎么变',
          key: '让电流变化最快的那个回路尽量小',
          example: '按电流和温升估算走线宽度',
          do: '完成布局，导出生产文件',
          exercise: '两种布局，哪一种更好',
          mistakes: '输入电容离芯片太远',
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
          example: '核对下单参数：层数、板厚、铜厚',
          do: '先拿一块空板练手，再焊正式板',
          exercise: '看照片，判断焊点是否合格',
          mistakes: '芯片方向放反',
        },
      },
      {
        id: 'first-power-up',
        title: '首板上电',
        can: '安全地给第一块板子上电',
        stages: ['bring-up'],
        outline: {
          figure: '按步骤推进，看每一步该测哪里',
          key: '先量电阻，再限流上电，一步一步加负载',
          example: '算出上电时该把限流设成多少',
          do: '从空载逐级加到 1 A',
          exercise: '一上电就限流，先查哪里',
          mistakes: '不设限流，直接接上电源',
        },
      },
      {
        id: 'validation',
        title: '测试验证',
        can: '用测量数据回答规格表里的每一条',
        stages: ['validation'],
        outline: {
          figure: '改动读数误差，看效率结果的误差有多大',
          key: '没有写明条件的数据，不能算结论',
          example: '由四个电压读数算出效率和误差',
          do: '量输出电压、效率和温升',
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

/** The lesson written for the stage comes first, then the principle lessons behind it. */
export function lessonsForStage(id: StageId) {
  const practice = COURSE.find((p) => p.id === 'practice')
  const own = LESSONS.filter((l) => l.stages.includes(id))
  return own.toSorted((a, b) => Number(partOf(b) === practice) - Number(partOf(a) === practice))
}
