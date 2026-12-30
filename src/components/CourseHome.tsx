import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BADGES } from '../data/badges'
import { COURSE, lessonCode, MAIN_LESSONS, OPTIONAL_LESSONS, type Lesson } from '../data/course'
import { EXAMPLE } from '../data/example'
import { planAt, powerText } from '../data/power'
import { hasGame } from '../levels'
import type { Stars } from '../levels/types'
import { usePower } from '../lib/power'
import { useProgress } from '../lib/progress'
import { href } from '../lib/route'
import { Fold } from './Fold'
import { LessonArt } from './lessonArt'
import { Difficulty, NewParams, StarRow } from './LevelMarks'
import { PowerPicker } from './PowerPicker'
import { PowerSources } from './PowerSources'
import { SupplyExtras, SupplyMap } from './SupplyMap'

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

/** What was open when the visitor left for a level, so that going back finds the same page. */
const leftOpen = new Set<string>()

type MoreProps = {
  title: string
  note: string
  id: string
  /** Changes to true when an address points here. */
  wanted?: boolean
  children: ReactNode
}

function More({ title, note, id, wanted = false, children }: MoreProps) {
  const [open, setOpen] = useState(wanted || leftOpen.has(id))
  const [seen, setSeen] = useState(wanted)
  if (seen !== wanted) {
    setSeen(wanted)
    if (wanted) setOpen(true)
  }
  return (
    <details
      id={`section-${id}`}
      className="home-more card-anchor"
      open={open}
      onToggle={(e) => {
        const now = e.currentTarget.open
        setOpen(now)
        if (now) leftOpen.add(id)
        else leftOpen.delete(id)
      }}
    >
      <summary>
        <h2>{title}</h2>
        <span>{note}</span>
      </summary>
      <div>{children}</div>
    </details>
  )
}

export function CourseHome({ section }: { section?: string }) {
  const { stars, read } = useProgress()
  const open = MAIN_LESSONS.filter((l) => !stars.has(l.id))
  const next = open.find((l) => hasGame(l.id)) ?? open[0] ?? MAIN_LESSONS[0]
  const passed = MAIN_LESSONS.length - open.length
  const total = MAIN_LESSONS.reduce((sum, l) => sum + (stars.get(l.id) ?? 0), 0)

  const watts = usePower()
  const plan = watts === null ? null : planAt(watts)
  const [picking, setPicking] = useState(watts === null)
  /** Two states, one focus each: picking a power, or looking at what it takes. */
  const picked = plan !== null && !picking

  const stage = useRef<HTMLElement>(null)
  const was = useRef(picked)
  useEffect(() => {
    const box = stage.current
    if (!box || was.current === picked) return
    was.current = picked
    // The control that was just used may have folded away with the focus in it.
    const at = document.activeElement
    if (!at || at === document.body || at.closest('[inert]')) {
      const find = (what: string) => box.querySelector<HTMLElement>(what)
      const to = picked ? find('[data-page-title]') : (find('[aria-pressed=true]') ?? find('input[type=range]'))
      to?.focus({ preventScroll: true })
    }
    if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' })
  }, [picked])

  const Question = picked ? 'p' : 'h1'
  return (
    <main className="gallery-wrap home">
      <section ref={stage} className={`home-stage card-anchor${picked ? ' is-picked' : ''}`}>
        <Fold open={!picked}>
          <Question className="home-question" data-page-title={picked ? undefined : true} tabIndex={-1}>
            你想造多大的开关电源？
          </Question>
          <p className="home-hint">拖一拖，或者点一个，看看里面。</p>
        </Fold>
        <PowerPicker open={!picked} onDone={() => setPicking(false)} onReopen={() => setPicking(true)} />
        <SupplyMap plan={plan} shown={picked} stars={stars}>
          <p className="power-danger">
            只看原理，别照着造。功率再小，里面也有市电和约 400&nbsp;V，碰到可能致命，断电后也可能还有电。48&nbsp;V
            也不能短路：电流越大，电弧和烫伤越厉害，还可能起火。
          </p>
        </SupplyMap>
        {plan && !picked ? (
          <button type="button" className="btn-outline btn-solid home-next" onClick={() => setPicking(false)}>
            看 {powerText(plan.watts)} 里面
          </button>
        ) : (
          <a className="btn-outline btn-solid home-next" href={href.lesson(next.id)}>
            {passed > 0 ? '继续' : '开始'}：{lessonCode(next)} {next.title} →
          </a>
        )}
      </section>

      {picked && plan ? (
        <>
          <More id="parts" title="其他部分" note="规格、辅助电源、控制、保护……">
            <SupplyExtras plan={plan} stars={stars} />
          </More>
          <More id="why" title="为什么这样造" note="理由和来源">
            <PowerSources plan={plan} />
          </More>
        </>
      ) : null}
      <More
        id="course"
        title="全部关卡"
        note={`过关 ${passed} / ${MAIN_LESSONS.length}，星星 ${total} / ${MAIN_LESSONS.length * 3}`}
        wanted={section === 'course'}
      >
        <p>
          关卡里的数字都用 {EXAMPLE.power} 这个例子，不跟着上面选的功率变。每一关都开着，可以跳着玩。进度只保存在本机浏览器中。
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
      </More>
      <p className="home-links">
        {OPTIONAL_LESSONS[0] ? <a href={href.lesson(OPTIONAL_LESSONS[0].id)}>零基础？先热身</a> : null}
        <a href={href.start}>开始前</a>
        <a href={href.glossary()}>术语表</a>
      </p>
    </main>
  )
}
