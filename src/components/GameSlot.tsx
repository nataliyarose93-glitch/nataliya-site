import { Suspense, useState } from 'react'
import { neighbours, type Lesson } from '../data/course'
import { PARAMS } from '../data/params'
import { LEVELS } from '../levels'
import type { Stars } from '../levels/types'
import { recordStars } from '../lib/progress'
import { href } from '../lib/route'
import { GameGuard } from './GameGuard'
import { LessonArt } from './lessonArt'
import { StarRow } from './LevelMarks'

export function GameSlot({ lesson }: { lesson: Lesson }) {
  const [attempt, setAttempt] = useState(0)
  const [won, setWon] = useState<Stars>()
  const Game = LEVELS[lesson.id]?.Game
  const { next } = neighbours(lesson)

  if (!Game) return <PendingGame lesson={lesson} />

  const onComplete = ({ stars }: { stars: Stars }) => {
    setWon(stars)
    recordStars(lesson.id, stars)
  }
  const replay = () => {
    setWon(undefined)
    setAttempt(attempt + 1)
  }

  const loading = <p className="game-loading">正在打开小游戏…</p>
  return (
    <div className="game-slot">
      <GameGuard loading={loading}>
        <Suspense fallback={loading}>
          <Game key={attempt} onComplete={onComplete} />
        </Suspense>
      </GameGuard>
      <div className="game-result" role="status">
        {won ? (
          <>
            <StarRow stars={won} />
            <strong>{won === 3 ? '过关，三颗星' : '过关'}</strong>
            <button type="button" className="btn-outline" onClick={replay}>
              再玩一次
            </button>
            <a className="btn-outline btn-solid" href={next ? href.lesson(next.id) : href.home}>
              {next ? `下一关：${next.title}` : '回到关卡地图'} →
            </a>
          </>
        ) : null}
      </div>
    </div>
  )
}

function PendingGame({ lesson }: { lesson: Lesson }) {
  const { rounds, win, fail, teaches } = lesson.game
  return (
    <div className="game-slot is-pending">
      <div className="game-pending-art">
        <LessonArt lesson={lesson} className="game-art" />
        <p>
          <strong>小游戏制作中</strong>
          <span>做好以后，在这里直接玩</span>
        </p>
      </div>
      <div className="game-idea">
        <h2>这一关打算这样玩</h2>
        <ol className="game-rounds">
          {rounds.map(({ param, task, effect }, i) => {
            const { effect: usual, name, ...rest } = PARAMS[param]
            const unit = 'unit' in rest ? `（${rest.unit}）` : ''
            return (
              <li key={param}>
                <span className="round-no">第 {i + 1} 轮</span>
                <div>
                  <strong>{task}</strong>
                  <p>
                    {effect ?? usual}
                    <span className={`param-tag${teaches.includes(param) ? ' is-new' : ''}`}>
                      {name}
                      {unit}
                      {teaches.includes(param) ? ' · 新' : ' · 学过'}
                    </span>
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
        <dl className="game-ends">
          <div>
            <dt className="is-win">怎样算赢</dt>
            <dd>{win}</dd>
          </div>
          <div>
            <dt className="is-fail">会出什么错</dt>
            <dd>{fail}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
