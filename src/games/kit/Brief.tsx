import './see.css'

export type Change = { what: string; from: string; to: string }

/** The new conditions of a transfer round, next to the ones the player already solved. */
export function Brief({ changes }: { changes: Change[] }) {
  return (
    <dl className="s-brief">
      {changes.map((c) => (
        <div key={c.what}>
          <dt>{c.what}</dt>
          <dd>
            <s>{c.from}</s> → <strong>{c.to}</strong>
          </dd>
        </div>
      ))}
    </dl>
  )
}
