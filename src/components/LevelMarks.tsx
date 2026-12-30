import { difficultyOf, taughtNames, type Lesson } from '../data/course'
import type { Stars } from '../levels/types'

export function StarRow({ stars }: { stars: Stars | 0 }) {
  return (
    <span className="stars" role="img" aria-label={stars ? `得到 ${stars} 颗星，共 3 颗` : '还没通关'}>
      {[1, 2, 3].map((n) => (
        <i key={n} className={n <= stars ? 'is-lit' : undefined} aria-hidden="true">
          ★
        </i>
      ))}
    </span>
  )
}

export function Difficulty({ lesson }: { lesson: Lesson }) {
  const { level, max, name } = difficultyOf(lesson)
  return (
    <span className="difficulty">
      <span className="difficulty-bars" aria-hidden="true">
        {Array.from({ length: max }, (_, i) => (
          <i key={i} className={i < level ? 'is-on' : undefined} />
        ))}
      </span>
      <span className="sr-only">难度</span>
      {name}
    </span>
  )
}

export function NewParams({ lesson }: { lesson: Lesson }) {
  const names = taughtNames(lesson)
  return names.length > 0 ? (
    <span className="new-params">
      <b>新参数</b> {names.join('、')}
    </span>
  ) : (
    <span className="new-params">不加新参数，全用学过的</span>
  )
}
