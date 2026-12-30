import type { StageId } from './workflow'

export type CalcField = {
  key: string
  label: string
  unit: string
  value: number
  min: number
  max: number
  step: number
}

export type CalcResult = {
  label: string
  value: number
  unit: string
  tone?: 'warn'
}

export type CalcOutcome = {
  results: CalcResult[]
  /** Shown when the entered values leave the model's validity range. */
  alert?: string
}

export type Calculator = {
  title: string
  fields: CalcField[]
  compute: (v: Record<string, number>) => CalcOutcome
  note: string
}

/** One calculator per stage. All inputs are strictly positive unless `min` allows otherwise. */
export const CALCULATORS: Record<StageId, Calculator> = {
  requirements: {
    title: '损耗与热预算',
    fields: [
      { key: 'pout', label: '输出功率', unit: 'W', value: 120, min: 1, max: 10000, step: 1 },
      { key: 'eta', label: '目标效率', unit: '%', value: 94, min: 50, max: 99.9, step: 0.1 },
      { key: 'vin', label: '最低输入电压（直流）', unit: 'V', value: 36, min: 1, max: 1500, step: 1 },
      { key: 'tamb', label: '最高环境温度', unit: '°C', value: 50, min: -40, max: 125, step: 1 },
      { key: 'tmax', label: '热点温度上限', unit: '°C', value: 100, min: 0, max: 200, step: 1 },
    ],
    compute: ({ pout, eta, vin, tamb, tmax }) => {
      const loss = pout * (100 / eta - 1)
      return {
        results: [
          { label: '总损耗', value: loss, unit: 'W' },
          { label: '最大输入电流', value: pout / ((eta / 100) * vin), unit: 'A' },
          { label: '允许温升', value: tmax - tamb, unit: 'K' },
          { label: '允许总热阻', value: (tmax - tamb) / loss, unit: 'K/W' },
        ],
        alert: tmax <= tamb ? '热点温度上限必须高于环境温度。' : undefined,
      }
    },
    note: '热阻按“全部损耗集中于一个热源”计算，适合判断散热方案是否可行，不能代替逐器件的热计算。输入是交流时，电压填有效值，算出的电流还要再除以功率因数。',
  },
  'circuit-design': {
    title: 'Buck 功率级',
    fields: [
      { key: 'vin', label: '最高输入电压', unit: 'V', value: 48, min: 1, max: 1000, step: 1 },
      { key: 'vout', label: '输出电压', unit: 'V', value: 12, min: 0.5, max: 900, step: 0.1 },
      { key: 'iout', label: '输出电流', unit: 'A', value: 10, min: 0.1, max: 500, step: 0.1 },
      { key: 'fsw', label: '开关频率', unit: 'kHz', value: 200, min: 10, max: 3000, step: 10 },
      { key: 'l', label: '电感量', unit: 'µH', value: 15, min: 0.05, max: 5000, step: 0.05 },
      { key: 'c', label: '输出电容（有效容值）', unit: 'µF', value: 200, min: 1, max: 20000, step: 1 },
      { key: 'esr', label: '输出电容 ESR', unit: 'mΩ', value: 3, min: 0, max: 1000, step: 0.1 },
    ],
    compute: ({ vin, vout, iout, fsw, l, c, esr }) => {
      const d = vout / vin
      const ripple = (vout * (1 - d)) / (l * 1e-6 * fsw * 1e3)
      const alert =
        vout >= vin
          ? 'Buck 的输出电压必须低于输入电压。'
          : ripple / 2 > iout
            ? '纹波的一半已超过输出电流：二极管整流时会进入断续模式，占空比与纹波公式不再适用。'
            : undefined
      return {
        results: [
          { label: '占空比', value: d * 100, unit: '%' },
          { label: '电感纹波（峰峰值）', value: ripple, unit: 'A' },
          {
            label: '纹波占输出电流',
            value: (ripple / iout) * 100,
            unit: '%',
            tone: ripple / iout > 0.4 ? 'warn' : undefined,
          },
          { label: '电感峰值电流', value: iout + ripple / 2, unit: 'A' },
          { label: '容性纹波', value: (ripple / (8 * fsw * 1e3 * c * 1e-6)) * 1e3, unit: 'mV' },
          { label: 'ESR 纹波', value: ripple * esr, unit: 'mV' },
        ],
        alert,
      }
    },
    note: '适用于 CCM 的 Buck，忽略管压降、ESL 和开关噪声。纹波比例超过 40% 时标为提醒，不代表设计不可用。',
  },
  'component-selection': {
    title: 'MOSFET 损耗与结温',
    fields: [
      { key: 'irms', label: '沟道有效值电流', unit: 'A', value: 15, min: 0, max: 1000, step: 0.1 },
      { key: 'rds', label: '高温 Rds(on)', unit: 'mΩ', value: 12, min: 0.1, max: 5000, step: 0.1 },
      { key: 'esw', label: 'Eon + Eoff', unit: 'µJ', value: 20, min: 0, max: 100000, step: 1 },
      { key: 'fsw', label: '开关频率', unit: 'kHz', value: 200, min: 1, max: 3000, step: 1 },
      { key: 'tc', label: '壳温', unit: '°C', value: 90, min: -40, max: 175, step: 1 },
      { key: 'rth', label: 'RthJC', unit: 'K/W', value: 1, min: 0.01, max: 50, step: 0.01 },
      { key: 'tj', label: '目标结温上限', unit: '°C', value: 125, min: 25, max: 200, step: 1 },
    ],
    compute: ({ irms, rds, esw, fsw, tc, rth, tj }) => {
      const cond = irms * irms * rds * 1e-3
      const sw = esw * 1e-6 * fsw * 1e3
      const junction = tc + (cond + sw) * rth
      return {
        results: [
          { label: '导通损耗', value: cond, unit: 'W' },
          { label: '开关损耗', value: sw, unit: 'W' },
          { label: '合计', value: cond + sw, unit: 'W' },
          { label: '估算结温', value: junction, unit: '°C', tone: junction > tj ? 'warn' : undefined },
          { label: '距目标上限', value: tj - junction, unit: 'K', tone: junction > tj ? 'warn' : undefined },
        ],
      }
    },
    note: '适用于稳态硬开关单管，不含驱动损耗、体二极管损耗和未计入 Eon 的反向恢复。Rds(on) 应取估算结温下的值，两者需要迭代。',
  },
  schematic: {
    title: '栅极驱动与自举',
    fields: [
      { key: 'qg', label: '栅极总电荷 Qg', unit: 'nC', value: 60, min: 0.5, max: 10000, step: 0.5 },
      { key: 'dv', label: '驱动总摆幅 ΔVgs', unit: 'V', value: 12, min: 2, max: 40, step: 0.5 },
      { key: 'fsw', label: '开关频率', unit: 'kHz', value: 200, min: 1, max: 3000, step: 1 },
      { key: 'r', label: '驱动回路总电阻', unit: 'Ω', value: 5, min: 0.2, max: 200, step: 0.1 },
      { key: 'droop', label: '自举允许压降', unit: 'V', value: 0.2, min: 0.02, max: 3, step: 0.01 },
    ],
    compute: ({ qg, dv, fsw, r, droop }) => ({
      results: [
        { label: '峰值驱动电流上限', value: dv / r, unit: 'A' },
        { label: '单管驱动功率', value: qg * 1e-9 * dv * fsw * 1e3 * 1e3, unit: 'mW' },
        { label: '驱动电源平均电流', value: qg * 1e-9 * fsw * 1e3 * 1e3, unit: 'mA' },
        { label: '自举电容下限（仅 Qg）', value: qg / droop, unit: 'nF' },
      ],
    }),
    note: '总电阻含驱动芯片输出电阻、外接 Rg 和管内 Rg。自举下限只计 Qg，实际还要加入高侧静态电流和漏电，并按有效容值留数倍余量。',
  },
  'pcb-layout': {
    title: '换流回路尖峰与振铃',
    fields: [
      { key: 'lloop', label: '换流回路电感', unit: 'nH', value: 10, min: 0.1, max: 500, step: 0.1 },
      { key: 'didt', label: '关断 di/dt', unit: 'A/ns', value: 3, min: 0.01, max: 100, step: 0.01 },
      { key: 'vbus', label: '母线电压', unit: 'V', value: 48, min: 1, max: 1500, step: 1 },
      { key: 'vrated', label: '器件额定 Vds', unit: 'V', value: 100, min: 10, max: 3300, step: 5 },
      { key: 'coss', label: '等效电容', unit: 'pF', value: 500, min: 5, max: 50000, step: 5 },
    ],
    compute: ({ lloop, didt, vbus, vrated, coss }) => {
      const over = lloop * didt
      const peak = vbus + over
      const ratio = (peak / vrated) * 100
      return {
        results: [
          { label: '感应过压', value: over, unit: 'V' },
          { label: '估算峰值电压', value: peak, unit: 'V' },
          { label: '占额定电压', value: ratio, unit: '%', tone: ratio > 80 ? 'warn' : undefined },
          {
            label: '振铃频率',
            value: 1 / (2 * Math.PI * Math.sqrt(lloop * 1e-9 * coss * 1e-12)) / 1e6,
            unit: 'MHz',
          },
        ],
        alert: peak > vrated ? '估算峰值已超过器件额定电压。' : undefined,
      }
    },
    note: '一阶估算，用于比较布局方案，不能代替实测。默认值是 48 V 低压示例；算约 400 V 的母线时，母线电压和器件额定值要一起改。提醒线按额定电压的 80% 设置，实际以所用降额规范为准。',
  },
  'bring-up': {
    title: '母线放电时间',
    fields: [
      { key: 'c', label: '母线电容', unit: 'µF', value: 2000, min: 0.1, max: 100000, step: 0.1 },
      { key: 'v0', label: '初始电压', unit: 'V', value: 400, min: 1, max: 1500, step: 1 },
      { key: 'r', label: '放电电阻', unit: 'kΩ', value: 47, min: 0.01, max: 10000, step: 0.01 },
      { key: 'vs', label: '目标电压', unit: 'V', value: 60, min: 1, max: 1000, step: 1 },
    ],
    compute: ({ c, v0, r, vs }) => ({
      results: [
        { label: '放电时间', value: r * 1e3 * c * 1e-6 * Math.log(v0 / vs), unit: 's' },
        { label: '初始储能', value: 0.5 * c * 1e-6 * v0 * v0, unit: 'J' },
        { label: '电阻最大功耗', value: (v0 * v0) / (r * 1e3), unit: 'W' },
      ],
      alert: vs >= v0 ? '目标电压应低于初始电压。' : undefined,
    }),
    note: '默认目标 60 V 仅为示例，安全电压以适用标准为准。计算结果不能代替测量，触碰前必须用仪表确认已放电。电容按正公差取值；放电电阻可能开路，电解电容放电后电压还会回升，动手前要再测一次。',
  },
  validation: {
    title: '测量链上升时间',
    fields: [
      { key: 'tr', label: '信号上升时间（10%～90%）', unit: 'ns', value: 5, min: 0.1, max: 10000, step: 0.1 },
      { key: 'scope', label: '示波器带宽', unit: 'MHz', value: 500, min: 10, max: 20000, step: 10 },
      { key: 'probe', label: '探头带宽', unit: 'MHz', value: 200, min: 1, max: 20000, step: 1 },
    ],
    compute: ({ tr, scope, probe }) => {
      const sys = Math.hypot(350 / scope, 350 / probe)
      const meas = Math.hypot(tr, sys)
      const err = (meas / tr - 1) * 100
      return {
        results: [
          { label: '信号等效带宽', value: 350 / tr, unit: 'MHz' },
          { label: '测量链上升时间', value: sys, unit: 'ns' },
          { label: '预计读数', value: meas, unit: 'ns' },
          { label: '上升时间误差', value: err, unit: '%', tone: err > 10 ? 'warn' : undefined },
        ],
      }
    },
    note: '按系数 0.35 和高斯响应估算；平坦响应的示波器应改用厂商给出的上升时间或系统带宽。误差超过 10% 时标为提醒，可换用更高带宽的探头或示波器。',
  },
  production: {
    title: '输出电压公差',
    fields: [
      { key: 'vref', label: '基准电压', unit: 'V', value: 0.8, min: 0.1, max: 10, step: 0.01 },
      { key: 'r1', label: '上分压电阻 R1', unit: 'kΩ', value: 140, min: 0.1, max: 10000, step: 0.1 },
      { key: 'r2', label: '下分压电阻 R2', unit: 'kΩ', value: 10, min: 0.1, max: 10000, step: 0.1 },
      { key: 'tref', label: '基准误差 ±', unit: '%', value: 1, min: 0, max: 10, step: 0.05 },
      { key: 'tr', label: '电阻误差 ±', unit: '%', value: 1, min: 0, max: 20, step: 0.05 },
    ],
    compute: ({ vref, r1, r2, tref, tr }) => {
      const out = (kv: number, k1: number, k2: number) => vref * kv * (1 + (r1 * k1) / (r2 * k2))
      const e = tref / 100
      const er = tr / 100
      const nominal = out(1, 1, 1)
      const weight = 1 - vref / nominal
      return {
        results: [
          { label: '标称输出', value: nominal, unit: 'V' },
          { label: '最坏下限', value: out(1 - e, 1 - er, 1 + er), unit: 'V' },
          { label: '最坏上限', value: out(1 + e, 1 + er, 1 - er), unit: 'V' },
          { label: '平方和估算 ±', value: Math.hypot(tref, weight * tr, weight * tr), unit: '%' },
        ],
      }
    },
    note: '最坏值为三项误差同时取极限的结果；平方和假设各误差相互独立。两者都不含温漂、老化和负载调整率。',
  },
}
