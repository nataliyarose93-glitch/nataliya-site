import type { ReactNode } from 'react'

/** Renders the markup documented on `Rule.formula`: `_{x}`, `^{x}`, `[[a||b]]`. */
export function Formula({ source }: { source: string }) {
  return <div className="formula">{renderFractions(source)}</div>
}

function renderFractions(source: string): ReactNode[] {
  return source.split(/(\[\[.+?\]\])/).map((part, i) => {
    const match = /^\[\[(.+?)\|\|(.+)\]\]$/.exec(part)
    if (!match) return <span key={i}>{renderScripts(part)}</span>
    return (
      <span key={i} className="frac">
        <span className="frac-num">{renderScripts(match[1])}</span>
        <span className="sr-only"> / </span>
        <span className="frac-den">{renderScripts(match[2])}</span>
      </span>
    )
  })
}

function renderScripts(source: string): ReactNode[] {
  return source.split(/([_^]\{[^}]+\})/).map((part, i) => {
    const match = /^([_^])\{(.+)\}$/.exec(part)
    if (!match) return part
    return match[1] === '_' ? <sub key={i}>{match[2]}</sub> : <sup key={i}>{match[2]}</sup>
  })
}
