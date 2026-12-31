import { lazy } from 'react'
import type { LevelContent } from './types'

export const GATE_DRIVE: LevelContent = {
  Game: lazy(() => import('../games/gate-drive/GateGame')),
}
