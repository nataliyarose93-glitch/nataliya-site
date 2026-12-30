import './see.css'

type Props<T extends string> = {
  question: string
  /** Number of the waveform the question is about. */
  no?: number
  options: { id: T; text: string }[]
  onPick: (id: T) => void
}

/** One tap before the control unlocks. Any answer goes on, and `Verdicts` says later what happened. */
export function Guess<T extends string>({ question, no, options, onPick }: Props<T>) {
  return (
    <div className="s-guess" role="group" aria-label={question}>
      <p>
        <span>猜一猜</span>
        {no ? <b className="s-no">{no}</b> : null}
        {question}
      </p>
      <div>
        {options.map((o, i) => (
          <button key={o.id} type="button" className="s-option" data-main-control={i === 0 || undefined} onClick={() => onPick(o.id)}>
            {o.text}
          </button>
        ))}
      </div>
    </div>
  )
}

export type Verdict = { no: number; right: boolean; what: string; why: string }

/** What really happened, and why. A wrong guess costs nothing. */
export function Verdicts({ items }: { items: Verdict[] }) {
  return (
    <ul className="s-verdicts" role="status">
      {items.map((v) => (
        <li key={v.no} className={v.right ? 'is-right' : undefined}>
          <b className="s-no">{v.no}</b>
          <p>
            <strong>
              {v.right ? '猜对了，' : '其实是'}
              {v.what}：
            </strong>
            {v.why}
          </p>
        </li>
      ))}
    </ul>
  )
}
