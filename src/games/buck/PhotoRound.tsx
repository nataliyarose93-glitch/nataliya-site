import { useState } from 'react'
import { Dock, Stage, type RoundProps } from '../kit/Game'
import { ease, useReducedMotion, useSim, useSize } from '../kit/hooks'
import { ANIMAL_NAMES, Craft, Creature, type Animal } from './art'
import { DriveControls, useDrive } from './drive'
import { BATTERY, RATED } from './physics'
import { heightScale } from './scale'
import { Sea } from './Sea'

type Shot = { kind: Animal; volts: number; /** Swims this far up and down. */ sway?: number }
const FILMS: Shot[][] = [
  [{ kind: 'octopus', volts: 5 }, { kind: 'gull', volts: 18 }, { kind: 'plane', volts: 34 }],
  [{ kind: 'whale', volts: 7, sway: 2.5 }, { kind: 'kite', volts: 26, sway: 4 }, { kind: 'fish', volts: 9 }],
]
/** Seconds an animal of the second film stays around. */
const PATIENCE = 18
const HOLD = 0.8
const FLASH = 1
const LAG = 0.2

const near = (volts: number, target: number) => Math.abs(volts - target) <= 0.5 + target * 0.035
const where = (shot: Shot, t: number) => shot.volts + (shot.sway ?? 0) * Math.sin(t * 0.55)

export function PhotoHunt({ step, nextStep, win, fail, live, misses, kept }: RoundProps) {
  const drive = useDrive(kept)
  const [ref, { width, height }] = useSize<HTMLDivElement>()
  const [popped, setPopped] = useState(false)
  const still = useReducedMotion()
  const film = FILMS[step]
  const patience = PATIENCE + misses * 4

  const s = useSim(live, () => ({ time: 0, volts: 0, over: 0, hold: 0, flash: 0, taken: 0, waited: 0, stuck: 0 }), (s, dt) => {
    s.time += dt
    if (s.flash > 0) {
      s.flash -= dt
      if (s.flash > 0) return
      s.waited = 0
      s.stuck = 0
      if (s.taken < film.length) return
      if (step === FILMS.length - 1) return win()
      s.taken = 0
      return nextStep()
    }
    s.volts = ease(s.volts, drive.volts(BATTERY), dt, LAG)
    s.over = s.volts > RATED ? s.over + dt : 0
    if (s.over > 0.2) {
      setPopped(true)
      drive.restartAtZero()
      return fail({
        title: '冲得太高，电容爆了',
        hint: '起飞接法越往上越猛：接通 50% 是 2 倍，75% 就是 4 倍。靠上的地方，一点一点推。真的电容爆开，会喷出热液，伤到眼睛。',
      })
    }
    const shot = film[s.taken]
    // The clock can tick once more after the win.
    if (!shot) return
    const target = where(shot, s.time)
    s.waited += dt
    const wrong = drive.kind === 'buck' ? target > BATTERY : target < BATTERY
    s.stuck = wrong ? s.stuck + dt : 0
    s.hold = near(s.volts, target) ? s.hold + dt : Math.max(0, s.hold - dt * 2)
    if (s.hold >= HOLD) {
      s.hold = 0
      s.taken += 1
      s.flash = FLASH
    } else if (step === 1 && s.waited > patience)
      fail({
        title: `${ANIMAL_NAMES[shot.kind]}等不及，走了`,
        hint: target > BATTERY ? '它在海面上方。用起飞接法，再慢慢加高。' : '它在海面下方。用下潜接法，再调深浅。',
      })
  })

  const flashing = s.flash > 0
  const shot = film[Math.min(film.length - 1, flashing ? s.taken - 1 : s.taken)]
  const target = where(shot, s.time)
  const y = heightScale(height, 42)
  const compact = height < 340
  const size = compact ? 0.72 : 0.95
  const craftX = width * 0.36
  const animalX = width * 0.36 + 112 * size
  const craftY = y(s.volts) - (s.volts < 1.2 ? 12 : 0)
  const time = still ? 0 : s.time
  const notice = flashing ? '咔嚓！'
    : s.stuck < 2.5 ? undefined
    : drive.kind === 'buck' ? '这种接法，浮不出海面'
    : '这种接法，沉不到海面下'

  return (
    <>
      <Stage wide>
        <div className="g-scope sea-scope" ref={ref}>
          {width > 0 ? (
            <Sea
              width={width}
              height={height}
              sea={BATTERY}
              y={y}
              time={time}
              ticks={[0, 6, 12, 24, 36]}
              summary={`海面 12 伏，小船在 ${s.volts.toFixed(1)} 伏，${ANIMAL_NAMES[shot.kind]}在 ${target.toFixed(1)} 伏，已经拍了 ${s.taken} 张`}
            >
              <path className="sea-aim" d={`M${craftX + 30} ${y(target)}H${animalX - 34 * size}`} />
              <Creature kind={shot.kind} x={animalX} y={y(target)} time={time} size={size * 1.15} />
              <text className="sea-text is-target" x={animalX + 42 * size} y={y(target) + 5}>
                {target.toFixed(0)} V
              </text>
              {step === 1 && !flashing ? (
                <rect className="sea-wait" x={animalX + 42 * size} y={y(target) + 11} width={44 * Math.max(0, 1 - s.waited / patience)} height="6" rx="3" />
              ) : null}
              <Craft
                x={craftX}
                y={craftY}
                rig={drive.kind === 'buck' ? 'dive' : 'fly'}
                mood={popped ? 'dead' : flashing || near(s.volts, target) ? 'happy' : s.volts > 42 ? 'worried' : 'happy'}
                turn={time}
                size={size}
                smoke={popped}
              />
              {s.hold > 0 || flashing ? (
                <circle className="g-ring" cx={craftX} cy={craftY} r={47 * size} pathLength="100" strokeDasharray={`${flashing ? 100 : (s.hold / HOLD) * 100} 100`} transform={`rotate(-90 ${craftX} ${craftY})`} />
              ) : null}
              <text className="sea-text is-now" x={craftX} y={craftY + 32 * size + 8} textAnchor="middle">
                {s.volts.toFixed(1)} V
              </text>
              {flashing ? <rect className="sea-flash" width={width} height={height} opacity={Math.max(0, s.flash / FLASH - 0.45)} /> : null}
              <Album film={film} taken={s.taken} x={width - 10} />
            </Sea>
          ) : null}
          <span className="g-plot-title">小船的高度，就是输出电压</span>
          {notice ? <span className="sea-notice" role="status">{notice}</span> : null}
        </div>
      </Stage>
      <Dock>
        <DriveControls drive={drive} hint={drive.kind === 'buck' ? '推得越多，浮得越高' : '推得越多，飞得越高'} />
      </Dock>
    </>
  )
}

function Album({ film, taken, x }: { film: Shot[]; taken: number; x: number }) {
  return (
    <g>
      {film.map((shot, i) => {
        const left = x - (film.length - i) * 46
        return (
          <g key={shot.kind} transform={`rotate(${i % 2 ? 3 : -3} ${left + 20} 56)`}>
            <rect className={`sea-print${i < taken ? ' is-taken' : ''}`} x={left} y="34" width="40" height="44" rx="4" />
            {i < taken ? (
              <>
                <rect x={left + 4} y="38" width="32" height="28" fill={shot.volts < BATTERY ? '#8fd0f5' : '#dff3ff'} />
                <Creature kind={shot.kind} x={left + 20} y={52} time={0} size={0.44} />
              </>
            ) : (
              <text className="sea-text" x={left + 20} y="62" textAnchor="middle">?</text>
            )}
          </g>
        )
      })}
    </g>
  )
}
