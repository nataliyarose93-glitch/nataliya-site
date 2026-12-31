import { Fragment } from 'react'
import './theory.css'

/** One symbol of a formula: letter, plain name, and its value in the game. `op` stands before it. */
export type Term = { op?: string; symbol: string; name: string; value?: string }

/** A formula in letters, names and numbers. `known` symbols are filled in, `now` is the one being explained. */
export const Terms = ({ terms, known, now }: { terms: Term[]; known?: string[]; now?: string[] }) => (
  <p className="t-terms">
    {terms.map(({ op, symbol, name, value }) => {
      const open = !known || known.includes(symbol)
      return (
        <Fragment key={symbol}>
          {op ? <i>{op}</i> : null}
          <span className={`t-term${open ? '' : ' is-open'}${now?.includes(symbol) ? ' is-now' : ''}`}>
            <b>{open ? symbol : '？'}</b>
            <small>{open ? name : '\u00a0'}</small>
            {value ? <em>{open ? value : '\u00a0'}</em> : null}
          </span>
        </Fragment>
      )
    })}
  </p>
)
