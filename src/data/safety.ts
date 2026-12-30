/** Lessons that deal with the mains side: `study` never powers the board, `on-site` does. */
export type MainsLevel = 'study' | 'on-site'

export const MAINS: Record<MainsLevel, { label: string; note: string }> = {
  study: {
    label: '市电高压',
    note: '这一课讲到直接接市电的原边，碰到会触电，可能致命。这里的动手做只用低压、仿真或断电操作，不接市电。',
  },
  'on-site': {
    label: '市电高压 · 要有经验的人在场',
    note: '板子要接市电。没有有经验的人在现场，就不要通电。具体步骤通过独立安全复核以后，才会写出来。',
  },
}

export type TestSafetyLevel = 'never-alone' | 'output-side'

const TEST_LABELS: Record<TestSafetyLevel, { label: string; note: string }> = {
  'never-alone': {
    label: '新手不要独自做',
    note: '需要有经验的人在场，并使用合适的防护和设备。看懂可以，不要一个人动手。',
  },
  'output-side': {
    label: '只测输出侧，也要有经验的人在场',
    note: '示例板由市电供电，通电时原边的裸露金属都带高压。探头只接隔离后的输出侧。',
  },
}

type TestFit = {
  level: TestSafetyLevel
  /** Whether the test belongs to the example board, and why. */
  applies: boolean
  reason: string
}

const TESTS_ON_BOARD: Record<string, TestFit> = {
  'double-pulse': {
    level: 'never-alone',
    applies: false,
    reason: '它用来测半桥里的开关损耗，单管的小功率反激不需要做。',
  },
  'gate-drive': {
    level: 'never-alone',
    applies: false,
    reason: '要等控制芯片选定。开关管如果在芯片里面，就量不到栅极。',
  },
  'voltage-ripple': {
    level: 'output-side',
    applies: true,
    reason: '核对输出电容选得够不够。',
  },
  'current-ripple': {
    level: 'never-alone',
    applies: true,
    reason: '借用它的电流测法，看原边电流波形，判断变压器有没有饱和。反激不用算这里的纹波比。',
  },
  'switching-spike': {
    level: 'never-alone',
    applies: true,
    reason: '看漏感引起的关断尖峰，核对 RCD 吸收和开关管耐压。',
  },
  efficiency: {
    level: 'never-alone',
    applies: true,
    reason: '输入侧接市电，要用能测交流有功功率的功率计。',
  },
  'thermal-rise': {
    level: 'never-alone',
    applies: true,
    reason: '看开关管、变压器和输出二极管的温度。原边器件带高压，不能用手摸。',
  },
  'dynamic-response': {
    level: 'output-side',
    applies: true,
    reason: '核对光耦反馈和环路补偿。',
  },
  ocp: {
    level: 'never-alone',
    applies: true,
    reason: '核对过流和短路时能不能安全关断。',
  },
  hipot: {
    level: 'never-alone',
    applies: true,
    reason: '直接检验原边和副边之间的绝缘。做的时候板子不接市电，但耐压仪输出的是高压。',
  },
}

/** A test without an entry is treated as the strictest level. */
export function safetyOf(testId: string) {
  const fit = TESTS_ON_BOARD[testId]
  const level = fit?.level ?? 'never-alone'
  return { level, ...TEST_LABELS[level], applies: fit?.applies ?? false, reason: fit?.reason ?? '' }
}

export const BOARD_TESTS = Object.keys(TESTS_ON_BOARD).filter((id) => TESTS_ON_BOARD[id].applies)
