import type { Stars } from '../levels/types'
import { COURSE, MAIN_LESSONS } from './course'

export type Badge = { id: string; name: string; how: string; earned: (stars: ReadonlyMap<string, Stars>) => boolean }

const all = (ids: string[]) => (stars: ReadonlyMap<string, Stars>) => ids.every((id) => stars.has(id))
const FULL_STARS = 10

export const BADGES: Badge[] = [
  { id: 'first', name: '第一次过关', how: '通过任意一关', earned: (stars) => stars.size > 0 },
  {
    id: 'foundation',
    name: '基础扎实',
    how: `通过${COURSE[0].name}全部关卡`,
    earned: all(COURSE[0].lessons.map((l) => l.id)),
  },
  {
    id: 'magnetics',
    name: '绕线高手',
    how: '通过三个磁性元件关卡',
    earned: all(['magnetics-basics', 'inductor-design', 'transformer-design']),
  },
  {
    id: 'safety',
    name: '安全把关人',
    how: '通过绝缘距离和高压安全',
    earned: all(['safety-spacing', 'mains-safety']),
  },
  {
    id: 'stars',
    name: '精益求精',
    how: `在 ${FULL_STARS} 关里拿到三颗星`,
    earned: (stars) => [...stars.values()].filter((n) => n === 3).length >= FULL_STARS,
  },
  {
    id: 'accepted',
    name: '整机合格',
    how: `通过最后一关：${MAIN_LESSONS[MAIN_LESSONS.length - 1].title}`,
    earned: all([MAIN_LESSONS[MAIN_LESSONS.length - 1].id]),
  },
]
