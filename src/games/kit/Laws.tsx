import './theory.css'

/** A formula the player can use from now on. */
export type Law = {
  formula: string
  /** What it is for, and when it holds. One short line each. */
  use: string
  holds: string
  /** Levels where it comes back. */
  returns: string
}

/** What the player takes along, on the last card of a level. */
export const Laws = ({ laws }: { laws: Law[] }) => (
  <ul className="t-laws">
    {laws.map((l) => (
      <li key={l.formula}>
        <strong>{l.formula}</strong>
        <p>{l.use}</p>
        <small>{l.holds}</small>
        <small>
          <b>还会用到：</b>
          {l.returns}
        </small>
      </li>
    ))}
  </ul>
)
