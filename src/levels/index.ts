import { CAPACITOR } from './capacitor'
import { FIRST_LED } from './firstLed'
import { HOW_SMPS_WORKS } from './howSmpsWorks'
import { INDUCTOR } from './inductor'
import { MOSFET_PWM } from './mosfetPwm'
import { TRANSFORMER_DESIGN } from './transformerDesign'
import type { LevelContent } from './types'

/** Games and written text by lesson id. To add a game: `llc: { Game: LlcGame }`. */
export const LEVELS: Record<string, LevelContent> = {
  'first-led': FIRST_LED,
  'how-smps-works': HOW_SMPS_WORKS,
  capacitor: CAPACITOR,
  inductor: INDUCTOR,
  'mosfet-pwm': MOSFET_PWM,
  'transformer-design': TRANSFORMER_DESIGN,
}

export const hasGame = (id: string) => LEVELS[id]?.Game !== undefined
