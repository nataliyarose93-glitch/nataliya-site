import { useMemo, type KeyboardEvent } from 'react'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { useKept } from '../kit/hooks'
import { Pause } from '../kit/Pause'
import { Scope, type Lane } from '../kit/Scope'
import { Slider } from '../kit/Slider'
import { useDrawing } from '../kit/useDrawing'
import { useHandOver } from '../kit/useHandOver'
import { usePlayhead } from '../kit/usePlayhead'
import { useTrial } from '../kit/useTrial'
import { Circuit } from './Circuit'
import { AT } from './circuit'
import { BORDERS, OUTPUT, wiresAt, type BorderFault, type Wires } from './wires'

/** Half cycles of the mains on screen. */
const SPAN = 4
const volts = (v: number) => `${v < -0.5 ? '−' : ''}${Math.abs(Math.round(v))}\u00a0V`

const FAILED: Record<BorderFault, Failure> = {
  live: {
    title: '人会碰到的一侧，还有高压',
    hint: '边界右边还有两根连着市电的线，对大地最高约 400 V，最低约 −311 V。碰到哪一根都可能丧命。找一个没有铜线穿过的地方。',
  },
  late: {
    title: '边界画得太晚了',
    hint: '48 V 的插头人要插拔，不能划到不能碰的一侧。而且两根铜线直接穿过边界，什么也没挡住。往前找一个没有铜线穿过的地方。',
  },
}

const WIRES: { id: keyof Wires; no: number; name: string; at: number; label: [number, number] }[] = [
  { id: 'high', no: 2, name: '母线', at: AT.chop, label: [0.5, 335] },
  { id: 'low', no: 1, name: '最下面', at: AT.chop, label: [1.5, -345] },
  { id: 'out', no: 3, name: '48 V', at: AT.join, label: [2.5, 66] },
]

/** Round 1: which wires are dangerous, and where the border between them and people has to be. */
export function FindBorder({ kept, live, win, fail }: RoundProps) {
  const [picked, setPicked] = useKept(kept, 'picked', 0)
  const [drawn, setDrawn] = useKept(kept, 'drawn', 0)
  const [at, setAt] = useKept(kept, 'border', 0)
  const shown = useDrawing(live && picked > 0 && !drawn, 0, SPAN, 5, () => setDrawn(1))
  const head = usePlayhead(live && drawn > 0, SPAN, 8)
  const border = BORDERS[at]
  const trial = useTrial(live, 0.9, () => (border.fault ? fail(FAILED[border.fault]) : win('变压器的两个线圈之间没有铜线，边界从那里穿过去。')))
  const dock = useHandOver(`${picked} ${drawn}`)
  const now = shown ?? head.at
  const end = drawn ? SPAN : (shown ?? 0)
  const wires = wiresAt(now)
  const edge = drawn ? border.x : undefined

  const lanes = useMemo((): Lane[] => {
    const touched = WIRES.filter((w) => edge !== undefined && w.at > edge)
    return [
      {
        id: 'volts', title: <>每根线对大地的电压</>, share: 1, y: [-380, 450], traces: [],
        note: edge === undefined ? undefined : touched.some((w) => w.id !== 'out') ? <>人会碰到 <em className="is-bad">最高约 400 V</em></> : touched.length ? `人会碰到 ${OUTPUT} V` : '48 V 也不能碰了',
        draw: (px, py) => (
          <>
            <path className="pfc-base" d={`M${px(0)} ${py(0)}H${px(SPAN)}`} />
            <text className="s-text" x={px(0) + 2} y={py(0) + 14}>大地 0 V</text>
            {WIRES.map(({ id, no, name, at, label: [x, y] }) => {
              const until = id === 'out' ? SPAN : end
              if (!until) return null
              const steps = Math.ceil(until * 50)
              const points = Array.from({ length: steps + 1 }, (_, i) => Math.min(until, i / 50))
              const far = edge !== undefined && at < edge
              return (
                <g key={id} className={`ss-volts is-${id}${far ? ' is-far' : ''}`}>
                  <path d={points.map((t, i) => `${i ? 'L' : 'M'}${px(t).toFixed(1)} ${py(wiresAt(t)[id]).toFixed(1)}`).join('')} />
                  {until > x ? <text className="s-text" x={px(x)} y={py(y)} textAnchor="middle">{`${'①②③'[no - 1]} ${name}`}</text> : null}
                </g>
              )
            })}
          </>
        ),
      },
    ]
  }, [edge, end])

  const locked = trial.running || !drawn
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && !locked) trial.start()
  }
  return (
    <>
      <div className="g-stage pfc-stage">
        <div className="g-panel pfc-bench">
          <p className="pfc-state">
            <span>{!picked ? '哪些线是危险的？' : !drawn ? '跟着电网走一遍' : `边界在${border.name}`}</span>
            {drawn ? <Pause head={head} /> : null}
          </p>
          <Circuit
            read={picked ? { low: volts(wires.low), high: volts(wires.high), out: volts(wires.out) } : undefined}
            border={edge}
            mood={live ? 'calm' : border.fault ? 'back' : 'happy'}
          />
          <p className="pfc-note">
            <em className="hazard-tag">高压 · 碰到会致命</em>
            <span>红的连着市电，蓝的是 48 V。蓝的不是零线</span>
          </p>
        </div>
        <Scope
          span={SPAN}
          lanes={lanes}
          columns={[]}
          playhead={drawn ? head : undefined}
          flag={{ text: now % 2 < 1 ? '正' : '负', tone: 'on' }}
          dot={{ lane: 'volts', value: wires.low }}
          summary={`最下面 ${volts(wires.low)}，母线 ${volts(wires.high)}`}
          foot="假设零线在外面接了大地，对大地约 0 V · 慢放 200 倍"
        />
      </div>
      <Dock>
        <div ref={dock} tabIndex={-1} className="pfc-rows">
          {picked ? (
            <>
              {drawn ? (
                <Verdicts items={[{ no: 1, right: picked === 3, what: '最多差 311 V', why: '整流桥让它轮流接到零线和火线。接着火线时，它跟到 −311 V。它不是地线。' }]} />
              ) : (
                <p className="pfc-tip">火线一会儿正，一会儿负。看最下面这根线跟着谁走。</p>
              )}
              <div className="g-dock-row" onKeyDown={onKeyDown}>
                <Slider label="边界画在" unit="" value={at} onChange={setAt} min={0} max={BORDERS.length - 1} format={(v) => BORDERS[v].name} disabled={locked} compact />
                <button type="button" className="g-btn" disabled={locked} onClick={trial.start}>
                  就画在这里
                </button>
              </div>
            </>
          ) : (
            <Guess no={1} question="最下面这根线，和大地最多差多少？" options={[{ id: '1', text: '0 V' }, { id: '2', text: '48 V' }, { id: '3', text: '311 V' }]} onPick={(id) => setPicked(Number(id))} />
          )}
        </div>
      </Dock>
    </>
  )
}
