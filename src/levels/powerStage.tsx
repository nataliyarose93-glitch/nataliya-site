import { lazy } from 'react'
import type { LevelContent } from './types'

export const POWER_STAGE: LevelContent = {
  Game: lazy(() => import('../games/power-stage/PowerStageGame')),
}
