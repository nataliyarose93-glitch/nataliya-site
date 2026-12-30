/**
 * `theory` levels deal with mains or bus voltage on paper; `bench` levels simulate live work. The page
 * shows these notes outside the game, so no game can hide them.
 */
export type HazardLevel = 'theory' | 'bench'

export const HAZARDS: Record<HazardLevel, { label: string; note: string }> = {
  theory: {
    label: '高压',
    note: '这一关涉及市电或约 400 V 的直流母线，碰到可能致命。这里不用接线，也不要照着接。',
  },
  bench: {
    label: '高压 · 只模拟流程，不要照做',
    note: '这里模拟工程师的做法，不是给你照着操作的步骤。真正操作时，要有高压经验的人在场，并使用合适的防护和设备。',
  },
}

/** Said on every hazardous level, next to the game. */
export const GAME_IS_NOT_REAL = '游戏里失败了可以重来，真的高压没有第二次机会。'

export type TestSafetyLevel = 'never-alone' | 'output-side'

const TEST_LABELS: Record<TestSafetyLevel, { label: string; note: string }> = {
  'never-alone': {
    label: '新手不要独自做',
    note: '这里讲工程师怎么测。真正操作时，要有高压经验的人在场，并使用合适的防护和设备。',
  },
  'output-side': {
    label: '新手先看懂，不要独自做',
    note: '探头接在隔离后的输出侧，但整机由市电供电，输出电流也很大，短路会烧伤人。',
  },
}

/** How each bench test is used on the example design. */
const TESTS_ON_EXAMPLE: Record<string, { level: TestSafetyLevel; use: string }> = {
  'double-pulse': {
    level: 'never-alone',
    use: '测 PFC 功率管的开关损耗。LLC 的功率管是零电压开通，主要看关断。',
  },
  'gate-drive': {
    level: 'never-alone',
    use: '检查全桥上下管的驱动电压、死区和抗干扰能力。',
  },
  'voltage-ripple': {
    level: 'output-side',
    use: '核对输出电容。母线纹波也能这样看，但要换成高压探头。',
  },
  'current-ripple': {
    level: 'never-alone',
    use: '用在 PFC 电感上。LLC 的谐振电流接近正弦波，要看峰值和有效值，不算这里的纹波比。',
  },
  'switching-spike': {
    level: 'never-alone',
    use: '看 PFC 开关节点和同步整流管的尖峰，核对耐压余量。',
  },
  efficiency: {
    level: 'never-alone',
    use: '输入侧要用能测交流有功功率的功率分析仪。效率越高，对精度的要求也越高。',
  },
  'thermal-rise': {
    level: 'never-alone',
    use: '看功率管、磁性元件和母线电容的温度。原边器件带高压，不能用手摸。',
  },
  'dynamic-response': {
    level: 'output-side',
    use: '核对 LLC 的电压环，看负载突变时输出掉多少、多久恢复。',
  },
  ocp: {
    level: 'never-alone',
    use: '核对过流和短路时，能不能在器件损坏之前关断。',
  },
  hipot: {
    level: 'never-alone',
    use: '检验原边和副边、原边和外壳之间的绝缘。做的时候不接市电，但耐压仪输出的是高压。',
  },
}

/** A test without an entry is treated as the strictest level. */
export function safetyOf(testId: string) {
  const entry = TESTS_ON_EXAMPLE[testId]
  const level = entry?.level ?? 'never-alone'
  return { level, ...TEST_LABELS[level], use: entry?.use }
}
