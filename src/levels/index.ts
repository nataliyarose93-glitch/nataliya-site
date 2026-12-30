import { BRIDGE } from './bridge'
import { BUCK } from './buck'
import { CAPACITOR } from './capacitor'
import { FIRST_LED } from './firstLed'
import { FLYBACK } from './flyback'
import { GATE_DRIVE } from './gateDrive'
import { HOW_SMPS_WORKS } from './howSmpsWorks'
import { INDUCTOR } from './inductor'
import { LLC } from './llc'
import { MOSFET_PWM } from './mosfetPwm'
import { PFC } from './pfc'
import { POWER_DEVICES } from './powerDevices'
import type { LevelContent } from './types'

/** Games and written text by lesson id. To add a game: `'<lesson id>': { Game }`. */
export const LEVELS: Record<string, LevelContent> = {
  'first-led': FIRST_LED,
  'how-smps-works': HOW_SMPS_WORKS,
  capacitor: CAPACITOR,
  inductor: INDUCTOR,
  'mosfet-pwm': MOSFET_PWM,
  buck: BUCK,
  pfc: PFC,
  flyback: FLYBACK,
  bridge: BRIDGE,
  llc: LLC,
  'power-devices': POWER_DEVICES,
  'gate-drive-design': GATE_DRIVE,
}

export const hasGame = (id: string) => LEVELS[id]?.Game !== undefined
