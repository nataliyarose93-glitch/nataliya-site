import { lazy, type ComponentType } from 'react'

export type LessonGameProps = { onComplete?: (result: { stars: number }) => void }

/** Mini-games by lesson id. Each one loads only when its lesson opens. */
export const GAMES: Record<string, ComponentType<LessonGameProps> | undefined> = {
  'how-smps-works': lazy(() => import('./how-smps-works/SmpsGame')),
}
