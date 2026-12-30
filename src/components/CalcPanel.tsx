import { useId, useState } from 'react'
import type { CalcField, Calculator } from '../data/calculators'

function format(n: number): string {
  if (!Number.isFinite(n)) return '—'
  const abs = Math.abs(n)
  if (abs === 0) return '0'
  if (abs >= 1000) return n.toFixed(0)
  if (abs < 0.001) return n.toExponential(2)
  return String(Number(n.toPrecision(3)))
}

function parseField(field: CalcField, raw: string): number | null {
  if (raw.trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) && n >= field.min && n <= field.max ? n : null
}

const defaultsOf = (calc: Calculator) =>
  Object.fromEntries(calc.fields.map((f) => [f.key, String(f.value)]))

export function CalcPanel({ calc }: { calc: Calculator }) {
  const id = useId()
  const [raw, setRaw] = useState<Record<string, string>>(() => defaultsOf(calc))

  const parsed = calc.fields.map((f) => [f.key, parseField(f, raw[f.key])] as const)
  const invalid = new Set(parsed.filter(([, v]) => v === null).map(([k]) => k))
  const valid = invalid.size === 0
  const values = Object.fromEntries(
    calc.fields.map((f, i) => [f.key, parsed[i][1] ?? f.value]),
  )
  const { results, alert } = calc.compute(values)

  return (
    <section className="calc" aria-labelledby={`${id}-title`}>
      <header className="calc-chrome">
        <h4 id={`${id}-title`} className="calc-title">
          {calc.title}
        </h4>
        <button type="button" className="check-reset" onClick={() => setRaw(defaultsOf(calc))}>
          恢复示例值
        </button>
      </header>
      <div className="calc-body">
        <div className="calc-fields">
          {calc.fields.map((f) => {
            const bad = invalid.has(f.key)
            return (
              <div key={f.key} className={`calc-field${bad ? ' is-bad' : ''}`}>
                <label htmlFor={`${id}-${f.key}`}>{f.label}</label>
                <span className="calc-input">
                  <input
                    id={`${id}-${f.key}`}
                    type="number"
                    inputMode="decimal"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    value={raw[f.key]}
                    aria-invalid={bad}
                    aria-describedby={bad ? `${id}-${f.key}-err` : undefined}
                    onChange={(e) => setRaw((r) => ({ ...r, [f.key]: e.target.value }))}
                  />
                  <span className="calc-unit">{f.unit}</span>
                </span>
                {bad ? (
                  <span id={`${id}-${f.key}-err`} className="calc-err">
                    请输入 {f.min}～{f.max}
                  </span>
                ) : null}
              </div>
            )
          })}
        </div>
        <div className="calc-screen" aria-live="polite">
          <dl className="calc-results">
            {results.map((r) => (
              <div key={r.label} className={`calc-result${valid && r.tone ? ' is-warn' : ''}`}>
                <dt>{r.label}</dt>
                <dd>
                  <span className="calc-value">{valid && !alert ? format(r.value) : '—'}</span>
                  <span className="calc-unit">{r.unit}</span>
                </dd>
              </div>
            ))}
          </dl>
          {valid && alert ? <p className="calc-alert">{alert}</p> : null}
        </div>
      </div>
      <p className="calc-note">{calc.note}默认数值只作演示，不是教程示例设计的参数。</p>
    </section>
  )
}
