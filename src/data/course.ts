import { EXAMPLE } from './example'
import type { HazardLevel } from './safety'
import type { Tone } from './tone'
import type { StageId } from './workflow'

export type LessonSectionKey = 'figure' | 'key' | 'example' | 'do' | 'exercise' | 'mistakes'

export const LESSON_SECTION_LABELS: Record<LessonSectionKey, string> = {
  figure: '互动图',
  key: '重点',
  example: '公式算例',
  do: '仿真与计算',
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
  /** Bench tests that check what this lesson covers. */
  tests?: string[]
  /** Lessons whose results this one builds on or must meet. */
  needs?: string[]
  /** Set on every lesson about the primary side, the bus or bench tests. */
  hazard?: HazardLevel
  /** Main lessons need no hardware. Only a lesson that does names its `do` section 动手做. */
  handsOn?: boolean
  video?: LessonVideoSource
  /** One line per section, shown as a plan until the section is written. */
  outline: Record<LessonSectionKey, string>
}

export type CoursePart = {
  id: string
  name: string
  note: string
  tone: Tone
  /** Optional parts sit outside the numbering and the progress count. */
  optional?: boolean
  /** Background parts are linked to stages, but stage pages do not list them back. */
  background?: boolean
  lessons: Lesson[]
}

/** Old lesson addresses that no longer have a page of their own, and the closest lesson now. */
export const MOVED_LESSONS: Record<string, string> = {
  'circuit-design': 'power-stage',
  controller: 'power-stage',
  'component-selection': 'power-devices',
  'mosfet-rcd': 'power-devices',
  'buck-boost': 'buck',
  'flyback-modes': 'flyback',
  'isolated-topologies': 'bridge',
  'input-rectifier': 'bus-output-caps',
  'output-rectifier': 'bus-output-caps',
  magnetics: 'magnetics-basics',
  'flyback-transformer': 'transformer-design',
  'feedback-loop': 'control-loop',
  soldering: 'bring-up',
  'first-power-up': 'bring-up',
}

/** Lesson numbers, previous/next and counts all follow this order. Move an entry to reorder the course. */
export const COURSE: CoursePart[] = [
  {
    id: 'foundation',
    name: '基础篇',
    note: '先弄懂四件事，全程不接市电',
    tone: 'blue',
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
          example: `同样输出 ${EXAMPLE.power}，效率差一个百分点，发热差多少`,
          do: '用仿真对比两种电源的发热',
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
          do: '在仿真里改 ESR，看纹波的形状怎么变',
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
          do: '在仿真里断开电感，看没有续流时电压冲到多高',
          exercise: '电感量减半，峰值电流怎么变',
          mistakes: '只看平均电流，忘了核对饱和电流',
        },
      },
      {
        id: 'mosfet-pwm',
        title: '功率开关管与 PWM',
        can: '说出 MOSFET、IGBT、SiC 和 GaN 各适合什么场合',
        stages: ['component-selection'],
        outline: {
          figure: '切换四种管子，比较导通损耗和开关损耗',
          key: '电压、电流和开关频率，决定用哪一种管子',
          example: '分别算导通损耗和开关损耗，看谁更大',
          do: '读一张开关波形，找出损耗发生在哪一段',
          exercise: '频率翻倍，哪一部分损耗会跟着翻倍',
          mistakes: '把常温下的导通电阻，当成发热以后的数值',
        },
      },
    ],
  },
  {
    id: 'topologies',
    name: '拓扑篇',
    note: '从 Buck 和 Boost 出发，推到 PFC 和全桥 LLC',
    tone: 'teal',
    background: true,
    lessons: [
      {
        id: 'buck',
        title: 'Buck 与 Boost',
        can: '由输入和输出算出占空比，并说清能量怎么走',
        stages: ['circuit-design'],
        outline: {
          figure: '拖动占空比，看两种电路的输出电压',
          key: 'Buck 降压，Boost 升压。PFC 常常就是从 Boost 变来的',
          example: '用伏秒平衡推出两种电路的占空比公式',
          do: '在仿真里调占空比，核对手算',
          exercise: '负载变轻以后，占空比公式什么时候不再成立',
          mistakes: 'Boost 空载又没有反馈，输出电压会一直升高',
        },
      },
      {
        id: 'pfc',
        title: 'PFC 功率因数校正',
        can: '说清 PFC 怎样让输入电流跟着输入电压走',
        stages: ['circuit-design'],
        hazard: 'theory',
        outline: {
          figure: '打开和关掉 PFC，比较输入电流的波形',
          key: `让输入电流变成和电压同步的正弦波，同时把母线升到${EXAMPLE.bus}`,
          example: '由输出功率、效率和功率因数，算最大输入电流',
          do: '读一张输入电流波形，判断有没有 PFC',
          exercise: '母线电压为什么要高于输入电压的峰值',
          mistakes: '只核对额定输入，忘了输入电压最低时电流最大',
        },
      },
      {
        id: 'bridge',
        title: '桥式隔离变换',
        can: '说清半桥和全桥怎样通过变压器传递能量',
        stages: ['circuit-design'],
        hazard: 'theory',
        outline: {
          figure: '切换半桥和全桥，看变压器上的电压',
          key: '上下两只管子轮流导通，中间必须留一段死区',
          example: '由母线电压和匝比，算副边电压',
          do: '在仿真里改死区，看上下管会不会直通',
          exercise: '同样的功率换成半桥，原边电流变成几倍',
          mistakes: '没有处理变压器的偏磁，磁芯慢慢走向饱和',
        },
      },
      {
        id: 'llc',
        title: '软开关与 LLC',
        can: '说清零电压开通，并看懂 LLC 的增益曲线',
        stages: ['circuit-design'],
        hazard: 'theory',
        outline: {
          figure: '拖动开关频率和负载，看增益怎么变',
          key: '管子两端的电压先降到零，再开通，开通损耗就很小',
          example: '由谐振电感和谐振电容，算谐振频率',
          do: '在仿真里改频率，看软开关什么时候丢失',
          exercise: '输出电压偏低时，频率该往哪边调',
          mistakes: '频率调得太低，进入容性区，丢掉零电压开通',
        },
      },
      {
        id: 'phase-shift',
        title: '移相全桥',
        can: '说清移相怎样调节输出，并和 LLC 比较',
        stages: ['circuit-design'],
        hazard: 'theory',
        outline: {
          figure: '拖动移相角，看变压器电压的宽度怎么变',
          key: '每个桥臂的占空比不变，靠两个桥臂错开的时间来调输出',
          example: '由移相角算有效占空比',
          do: '读一张波形，找出占空比丢失的那一段',
          exercise: '输出电压范围很宽时，选 LLC 还是移相全桥',
          mistakes: '没发现轻载时，滞后桥臂会丢掉软开关',
        },
      },
      {
        id: 'flyback',
        title: '反激：辅助电源',
        can: '说清反激怎样给控制和驱动电路供电',
        stages: ['circuit-design'],
        hazard: 'theory',
        outline: {
          figure: '切换开关状态，看能量怎么进变压器、怎么出来',
          key: '反激变压器其实是带几组线圈的电感：先存能，再放能',
          example: '把控制和驱动的用电加起来，定出辅助电源的功率',
          do: '在仿真里看原边和副边的电流怎么交替',
          exercise: '辅助电源掉电时，功率管应该是什么状态',
          mistakes: '漏算启动瞬间的用电',
        },
      },
    ],
  },
  {
    id: 'design',
    name: '设计篇',
    note: `按设计顺序，算完整台 ${EXAMPLE.name}`,
    tone: 'violet',
    lessons: [
      {
        id: 'spec',
        title: '规格与系统架构',
        can: `把“想要一台 ${EXAMPLE.power} 电源”写成数字，并画出系统框图`,
        stages: ['requirements'],
        outline: {
          figure: '改动效率，看输入功率和总损耗怎么变',
          key: '先分清 PFC、LLC 和辅助电源各管什么，再给每一级定指标',
          example: '由两级的效率，算整机效率和总损耗',
          do: '填一页规格表，没定的先写待定',
          exercise: '找出一份规格里互相矛盾的两条',
          mistakes: '只写标称值，不写范围和条件',
        },
      },
      {
        id: 'power-stage',
        title: '功率级参数计算',
        can: '定下 PFC 电感量、变压器匝比和谐振参数',
        stages: ['circuit-design'],
        hazard: 'theory',
        outline: {
          figure: '拖动谐振参数，看增益曲线够不够用',
          key: '先有这些参数，才知道每颗器件要承受多大的电压和电流',
          example: '由母线电压和输出电压，估算变压器匝比',
          do: '把各处的电压和电流，填进一张应力表',
          exercise: '母线电压跌到最低时，增益要做到多大',
          mistakes: '只算额定点，没算母线最低、负载最大的情况',
        },
      },
      {
        id: 'power-devices',
        title: '功率器件选型',
        can: '按电压、电流和损耗，选出合适的功率管',
        stages: ['component-selection'],
        tests: ['double-pulse'],
        hazard: 'theory',
        outline: {
          figure: '拖动电流和频率，比较硅、SiC 和 GaN 的损耗',
          key: '先看耐压余量，再看损耗和结温',
          example: '算一只功率管的导通损耗和开关损耗',
          do: '从公开的数据手册里抄出关键参数，填一张对比表',
          exercise: '在两颗管子里选一颗，并说明理由',
          mistakes: '只看手册首页的额定电流',
        },
      },
      {
        id: 'gate-drive-design',
        title: '栅极驱动与隔离',
        can: '定下驱动电压、栅极电阻和隔离方式',
        stages: ['circuit-design', 'schematic'],
        tests: ['gate-drive'],
        hazard: 'theory',
        outline: {
          figure: '拖动栅极电阻，看开关速度和尖峰怎么变',
          key: '要开得快、关得牢，还要挡住对面那只管子带来的干扰',
          example: '由栅极电荷，算驱动电流和驱动功率',
          do: '读一张驱动波形，找出米勒平台',
          exercise: '关断时栅极电压被抬高，可以改哪里',
          mistakes: '只看隔离耐压，没核对抗共模瞬变的能力',
        },
      },
      {
        id: 'magnetics-basics',
        title: '磁性元件基础',
        can: '说清磁芯为什么会饱和，以及铜损和铁损从哪里来',
        stages: ['component-selection'],
        outline: {
          figure: '拖动气隙，看磁化曲线怎么变斜',
          key: '铁氧体损耗小、容易饱和，磁粉芯更耐大电流、损耗也更大',
          example: '由电压、时间、匝数和磁芯截面积，算磁密的摆幅',
          do: '查一份公开的磁芯手册，比较两种形状，再算一次铁损',
          exercise: '气隙加大，电感量和饱和电流各怎么变',
          mistakes: '高频下仍然只按直流电阻算铜损',
        },
      },
      {
        id: 'inductor-design',
        title: '电感设计',
        can: '以 PFC 电感为例，定下磁芯、匝数、气隙和线径',
        stages: ['component-selection', 'circuit-design'],
        tests: ['current-ripple', 'thermal-rise'],
        needs: ['magnetics-basics', 'power-stage', 'safety-spacing', 'thermal'],
        hazard: 'theory',
        outline: {
          figure: '拖动电感量，看纹波和峰值电流怎么变',
          key: 'PFC 电感先看大电流下会不会饱和；LLC 谐振电感的电流是高频交流，先看损耗',
          example: '由电感量和峰值电流，定匝数，再核对磁密和温升',
          do: '比较磁粉芯和开气隙的铁氧体，填一张对比表',
          exercise: '磁粉芯在大电流下电感量会变小，要留多少余量',
          mistakes: '只按常温核对饱和，忘了铁氧体越热越容易饱和',
        },
      },
      {
        id: 'transformer-design',
        title: '变压器设计',
        can: '以 LLC 变压器为例，定下匝比、匝数、气隙和绕法',
        stages: ['component-selection', 'circuit-design'],
        tests: ['hipot', 'thermal-rise'],
        needs: ['magnetics-basics', 'power-stage', 'safety-spacing', 'thermal'],
        hazard: 'theory',
        outline: {
          figure: '拖动匝数，看磁密、铜损和铁损怎么变',
          key: '匝数平衡铜损和铁损，气隙定励磁电感，绕法定漏感，最后核对温升',
          example: '由副边电压、频率和匝数，算最大磁密',
          do: '比较利兹线和铜箔，看哪一种更适合大电流副边',
          exercise: '想把漏感当谐振电感用，原副边还能不能充分交错绕',
          mistakes: '为了减小铜损把原副边绕得太近，绝缘距离不够',
        },
      },
      {
        id: 'bus-output-caps',
        title: '母线与输出电容',
        can: '选好母线电容和输出电容，并估算寿命',
        stages: ['component-selection', 'circuit-design'],
        tests: ['voltage-ripple'],
        hazard: 'theory',
        outline: {
          figure: '拖动母线电容，看纹波和掉电后能撑多久',
          key: '母线电容要做两件事：吸收两倍工频的纹波，撑过短暂的掉电',
          example: '由保持时间，算母线电容',
          do: '查一份电容手册，用寿命公式估算能用多久',
          exercise: '母线电容减半，保持时间变成多少',
          mistakes: '只看容量，不看纹波电流额定值',
        },
      },
      {
        id: 'sync-rect',
        title: '同步整流',
        can: '说清大电流输出为什么要用 MOSFET 代替二极管',
        stages: ['circuit-design', 'component-selection'],
        outline: {
          figure: '拖动输出电流，比较二极管和 MOSFET 的损耗',
          key: '输出电流大时，二极管的压降会变成很多热量',
          example: `算输出 ${EXAMPLE.outputAmps} 时，二极管整流要损失多少功率`,
          do: '读一张波形，找出同步整流管关晚了的地方',
          exercise: '两只管子并联以后，导通损耗怎么变',
          mistakes: '关断太晚，电流从输出倒流回来',
        },
      },
      {
        id: 'control-loop',
        title: '采样与环路控制',
        can: '说清电压环和电流环各管什么，并让它们稳定',
        stages: ['circuit-design'],
        tests: ['dynamic-response'],
        hazard: 'theory',
        outline: {
          figure: '拖动补偿参数，看穿越频率和相位裕量',
          key: 'PFC 的电压环要慢，否则输入电流会变形',
          example: '由采样电阻和放大倍数，算采样信号有多大',
          do: '在仿真里做一次负载突变，看输出怎么恢复',
          exercise: '相位裕量不够，波形会变成什么样',
          mistakes: '只在一个工作点上核对稳定性',
        },
      },
      {
        id: 'protection',
        title: '保护电路',
        can: '列出每种故障会发生什么，以及由谁来切断',
        stages: ['circuit-design', 'schematic'],
        tests: ['ocp'],
        hazard: 'theory',
        outline: {
          figure: '切换故障，看保护在哪一刻动作',
          key: '保护点要高于正常峰值，动作要赶在器件损坏之前',
          example: '把检测、滤波和关断的延时加起来，算出总延时',
          do: '填一张故障和保护的对照表',
          exercise: '输出短路时，应该由哪一级先动作',
          mistakes: '只想着过流，忘了母线过压和过温',
        },
      },
      {
        id: 'simulation',
        title: '仿真验证',
        can: '用仿真核对手算，并说出哪些事仿真说明不了',
        stages: ['circuit-design'],
        outline: {
          figure: '切换理想模型和带寄生参数的模型，比较波形',
          key: '先手算，再仿真。两边对不上，就先找出原因',
          example: '比较一组手算和仿真结果，算出误差',
          do: '扫描输入最低和最高、负载最轻和最重的四个组合',
          exercise: '波形很漂亮，还缺哪些证据',
          mistakes: '模型里没有寄生参数，却相信仿真出来的尖峰',
        },
      },
      {
        id: 'schematic',
        title: '原理图绘制',
        can: '看懂并检查一张分页的电源原理图',
        stages: ['schematic'],
        hazard: 'theory',
        outline: {
          figure: '点开系统框图的每个模块，看它负责什么',
          key: '原边和副边要一眼分清，滤波器的位置也要先留好',
          example: '在图上标出每一颗跨越绝缘边界的器件',
          do: '按检查表，逐项核对一张原理图',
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
    tone: 'orange',
    lessons: [
      {
        id: 'safety-spacing',
        title: '安规与隔离距离',
        can: '找出绝缘边界，并查出两侧要留多远',
        stages: ['pcb-layout', 'requirements'],
        tests: ['hipot'],
        hazard: 'theory',
        outline: {
          figure: '在板上移动两个点，看电气间隙和爬电距离怎么量',
          key: '电气间隙走空气，爬电距离沿表面，两个都要够',
          example: '按工作电压、污染等级和材料，从标准表格里查爬电距离',
          do: '在一张版图上，量出原边和副边之间的最短路径',
          exercise: '开一条槽以后，哪个距离变长了',
          mistakes: '变压器和光耦够远，板上的走线却靠得太近',
        },
      },
      {
        id: 'thermal',
        title: '损耗与热设计',
        can: '算清损耗，并估算最热的器件有多烫',
        stages: ['component-selection', 'pcb-layout'],
        tests: ['efficiency', 'thermal-rise'],
        hazard: 'theory',
        outline: {
          figure: '拖动损耗和热阻，看结温怎么变',
          key: '功率大了，几个百分点的损耗就可能是上百瓦的热',
          example: '由损耗和热阻算结温',
          do: '把每颗器件的损耗加起来，和目标效率对账',
          exercise: '环境温度升高后，还剩多少余量',
          mistakes: '用常温参数算发热以后的损耗',
        },
      },
      {
        id: 'pcb-layout',
        title: '大电流 PCB 布局',
        can: '先圈出高频回路和大电流路径，再摆零件',
        stages: ['pcb-layout'],
        tests: ['switching-spike'],
        hazard: 'theory',
        outline: {
          figure: '拖动去耦电容的位置，看高频回路的面积怎么变',
          key: '高频回路要小，大电流路径要宽，绝缘边界要干净',
          example: `算 ${EXAMPLE.outputAmps} 流过一段铜皮时的损耗`,
          do: '比较两种布局，估算各自的回路面积',
          exercise: '什么时候该用铜排代替铜皮',
          mistakes: '并联的管子走线不对称，电流分得不均匀',
        },
      },
      {
        id: 'emi',
        title: 'EMI',
        can: '说出噪声从哪里来，以及滤波器的每个零件管什么',
        stages: ['pcb-layout', 'validation'],
        hazard: 'theory',
        outline: {
          figure: '切换差模和共模，看噪声电流走哪条路',
          key: '差模在两根输入线之间流，共模经过寄生电容流向大地',
          example: '估算开关节点经寄生电容漏出的电流',
          do: '在一张版图上，标出噪声电流的路径',
          exercise: 'Y 电容加大，哪些指标变好，哪些变差',
          mistakes: '测试不过才发现没给滤波器留位置',
        },
      },
    ],
  },
  {
    id: 'verification',
    name: '验证篇',
    note: '看懂工程师怎样证明一台电源合格',
    tone: 'lime',
    lessons: [
      {
        id: 'mains-safety',
        title: '高压安全',
        can: '说出工程师给高压样机通电之前，必须做到哪些事',
        stages: ['bring-up'],
        hazard: 'bench',
        outline: {
          figure: '切换接法，看示波器的地夹什么时候会造成短路',
          key: '用隔离的电源供电，首次上电要限流，不要一个人做',
          example: `算${EXAMPLE.bus} 的母线电容要放电多久，还要用仪表确认`,
          do: '给一份通电前检查表，找出漏掉的项目',
          exercise: '哪些地方必须用高压差分探头来量',
          mistakes: '把接地的示波器地夹，夹到原边',
        },
      },
      {
        id: 'double-pulse-drive',
        title: '双脉冲与驱动测试',
        can: '看懂双脉冲波形，并算出开关损耗',
        stages: ['validation', 'component-selection'],
        tests: ['double-pulse', 'gate-drive'],
        hazard: 'bench',
        outline: {
          figure: '拖动第一个脉冲的宽度，看电流升到多少',
          key: '第一个脉冲结束时看关断，第二个脉冲开始时看开通',
          example: '由母线电压、电感量和脉冲宽度，算出测试电流',
          do: '在一张示例波形上，把电压和电流相乘再积分',
          exercise: '电压和电流通道没有对齐，算出的损耗会怎样',
          mistakes: '脉冲太宽，电感先饱和了',
        },
      },
      {
        id: 'bring-up',
        title: '样机调试流程',
        can: '说清工程师按什么顺序，让一台样机工作起来',
        stages: ['bring-up'],
        hazard: 'bench',
        outline: {
          figure: '按步骤推进，看每一步在确认什么',
          key: '先辅助电源，再驱动，再低压母线，最后才到额定电压',
          example: '算预充电电阻要吸收多少能量',
          do: '看一组调试记录，判断能不能进入下一步',
          exercise: '一加母线电压电源就限流，先查哪里',
          mistakes: '一次改了两个地方，分不清是哪个起作用',
        },
      },
      {
        id: 'validation',
        title: '整机测试',
        can: '用测量数据回答规格里的每一条',
        stages: ['validation'],
        tests: [
          'voltage-ripple',
          'current-ripple',
          'switching-spike',
          'efficiency',
          'thermal-rise',
          'dynamic-response',
          'ocp',
          'hipot',
        ],
        hazard: 'bench',
        outline: {
          figure: '改动读数误差，看效率结果的误差有多大',
          key: '没有写明条件的数据，不能算结论',
          example: '由输入和输出功率，算出效率和误差',
          do: '读一份示例数据，判断哪几条合格',
          exercise: '效率很高时，损耗的误差为什么会变大',
          mistakes: '示波器地线太长，把噪声当成纹波',
        },
      },
      {
        id: 'review',
        title: '评审与量产导入',
        can: '判断一个设计算不算做完，并写出下一版要改什么',
        stages: ['production'],
        outline: {
          figure: '逐条对照规格，看哪些还没有证据',
          key: '每一条规格都要有对应的实测结论',
          example: '用一组实测数据估算过程能力',
          do: '根据一份测试结果，写出改进清单',
          exercise: '哪些问题必须改完才能量产',
          mistakes: '样机能用，就当成可以量产',
        },
      },
    ],
  },
  {
    id: 'basics',
    name: '零基础补课',
    background: true,
    note: '选学。欧姆定律还不熟，就从这里开始',
    tone: 'slate',
    optional: true,
    lessons: [
      {
        id: 'first-led',
        title: '点亮你的第一颗 LED',
        can: '说清电压、电流和电阻，并会用面包板',
        stages: [],
        handsOn: true,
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

export const sectionLabel = (lesson: Lesson, key: LessonSectionKey) =>
  key === 'do' && lesson.handsOn ? '动手做' : LESSON_SECTION_LABELS[key]

/** The lessons that do this stage's work on the example design. */
export const lessonsForStage = (id: StageId) =>
  COURSE.filter((p) => !p.background)
    .flatMap((p) => p.lessons)
    .filter((l) => l.stages[0] === id)

export const lessonsForTest = (testId: string) => LESSONS.filter((l) => l.tests?.includes(testId))
