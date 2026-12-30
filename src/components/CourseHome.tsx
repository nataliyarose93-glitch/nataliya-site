import { BADGES } from '../data/badges'
import { COURSE, lessonCode, MAIN_LESSONS, OPTIONAL_LESSONS, type Lesson } from '../data/course'
import { EXAMPLE } from '../data/example'
import { hasGame } from '../levels'
import type { Stars } from '../levels/types'
import { useProgress } from '../lib/progress'
import { href } from '../lib/route'
import { LessonArt } from './lessonArt'
import { Difficulty, NewParams, StarRow } from './LevelMarks'
import { PowerPicker } from './PowerPicker'
import { PowerView } from './PowerView'
import { SupplyMap } from './SupplyMap'

function LevelCard({
  lesson,
  stars,
  read,
  suggested,
}: {
  lesson: Lesson
  stars?: Stars
  read: boolean
  suggested: boolean
}) {
  return (
    <li>
      <a
        className={`level-node${stars ? ' is-passed' : ''}${suggested ? ' is-next' : ''}`}
        href={href.lesson(lesson.id)}
      >
        <span className="level-node-top">
          <b>{lessonCode(lesson)}</b>
          {suggested ? <em className="next-tag">建议先玩</em> : null}
          {lesson.hazard ? <em className="hazard-tag">高压</em> : null}
        </span>
        <span className="level-node-art" aria-hidden="true">
          <LessonArt lesson={lesson} className="level-node-svg" />
        </span>
        <strong>{lesson.title}</strong>
        <NewParams lesson={lesson} />
        <span className="level-node-foot">
          <Difficulty lesson={lesson} />
          {hasGame(lesson.id) ? (
            <StarRow stars={stars ?? 0} />
          ) : (
            <span className="level-state">{read ? '以前读过' : '制作中'}</span>
          )}
        </span>
      </a>
    </li>
  )
}

export function CourseHome() {
  const { stars, read } = useProgress()
  const open = MAIN_LESSONS.filter((l) => !stars.has(l.id))
  const next = open.find((l) => hasGame(l.id)) ?? open[0] ?? MAIN_LESSONS[0]
  const passed = MAIN_LESSONS.length - open.length
  const total = MAIN_LESSONS.reduce((sum, l) => sum + (stars.get(l.id) ?? 0), 0)

  return (
    <main className="gallery-wrap flow-home">
      <header className="sheet-hero quest-hero">
        <div className="quest-intro">
          <p className="gallery-kicker">开关电源闯关</p>
          <h1 className="flow-title" data-page-title tabIndex={-1}>
            你想造多大的开关电源？
          </h1>
          <p className="sheet-subtitle">选一个功率，看看它为什么要这样造。再一关一关，弄懂里面的每一块。</p>
        </div>
        <PowerPicker />
        <PowerView />
        <div className="quest-go">
          <div className="flow-ctas">
            <a className="btn-outline btn-solid" href={href.lesson(next.id)}>
              {passed > 0 ? '继续' : '开始'}：{lessonCode(next)} {next.title} →
            </a>
            {OPTIONAL_LESSONS[0] ? (
              <a className="btn-outline" href={href.lesson(OPTIONAL_LESSONS[0].id)}>
                零基础？先热身
              </a>
            ) : null}
            <a className="btn-outline" href={href.workflow}>
              有基础？看设计流程
            </a>
          </div>
          <p className="fine-print">不用买器件，也不用接线。</p>
        </div>
        <SupplyMap stars={stars} />
        <div className="quest-score">
          <p className="quest-totals">
            <span>
              <strong>
                {passed}
                <small> / {MAIN_LESSONS.length}</small>
              </strong>
              过关
            </span>
            <span>
              <strong>
                {total}
                <small> / {MAIN_LESSONS.length * 3}</small>
              </strong>
              星星
            </span>
          </p>
          <ul className="badges" aria-label="徽章">
            {BADGES.map((badge) => {
              const earned = badge.earned(stars)
              return (
                <li key={badge.id} className={earned ? 'is-earned' : undefined}>
                  <i aria-hidden="true">{earned ? '★' : ''}</i>
                  <span>
                    <strong>{badge.name}</strong>
                    {earned ? '已获得' : badge.how}
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="fine-print">进度只保存在本机浏览器中。</p>
        </div>
      </header>

      <section id="section-course" className="card-anchor flow-board" aria-labelledby="course-title">
        <div className="course-head">
          <h2 id="course-title" className="result-title">
            关卡地图 <span>主线 {MAIN_LESSONS.length} 关</span>
          </h2>
          <p>
            关卡里的数字都用 {EXAMPLE.power} 这个例子，不跟着上面选的功率变。每一关都开着，可以跳着玩。第一次来，先看<a className="text-link" href={href.start}>开始前</a>
            。不懂的词，查<a className="text-link" href={href.glossary()}>术语表</a>。
          </p>
        </div>
        {COURSE.map((part) => (
          <section key={part.id} className="course-part" data-tone={part.tone} aria-label={part.name}>
            <header className="phase-head">
              <span className="phase-idx">{part.optional ? '选学' : `${part.lessons.length} 关`}</span>
              <strong>{part.name}</strong>
              <span className="phase-note">{part.note}</span>
            </header>
            <ol className="level-map">
              {part.lessons.map((lesson) => (
                <LevelCard
                  key={lesson.id}
                  lesson={lesson}
                  stars={stars.get(lesson.id)}
                  read={read.has(lesson.id)}
                  suggested={lesson === next}
                />
              ))}
            </ol>
          </section>
        ))}
      </section>
    </main>
  )
}
