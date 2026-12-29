export type SafetyLevel = 'never-alone' | 'board-only' | 'read-only'

const LABELS: Record<SafetyLevel, { label: string; note: string }> = {
  'never-alone': {
    label: '新手不要独自做',
    note: '需要有经验的人在场，并使用合适的防护和设备。看懂可以，不要一个人动手。',
  },
  'board-only': {
    label: '新手只在 12 V 示例板上做',
    note: '本页也讲到市电产品和高压母线，那些场合新手不要去测。',
  },
  'read-only': {
    label: '新手先只看不做',
    note: '示例板的开关管在芯片里面，量不到栅极。',
  },
}

const LEVELS: Record<string, SafetyLevel> = {
  'double-pulse': 'never-alone',
  hipot: 'never-alone',
  'switching-spike': 'never-alone',
  ocp: 'never-alone',
  'voltage-ripple': 'board-only',
  'current-ripple': 'board-only',
  efficiency: 'board-only',
  'thermal-rise': 'board-only',
  'dynamic-response': 'board-only',
  'gate-drive': 'read-only',
}

/** A test without an entry is treated as the strictest level. */
export function safetyOf(testId: string) {
  const level = LEVELS[testId] ?? 'never-alone'
  return { level, ...LABELS[level] }
}
