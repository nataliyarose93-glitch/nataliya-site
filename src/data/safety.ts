/**
 * `theory` levels deal with mains or bus voltage on paper, `theory-800` with a bus of about
 * 800 V as well; `bench` levels simulate live work. The page shows these notes outside the
 * game, so no game can hide them.
 */
export type HazardLevel = 'theory' | 'theory-800' | 'bench'

export const HAZARDS: Record<HazardLevel, { label: string; note: string }> = {
  theory: {
    label: '高压',
    note: '这一关涉及市电或约 400 V 的直流母线，碰到可能致命。这里不用接线，也不要照着接。',
  },
  'theory-800': {
    label: '高压 · 最高 880 V',
    note: '这一关涉及约 400 V 和 800 V 的直流母线，碰到可能致命。800 V 更危险：电弧拉得更长、更难熄灭，普通的表笔和工具也未必扛得住。这里不用接线，也不要照着接。',
  },
  bench: {
    label: '高压 · 只看流程，不要照做',
    note: '这里讲的是工程师的做法，不是给你照着操作的步骤。只有受过高压培训并得到许可的人才能操作，而且不能独自做。',
  },
}

/** Said on every hazardous level, next to the game. */
export const GAME_IS_NOT_REAL = '游戏里失败了可以重来，真的高压没有第二次机会。过关也不等于有资格操作高压。'

export type TestSafetyLevel = 'never-alone' | 'output-side'

const TEST_LABELS: Record<TestSafetyLevel, { label: string; note: string }> = {
  'never-alone': {
    label: '新手不要独自做',
    note: '这里讲工程师怎么测。只有受过高压培训并得到许可的人才能操作，而且不能独自做。',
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
    use: '母线断电时，检查全桥上下管的驱动电压、死区和互锁。',
  },
  'voltage-ripple': {
    level: 'output-side',
    use: '核对 48 V 输出电容。母线在市电侧，不能用这里的接法：短地弹簧、同轴线和普通高压探头的地都接大地，会造成短路。',
  },
  'current-ripple': {
    level: 'never-alone',
    use: '用在 PFC 电感上。LLC 的谐振电流接近正弦波，要看峰值和有效值，不算这里的纹波比。',
  },
  'switching-spike': {
    level: 'never-alone',
    use: '看 PFC 开关节点和同步整流管的尖峰，核对耐压余量。原边只能用高压差分探头或光隔离探头。',
  },
  efficiency: {
    level: 'never-alone',
    use: '输入侧要用能测交流有功功率的功率分析仪。效率越高，对精度的要求也越高。',
  },
  'thermal-rise': {
    level: 'never-alone',
    use: '看功率管、磁性元件和母线电容的温度。原边器件带高压，不能用手摸，也不能贴普通热电偶。',
  },
  'dynamic-response': {
    level: 'output-side',
    use: '核对 LLC 的电压环，看负载突变时输出掉多少、多久恢复。',
  },
  ocp: {
    level: 'never-alone',
    use: '核对过流时，能不能在器件损坏之前关断。这一页不包括直接短路输出的试验。',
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
