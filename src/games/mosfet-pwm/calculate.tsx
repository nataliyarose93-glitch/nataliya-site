import { digits, type Problem } from '../kit/problem'
import { Solve } from '../kit/Solve'
import { Terms } from '../kit/Terms'
import { climbTerms, heatTerms, WhyClimb, WhyHot } from './explain'
import { FIRST, HOT, KNOWN, SLOWEST } from './physics'
import { Scene } from './Scene'
import { CLIMB, climbSpeed, DESIGN, designSite, DRAWN, HEAT, heatSite, type Climb, type Design, type Heat } from './tasks'

type Props = { live: boolean; onMiss: () => void; onDone: () => void }

const climb: Problem<Climb> = { ...CLIMB, formula: <Terms terms={climbTerms()} /> }
const heat: Problem<Heat> = {
  ...HEAT,
  formula: (
    <>
      <Terms terms={heatTerms()} />
      <p>一共的热 = 通着的热 + P</p>
    </>
  ),
}
const design: Problem<Design> = {
  ...DESIGN,
  formula: (
    <p>
      <b>ΔI = V × t ÷ L</b>
      <b>t = 周期 × 5/12</b>
      <b>f = 1 ÷ 周期</b>
    </p>
  ),
}

/** The picture ends somewhere. The text says what happens beyond. */
const drawable = (kilohertz: number) => Math.max(DRAWN.slow, Math.min(DRAWN.fast, kilohertz)) * 1e3
const ran = (phase: string) => phase !== 'ask' && phase !== 'near'

export const SolveClimb = ({ live, onMiss, onDone }: Props) => (
  <Solve
    problem={climb}
    live={live}
    onMiss={onMiss}
    done="下一轮"
    onDone={onDone}
    explain={(back) => <WhyClimb live={live} onDone={back} again />}
  >
    {(task, { climb: claim }, phase) => (
      <Scene
        f={climbSpeed(task)}
        site={{ ...FIRST, henries: task.coil * 1e-6 }}
        live={live}
        powered={ran(phase)}
        claim={claim}
        ghost={ran(phase) ? undefined : { f: SLOWEST, henries: FIRST.henries, name: '上一轮' }}
      />
    )}
  </Solve>
)

export const SolveHeat = ({ live, onMiss, onDone, f }: Props & { f: number }) => (
  <Solve
    problem={heat}
    live={live}
    onMiss={onMiss}
    done="下一轮"
    onDone={onDone}
    explain={(back) => <WhyHot f={f} live={live} onDone={back} again />}
  >
    {(task, { speed }, phase) => (
      <Scene
        f={drawable(speed ?? KNOWN.f / 1e3)}
        site={heatSite(task)}
        live={live}
        powered={ran(phase)}
        hot
        ghost={ran(phase) ? undefined : { f, henries: FIRST.henries, name: '上一轮' }}
      />
    )}
  </Solve>
)

export const SolveDesign = ({ live, onMiss, onDone }: Omit<Props, 'onDone'> & { onDone: (note: string) => void }) => (
  <Solve
    problem={design}
    live={live}
    onMiss={onMiss}
    done="我会了什么？"
    explain={(back) => <WhyClimb live={live} onDone={back} again />}
    onDone={(task, { speed }) => onDone(`${task.coil} µH 的线圈，你算出了 ${digits(speed)} kHz：不超 ${task.limit} A，也不超 ${HOT} °C。`)}
  >
    {(task, { speed }, phase) => (
      <Scene
        f={drawable(speed ?? KNOWN.f / 1e3)}
        site={designSite(task)}
        live={live}
        powered={ran(phase)}
        limits
        ghost={ran(phase) ? undefined : { ...KNOWN, name: ` ${KNOWN.f / 1e3} kHz ` }}
      />
    )}
  </Solve>
)
