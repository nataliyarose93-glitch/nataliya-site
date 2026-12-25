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
function splitList(text: string): string[] {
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

function splitFlow(text: string): string[] {
  return text
    .split(/\s*→\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function SectionShell({
  index,
  label,
  icon,
  tone = 'default',
  children,
}: {
  index: number
  label: string
  icon: ReactNode
  tone?: 'default' | 'navy' | 'warn'
  children: ReactNode
}) {
  return (
    <article className={`block block--${tone}`}>
      <header className="block-head">
        <span className="block-idx">{String(index).padStart(2, '0')}</span>
        <span className="block-icon" aria-hidden="true">
          {icon}
        </span>
        <h3 className="block-title">{label}</h3>
      </header>
      <div className="block-body">{children}</div>
    </article>
  )
}

export function renderSection(
  key: CardSectionKey,
  index: number,
  test: TestCard,
) {
  const label = SECTION_LABELS[key]
  const text = test.sections[key]
  const n = index + 1

  switch (key) {
    case 'purpose':
      return (
        <SectionShell index={n} label={label} icon={<IconList />} tone="navy">
          <p className="block-lead">{text}</p>
        </SectionShell>
      )
    case 'targets': {
      const items = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconProbe />}>
          <ul className="chip-row">
            {items.map((item) => (
              <li key={item} className="chip">
                {item.replace(/。$/, '')}
              </li>
            ))}
          </ul>
        </SectionShell>
      )
    }
    case 'equipment': {
      const items = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconGear />}>
          <ul className="spec-list">
            {items.map((item) => {
              const Icon = iconForEquipment(item)
              return (
                <li key={item} className="spec-item">
                  <span className="spec-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span>{item.replace(/。$/, '')}</span>
                </li>
              )
            })}
          </ul>
        </SectionShell>
      )
    }
    case 'selection': {
      const items = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconMeter />}>
          <ol className="rule-list">
            {items.map((item, i) => (
              <li key={item}>
                <span className="rule-num">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span>{item.replace(/。$/, '')}</span>
              </li>
            ))}
          </ol>
        </SectionShell>
      )
    }
    case 'wiring': {
      const notes = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconProbe />} tone="navy">
          <div className="wiring-layout">
            <WiringSchematic testId={test.id} />
            <ul className="note-list">
              {notes.map((item) => (
                <li key={item}>{item.replace(/。$/, '')}</li>
              ))}
            </ul>
          </div>
        </SectionShell>
      )
    }
    case 'steps': {
      const steps = splitFlow(text)
      return (
        <SectionShell index={n} label={label} icon={<IconFlow />}>
          <ol className="flow">
            {steps.map((step, i) => (
              <li key={step} className="flow-step">
                <span className="flow-num">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flow-text">{step.replace(/。$/, '')}</span>
                {i < steps.length - 1 ? (
                  <span className="flow-arrow" aria-hidden="true">
                    →
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </SectionShell>
      )
    }
    case 'metrics': {
      const items = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconMeter />} tone="navy">
          <ul className="readout-grid">
            {items.map((item) => (
              <li key={item} className="readout">
                <span className="readout-label">{item.replace(/。$/, '')}</span>
                <span className="readout-bar" aria-hidden="true" />
              </li>
            ))}
          </ul>
        </SectionShell>
      )
    }
    case 'cautions': {
      const items = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconWarn />} tone="warn">
          <ul className="warn-list">
            {items.map((item) => (
              <li key={item}>
                <IconWarn className="warn-bullet" />
                <span>{item.replace(/。$/, '')}</span>
              </li>
            ))}
          </ul>
        </SectionShell>
      )
    }
    case 'mistakes': {
      const items = splitList(text)
      return (
        <SectionShell index={n} label={label} icon={<IconCross />}>
          <ul className="mistake-list">
            {items.map((item) => (
              <li key={item}>
                <IconCross className="mistake-bullet" />
                <span>{item.replace(/。$/, '')}</span>
              </li>
            ))}
          </ul>
        </SectionShell>
      )
    }
    default:
      return null
  }
}
