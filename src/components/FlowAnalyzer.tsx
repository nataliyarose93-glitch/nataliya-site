import { useEffect, useState } from 'react'
import { STAGES, stageNumber, type StageId } from '../data/workflow'
import { href } from '../lib/route'

type Span = [from: number, to: number]

/** Qualitative timing in % of the screen: `first` pass, then `rework` triggered by test results. */
const TIMING: Record<StageId, { first: Span; rework?: Span }> = {
  requirements: { first: [2, 15] },
  'circuit-design': { first: [11, 31], rework: [68, 74] },
  'component-selection': { first: [20, 38], rework: [70, 76] },
  schematic: { first: [31, 44], rework: [73, 78] },
  'pcb-layout': { first: [41, 55], rework: [75, 81] },
  'bring-up': { first: [55, 65], rework: [81, 85] },
  validation: { first: [62, 73], rework: [84, 93] },
  production: { first: [90, 99] },
}

const STEP_MS = 2600
const HIGH = 5
const LOW = 25

function trace([from, to]: Span) {
  return `M${from} ${LOW} V${HIGH} H${to} V${LOW}`
}

function baseline({ first, rework }: { first: Span; rework?: Span }) {
  return rework
    ? `M0 ${LOW} H${first[0]} M${first[1]} ${LOW} H${rework[0]} M${rework[1]} ${LOW} H100`
    : `M0 ${LOW} H${first[0]} M${first[1]} ${LOW} H100`
}

/** Hero visual: the eight stages drawn as channels of a logic analyzer. Each row opens its stage. */
export function FlowAnalyzer() {
  const [active, setActive] = useState(0)
  const [running, setRunning] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [held, setHeld] = useState(false)

  useEffect(() => {
    if (!running || held) return
    const timer = window.setInterval(() => setActive((i) => (i + 1) % STAGES.length), STEP_MS)
    return () => window.clearInterval(timer)
  }, [running, held])

  const stage = STAGES[active]

  return (
    <div
      className="oled-monitor analyzer"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <div className="oled-header">
        <span>开关电源设计流程 · {STAGES.length} CH</span>
        <button
          type="button"
          className={`analyzer-run${running ? ' is-on' : ''}`}
          aria-label={running ? '暂停自动播放' : '开始自动播放'}
          onClick={() => setRunning((r) => !r)}
        >
          {running ? 'RUN' : 'STOP'}
        </button>
      </div>

      <ol className="analyzer-rows">
        {STAGES.map((s, i) => {
          const timing = TIMING[s.id]
          return (
            <li key={s.id}>
              <a
                className={`analyzer-row${i === active ? ' is-on' : ''}`}
                href={href.stage(s.id)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                onFocus={() => setActive(i)}
              >
                <span className="analyzer-idx">{stageNumber(s.id)}</span>
                <span className="analyzer-name">{s.name}</span>
                <svg
                  className="analyzer-trace"
                  viewBox="0 0 100 30"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect
                    x={timing.first[0]}
                    y={HIGH}
                    width={timing.first[1] - timing.first[0]}
                    height={LOW - HIGH}
                    className="analyzer-fill"
                  />
                  <path d={baseline(timing)} className="analyzer-low" />
                  <path d={trace(timing.first)} className="analyzer-first" />
                  {timing.rework ? (
                    <path d={trace(timing.rework)} className="analyzer-rework" />
                  ) : null}
                </svg>
              </a>
            </li>
          )
        })}
      </ol>

      <div className="analyzer-readout">
        <p className="analyzer-now">
          <span>{stageNumber(stage.id)}</span>
          {stage.name}
        </p>
        <p className="analyzer-sum">{stage.summary}</p>
      </div>

      <div className="scope-readout">
        <span className="scope-ch--1">首轮设计</span>
        <span className="scope-ch--2">测试后改版</span>
        <span className="scope-ch--meta">示意图，时长不成比例</span>
      </div>
    </div>
  )
}
