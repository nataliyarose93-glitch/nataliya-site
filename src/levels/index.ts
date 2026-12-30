import { FIRST_LED } from './firstLed'
import type { LevelContent } from './types'

/** Games and written text by lesson id. To add a game: `llc: { Game: LlcGame }`. */
export const LEVELS: Record<string, LevelContent> = {
  'first-led': FIRST_LED,
}

export const hasGame = (id: string) => LEVELS[id]?.Game !== undefined
