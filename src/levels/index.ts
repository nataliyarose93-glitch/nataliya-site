import { BRIDGE } from './bridge'
import { CAPACITOR } from './capacitor'
import { FIRST_LED } from './firstLed'
import { FLYBACK } from './flyback'
import { HOW_SMPS_WORKS } from './howSmpsWorks'
import { INDUCTOR } from './inductor'
import { MOSFET_PWM } from './mosfetPwm'
import type { LevelContent } from './types'

/** Games and written text by lesson id. To add a game: `llc: { Game: LlcGame }`. */
export const LEVELS: Record<string, LevelContent> = {
  'first-led': FIRST_LED,
  'how-smps-works': HOW_SMPS_WORKS,
  capacitor: CAPACITOR,
  inductor: INDUCTOR,
  'mosfet-pwm': MOSFET_PWM,
  flyback: FLYBACK,
  bridge: BRIDGE,
}

export const hasGame = (id: string) => LEVELS[id]?.Game !== undefined
