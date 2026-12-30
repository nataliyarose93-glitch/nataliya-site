import { useMemo, useState } from 'react'
import type { GameProps } from '../../levels/types'
import type { Condition } from '../llc/physics'
import { Dock, Game, type Failure, type Round, type RoundProps } from '../kit/Game'
import { ease, useKept, useReducedMotion, useSim } from '../kit/hooks'
import { Meter } from '../kit/Meter'
import { Plot } from '../kit/Plot'
import { Slider } from '../kit/Slider'
import { Ride } from './art'
import { outcome, VOUT, type Chip } from './physics'
import './ride.css'

type Place = { name: string; sign: string; slope: number; at: Condition }
const DAY: Place = { name: '平路', sign: '平路：白天，满载', slope: 0, at: { vbus: 400, load: 1 } }
const NIGHT: Place = { name: '下坡', sign: '下坡：深夜，用电很少', slope: 11, at: { vbus: 420, load: 0.1 } }
const OUTAGE: Place = { name: '陡坡', sign: '陡坡：停电了', slope: -14, at: { vbus: 300, load: 1 } }
const LONGER: Place = { name: '陡坡', sign: '陡坡：停电更久', slope: -19, at: { vbus: 268, load: 1 } }

/** Resonant current that this rider can keep up all day, A rms. */
const TIRED = 11.5
/** How far the summit has to be above what the steepest hill needs. */
const MARGIN = 0.15

type Trouble = 'fast' | 'slow' | 'gain' | 'edge' | 'hot'
type Task = {
  steps: { places: Place[]; chip: Chip }[]
  start: { ratio: number; lm: number; cr: number }
  /** How many of the ratio, the magnetising inductance and the capacitor the player may change. */
  free: 1 | 2 | 3
  why: Record<Trouble, Failure>
}

const BLAST = '真机上，管子可能当场炸裂。'
const why = (free: 1 | 2 | 3): Task['why'] => ({
  fast: {
    title: '下坡冲过头了',
    hint: `芯片踩到最快，输出还是压不到 48 V，太高会烧坏后面的设备。${free === 1 ? '匝比选大一点，踏频就慢下来。' : free === 2 ? '励磁电感小一点，频率范围就收窄。' : '电容大一点，整段频率往慢处搬；或者励磁电感小一点。'}`,
  },
  slow: {
    title: '踩到最慢，还是爬不上去',
    hint: `芯片不能再慢了，输出撑不住 48 V，设备可能断电。真机上输出没了，母线里还有两三百伏，别碰。${free === 1 ? '匝比选小一点，踏频就快起来。' : free === 2 ? '励磁电感小一点，频率范围就收窄。' : '电容小一点，整段频率往快处搬；或者励磁电感小一点。'}`,
  },
  gain: {
    title: '爬到一半，没劲了',
    hint: `增益不够，输出掉下来。励磁电感小一点${free > 2 ? '，或者电容大一点' : ''}。芯片要是还一直降频，就会翻过山顶。${BLAST}`,
  },
  edge: {
    title: '勉强爬上去，没留余量',
    hint: `离山顶不到 15%，本例要求留够这么多。零件有误差，或者再过载一点，就会翻过山顶。${BLAST}励磁电感小一点${free > 2 ? '，或者电容大一点' : ''}。`,
  },
  hot: {
    title: '平路上就累坏了',
    hint: `${free > 2 ? '励磁电感或者匝比太小' : '励磁电感太小'}，电流太大，变压器和管子一直发热，真机会过热损坏。调大一点。`,
  },
})

const GEAR: Task = {
  steps: [
    { places: [DAY, NIGHT], chip: { min: 52e3, max: 165e3 } },
    { places: [DAY, NIGHT, OUTAGE], chip: { min: 52e3, max: 165e3 } },
  ],
  start: { ratio: 6.5, lm: 180e-6, cr: 100e-9 },
  free: 1,
  why: why(1),
}
const HELP: Task = {
  steps: [
    { places: [DAY, NIGHT, LONGER], chip: { min: 38e3, max: 250e3 } },
    { places: [DAY, NIGHT, LONGER], chip: { min: 63e3, max: 135e3 } },
  ],
  start: { ratio: 8, lm: 360e-6, cr: 100e-9 },
  free: 2,
  why: why(2),
}
const WHEEL: Task = {
  steps: [{ places: [DAY, NIGHT, LONGER], chip: { min: 95e3, max: 175e3 } }],
  start: { ratio: 8, lm: 110e-6, cr: 100e-9 },
  free: 3,
  why: why(3),
}

const LEG = 2.3
const SHOWN: [number, number] = [Math.log(34e3), Math.log(280e3)]
/** A label at a limit of the chip: outside its range when there is room, so that two never meet. */
const beside = (x: number, side: 1 | -1, room: number) => {
  const way = room > 62 ? side : -side
  return { x: x + 5 * way, textAnchor: way > 0 ? ('start' as const) : ('end' as const) }
}
const kHz = (f: number) => (f / 1e3).toFixed(0)

function Trip({ step, nextStep, win, fail, live, kept, task }: RoundProps & { task: Task }) {
  const { free, start: given } = task
  const { places, chip } = task.steps[step]
  const [ratio, setRatio] = useKept(kept, 'ratio', given.ratio)
  const [lm, setLm] = useKept(kept, 'lm', given.lm)
  const [cr, setCr] = useKept(kept, 'cr', given.cr)
  const [going, setGoing] = useState(false)
  const still = useReducedMotion()
  const runs = useMemo(() => places.map((p) => outcome({ ratio, lm, cr }, p.at, chip)), [places, ratio, lm, cr, chip])

  const s = useSim(live, () => ({ passed: -1, leg: 0, t: 0, f: runs[0].f, volts: runs[0].volts, slope: 0, vbus: DAY.at.vbus, speed: 1, way: 0, turns: 0.1, heat: 0, end: '' as '' | Trouble, after: 0, party: 0 }), (s, dt) => {
    // A slow device can run more ticks before the next step is on screen. They must not count towards it.
    if (s.passed === step) return
    const place = places[s.leg]
    const run = runs[s.leg]
    s.f = ease(s.f, run.f, dt, 0.25)
    s.volts = ease(s.volts, run.volts, dt, 0.25)
    s.slope = ease(s.slope, place.slope, dt, 0.3)
    s.vbus = ease(s.vbus, place.at.vbus, dt, 0.25)
    const stuck = s.end === 'slow' || s.end === 'gain'
    s.speed = ease(s.speed, stuck ? -0.35 : s.end === 'fast' ? 2.6 : s.end === 'hot' ? 0.2 : s.volts / VOUT, dt, 0.3)
    if (!still) {
      s.way += s.speed * 120 * dt
      s.turns += s.end === 'gain' || s.end === 'hot' ? 0 : (s.f / 100e3) * 1.1 * dt
    }
    if (s.end !== '') {
      s.after += dt
      if (s.after > 1.2) fail(task.why[s.end])
      return
    }
    if (s.party > 0) {
      s.party -= dt
      if (s.party > 0) return
      if (step === task.steps.length - 1) {
        const all = runs.map((r) => r.f)
        const parts = [`匝比 ${ratio} : 1`, `励磁电感 ${(lm * 1e6).toFixed(0)} µH`, `电容 ${(cr * 1e9).toFixed(0)} nF`].slice(free === 2 ? 1 : 0, free).join('，')
        const spare = free > 1 ? `，离山顶还有 ${Math.round(runs[runs.length - 1].margin * 100)}%` : ''
        return win(`你选的${parts}。频率在 ${kHz(Math.min(...all))} 到 ${kHz(Math.max(...all))} kHz 之间${spare}。`)
      }
      Object.assign(s, { passed: step, leg: 0, t: 0 })
      kept.delete('陡坡')
      setGoing(false)
      return nextStep()
    }
    if (!going) return
    s.t += dt
    if (s.leg === 0 && free > 1 && run.amps > TIRED) {
      s.heat = Math.min(1, s.heat + dt * 0.8)
      if (s.heat >= 1) s.end = 'hot'
      return
    }
    if (s.t < LEG) return
    kept.set(place.name, run.f)
    if (run.end !== 'ok') s.end = run.end
    else if (s.leg < places.length - 1) Object.assign(s, { leg: s.leg + 1, t: 0 })
    else if (free > 1 && run.margin < MARGIN) s.end = 'edge'
    else s.party = 0.8
  })

  const place = places[s.leg]
  const run = runs[s.leg]
  const summit = run.curve.f[run.curve.at.reduce((best, a, i, all) => (a.gain > all[best].gain ? i : best), 0)]
  const climbing = place.slope < 0
  const good = Math.abs(s.volts - VOUT) < 1
  const tired = free > 1 && runs[0].amps > TIRED
  const start = () => setGoing(true)
  const x = (f: number) => Math.max(SHOWN[0], Math.min(SHOWN[1], Math.log(f)))
  const seen = [NIGHT.name, OUTAGE.name].flatMap((name) => {
    const f = kept.get(name)
    return f === undefined || name === place.name ? [] : [{ name, f }]
  })
  const low = { slow: true, gain: true, edge: false, hot: false, fast: false, '': false }[s.end]
  return (
    <>
      <div className={`g-stage ride-stage${free > 2 ? ' is-tight' : ''}`}>
        <div className="g-panel g-scene ride-scene">
          <Ride
            slope={s.slope}
            way={s.way}
            turns={s.turns}
            ratio={ratio}
            wheel={cr / 100e-9}
            help={Math.min(1, 45e-6 / lm)}
            mood={s.end === 'edge' || (s.end === '' && !good) ? 'worried' : s.end !== '' ? 'dead' : tired && going ? 'worried' : 'happy'}
            sweat={going && (tired || (climbing && s.t > 0.8))}
            blown={s.end === 'gain' || s.end === 'hot'}
            night={place === NIGHT}
          />
          <p className="ride-sign">
            {place.sign}
            <b>母线 {s.vbus.toFixed(0)} V</b>
          </p>
        </div>
        <div className="ride-side">
          <Plot
            title={climbing ? '陡坡：山顶够高吗' : '踏频（开关频率）和输出'}
            summary={`${place.name}，频率 ${kHz(s.f)} 千赫，输出 ${s.volts.toFixed(1)} 伏，要 ${VOUT} 伏，芯片能用 ${kHz(chip.min)} 到 ${kHz(chip.max)} 千赫`}
            x={SHOWN}
            y={[34, 66]}
            bands={[{ from: VOUT - 0.7, to: VOUT + 0.7, tone: 'goal' }]}
            traces={[{ points: run.curve.f.map((f, i): [number, number] => [Math.log(f), Math.min(90, (run.curve.at[i].gain * place.at.vbus) / ratio)]), tone: 'main', fillTo: 34 }]}
            marks={[{ at: VOUT, text: '48 V' }]}
          >
            {(px, py) => (
              <>
                <rect className="ride-out" x="0" width={px(x(chip.min))} y="0" height={py(34)} />
                <rect className="ride-out" x={px(x(chip.max))} width={Math.max(0, px(SHOWN[1]) - px(x(chip.max)))} y="0" height={py(34)} />
                {climbing ? (
                  <>
                    <rect x="0" width={px(x(summit))} y="0" height={py(34)} fill="var(--g-second)" opacity="0.18" />
                    <text className="ride-tag is-warn" x={px(x(summit)) - 5} y={py(60)} textAnchor="end">
                      危险
                    </text>
                  </>
                ) : null}
                <text className="ride-tag" {...beside(px(x(chip.min)), -1, px(x(chip.min)) - px(SHOWN[0]))} y={py(34) - 5}>
                  {kHz(chip.min)} kHz
                </text>
                <text className="ride-tag" {...beside(px(x(chip.max)), 1, px(SHOWN[1]) - px(x(chip.max)))} y={py(34) - 5}>
                  {kHz(chip.max)} kHz
                </text>
                {seen.map(({ name, f }) => (
                  <g key={name} opacity="0.65">
                    <circle className={`ride-dot${f <= chip.min * 1.001 || f >= chip.max * 0.999 ? ' is-warn' : ''}`} cx={px(x(f))} cy={py(VOUT)} r="6" />
                    <text className="ride-tag" x={px(x(f))} y={py(VOUT) - 12} textAnchor="middle">
                      {name}
                    </text>
                  </g>
                ))}
                <circle className="ride-dot is-now" cx={px(x(s.f))} cy={py(Math.max(35, Math.min(65, s.volts)))} r="8" />
                <text className={`ride-tag${good ? '' : ' is-warn'}`} x={px(x(s.f)) + 11} y={py(Math.max(35, Math.min(63, s.volts))) - 9}>
                  {kHz(s.f)}
                </text>
              </>
            )}
          </Plot>
          <div className="g-panel ride-meters">
            <Meter label="输出" value={low ? s.volts - 25 : s.volts - 24} max={48} text={`${s.volts.toFixed(1)} V`} goal={[VOUT - 25, VOUT - 23]} goalText="车速，要 48 V" />
            {free > 1 ? (
              <>
                <Meter label="平时电流" value={runs[0].amps - 6} max={10} text={`${runs[0].amps.toFixed(1)} A`} goal={[0, TIRED - 6]} goalText={`平路上不超过 ${TIRED} A`} />
                <Meter label="离山顶" value={going && climbing ? Math.max(0, run.margin) : 0} max={0.6} text={going && climbing ? `${Math.round(run.margin * 100)}%` : '—'} goal={going && climbing ? [MARGIN, 0.6] : undefined} goalText="陡坡上，本例至少 15%" />
              </>
            ) : (
              <Meter label="踏频" value={s.f - 40e3} max={150e3} text={`${kHz(s.f)} kHz`} goal={[chip.min - 40e3, chip.max - 40e3 - 100]} goalText={`芯片能用 ${kHz(chip.min)} 到 ${kHz(chip.max)} kHz`} />
            )}
          </div>
        </div>
      </div>
      <Dock>
        <div className="g-dock-row" onKeyDown={(e) => e.key === 'Enter' && e.target instanceof HTMLInputElement && start()}>
          <div className="g-sliders ride-sliders">
            {free === 2 ? null : <Slider compact={free > 1} disabled={going} label="匝比" hint="大了踩得慢" unit=": 1" value={ratio} onChange={setRatio} min={6} max={12} step={0.5} format={(v) => v.toFixed(1)} />}
            {free > 1 ? <Slider compact disabled={going} label="励磁电感" hint="小了更有劲，也更费电" unit="µH" value={lm * 1e6} onChange={(v) => setLm(v * 1e-6)} min={40} max={400} step={5} /> : null}
            {free > 2 ? <Slider compact disabled={going} label="谐振电容" hint="大了踩得慢" unit="nF" value={cr} onChange={setCr} min={33e-9} max={220e-9} log format={(v) => (v * 1e9).toFixed(0)} /> : null}
          </div>
          <button type="button" className="g-btn" onClick={start} disabled={going}>
            出发
          </button>
        </div>
      </Dock>
    </>
  )
}

const PickGear = (p: RoundProps) => <Trip {...p} task={GEAR} />
const PickHelp = (p: RoundProps) => <Trip {...p} task={HELP} />
const PickWheel = (p: RoundProps) => <Trip {...p} task={WHEEL} />

const ROUNDS: Round[] = [
  {
    id: 'ratio',
    name: '匝比',
    goals: ['选匝比，平路和下坡都要 48 V', '停电了，母线还有 300 V，别碰。陡坡也要 48 V'],
    View: PickGear,
    won: {
      title: '上坡下坡，都是 48 V',
      text: '匝比太小，深夜没人用电时，输出压不下来；太大，停电时频率又要降得太低。先定匝比，让平时的频率落在中间，两头都有地方走。真机停电以后，母线上往往还有两三百伏，别碰。',
      terms: '平时要的增益 = 匝比 × 48 ÷ 400。匝比 8 左右时它接近 1，频率就在谐振频率附近。',
    },
  },
  {
    id: 'magnetizing',
    name: '励磁电感',
    goals: ['坡更陡了，调励磁电感，留足余量', '换了芯片，频率范围更窄，再调'],
    View: PickHelp,
    won: {
      title: '最陡的坡，还有余力',
      text: '励磁电感越小，山顶越高，频率范围也越窄。可它会让一股电流白白来回跑，平时也在发热，所以够用就好。真机停机以后，母线上往往还有两百多伏，别碰。',
      terms: '白白来回跑的电流叫“环流”。离山顶还有多少，叫“增益余量”；15% 是游戏的要求，过载两成就几乎用光了。真机要按误差和过载来算。',
    },
  },
  {
    id: 'capacitor',
    name: '谐振电容',
    goals: ['又换了快芯片，三样都归你配'],
    View: PickWheel,
    won: {
      title: '整段频率都搬过去了',
      text: '电容变小，整段频率往快处搬，最快和最慢的比例几乎不变。可余量也变小了，要靠励磁电感补回来。电容越小，它自己两端的电压越高，真机上可能比母线还高，选型时要看耐压。',
      terms: '先定匝比，再定励磁电感，最后用电容搬频率。它们互相牵制，要来回算几遍。',
    },
  },
]

export default function RideGame({ onComplete }: GameProps) {
  return <Game title="功率级参数计算" rounds={ROUNDS} onComplete={onComplete} />
}
