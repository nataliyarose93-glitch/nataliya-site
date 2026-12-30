import type { ComponentType, ReactNode } from 'react'

export type Stars = 1 | 2 | 3

export type GameProps = {
  /**
   * Call it once per win, never for a failed attempt. One star is a pass, three is a design with
   * good margins. The page keeps the best result, shows the stars and offers a replay, which mounts
   * the game again from the start.
   */
  onComplete: (result: { stars: Stars }) => void
}

/** What a level shows. Anything missing falls back to the plan in `course.ts`. */
export type LevelContent = {
  /** A level without a game cannot be passed and shows no stars. */
  Game?: ComponentType<GameProps>
  /** 你刚才发现了: a few short sentences. */
  found?: ReactNode
  /** 动手做: only the optional battery level has one. */
  do?: ReactNode
  /** 公式与算例, folded away. */
  example?: ReactNode
  /** 常见错误, folded away. */
  mistakes?: ReactNode
}
