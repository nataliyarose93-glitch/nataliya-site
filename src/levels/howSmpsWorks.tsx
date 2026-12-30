import { lazy } from 'react'
import type { LevelContent } from './types'

export const HOW_SMPS_WORKS: LevelContent = {
  Game: lazy(() => import('../games/how-smps-works/SmpsGame')),
  found: (
    <ul className="prose">
      <li>开关只会“通”和“断”。接通的时间占得越多，输出越高。</li>
      <li>输入电压变了，改一改占空比，输出就能稳住，多余的电压也不会变成热。</li>
      <li>开关得越快，电压越平稳，开关自己也越热。</li>
    </ul>
  ),
}
