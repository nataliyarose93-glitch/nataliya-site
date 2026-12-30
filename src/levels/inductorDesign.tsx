import { lazy } from 'react'
import type { LevelContent } from './types'

export const INDUCTOR_DESIGN: LevelContent = {
  Game: lazy(() => import('../games/inductor-design/ChokeGame')),
}
