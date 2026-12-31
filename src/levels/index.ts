import { BRIDGE } from './bridge'
import { BUCK } from './buck'
import { CAPACITOR } from './capacitor'
import { FIRST_LED } from './firstLed'
import { FLYBACK } from './flyback'
import { GATE_DRIVE } from './gateDrive'
import { HOW_SMPS_WORKS } from './howSmpsWorks'
import { INDUCTOR } from './inductor'
import { INDUCTOR_DESIGN } from './inductorDesign'
import { LLC } from './llc'
import { MAGNETICS_BASICS } from './magneticsBasics'
import { MOSFET_PWM } from './mosfetPwm'
import { PFC } from './pfc'
import { PHASE_SHIFT } from './phaseShift'
import { POWER_STAGE } from './powerStage'
import { POWER_DEVICES } from './powerDevices'
import { SAFETY_SPACING } from './safetySpacing'
import { SPEC } from './spec'
import { TRANSFORMER_DESIGN } from './transformerDesign'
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
  'phase-shift': PHASE_SHIFT,
  'power-stage': POWER_STAGE,
  spec: SPEC,
  'safety-spacing': SAFETY_SPACING,
  'power-devices': POWER_DEVICES,
  'gate-drive-design': GATE_DRIVE,
  'magnetics-basics': MAGNETICS_BASICS,
  'inductor-design': INDUCTOR_DESIGN,
  'transformer-design': TRANSFORMER_DESIGN,
}

export const hasGame = (id: string) => LEVELS[id]?.Game !== undefined
