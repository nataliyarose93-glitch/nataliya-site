import type { ReactNode } from 'react'
import {
  SECTION_LABELS,
  type CardSectionKey,
  type TestCard,
} from '../data/tests'
import {
  IconCross,
  IconFlow,
  IconGear,
  IconList,
  IconMeter,
  IconProbe,
  IconWarn,
  iconForEquipment,
} from './icons'
import { WiringSchematic } from './WiringSchematic'

/** Prefer ；/; as item breaks. Fall back to 、 only when no semicolons present. */
export function splitList(text: string): string[] {
  const normalized = text.trim().replace(/。$/, '')
  if (/[；;]/.test(normalized)) {
    return normalized
      .split(/[；;]/)
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return normalized
    .split(/[、，,]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function splitFlow(text: string): string[] {
  return text
    .split(/\s*→\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export const SECTION_SPAN: Record<CardSectionKey, string> = {
  purpose: 'span-7',
  targets: 'span-5',
  equipment: 'span-6',
  selection: 'span-6',
  wiring: 'span-12',
  steps: 'span-12',
  metrics: 'span-12',
  cautions: 'span-6',
  mistakes: 'span-6',
}

export function CardShell({
  index,
  label,
  icon,
  tone = 'default',
  extra,
  children,
}: {
  index: number
  label: string
  icon: ReactNode
  tone?: 'default' | 'oled' | 'warn'
  extra?: ReactNode
  children: ReactNode
}) {
  return (
    <article className={`spec-card spec-card--${tone}`}>
      <header className="spec-card-head">
        <div className="spec-card-title-wrap">
          <span className="spec-card-idx">{String(index).padStart(2, '0')}</span>
          <span className="spec-card-icon" aria-hidden="true">
            {icon}
          </span>
          <h3 className="spec-card-title">{label}</h3>
        </div>
        {extra}
      </header>
      <div className="spec-card-body">{children}</div>
    </article>
  )
}

export type ChecklistApi = {
  checkedSteps: Record<number, boolean>
  onToggleStep: (idx: number) => void
  onResetSteps: () => void
  checkedCautions: Record<number, boolean>
  onToggleCaution: (idx: number) => void
}

export function renderSection(
  key: CardSectionKey,
  index: number,
  test: TestCard,
  checklist: ChecklistApi,
) {
  const label = SECTION_LABELS[key]
  const text = test.sections[key]
  const n = index + 1

  switch (key) {
    case 'purpose':
      return (
        <CardShell index={n} label={label} icon={<IconList />}>
          <p className="purpose-lead">{text}</p>
        </CardShell>
      )

    case 'targets': {
      const items = splitList(text)
      return (
        <CardShell index={n} label={label} icon={<IconProbe />}>
          <ul className="target-chips">
            {items.map((item) => (
              <li key={item} className="target-chip">
                {item.replace(/。$/, '')}
              </li>
            ))}
          </ul>
        </CardShell>
      )
    }

    case 'equipment': {
      const items = splitList(text)
      return (
        <CardShell index={n} label={label} icon={<IconGear />}>
          <ul className="equip-grid">
            {items.map((item) => {
              const Icon = iconForEquipment(item)
              return (
                <li key={item} className="equip-item">
                  <span className="equip-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span>{item.replace(/。$/, '')}</span>
                </li>
              )
            })}
          </ul>
        </CardShell>
      )
    }

    case 'selection': {
      const items = splitList(text)
      return (
        <CardShell index={n} label={label} icon={<IconMeter />}>
          <ol className="rule-list">
            {items.map((item, i) => (
              <li key={item} className="rule-item">
                <span className="rule-num">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{item.replace(/。$/, '')}</span>
              </li>
            ))}
          </ol>
        </CardShell>
      )
    }

    case 'wiring': {
      const notes = splitList(text)
      return (
        <CardShell index={n} label={label} icon={<IconProbe />} tone="oled">
          <div className="wiring-layout">
            <WiringSchematic testId={test.id} />
            <ol className="wiring-notes">
              {notes.map((item, i) => (
                <li key={item} className="wiring-note">
                  <span className="wiring-note-idx">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span>{item.replace(/。$/, '')}</span>
                </li>
              ))}
            </ol>
          </div>
        </CardShell>
      )
    }

    case 'steps': {
      const steps = splitFlow(text)
      const doneCount = steps.filter((_, i) => checklist.checkedSteps[i]).length
      return (
        <CardShell
          index={n}
          label={label}
          icon={<IconFlow />}
          extra={
            <div className="check-progress">
              <span>
                {doneCount} / {steps.length} 完成
              </span>
              {doneCount > 0 ? (
                <button
                  type="button"
                  className="check-reset"
                  onClick={checklist.onResetSteps}
                >
                  重置
                </button>
              ) : null}
            </div>
          }
        >
          <ol className="step-grid">
            {steps.map((step, i) => {
              const done = Boolean(checklist.checkedSteps[i])
              return (
                <li key={step}>
                  <button
                    type="button"
                    className={`step-btn${done ? ' is-done' : ''}`}
                    aria-pressed={done}
                    onClick={() => checklist.onToggleStep(i)}
                  >
                    <span className="step-check" aria-hidden="true">
                      {done ? '✓' : String(i + 1)}
                    </span>
                    <span className="step-text">{step.replace(/。$/, '')}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </CardShell>
      )
    }

    case 'metrics': {
      const items = splitList(text)
      return (
        <CardShell index={n} label={label} icon={<IconMeter />} tone="oled">
          <ul className="metric-rack">
            {items.map((item) => (
              <li key={item} className="metric-tile">
                <span className="metric-name">{item.replace(/。$/, '')}</span>
                <span className="metric-bar" aria-hidden="true" />
              </li>
            ))}
          </ul>
        </CardShell>
      )
    }

    case 'cautions': {
      const items = splitList(text)
      const doneCount = items.filter(
        (_, i) => checklist.checkedCautions[i],
      ).length
      return (
        <CardShell
          index={n}
          label={label}
          icon={<IconWarn />}
          tone="warn"
          extra={
            <span className="check-progress">
              安全确认 {doneCount}/{items.length}
            </span>
          }
        >
          <ul className="caution-list">
            {items.map((item, i) => {
              const done = Boolean(checklist.checkedCautions[i])
              return (
                <li key={item}>
                  <button
                    type="button"
                    className={`caution-btn${done ? ' is-done' : ''}`}
                    aria-pressed={done}
                    onClick={() => checklist.onToggleCaution(i)}
                  >
                    <span className="caution-box" aria-hidden="true">
                      {done ? '✓' : ''}
                    </span>
                    <span>{item.replace(/。$/, '')}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </CardShell>
      )
    }

    case 'mistakes': {
      const items = splitList(text)
      return (
        <CardShell index={n} label={label} icon={<IconCross />}>
          <ul className="mistake-list">
            {items.map((item) => (
              <li key={item} className="mistake-item">
                <span className="mistake-icon" aria-hidden="true">
                  <IconCross />
                </span>
                <span>{item.replace(/。$/, '')}</span>
              </li>
            ))}
          </ul>
        </CardShell>
      )
    }

    default:
      return null
  }
}
