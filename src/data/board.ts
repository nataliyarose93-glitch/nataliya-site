/**
 * The one example board that runs through the course. Pages and lessons read it from here,
 * so changing the board means changing this file and the lesson plans in `course.ts`.
 */
const VOUT = 12
const IOUT = 1

export const EXAMPLE_BOARD = {
  name: '220 V 反激电源',
  topology: '反激',
  input: '220 V 交流',
  output: `${VOUT} V / ${IOUT} A`,
  outputVolts: `${VOUT} V`,
  power: `${VOUT * IOUT} W`,
}

/** `value` is left out until the design work has produced it. Never fill in a guess. */
export const BOARD_SPECS: { label: string; value?: string }[] = [
  { label: '输入', value: EXAMPLE_BOARD.input },
  { label: '输出', value: `隔离 ${EXAMPLE_BOARD.output}（${EXAMPLE_BOARD.power}）` },
  { label: '拓扑', value: EXAMPLE_BOARD.topology },
  { label: '输入电压范围' },
  { label: '适用的安规标准' },
  { label: '工作模式（DCM 或 CCM）' },
  { label: '开关频率' },
  { label: '控制芯片和开关管' },
  { label: '变压器' },
  { label: '效率和纹波指标' },
]
