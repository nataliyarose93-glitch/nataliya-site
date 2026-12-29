import { CALCULATORS } from '../data/calculators'
import {
  LESSONS,
  LESSON_SECTION_ORDER,
  type Lesson,
  type LessonSectionKey,
} from '../data/course'
import { TESTS, type TestCard } from '../data/tests'
import { STAGES, type Stage, type StageSectionKey } from '../data/workflow'

export type StageHit = {
  stage: Stage
  /** Where the match is, when it is not in the stage's own name or summary. */
  section?: StageSectionKey
  text?: string
}

type Entry = {
  section?: StageSectionKey
  text: string
  /** What to match when it differs from what is shown. */
  match?: string
}

/** `C_{pk}` is typed as `Cpk`. */
const plainFormula = (formula: string) =>
  formula.replace(/[_^]\{([^}]*)\}/g, '$1').replace(/\[\[|\]\]/g, '').replace(/\|\|/g, '/')

/** Per stage, best evidence first: the first entry that matches is the one shown. */
const STAGE_INDEX = STAGES.map((stage) => {
  const at = (section: StageSectionKey, texts: string[]): Entry[] =>
    texts.map((text) => ({ section, text }))
  const headings: Entry[] = [
    { text: stage.summary },
    ...at('work', stage.work.map((w) => w.title)),
    ...at('calc', [...stage.rules.map((r) => r.name), CALCULATORS[stage.id].title]),
  ]
  const body: Entry[] = [
    ...at('overview', [stage.goal, ...stage.inputs, ...stage.outputs]),
    ...at('work', stage.work.flatMap((w) => [w.lead, ...w.points])),
    ...at('calc', stage.rules.map((r) => r.condition)),
    ...stage.rules.map((r): Entry => ({
      section: 'calc',
      text: r.name,
      match: plainFormula(r.formula),
    })),
    ...at('checklist', stage.checklist),
    ...at('mistakes', stage.mistakes.flatMap((m) => [m.wrong, m.result, m.fix])),
  ]
  return { stage, headings, body }
})

const includes = (text: string, q: string) => text.toLowerCase().includes(q)
const matches = (e: Entry, q: string) => includes(e.match ?? e.text, q)

export function normalizeQuery(raw: string) {
  return raw.trim().toLowerCase()
}

/** Stages named by the query first, then heading matches, then body matches. */
export function searchStages(q: string): StageHit[] {
  if (!q) return STAGES.map((stage) => ({ stage }))
  const tiers: StageHit[][] = [[], [], []]
  for (const { stage, headings, body } of STAGE_INDEX) {
    if (includes(stage.name, q)) {
      tiers[0].push({ stage })
      continue
    }
    const heading = headings.find((e) => matches(e, q))
    const hit = heading ?? body.find((e) => matches(e, q))
    if (hit) {
      tiers[heading ? 1 : 2].push(
        hit.section ? { stage, section: hit.section, text: hit.text } : { stage },
      )
    }
  }
  return tiers.flat()
}

export type LessonHit = { lesson: Lesson; section?: LessonSectionKey; text?: string }

/** Lessons whose title or goal matches come before those matching only in a section plan. */
export function searchLessons(q: string): LessonHit[] {
  if (!q) return LESSONS.map((lesson) => ({ lesson }))
  const named: LessonHit[] = []
  const planned: LessonHit[] = []
  for (const lesson of LESSONS) {
    const section = LESSON_SECTION_ORDER.find((key) => includes(lesson.outline[key], q))
    if (includes(lesson.title, q) || includes(lesson.can, q)) named.push({ lesson })
    else if (section) planned.push({ lesson, section, text: lesson.outline[section] })
  }
  return [...named, ...planned]
}

function matchesTest(test: TestCard, q: string): boolean {
  const { purpose, targets, equipment, metrics } = test.sections
  return includes([test.name, test.short, test.tag, purpose, targets, equipment, metrics].join(' '), q)
}

export function searchTests(q: string): TestCard[] {
  return q ? TESTS.filter((t) => matchesTest(t, q)) : TESTS
}

export type Kind = 'lesson' | 'stage' | 'test'

const NAMES: Record<Kind, string[]> = {
  lesson: LESSONS.map((l) => l.title),
  stage: STAGES.map((s) => s.name),
  test: TESTS.map((t) => t.name),
}

/** The reader's own kind first, unless only another kind is named by the query. */
export function kindOrder(q: string, own: Kind): Kind[] {
  const kinds: Kind[] = [own, ...(['lesson', 'stage', 'test'] as const).filter((k) => k !== own)]
  const first = kinds.find((k) => NAMES[k].some((name) => includes(name, q))) ?? own
  return [first, ...kinds.filter((k) => k !== first)]
}
