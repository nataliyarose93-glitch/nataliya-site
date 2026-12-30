import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { useSim } from '../kit/hooks'
import { Plot } from '../kit/Plot'
import { coilAmps, FULL_AMPS, resultOf, type Place, type Result, type Valve } from './physics'

const HENRIES = 220e-6
/** Seconds of play with the switch closed, then open. Real time runs 1 µs per 7 ms. */
const CLOSED = 1.4
const OPEN = 1.7
const SLOW = 140e-6

/*
 * The drawing, checked against `sim/inductor/run.py`:
 *   plus: battery +, supply slot top, switch left, switch slot left
 *   a:    switch right, switch slot right, coil slot top, coil top
 *   0:    battery −, supply slot bottom, coil slot bottom, coil bottom
 */
const X = { battery: 36, supply: 104, left: 146, right: 212, coilSlot: 258, coil: 326 }
const Y = { slot: 24, top: 70, middle: 128, bottom: 188 }

const SLOTS: { place: Place; x: number; y: number; name: string }[] = [
  { place: 'supply', x: X.supply, y: Y.middle, name: '电源旁边' },
  { place: 'switch', x: (X.left + X.right) / 2, y: Y.slot, name: '开关旁边' },
  { place: 'coil', x: X.coilSlot, y: Y.middle, name: '线圈旁边' },
]

const WHY: Record<Exclude<Result, 'round'>, { title: string; hint: string }> = {
  spark: { title: '啪！开关又打坏了', hint: '断开以后，线圈里的电流还是没路走。这条路要能让它绕着线圈转回来。' },
  short: { title: '短路，保险丝断了', hint: '一接通，电就从单向阀直接抄了近路。再点它一下，掉个头。' },
  stuck: { title: '关不掉了', hint: '电从单向阀绕过了开关，断开也没用。换个位置。' },
}

const path = (...points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')
const LOOP = {
  normal: path([X.battery, Y.middle], [X.battery, Y.top], [X.coil, Y.top], [X.coil, Y.bottom], [X.battery, Y.bottom], [X.battery, Y.middle]),
  round: path([X.coil, Y.middle], [X.coil, Y.bottom], [X.coilSlot, Y.bottom], [X.coilSlot, Y.top], [X.coil, Y.top], [X.coil, Y.middle]),
  shortSupply: path([X.battery, Y.middle], [X.battery, Y.top], [X.supply, Y.top], [X.supply, Y.bottom], [X.battery, Y.bottom], [X.battery, Y.middle]),
  shortCoil: path([X.battery, Y.middle], [X.battery, Y.top], [X.coilSlot, Y.top], [X.coilSlot, Y.bottom], [X.battery, Y.bottom], [X.battery, Y.middle]),
  stuck: path(
    [X.battery, Y.middle], [X.battery, Y.top], [X.left - 14, Y.top], [X.left - 14, Y.slot], [X.right + 14, Y.slot], [X.right + 14, Y.top],
    [X.coil, Y.top], [X.coil, Y.bottom], [X.battery, Y.bottom], [X.battery, Y.middle],
  ),
}

export function FindThePath({ step, nextStep, win, fail, live }: RoundProps) {
  const [valve, setValve] = useState<Valve>()
  const [going, setGoing] = useState(false)
  const result = resultOf(valve)
  const shorted = result === 'short'

  const s = useSim(live, () => ({ t: 0, trail: [[0, 0]] as [number, number][] }), (s, dt) => {
    if (!going) return
    s.t += dt
    const closed = s.t < CLOSED
    const last = s.trail[s.trail.length - 1][1]
    if (shorted) s.trail.push([s.t, s.t < 0.5 ? 9 : 0])
    else if (closed || result === 'stuck') s.trail.push([s.t, coilAmps(last, HENRIES, true, dt * SLOW)])
    else s.trail.push([s.t, result === 'round' ? coilAmps(last, HENRIES, false, dt * SLOW) : 0])
    if (s.t < (shorted ? 1.3 : CLOSED + OPEN)) return
    if (step === 1) return result === 'round' ? win() : fail(WHY[result as Exclude<Result, 'round'>])
    Object.assign(s, { t: 0, trail: [[0, 0]] })
    setGoing(false)
    nextStep()
  })

  const closed = going && s.t < CLOSED && !(shorted && s.t > 0.5)
  const opened = going && s.t >= CLOSED && !shorted
  const bang = opened && result === 'spark'
  const blown = shorted && going && s.t > 0.5
  const flow = !going || blown || bang
    ? undefined
    : shorted
      ? valve?.place === 'supply' ? LOOP.shortSupply : LOOP.shortCoil
      : closed ? LOOP.normal : result === 'round' ? LOOP.round : LOOP.stuck
  const amps = Math.min(FULL_AMPS, s.trail[s.trail.length - 1][1])

  const tap = (place: Place) => {
    if (going || step === 0) return
    setValve(valve?.place === place ? { place, up: !valve.up } : { place, up: false })
  }

  return (
    <>
      <Stage>
        <div className="g-panel g-scene path-scene">
          <svg viewBox="0 0 364 214" role="group" aria-label="电源、开关、线圈串成一圈">
            <path className="path-wire" d={path([X.battery, Y.middle], [X.battery, Y.top], [X.left, Y.top])} />
            <path className="path-wire" d={path([X.right, Y.top], [X.coil, Y.top], [X.coil, Y.bottom], [X.battery, Y.bottom], [X.battery, Y.middle])} />
            {step === 1 ? (
              <g>
                <Branch used={valve?.place === 'supply'} points={[[X.supply, Y.top], [X.supply, Y.bottom]]} />
                <Branch used={valve?.place === 'coil'} points={[[X.coilSlot, Y.top], [X.coilSlot, Y.bottom]]} />
                <Branch used={valve?.place === 'switch'} points={[[X.left - 14, Y.top], [X.left - 14, Y.slot], [X.right + 14, Y.slot], [X.right + 14, Y.top]]} />
              </g>
            ) : null}
            {flow ? <path className={`path-flow${shorted ? ' is-short' : ''}`} d={flow} /> : null}

            <rect className="path-part" x={X.battery - 17} y={Y.middle - 28} width="34" height="56" rx="6" />
            <rect className="path-part" x={X.battery - 7} y={Y.middle - 35} width="14" height="7" rx="2" />
            <text className="path-text" x={X.battery} y={Y.middle - 8} textAnchor="middle">＋</text>
            <text className="path-text" x={X.battery} y={Y.middle + 20} textAnchor="middle">−</text>
            <text className="path-text" x={X.battery} y={Y.bottom + 20} textAnchor="middle">12 V</text>

            <path className="path-part" d={closed || (going && result === 'stuck' && s.t < CLOSED) ? `M${X.left} ${Y.top}H${X.right}` : `M${X.left} ${Y.top}L${X.right - 8} ${Y.top - 24}`} />
            <circle className="path-part" cx={X.left} cy={Y.top} r="5" />
            <circle className="path-part" cx={X.right} cy={Y.top} r="5" />
            <text className="path-text" x={(X.left + X.right) / 2} y={Y.top + 22} textAnchor="middle">
              {closed ? '开关：通' : '开关：断'}
            </text>

            <rect x={X.coil - 14} y={Y.middle - 34} width="28" height="68" fill="var(--g-tint)" />
            <path className="path-coil" d={`M${X.coil} ${Y.middle - 34}${'c18 0 18 17 0 17'.repeat(4)}`} />
            <text className="path-text" x={X.coil + 2} y={Y.bottom + 20} textAnchor="middle">线圈</text>

            {step === 1
              ? SLOTS.map((slot) => {
                  const used = valve?.place === slot.place
                  // Up means towards plus: upwards in the two upright slots, leftwards over the switch.
                  const turn = (slot.place === 'switch' ? -90 : 0) + (valve?.up ? 0 : 180)
                  return (
                    <g
                      key={slot.place}
                      className={`path-slot${used ? ' is-used' : ''}${going ? ' is-off' : ''}`}
                      role="button"
                      tabIndex={going ? -1 : 0}
                      aria-label={`${slot.name}${used ? `，单向阀${slot.place === 'switch' ? (valve.up ? '朝左' : '朝右') : valve.up ? '朝上' : '朝下'}，再按掉头` : '，放单向阀'}`}
                      data-slot={slot.place}
                      onClick={() => tap(slot.place)}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter' && e.key !== ' ') return
                        e.preventDefault()
                        tap(slot.place)
                      }}
                    >
                      <circle cx={slot.x} cy={slot.y} r="21" />
                      {used ? (
                        <path transform={`translate(${slot.x} ${slot.y}) rotate(${turn})`} d="M-9 9h18l-9 -15zM-10 -8h20" />
                      ) : (
                        <path className="path-plus" d={`M${slot.x - 7} ${slot.y}h14m-7 -7v14`} />
                      )}
                    </g>
                  )
                })
              : null}
            {bang ? <Bang x={(X.left + X.right) / 2} y={Y.top - 6} /> : null}
            {blown ? <Bang x={X.battery} y={Y.middle - 34} /> : null}
          </svg>
        </div>
        <Plot
          title="线圈里的电流"
          summary={bang ? '断开的一瞬间，开关两端冲到几百伏' : `线圈里的电流 ${amps.toFixed(1)} 安`}
          x={[0, CLOSED + OPEN]}
          y={[0, 3.8]}
          traces={[
            ...(going ? [{ points: [[CLOSED, 0], [CLOSED, 3.4]] as [number, number][], tone: 'guide' as const, dashed: true }] : []),
            { points: s.trail, tone: 'main', fillTo: 0 },
            ...(bang
              ? [{ points: [[CLOSED - 0.01, 0], [CLOSED + 0.03, 3.6], [CLOSED + 0.09, 0]] as [number, number][], tone: 'second' as const }]
              : []),
          ]}
          marks={
            bang
              ? [{ at: 2.6, text: '开关两端冲到几百伏', tone: 'second' }]
              : opened && result === 'round'
                ? [{ at: 2.6, text: '电流转着圈，慢慢降', tone: 'main' }]
                : opened ? [{ at: 3.1, text: '断不开', tone: 'second' }] : []
          }
        />
      </Stage>
      <Dock>
        <div className="g-dock-row">
          <p className="path-tip">
            {step === 0
              ? '先接通一会儿，再断开。这一步坏了不算输。'
              : valve
                ? '箭头是电能走的方向。再点一次单向阀，它就掉头。'
                : '点一个 ＋，把单向阀放上去。电只能顺着箭头走。'}
          </p>
          <button type="button" className="g-btn" data-main-control onClick={() => setGoing(true)} disabled={going}>
            接通，再断开
          </button>
        </div>
      </Dock>
    </>
  )
}

const Branch = ({ used, points }: { used: boolean; points: [number, number][] }) => (
  <g opacity={used ? 1 : 0.6}>
    <path className="path-wire" d={path(...points)} strokeDasharray={used ? undefined : '3 6'} />
    {used ? [points[0], points[points.length - 1]].map(([x, y]) => <circle key={`${x} ${y}`} className="path-node" cx={x} cy={y} r="5" />) : null}
  </g>
)

const Bang = ({ x, y }: { x: number; y: number }) => (
  <path
    className="path-bang"
    d={`M${x} ${y - 30}l7 17 17 -9 -8 17 18 7 -18 6 8 17 -17 -8 -7 17 -7 -17 -17 8 8 -17 -18 -6 18 -7 -8 -17 17 9z`}
  />
)
