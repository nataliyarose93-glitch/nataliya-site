import { useRef, useState } from 'react'
import { Brief } from '../kit/Brief'
import { Commit } from '../kit/Commit'
import { Dock, type Failure, type RoundProps } from '../kit/Game'
import { Guess, Verdicts } from '../kit/Guess'
import { ease, useHandOn, useKept, useSim } from '../kit/hooks'
import { Slider } from '../kit/Slider'
import { useTrial } from '../kit/useTrial'
import {
  batteryAt, batteryTrend, BLIND_LAMPS, celsius, CLOSE, HALF, NEW_BATTERIES, newWatts, NEXT_LAMP, oldWatts, outputVolts, POP_AT, RATED, ROOM,
  STEADY_FOR, SUPPLY, troubleOf,
} from './level'
import { Scene } from './Scene'

/** The filament follows the voltage in a moment, not instantly, so brushing past the limit is safe. */
const LAMP_LAG = 0.12
const POP_AFTER = 0.35
/** How long the picture runs before the game says anything about it. */
const LOOK = 1.8
const RUN = 2.2

type OnTimeProps = { duty: number; onChange: (duty: number) => void; disabled?: boolean }
const OnTime = ({ duty, onChange, disabled }: OnTimeProps) => (
  <Slider label="接通时间占比" hint="一个周期里，开关接通多久" unit="%" value={duty} onChange={onChange} min={0} max={100} disabled={disabled} />
)

type LampProps = Pick<RoundProps, 'live'> & { vin: number; duty: number; rated: number; powered: boolean }
/** The lamp's voltage, and whether it has burnt out. */
function useLamp({ live, vin, duty, rated, powered }: LampProps) {
  return useSim(live, () => ({ volts: 0, over: 0, popped: false }), (s, dt) => {
    s.volts = ease(s.volts, powered ? outputVolts(vin, duty / 100) : 0, dt, LAMP_LAG)
    s.over = s.volts > rated * POP_AT ? s.over + dt : 0
    if (s.over > POP_AFTER) s.popped = true
  })
}

const burnt = (volts: number, rated: number, vin: number, duty: number): Failure => ({
  title: '砰！灯烧了',
  hint: `${vin} V 通 ${duty}%，平均有 ${volts.toFixed(1)} V，灯只要 ${rated} V。真的设备也这样烧坏。`,
})

/** What a wrong setting does, to this lamp and to a real load. */
function complaint(volts: number, rated: number, vin: number, duty: number): Failure | undefined {
  const trouble = troubleOf(volts, rated)
  if (trouble === 'pop') return burnt(volts, rated, vin, duty)
  if (trouble === 'bright')
    return { title: '太亮了', hint: `${vin} V 通 ${duty}%，平均有 ${volts.toFixed(1)} V，灯只要 ${rated} V。灯会短命，真的设备也容易坏。` }
  if (trouble === 'dim')
    return { title: '灯太暗', hint: `${vin} V 通 ${duty}%，平均只有 ${volts.toFixed(1)} V，灯要 ${rated} V。真的设备会反复重启。` }
}

/* —— Round 1: guess, drag, then set it without power —— */

type LampGuess = 'blink' | 'half' | 'full'
const LAMP_WORDS: { id: LampGuess; text: string }[] = [
  { id: 'blink', text: '一闪一闪' },
  { id: 'half', text: `稳在 ${HALF.rated} V` },
  { id: 'full', text: `稳在 ${SUPPLY} V` },
]

function Look({ live, nextStep }: RoundProps) {
  const [guess, setGuess] = useState<LampGuess>()
  const lamp = useLamp({ live: live && guess !== undefined, vin: SUPPLY, duty: HALF.duty, rated: HALF.rated, powered: true })
  const [seen, setSeen] = useState(false)
  const look = useTrial(live, LOOK, () => setSeen(true))
  const dock = useRef<HTMLDivElement>(null)
  useHandOn(dock, seen ? 1 : 0)
  return (
    <>
      <Scene duty={HALF.duty} vin={SUPPLY} live={live} lamp={{ ...lamp, rated: HALF.rated, unknown: guess === undefined }} />
      <Dock>
        <div ref={dock}>
          {guess === undefined ? (
            <Guess
              no={2}
              question="开关一半时间通，一半时间断。灯会？"
              options={LAMP_WORDS}
              onPick={(g) => {
                setGuess(g)
                look.start()
              }}
            />
          ) : seen ? (
            <div className="g-dock-row">
              <Verdicts
                items={[
                  {
                    no: 2,
                    right: guess === 'half',
                    what: `稳在 ${HALF.rated} V`,
                    why: '通的时候多出来的（黄色），线圈存着，断的时候补上。',
                  },
                ]}
              />
              <button type="button" className="g-btn" data-main-control onClick={nextStep}>
                看懂了
              </button>
            </div>
          ) : (
            <p className="smps-wait">看灯，看黄线……</p>
          )}
        </div>
      </Dock>
    </>
  )
}

const HOLD = 0.9
const PARTY = 0.9

function Drag({ live, nextStep, fail }: RoundProps) {
  const [duty, setDuty] = useState(HALF.duty)
  const lamp = useLamp({ live, vin: SUPPLY, duty, rated: NEXT_LAMP, powered: true })
  const { hold } = useSim(live, () => ({ hold: 0 }), (s, dt) => {
    if (lamp.popped) return fail(burnt(lamp.volts, NEXT_LAMP, SUPPLY, duty))
    // Once lit it stays won, so that a last nudge does not take it away.
    s.hold = s.hold >= HOLD || Math.abs(lamp.volts - NEXT_LAMP) <= 0.35 ? s.hold + dt : 0
    if (s.hold > HOLD + PARTY) nextStep()
  })
  return (
    <>
      <Scene duty={duty} vin={SUPPLY} live={live} lamp={{ ...lamp, rated: NEXT_LAMP, ring: hold / HOLD }} />
      <Dock>
        <OnTime duty={duty} onChange={setDuty} disabled={hold >= HOLD} />
      </Dock>
    </>
  )
}

function Blind({ live, win, fail, misses, kept }: RoundProps) {
  // Another try gets another lamp, so what carries over is the reasoning and not the slider position.
  const [first] = useState(misses)
  const rated = BLIND_LAMPS[first % 2]
  const [duty, setDuty] = useKept(kept, 'duty', (NEXT_LAMP / SUPPLY) * 100)
  const trial = useTrial(live, RUN, () => {
    const bad = complaint(outputVolts(SUPPLY, duty / 100), rated, SUPPLY, duty)
    if (bad) fail(bad)
    else win(`${SUPPLY} V 通 ${duty}%，灯上 ${outputVolts(SUPPLY, duty / 100).toFixed(1)} V。`)
  })
  const powered = trial.running || !live
  const lamp = useLamp({ live, vin: SUPPLY, duty, rated, powered })
  return (
    <>
      <Scene duty={duty} vin={SUPPLY} live={live} waiting={powered ? undefined : { plan: true }} lamp={{ ...lamp, rated, unknown: !powered }} />
      <Dock>
        <Commit button="通电" disabled={trial.running} onGo={trial.start}>
          <OnTime duty={duty} onChange={setDuty} disabled={trial.running} />
        </Commit>
      </Dock>
    </>
  )
}

export function LightTheLamp(p: RoundProps) {
  return p.step === 0 ? <Look {...p} /> : p.step === 1 ? <Drag {...p} /> : <Blind {...p} />
}

/* —— Round 2: the battery moves —— */

export function HoldSteady({ live, win, fail, misses }: RoundProps) {
  const [duty, setDuty] = useState(25)
  const speed = misses > 1 ? 0.6 : misses ? 0.8 : 1
  const s = useSim(live, () => ({ volts: 3, vin: SUPPLY, time: -1, steady: 0, over: 0, popped: false }), (s, dt) => {
    const before = s.vin
    // The battery waits until the player has found the voltage once.
    if (s.time >= 0) s.time += dt * speed
    s.vin = batteryAt(Math.max(0, s.time))
    s.volts = ease(s.volts, outputVolts(s.vin, duty / 100), dt, LAMP_LAG)
    s.over = s.volts > RATED * POP_AT ? s.over + dt : 0
    if (s.over > POP_AFTER) {
      s.popped = true
      return fail({
        title: '砰！灯烧了',
        hint: `${s.vin > before ? '电池在升高' : `电池 ${s.vin.toFixed(0)} V`}，你还通 ${duty}%，平均就有 ${s.volts.toFixed(1)} V。真的设备也会这样烧坏。电池高，接通就要短。`,
      })
    }
    if (Math.abs(s.volts - RATED) > CLOSE) return
    if (s.time < 0) s.time = 0
    s.steady += dt
    if (s.steady >= STEADY_FOR) win()
  })
  return (
    <>
      <Scene
        duty={duty}
        vin={Math.round(s.vin * 10) / 10}
        top={20}
        trend={s.time < 0 ? 0 : batteryTrend(s.time)}
        live={live}
        lamp={{ volts: s.volts, rated: RATED, popped: s.popped, ring: s.steady / STEADY_FOR }}
      />
      <Dock>
        <OnTime duty={duty} onChange={setDuty} />
      </Dock>
    </>
  )
}

/* —— Round 3: beside the old supply —— */

const KNOWN = { vin: SUPPLY, duty: Math.round((RATED / SUPPLY) * 100) }

/** Both eggs, while the power is on. */
const useEggs = (live: boolean, powered: boolean, vin: number, duty: number, from: number) =>
  useSim(live, () => ({ old: from, own: from }), (s, dt) => {
    s.old = ease(s.old, powered ? celsius(oldWatts(vin)) : from, dt, 0.7)
    s.own = ease(s.own, powered ? celsius(newWatts(vin, duty / 100)) : from, dt, 0.7)
  })

type EggGuess = 'old' | 'own' | 'both'
const EGG_WORDS: { id: EggGuess; text: string }[] = [
  { id: 'old', text: '老式先熟' },
  { id: 'own', text: '开关先熟' },
  { id: 'both', text: '一起熟' },
]

function Compare({ live, nextStep }: RoundProps) {
  const [guess, setGuess] = useState<EggGuess>()
  const [seen, setSeen] = useState(false)
  const powered = guess !== undefined
  const look = useTrial(live, RUN, () => setSeen(true))
  const lamp = useLamp({ live, ...KNOWN, rated: RATED, powered })
  const eggs = useEggs(live, powered, KNOWN.vin, KNOWN.duty, ROOM)
  const dock = useRef<HTMLDivElement>(null)
  useHandOn(dock, seen ? 1 : 0)
  return (
    <>
      <Scene
        {...KNOWN}
        top={22}
        live={live}
        waiting={powered ? undefined : { plan: true }}
        lamp={{ ...lamp, rated: RATED, unknown: false }}
        versus={{ oldCelsius: eggs.old, newCelsius: eggs.own }}
      />
      <Dock>
        <div ref={dock}>
          {!powered ? (
            <Guess
              question="两盏灯一样亮。通电后，哪个蛋先熟？"
              options={EGG_WORDS}
              onPick={(g) => {
                setGuess(g)
                look.start()
              }}
            />
          ) : seen ? (
            <div className="g-dock-row">
              <Verdicts
                items={[
                  {
                    no: 3,
                    right: guess === 'old',
                    what: '老式先熟',
                    why: `多出来的 ${KNOWN.vin - RATED} V 一直由它硬扛，全变成热。开关通时几乎不扛电压，断时不走电流。`,
                  },
                ]}
              />
              <button type="button" className="g-btn" data-main-control onClick={nextStep}>
                看懂了
              </button>
            </div>
          ) : (
            <p className="smps-wait">看蛋，看橙色的热……</p>
          )}
        </div>
      </Dock>
    </>
  )
}

function NewBattery({ live, win, fail, misses, kept }: RoundProps) {
  const [first] = useState(misses)
  const vin = NEW_BATTERIES[first % 2]
  const [duty, setDuty] = useKept(kept, 'duty', KNOWN.duty)
  const trial = useTrial(live, RUN, () => {
    const bad = complaint(outputVolts(vin, duty / 100), RATED, vin, duty)
    if (bad) fail(bad)
    else win(`电池 ${vin} V：老式电源发热 ${oldWatts(vin)} W，你的开关只有 ${newWatts(vin, duty / 100).toFixed(1)} W。`)
  })
  const powered = trial.running || !live
  const lamp = useLamp({ live, vin, duty, rated: RATED, powered })
  const eggs = useEggs(live, powered, vin, duty, ROOM)
  return (
    <>
      <Scene
        duty={duty}
        vin={vin}
        top={22}
        live={live}
        waiting={powered ? undefined : { before: KNOWN }}
        lamp={{ ...lamp, rated: RATED, unknown: !powered }}
        versus={{ oldCelsius: eggs.old, newCelsius: eggs.own }}
      />
      <Dock>
        <div className="s-dock">
          <Brief changes={[{ what: '电池', from: String(KNOWN.vin), to: `${vin} V` }]} />
          <Commit button="通电" disabled={trial.running} onGo={trial.start}>
            <OnTime duty={duty} onChange={setDuty} disabled={trial.running} />
          </Commit>
        </div>
      </Dock>
    </>
  )
}

export function WhichIsHotter(p: RoundProps) {
  return p.step === 0 ? <Compare {...p} /> : <NewBattery {...p} />
}
