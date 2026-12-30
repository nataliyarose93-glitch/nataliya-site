import { Slider } from '../kit/Slider'
import { useKept } from '../kit/hooks'
import { MiniBoard } from './Board'
import { BOOST, BUCK, outputVolts } from './physics'

/** Highest the switch may stay on, in percent. Above this a boost is hopeless anyway. */
const MOST = 95

export type Drive = ReturnType<typeof useDrive>

/** Wiring and duty together. Changing the wires means switching off first, so the duty starts at 0 again. */
export function useDrive(kept: Map<string, number>) {
  const [boost, setBoost] = useKept(kept, 'boost', 0)
  const [duty, setDuty] = useKept(kept, 'duty', 0)
  return {
    kind: boost ? ('boost' as const) : ('buck' as const),
    duty,
    setDuty,
    /** The next try starts at 0. Otherwise a setting that broke the capacitor breaks it again at once. */
    restartAtZero: () => kept.set('duty', 0),
    volts: (vin: number) => outputVolts(boost ? 'boost' : 'buck', vin, duty / 100),
    wire: (to: 'buck' | 'boost') => {
      if ((to === 'boost') === (boost === 1)) return
      setBoost(to === 'boost' ? 1 : 0)
      setDuty(0)
    },
  }
}

const WAYS = [
  { kind: 'buck', name: '下潜接法', sub: 'Buck', parts: BUCK },
  { kind: 'boost', name: '起飞接法', sub: 'Boost', parts: BOOST },
] as const

export function DriveControls({ drive, hint }: { drive: Drive; hint: string }) {
  return (
    <div className="drive">
      <div className="drive-ways" role="group" aria-label="电路接法">
        {WAYS.map((w) => (
          <button key={w.kind} type="button" className="drive-way" aria-pressed={drive.kind === w.kind} onClick={() => drive.wire(w.kind)}>
            <MiniBoard parts={w.parts} />
            <span>
              <b>{w.name}</b>
              <small>{w.sub}</small>
            </span>
          </button>
        ))}
      </div>
      <Slider compact label="接通时间占比" hint={hint} unit="%" value={drive.duty} onChange={drive.setDuty} min={0} max={MOST} />
    </div>
  )
}
