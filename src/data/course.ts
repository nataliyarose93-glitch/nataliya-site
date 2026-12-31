import { EXAMPLE } from './example'
import { PARAMS, type ParamId } from './params'
import type { HazardLevel } from './safety'
import type { BlockId } from './supply'
import type { Tone } from './tone'
import type { StageId } from './workflow'

export type LessonSectionKey = 'game' | 'found' | 'do' | 'example' | 'mistakes'

export const SECTION_LABELS: Record<LessonSectionKey, string> = {
  game: '小游戏',
  found: '你刚才发现了',
  do: '动手做',
  example: '公式与算例',
  mistakes: '常见错误',
}

/**
 * One idea per level. Round one has a single control, and each later round adds one more. A parameter
 * is taught in one level and only used after that; the check at the end of this file enforces it.
 */
export type GameIdea = {
  mission: string
  /** Parameters met here for the first time. */
  teaches: ParamId[]
  /** `effect` replaces the general one in `params.ts` where the parameter acts differently here. */
  rounds: { param: ParamId; task: string; effect?: string }[]
  /** What counts as winning. */
  win: string
  /** What goes wrong. Never let it suggest that a real mistake at 400 V is harmless. */
  fail: string
}

export type Lesson = {
  id: string
  title: string
  /** The stage this lesson belongs to comes first. */
  stages: StageId[]
  /** Bench tests that check what this lesson covers. */
  tests?: string[]
  /** Lessons whose results this one builds on or must meet. */
  needs?: string[]
  /** Set on every lesson about the primary side, the bus or bench tests. */
  hazard?: HazardLevel
  /** The part of the example supply this level lights up. Every main level has one. */
  block?: BlockId
  game: GameIdea
  /** One line per section, shown as a plan until the section is written in `src/levels`. */
  outline: Record<'found' | 'example' | 'mistakes', string>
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
    note: '一关只学一个参数，全程不接市电',
    tone: 'blue',
    background: true,
    lessons: [
      {
        id: 'how-smps-works',
        title: '开关电源怎么工作',
        stages: ['circuit-design'],
        block: 'spec',
        game: {
          mission: '只转一个旋钮，让输出稳在目标上',
          teaches: ['duty'],
          rounds: [
            { param: 'duty', task: '看着电路和波形，让灯刚好亮' },
            { param: 'duty', task: '电池忽高忽低，把灯稳住' },
            { param: 'duty', task: '换一块新电池，先想好通多久再通电' },
          ],
          win: '灯一直稳，发热也比旁边的老式电源少得多',
          fail: '接通太久，电压过高，灯烧坏；太短，灯太暗',
        },
        outline: {
          found: '开关电源不把多余的电压变成热，只调接通时间的长短',
          example: '由输入和输出电压，算占空比（理想降压电路，电感电流连续）',
          mistakes: '以为开关电源没有损耗',
        },
      },
      {
        id: 'capacitor',
        title: '电容',
        stages: ['circuit-design'],
        block: 'bus',
        game: {
          mission: '电源老断一下，选颗电容，让小电脑别重启',
          teaches: ['capacitance'],
          rounds: [
            { param: 'capacitance', task: '看着电路和波形选电容：断电不重启，也装得进盒子' },
            { param: 'capacitance', task: '断电时间变了，先想好电容再通电' },
          ],
          win: '断电也不重启，电容也装得下',
          fail: '电容太小，电压一掉，设备就重启；太大，装不进去',
        },
        outline: {
          found: '电压不能突变，变多快由电流和容量决定',
          example: '用 i = C·dv/dt，算电容在一个周期里掉多少电压',
          mistakes: '按标称容量算陶瓷电容',
        },
      },
      {
        id: 'inductor',
        title: '电感与续流',
        stages: ['circuit-design', 'component-selection'],
        block: 'pfc',
        game: {
          mission: '给线圈里的电流留条路，再选一只又稳又赶得上的线圈',
          teaches: ['inductance'],
          rounds: [
            { param: 'inductance', task: '给电流留条路，再看着电路和波形选线圈' },
            { param: 'inductance', task: '每次接通的时间变了，先想好线圈再通电' },
          ],
          win: '电流按时爬上来，起伏也留在绿带里',
          fail: '电感太小，电流冲出绿带；太大，电流赶不上变化',
        },
        outline: {
          found: '电流不能突变，断开时一定要给它留一条路',
          example: '用 V = L·di/dt，算电感电流的起伏和峰值',
          mistakes: '只看平均电流，忘了峰值更高',
        },
      },
      {
        id: 'mosfet-pwm',
        title: '功率开关管与 PWM',
        stages: ['component-selection'],
        block: 'bridge',
        game: {
          mission: '让开关快起来，但别把管子烤坏',
          teaches: ['frequency'],
          rounds: [
            { param: 'frequency', task: '看着电路和波形，找到起伏和发热都能接受的频率' },
            { param: 'inductance', task: '换一只线圈，先想好频率再通电' },
          ],
          win: '电流起伏达标，管子的发热也不超',
          fail: '频率一味往上推，开关损耗跟着涨，管子过热',
        },
        outline: {
          found: '频率越高，电感可以越小，开关损耗却越大',
          example: '分别算导通损耗和开关损耗，看谁更大',
          mistakes: '以为频率越高越好，忘了开关损耗也跟着涨',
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
        stages: ['circuit-design'],
        block: 'pfc',
        game: {
          mission: '同样三个零件，先潜到海里，再飞上天',
          teaches: ['connection'],
          rounds: [
            { param: 'connection', task: '给三个零件换位置，先把电压降下去，再升上来' },
            { param: 'duty', task: '看着电路和波形，弄清接通更久会怎样；再换一块电池，想好了才通电' },
          ],
          win: '输入比目标高或低，都能选对接法，调到 12 V',
          fail: 'Boost 的占空比推得太高，输出电压一路冲上去',
        },
        outline: {
          found: 'Buck 降压，Boost 升压。PFC 常常就是从 Boost 变来的',
          example: '用伏秒平衡推出两种电路的占空比公式',
          mistakes: 'Boost 空载又没有反馈，输出电压会一直升高',
        },
      },
      {
        id: 'pfc',
        title: 'PFC 功率因数校正',
        stages: ['circuit-design'],
        hazard: 'theory',
        block: 'pfc',
        game: {
          mission: '让输入电流长成和电压一样的形状',
          teaches: ['currentRef'],
          rounds: [
            {
              param: 'duty',
              task: '看着线圈电流，一段一段地捏，让插座电流和电压长得一样',
              effect: '每一小段接通多久，决定这一段电流有多高',
            },
            { param: 'currentRef', task: '用电突然翻倍，调输入电流，稳住母线' },
            { param: 'currentRef', task: '先定好电流再开始：用电变小，然后电网电压往下掉' },
          ],
          win: `功率因数达标，母线稳在${EXAMPLE.bus}`,
          fail: '电流全挤在电压峰值附近，变成又高又窄的尖峰',
        },
        outline: {
          found: `让输入电流变成和电压同步的正弦波，同时把母线升到${EXAMPLE.bus}`,
          example: '由输出功率、效率和功率因数，算最大输入电流',
          mistakes: '只核对额定输入，忘了输入电压最低时电流最大',
        },
      },
      {
        id: 'flyback',
        title: '反激：辅助电源',
        stages: ['circuit-design'],
        hazard: 'theory',
        block: 'aux',
        game: {
          mission: '先存能，再放能，给控制电路供上电',
          teaches: ['turnsRatio'],
          rounds: [
            {
              param: 'duty',
              task: '自己当开关，看能量怎么先存进磁芯，再从右边放出去',
              effect: '接通得越久，存进去的能量越多',
            },
            { param: 'turnsRatio', task: '选圈数和接通时间，让输出落在范围内，开关也扛得住' },
          ],
          win: '输出在范围内，开关和磁芯都留有余量',
          fail: '磁芯存满，电流猛冲，开关管炸了',
        },
        outline: {
          found: '反激变压器其实是带几组线圈的电感：先存能，再放能',
          example: '把控制和驱动的用电加起来，定出辅助电源的功率',
          mistakes: '漏算启动瞬间的用电',
        },
      },
      {
        id: 'bridge',
        title: '桥式隔离变换',
        stages: ['circuit-design'],
        hazard: 'theory',
        block: 'bridge',
        game: {
          mission: '指挥四只管子，把能量送过变压器',
          teaches: ['deadTime'],
          rounds: [
            { param: 'deadTime', task: '调上下管之间的空档，不让它们同时导通' },
            { param: 'turnsRatio', task: '选好匝比，让副边电压够用' },
          ],
          win: '副边电压达标，全程没有直通',
          fail: '空档太短，上下管同时导通，母线被短路',
        },
        outline: {
          found: '上下两只管子轮流导通，中间必须留一段死区',
          example: '由母线电压和匝比，算副边电压',
          mistakes: '没有处理变压器的偏磁，磁芯慢慢走向饱和',
        },
      },
      {
        id: 'llc',
        title: '软开关与 LLC',
        stages: ['circuit-design'],
        hazard: 'theory',
        block: 'bridge',
        game: {
          mission: `输入和负载都在变，把输出稳在 ${EXAMPLE.outputVolts}`,
          teaches: ['resonantCap'],
          rounds: [
            {
              param: 'frequency',
              task: '跟着负载调频率，把输出拉回来',
              effect: '频率往下降，输出往上走，但不能降过头',
            },
            { param: 'resonantCap', task: '换谐振电容，让频率落在芯片能用的范围里' },
          ],
          win: '输出留在范围内，全程保持零电压开通',
          fail: '频率降得太低，掉进容性区，丢掉零电压开通',
        },
        outline: {
          found: '管子两端的电压先降到零，再开通，开通损耗就很小',
          example: '由谐振电感和谐振电容，算谐振频率',
          mistakes: '频率调得太低，进入容性区，丢掉零电压开通',
        },
      },
      {
        id: 'phase-shift',
        title: '移相全桥',
        stages: ['circuit-design'],
        hazard: 'theory',
        block: 'bridge',
        game: {
          mission: '让左右两边错开换手，深夜和停电都稳得住',
          teaches: ['phaseShift'],
          rounds: [
            { param: 'phaseShift', task: '右边晚一点换手，让灯亮起来' },
            {
              param: 'deadTime',
              task: '深夜用电少，等电压到 0 再接通',
              effect: '太短，管子两端的电压还没降到 0；太长，又会弹回来',
            },
          ],
          win: '输出守在 48 V，左右两边都等电压降到 0 才接通',
          fail: '用电一少，左边先降不到 0，每次接通都发热',
        },
        outline: {
          found: '每个桥臂的占空比不变，靠两个桥臂错开的时间来调输出',
          example: '由移相角算有效占空比',
          mistakes: '没发现轻载时，滞后桥臂会丢掉软开关',
        },
      },
    ],
  },
  {
    id: 'design',
    name: '设计篇',
    note: '参数开始互相牵制，要学会取舍',
    tone: 'violet',
    lessons: [
      {
        id: 'spec',
        title: '规格与系统架构',
        stages: ['requirements'],
        hazard: 'theory',
        block: 'spec',
        game: {
          mission: `客户只说想要一台 ${EXAMPLE.power} 电源，把指标定得做得出来`,
          teaches: ['inputVoltage', 'holdUp'],
          rounds: [
            { param: 'inputVoltage', task: '电网往下掉，定好从多少伏起少给功率，别让插座过载' },
            { param: 'holdUp', task: '电网断了一下，选好母线电容，撑过那一刻' },
            { param: 'holdUp', task: '换一位客户，先定好两个数，再看波形' },
          ],
          win: '每个数都带着条件，插座没有过载，断电那一下也撑住了',
          fail: '为了讨好客户，电压再低也给满功率，插座过载，插头和电线发烫',
        },
        outline: {
          found: '电网低了就少给功率，断电靠母线电容；再把指标分给每一级',
          example: '算满功率最低电压和母线电容，再由两级的效率算总损耗',
          mistakes: '只写标称值，不写范围和条件',
        },
      },
      {
        id: 'safety-spacing',
        title: '安规与隔离距离',
        stages: ['requirements', 'pcb-layout'],
        tests: ['hipot'],
        hazard: 'theory',
        block: 'transformer',
        game: {
          mission: '找出电源里哪些线会电死人，画一条边界把它们挡在外面',
          teaches: ['isolation', 'slot'],
          rounds: [
            { param: 'isolation', task: '看每根线对大地的电压，找到边界该画在哪里', effect: '边界右边只要还有一根连着市电的线，人就可能碰到' },
            { param: 'slot', task: '开一条槽，再挪开芯片，让两条路都够长' },
            { param: 'isolation', task: '搬到高原，空气薄了，先摆好再看', effect: '空气越薄，火花跳得越远，电气间隙就要加大' },
          ],
          win: '边界右边没有连着市电的线，电气间隙和爬电距离都达标，还留了余量',
          fail: '一根走线悄悄靠近边界，绝缘不够，输出一侧可能带上市电，整块板都不合格',
        },
        outline: {
          found: '边界从变压器中间穿过；电气间隙走空气，爬电距离沿表面，两个都要够',
          example: '按工作电压、污染等级和材料，从标准表格里查爬电距离；电气间隙还要按适用标准规定的海拔修正',
          mistakes: '变压器和光耦够远，板上的走线却靠得太近',
        },
      },
      {
        id: 'power-stage',
        title: '功率级参数计算',
        stages: ['circuit-design'],
        hazard: 'theory',
        block: 'bridge',
        game: {
          mission: '选好匝比和励磁电感，停电撑得住，平时不费电',
          teaches: ['magnetizing'],
          rounds: [
            { param: 'turnsRatio', task: '先定匝比，让平时刚好在谐振频率附近' },
            { param: 'magnetizing', task: '再选励磁电感，停电时撑得住，平时又不费电' },
          ],
          win: '停电时离危险区够远，平时空跑的电流也不大',
          fail: '只照顾平时，一停电，输出就撑不住',
        },
        outline: {
          found: '先有这些参数，才知道每颗器件要承受多大的电压和电流',
          example: '由母线电压和输出电压，估算变压器匝比',
          mistakes: '只算额定点，没算母线最低、负载最大的情况',
        },
      },
      {
        id: 'power-devices',
        title: '功率器件选型',
        stages: ['component-selection'],
        tests: ['double-pulse'],
        hazard: 'theory-800',
        block: 'bridge',
        game: {
          mission: '看清一只功率管的热从哪来，再选一只又凉又扛得住的',
          teaches: ['onResistance', 'deviceType'],
          rounds: [
            { param: 'onResistance', task: '拖导通电阻，看通着和换手各积下多少热' },
            { param: 'onResistance', task: '选电阻压住发热，再按最高的母线选耐压' },
            { param: 'deviceType', task: '频率和母线变了，重新选材料、耐压和电阻' },
          ],
          win: '算上尖峰，耐压还有余量，发热也不超过散热器能带走的',
          fail: '只挑导通电阻最小的，换手时反而更热',
        },
        outline: {
          found: '先看耐压余量，再看导通损耗和开关损耗谁更大',
          example: '算一只功率管的导通损耗和开关损耗',
          mistakes: '只看手册首页的额定电流',
        },
      },
      {
        id: 'gate-drive-design',
        title: '栅极驱动与隔离',
        stages: ['circuit-design', 'schematic'],
        tests: ['gate-drive'],
        hazard: 'theory',
        block: 'drive',
        game: {
          mission: '让管子开得快、关得牢，关着的时候也不被顶开',
          teaches: ['gateResistor', 'gateNegative'],
          rounds: [
            { param: 'gateResistor', task: '看栅极为什么停一下，再拖电阻看换手变快' },
            { param: 'gateResistor', task: '选电阻，压住尖峰和发热，再给两只管子留出空档' },
            { param: 'gateNegative', task: '管子热了、换手更频繁，重新选负压和电阻' },
          ],
          win: '尖峰和发热都不超，两只管子不会一起通，栅极也没压得太深',
          fail: '一只管子接通，把关着的那只顶开，上下短路炸裂',
        },
        outline: {
          found: '要开得快、关得牢，关着的那只还不能被顶开',
          example: '由栅极电荷，算换手时间、空档和驱动功率',
          mistakes: '只看隔离耐压，没核对抗共模瞬变的能力',
        },
      },
      {
        id: 'magnetics-basics',
        title: '磁性元件基础',
        stages: ['component-selection'],
        block: 'transformer',
        game: {
          mission: '开一台电动吊机，把货吊起来，磁芯不能饱和',
          teaches: ['turns', 'airGap'],
          rounds: [
            { param: 'turns', task: '看着电流的尖峰，选一个不多不少的匝数' },
            { param: 'airGap', task: '货更重了，磁芯开一条缝再吊' },
            { param: 'airGap', task: '换一台吊机，先想好缝开多宽再起吊' },
          ],
          win: '货吊上去了，最高电流没有碰到上限，磁芯也留有余量',
          fail: '磁芯饱和，电感量骤降，电流猛冲，管子烧毁',
        },
        outline: {
          found: '磁芯能装的磁通有限，开了气隙才能承受更大的电流',
          example: '由电压、时间、匝数和磁芯截面积，算磁密的摆幅和最高点',
          mistakes: '只用小电流测电感量，看不出磁芯会饱和',
        },
      },
      {
        id: 'inductor-design',
        title: '电感设计',
        stages: ['component-selection', 'circuit-design'],
        tests: ['current-ripple', 'thermal-rise'],
        needs: ['magnetics-basics', 'power-stage', 'safety-spacing', 'thermal'],
        hazard: 'theory',
        block: 'pfc',
        game: {
          mission: '绕一只 PFC 电感，装得下，不过热，也不饱和',
          teaches: ['wire'],
          rounds: [
            { param: 'wire', task: '先猜加粗线会怎样，再选一种线，装得进窗口，又不过热' },
            {
              param: 'turns',
              task: '先猜匝数减半会怎样，再把匝数和线径一起定下来',
              effect: '匝数少，电流起伏大；匝数多，线又长又细，更热',
            },
            {
              param: 'airGap',
              task: '条件变了，看不到结果，三样一起想好再通电',
              effect: '气隙宽了更难饱和，电感量也更小',
            },
          ],
          win: '电网电压最低时，温度和最高电流都不超，热的时候磁芯还留有余量',
          fail: '气隙太窄，磁芯饱和，管子烧毁；线太细，线圈过热，绝缘很快老化',
        },
        outline: {
          found: 'PFC 电感先看大电流下会不会饱和；LLC 谐振电感的电流是高频交流，先看损耗',
          example: '由电感量和峰值电流，定匝数，再核对磁密和损耗',
          mistakes: '只按常温核对饱和，忘了铁氧体越热越容易饱和',
        },
      },
      {
        id: 'transformer-design',
        title: '变压器设计',
        stages: ['component-selection', 'circuit-design'],
        tests: ['hipot', 'thermal-rise'],
        needs: ['magnetics-basics', 'power-stage', 'safety-spacing', 'thermal'],
        hazard: 'theory',
        block: 'transformer',
        game: {
          mission: '绕一只变压器，损耗要低，绝缘不能丢',
          teaches: ['interleave'],
          rounds: [
            {
              param: 'turns',
              task: '先猜少绕几圈磁芯会怎样，再选最凉的匝数，调气隙留够电流',
              effect: '匝数越多，铁损越小，铜损越大',
            },
            { param: 'interleave', task: '先猜哪种排法磁场的山更高，再压低铜损，留出要用的漏感' },
            { param: 'isolation', task: '把层间绝缘垫够；换一台机器，想好排法再送检' },
          ],
          win: '铜损加铁损低于目标，绝缘距离足够，绕组装得进窗口',
          fail: '为了省损耗，把原副边贴得太近，绝缘不合格，直接出局',
        },
        outline: {
          found: '匝数平衡铜损和铁损，气隙定励磁电感，绕法定漏感，绝缘距离不能拿来换',
          example: '由副边电压、频率和匝数，算最大磁密',
          mistakes: '为了减小铜损把原副边绕得太近，绝缘距离不够',
        },
      },
      {
        id: 'bus-output-caps',
        title: '母线与输出电容',
        stages: ['component-selection', 'circuit-design'],
        tests: ['voltage-ripple'],
        hazard: 'theory',
        block: 'bus',
        game: {
          mission: '市电突然断了一下，别让输出掉下去',
          teaches: ['esr', 'parallel'],
          rounds: [
            {
              param: 'capacitance',
              task: '加大母线电容，撑过断电的那一刻',
              effect: '电容越大，断电以后撑得越久',
            },
            { param: 'esr', task: '再看发热，换 ESR 更小的' },
            { param: 'parallel', task: '还是太热，就多并几颗分担' },
          ],
          win: '撑过规定的保持时间，纹波和电容发热都不超',
          fail: '只加容量，不管发热，电容提前失效',
        },
        outline: {
          found: '母线电容要做两件事：吸收两倍工频的纹波，撑过短暂的掉电',
          example: '由保持时间，算母线电容',
          mistakes: '只看容量，不看纹波电流额定值',
        },
      },
      {
        id: 'sync-rect',
        title: '同步整流',
        stages: ['circuit-design', 'component-selection'],
        block: 'rectifier',
        game: {
          mission: '卡准时机，让 MOSFET 接替二极管',
          teaches: ['srTiming'],
          rounds: [
            { param: 'srTiming', task: '选关断的时刻，早了晚了都不行' },
            { param: 'onResistance', task: '换导通电阻更小的管子' },
            { param: 'parallel', task: '电流太大，再并几只分担' },
          ],
          win: '整流损耗低于目标，电流没有倒流',
          fail: '关得太晚，电流从输出倒流回来',
        },
        outline: {
          found: '输出电流大时，二极管的压降会变成很多热量',
          example: `算输出 ${EXAMPLE.outputAmps} 时，二极管整流要损失多少功率`,
          mistakes: '关断太晚，电流从输出倒流回来',
        },
      },
      {
        id: 'control-loop',
        title: '采样与环路控制',
        stages: ['circuit-design'],
        tests: ['dynamic-response'],
        hazard: 'theory',
        block: 'control',
        game: {
          mission: '负载突然跳变，把输出拉回来，别振荡',
          teaches: ['loopGain', 'compZero'],
          rounds: [
            { param: 'loopGain', task: '推高增益，让输出回得更快' },
            { param: 'compZero', task: '开始振荡了，用零点把它压住' },
            {
              param: 'capacitance',
              task: '还差一点，再调输出电容',
              effect: '电容越大，负载跳变的那一刻掉得越少',
            },
          ],
          win: '跌落和恢复时间达标，相位裕量足够',
          fail: '增益推得太高，输出开始振荡',
        },
        outline: {
          found: 'PFC 的电压环要慢，否则输入电流会变形',
          example: '由采样电阻和放大倍数，算采样信号有多大',
          mistakes: '只在一个工作点上核对稳定性',
        },
      },
      {
        id: 'protection',
        title: '保护电路',
        stages: ['circuit-design', 'schematic'],
        tests: ['ocp'],
        hazard: 'theory',
        block: 'protection',
        game: {
          mission: '故障随时会来，让保护先一步动作',
          teaches: ['tripLevel', 'filterDelay'],
          rounds: [
            { param: 'tripLevel', task: '定阈值，放过正常峰值，拦住故障' },
            { param: 'filterDelay', task: '噪声来了，加一点延时，又不能太久' },
          ],
          win: '每次都在器件损坏之前切断，平时也不误动作',
          fail: '延时太长，保护还没动作，器件先坏了',
        },
        outline: {
          found: '保护点要高于正常峰值，动作要赶在器件损坏之前',
          example: '把检测、滤波和关断的延时加起来，算出总延时',
          mistakes: '只想着过流，忘了母线过压和过温',
        },
      },
      {
        id: 'simulation',
        title: '仿真验证',
        stages: ['circuit-design'],
        block: 'control',
        game: {
          mission: '仿真和手算对不上，找出差在哪里',
          teaches: ['strayInductance'],
          rounds: [
            { param: 'strayInductance', task: '把漏掉的寄生电感加回模型，尖峰就出来了' },
            { param: 'gateResistor', task: '改栅极电阻，把尖峰压下去' },
            { param: 'inputVoltage', task: '换成输入最低和最高，再核对一遍' },
          ],
          win: '找到差异的原因，输入最低和最高时也都合格',
          fail: '只信理想波形，漏掉了关断尖峰',
        },
        outline: {
          found: '先手算，再仿真。两边对不上，就先找出原因',
          example: '比较一组手算和仿真结果，算出误差',
          mistakes: '模型里没有寄生参数，却相信它没有尖峰',
        },
      },
      {
        id: 'schematic',
        title: '原理图绘制',
        stages: ['schematic'],
        hazard: 'theory',
        block: 'board',
        game: {
          mission: '打样之前，找出图纸里藏着的错误',
          teaches: [],
          rounds: [
            { param: 'isolation', task: '先查绝缘边界，有没有零件跨错' },
            { param: 'gateResistor', task: '再查驱动，数值对不对' },
            { param: 'tripLevel', task: '最后查保护，会不会来不及' },
          ],
          win: '在限定的次数内找全错误，也没有冤枉正确的部分',
          fail: '规则检查没报错就放行，错误等到打样以后才暴露',
        },
        outline: {
          found: '原边和副边要一眼分清，滤波器的位置也要先留好',
          example: '在图上标出每一颗跨越绝缘边界的器件',
          mistakes: '规则检查没有报错，就以为电路是对的',
        },
      },
    ],
  },
  {
    id: 'layout',
    name: '版图与可靠性篇',
    note: '把前面学到的合起来：散热、布局和噪声',
    tone: 'orange',
    lessons: [
      {
        id: 'thermal',
        title: '损耗与热设计',
        stages: ['component-selection', 'pcb-layout'],
        tests: ['efficiency', 'thermal-rise'],
        hazard: 'theory',
        block: 'board',
        game: {
          mission: '夏天满载，让每颗器件都不超温',
          teaches: ['thermalRes'],
          rounds: [
            { param: 'thermalRes', task: '换散热方式，把热送出去' },
            {
              param: 'frequency',
              task: '还是热，就把频率降一点',
              effect: '频率降一点，开关损耗就少一点',
            },
            { param: 'onResistance', task: '再不行，换导通电阻更小的管子' },
          ],
          win: '环境最热、负载最大时，结温都留有余量',
          fail: '温度升高，损耗跟着变大，结果越来越热',
        },
        outline: {
          found: '功率大了，几个百分点的损耗就可能是上百瓦的热',
          example: '由损耗和热阻算结温',
          mistakes: '用常温参数算发热以后的损耗',
        },
      },
      {
        id: 'pcb-layout',
        title: '大电流 PCB 布局',
        stages: ['pcb-layout'],
        tests: ['switching-spike'],
        hazard: 'theory',
        block: 'board',
        game: {
          mission: '摆放零件，把开关回路缩到最小',
          teaches: ['copperWidth'],
          rounds: [
            { param: 'strayInductance', task: '移动去耦电容，让回路变小' },
            { param: 'copperWidth', task: '加宽大电流的铜皮' },
            { param: 'isolation', task: '地方不够了，也不能占绝缘边界' },
          ],
          win: '尖峰和铜皮发热都达标，绝缘边界没被占用',
          fail: '回路太大，关断尖峰超过器件的耐压',
        },
        outline: {
          found: '高频回路要小，大电流路径要宽，绝缘边界要干净',
          example: `算 ${EXAMPLE.outputAmps} 流过一段铜皮时的损耗`,
          mistakes: '并联的管子走线不对称，电流分得不均匀',
        },
      },
      {
        id: 'emi',
        title: 'EMI',
        stages: ['pcb-layout', 'validation'],
        hazard: 'theory',
        block: 'filter',
        game: {
          mission: '追踪噪声电流，把它堵在机器里面',
          teaches: ['yCap', 'cmChoke'],
          rounds: [
            { param: 'yCap', task: '给噪声一条近路，但漏电流会变大' },
            { param: 'cmChoke', task: '再加共模电感，把剩下的挡住' },
            {
              param: 'gateResistor',
              task: '还超标，就让开关慢一点',
              effect: '开关慢一点，噪声小一点，开关损耗多一点',
            },
          ],
          win: '噪声低于限值，漏电流和开关损耗也不超',
          fail: '一味加大 Y 电容，噪声降了，漏电流却超标',
        },
        outline: {
          found: '差模在两根输入线之间流，共模经过寄生电容流向大地',
          example: '估算开关节点经寄生电容漏出的电流',
          mistakes: '测试不过才发现没给滤波器留位置',
        },
      },
    ],
  },
  {
    id: 'verification',
    name: '验证篇',
    note: '像工程师那样，证明一台电源合格',
    tone: 'lime',
    lessons: [
      {
        id: 'mains-safety',
        title: '高压安全',
        stages: ['bring-up'],
        hazard: 'bench',
        block: 'bench',
        game: {
          mission: '样机上高压之前，找出所有隐患',
          teaches: ['dischargeTime', 'probeSetup'],
          rounds: [
            { param: 'dischargeTime', task: '断电以后，等母线电压降下来，再用仪表确认' },
            { param: 'probeSetup', task: '选对测量接法，不让地夹造成短路' },
            { param: 'isolation', task: '检查隔离和防护，有没有被绕过' },
          ],
          win: '隐患全部找出来，才允许上电',
          fail: '漏掉一个，这一局就结束，并说明现实中可能的后果',
        },
        outline: {
          found: '隔离电源不等于安全，碰到母线两端照样致命；示波器保持接地，首次上电要限流，不要一个人做',
          example: `算${EXAMPLE.bus} 的母线电容要放电多久，还要用仪表确认`,
          mistakes: '把接地的示波器地夹，夹到原边',
        },
      },
      {
        id: 'double-pulse-drive',
        title: '双脉冲与驱动测试',
        stages: ['validation', 'component-selection'],
        tests: ['double-pulse', 'gate-drive'],
        hazard: 'bench',
        block: 'drive',
        game: {
          mission: '用两个脉冲，读出管子的开关损耗',
          teaches: ['pulseWidth'],
          rounds: [
            { param: 'pulseWidth', task: '调第一个脉冲，让电流升到目标' },
            {
              param: 'inductance',
              task: '换测试电感，别让它先饱和',
              effect: '电感越大，电流升得越慢',
            },
            { param: 'gateResistor', task: '改开关速度，再读一次损耗' },
          ],
          win: '在目标电流下，读准开通和关断损耗',
          fail: '脉冲太宽，电感饱和，电流猛冲，管子可能炸裂，读数也作废',
        },
        outline: {
          found: '第一个脉冲结束时看关断，第二个脉冲开始时看开通',
          example: '由母线电压、电感量和脉冲宽度，算出测试电流',
          mistakes: '脉冲太宽，电感先饱和了',
        },
      },
      {
        id: 'bring-up',
        title: '样机调试流程',
        stages: ['bring-up'],
        hazard: 'bench',
        block: 'bench',
        game: {
          mission: '样机第一次通电，一步一步推到额定电压',
          teaches: ['currentLimit', 'busVoltage'],
          rounds: [
            { param: 'currentLimit', task: '先定限流值，减小出错时的损坏；它挡不住电容放电' },
            { param: 'busVoltage', task: 'PFC 和 LLC 分开调，读数对了才升母线电压' },
            { param: 'deadTime', task: '波形不对，先断电停下，再回去改死区' },
          ],
          win: '每一步都有证据才往下走，并找出藏着的故障',
          fail: '跳过一步直接加高压，一个小错毁掉整个功率级，还可能伤到人',
        },
        outline: {
          found: '先辅助电源，再驱动，再分开调 PFC 和 LLC，最后才联调到额定电压',
          example: '算预充电电阻要吸收多少能量',
          mistakes: '一次改了两个地方，分不清是哪个起作用',
        },
      },
      {
        id: 'validation',
        title: '整机测试',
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
        block: 'bench',
        game: {
          mission: '让测出来的每一个数，都算得了数',
          teaches: ['loadPoint'],
          rounds: [
            { param: 'loadPoint', task: '选负载点，测出效率曲线' },
            { param: 'probeSetup', task: '在输出侧换测量接法，把假的纹波去掉' },
            { param: 'inputVoltage', task: '再换输入电压，补齐最差的情况' },
          ],
          win: '每个读数都写明条件，误差小到可以下结论',
          fail: '示波器地线太长，把噪声当成纹波',
        },
        outline: {
          found: '没有写明条件的数据，不能算结论',
          example: '由输入和输出功率，算出效率和误差',
          mistakes: '示波器地线太长，把噪声当成纹波',
        },
      },
      {
        id: 'review',
        title: '整机验收',
        stages: ['production'],
        hazard: 'bench',
        block: 'bench',
        game: {
          mission: `把整台 ${EXAMPLE.power} 电源送上验收台，逐项过关`,
          teaches: [],
          rounds: [
            { param: 'frequency', task: '效率不够，先从频率改起' },
            { param: 'thermalRes', task: '温升超了，再改散热' },
            { param: 'loopGain', task: '负载一跳就掉压，再改环路' },
            { param: 'tripLevel', task: '最后模拟过流，核对保护' },
          ],
          win: '规格里的每一条，都有合格的实测结论',
          fail: '只改好一项，却让另一项不合格，要重新测',
        },
        outline: {
          found: '每一条规格都要有对应的实测结论',
          example: '用一组实测数据估算过程能力',
          mistakes: '样机能用，就当成可以量产',
        },
      },
    ],
  },
  {
    id: 'basics',
    name: '零基础热身',
    background: true,
    note: '选学。欧姆定律还不熟，就从这里开始',
    tone: 'slate',
    optional: true,
    lessons: [
      {
        id: 'first-led',
        title: '点亮你的第一颗 LED',
        stages: [],
        game: {
          mission: '给 LED 配一个电阻，让它亮起来，又不烧坏',
          teaches: ['resistance'],
          rounds: [
            { param: 'resistance', task: '换电阻，看灯变亮还是变暗' },
          ],
          win: '电流落在合适的范围，灯亮得看得清',
          fail: '电阻太小，电流过大，LED 烧坏',
        },
        outline: {
          found: '',
          example: '',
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
  return at < 0 ? '选学' : `第 ${at + 1} 关`
}

/** Optional lessons lead into the main line instead of into each other's part. */
export function neighbours(lesson: Lesson): { prev?: Lesson; next?: Lesson } {
  const list = MAIN_LESSONS.includes(lesson) ? MAIN_LESSONS : [...OPTIONAL_LESSONS, MAIN_LESSONS[0]]
  const at = list.indexOf(lesson)
  return { prev: list[at - 1], next: list[at + 1] }
}

/** The lessons that do this stage's work on the example design. */
export const lessonsForStage = (id: StageId) =>
  COURSE.filter((p) => !p.background)
    .flatMap((p) => p.lessons)
    .filter((l) => l.stages[0] === id)

export const lessonsForTest = (testId: string) => LESSONS.filter((l) => l.tests?.includes(testId))

const DIFFICULTIES = ['入门', '进阶', '挑战', '综合']

/** Difficulty is the number of things to set in the last round. */
export function difficultyOf(lesson: Lesson) {
  const level = Math.min(lesson.game.rounds.length, DIFFICULTIES.length)
  return { level, max: DIFFICULTIES.length, name: DIFFICULTIES[level - 1] }
}

export const taughtNames = (lesson: Lesson) => lesson.game.teaches.map((id) => PARAMS[id].name)

if (import.meta.env.DEV) {
  const taught = new Set<ParamId>()
  for (const { id, game } of [...MAIN_LESSONS, ...OPTIONAL_LESSONS]) {
    for (const p of game.teaches) {
      if (taught.has(p)) throw new Error(`${id} teaches ${p}, which an earlier level already teaches`)
      taught.add(p)
    }
    for (const { param } of game.rounds) {
      if (!taught.has(param)) throw new Error(`${id} uses ${param} before any level teaches it`)
    }
  }
}
