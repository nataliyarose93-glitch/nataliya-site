/**
 * The one example design that runs through the course. Pages and lessons read it from here,
 * so changing the design means changing this file and the lesson plans in `course.ts`.
 */
const POWER_KW = 3
const VOUT = 48

export const EXAMPLE = {
  name: `${POWER_KW} kW 开关电源`,
  input: '单相 220 V 交流',
  bus: '约 400 V',
  topology: 'PFC + 全桥 LLC',
  outputVolts: `${VOUT} V`,
  outputAmps: `${(POWER_KW * 1000) / VOUT} A`,
  power: `${POWER_KW} kW`,
}

/** `value` is left out until the design work has produced it. Never fill in a guess. */
export const EXAMPLE_SPECS: { label: string; value?: string }[] = [
  { label: '输入', value: EXAMPLE.input },
  { label: '直流母线', value: `${EXAMPLE.bus}，由 PFC 提供` },
  { label: '隔离变换', value: '全桥 LLC' },
  { label: '输出', value: `隔离 ${EXAMPLE.outputVolts}，${EXAMPLE.power}（满载 ${EXAMPLE.outputAmps}）` },
  { label: '输入电压范围', value: `176 到 264 V 交流。206 V 以上能输出 ${EXAMPLE.power}，再低就少输出` },
  { label: '适用的安规和 EMC 标准' },
  { label: 'PFC 的电路结构' },
  { label: '开关频率和谐振参数' },
  { label: '功率管和驱动' },
  { label: '变压器和电感' },
  { label: '效率、纹波和保持时间' },
  { label: '散热方式' },
]
