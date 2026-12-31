import { Panel } from '../kit/Panel'
import { Dock, type RoundProps } from '../kit/Game'
import { useSim } from '../kit/hooks'
import { Scope } from '../kit/Scope'
import { useHold } from '../kit/useHold'
import { Circuit } from './Circuit'
import { BUS, DIODE, FIRST_TURNS, FULL_AMPS, LEFTOVER, PRIMARY_TURNS, pump } from './physics'
import { lanesOf, type Lines } from './waves'

/** Real seconds in the coil per second of play. */
const SLOW = 8.5e-6
const SPAN = 60e-6
/** Empty room kept ahead of the trace once it scrolls. */
const AHEAD = 5e-6
const RATIO = PRIMARY_TURNS / FIRST_TURNS
export const BAND = { from: 11, to: 14 }
/** A press that starts above this counts as one that did not wait. */
const EMPTY = 0.1 * FULL_AMPS

type End = 'full' | 'halfway' | 'burnt'
const WHY: Record<End, { title: string; hint: string }> = {
  full: { title: '存满了，开关管炸了', hint: '按得太久，磁芯再也存不下，电流猛冲上去。真的 400 V 电路里，管子会当场炸裂，碎片会伤人。早点松手。' },
  halfway: { title: '存满了，开关管炸了', hint: '上次还没放完，这次从半路开始爬，更快就满了。真的 400 V 电路里，管子会当场炸裂，碎片会伤人。等电流回到 0 再按，或者这次按短一点。' },
  burnt: { title: '电压太高，控制板烧了', hint: `送得太多，输出超过了本例的 ${BAND.to} V。真的电压过高，会烧坏后面的芯片。快到绿色区间时，按短一点。` },
}

type Sample = { t: number; amps: number; volts: number; on: boolean }

/** The player is the switch: hold to store, let go to release. */
export function ByHand({ win, fail, live, misses }: RoundProps) {
  const { down, press, button } = useHold(live)
  const pace = SLOW * Math.max(0.7, 1 - misses * 0.1)
  const s = useSim(
    live,
    () => ({ t: 0, amps: 0, volts: LEFTOVER, samples: [] as Sample[], pushes: 0, from: 0, was: false, charge: 0, end: '' as End | 'done' | '', after: 0 }),
    (s, dt) => {
      s.charge += dt * 2.25
      if (s.end) {
        s.after += dt
        if (s.end === 'done' ? s.after > 1.1 : s.after > 1.2) {
          if (s.end === 'done') win(`这次你按了 ${s.pushes} 下，送到 ${s.volts.toFixed(1)} V。真的反激电源，每秒要开关几万次。`)
          else fail(WHY[s.end])
        }
        return
      }
      if (down && !s.was) {
        s.pushes += 1
        s.from = s.amps
      }
      // The clock starts with the first push, and one more point marks each change.
      if (s.pushes && down !== s.was) s.samples.push({ t: s.t, amps: s.amps, volts: s.volts, on: down })
      s.was = down
      if (!s.pushes) return
      const parts = 12
      for (let i = 0; i < parts; i++) Object.assign(s, pump(s, down, RATIO, 0, (dt * pace) / parts))
      // An empty core with the switch open changes nothing any more, so the picture waits.
      if (down || s.amps > 0) s.t += dt * pace
      s.samples.push({ t: s.t, amps: s.amps, volts: s.volts, on: down })
      while (s.samples[0].t < s.t - SPAN) s.samples.shift()
      if (s.amps > FULL_AMPS) s.end = s.from > EMPTY ? 'halfway' : 'full'
      else if (s.volts > BAND.to) s.end = 'burnt'
      else if (!down && s.amps === 0 && s.volts >= BAND.from) s.end = 'done'
    },
  )

  const burst = s.end === 'full' || s.end === 'halfway'
  const on = down && !s.end
  const giving = !on && !burst && s.amps > 0
  const state = burst ? '磁芯存满，开关管炸了！'
    : s.end === 'done' ? '电压够了，磁芯也空了'
    : on ? '开关通：左边存进磁芯'
    : giving ? (s.end ? '电压太高了！' : '开关断：从右边放出去')
    : s.pushes ? `还不够 ${BAND.from} V，再送一次` : '按住就接通，松手就断开'
  const shift = Math.max(0, s.t + AHEAD - SPAN)
  const lanes = lanesOf(linesOf(s.samples, shift), { span: SPAN, ceiling: 18, band: BAND, bursts: burst })

  return (
    <>
      <div className="g-stage fb-scene br-stage">
        <Panel state={state} tone={burst ? 'short' : on ? 'a' : giving ? 'b' : 'none'}>
          <Circuit
            state={on || burst ? 'store' : giving ? 'release' : 'empty'}
            burst={burst}
            amps={s.amps}
            loadAmps={0}
            volts={s.volts}
            bus={BUS}
            turns={FIRST_TURNS}
            charge={s.charge}
            mood={s.end === 'burnt' ? 'dead' : burst ? 'worried' : s.end === 'done' ? 'happy' : 'sleepy'}
            name="控制板"
          />
        </Panel>
        <Scope
          span={SPAN}
          lanes={lanes.map((l) => ({
            ...l,
            note: l.id === 'core' ? `${s.amps.toFixed(2)} A` : l.id === 'output' ? `${s.volts.toFixed(1)} V，要 ${BAND.from}～${BAND.to} V` : '尖峰先不画',
          }))}
          columns={[]}
          summary={`${state}。磁芯里的电流 ${s.amps.toFixed(2)} 安，输出 ${s.volts.toFixed(1)} 伏`}
          foot={s.pushes ? '慢放，1 秒大约是真实的 9 微秒' : '波形会随着你的动作画出来'}
        />
      </div>
      <Dock>
        <div className="g-dock-row">
          <button ref={button} type="button" data-main-control className={`g-btn fy-hold${on ? ' is-down' : ''}`} onPointerDown={press} onContextMenu={(e) => e.preventDefault()}>
            {on ? '接通中，松手就断开' : '按住，接通开关'}
          </button>
        </div>
      </Dock>
    </>
  )
}

/** What the player has done so far, cut where the switch changed. */
function linesOf(samples: Sample[], shift: number): Lines {
  const l: Lines = { store: [], release: [], empty: [], closed: [], open: [], output: [[]] }
  let was: boolean | undefined
  for (const s of samples) {
    const t = s.t - shift
    const top = s.amps > 0 ? BUS + RATIO * (s.volts + DIODE) : BUS
    if (s.on !== was) {
      l[s.on ? 'store' : 'release'].push([])
      l[s.on ? 'closed' : 'open'].push(s.on ? [] : [[t, 0]])
      was = s.on
    }
    l[s.on ? 'store' : 'release'].at(-1)!.push([t, s.amps])
    l[s.on ? 'closed' : 'open'].at(-1)!.push([t, s.on ? 0 : top])
    l.output[0].push([t, s.volts])
  }
  return l
}
