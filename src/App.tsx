import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { BrandMast } from './components/BrandMast'
import { Colophon } from './components/Colophon'
import { ALL, IndexBench } from './components/IndexBench'
import { IntroStage } from './components/IntroStage'
import { ReadingDeck } from './components/ReadingDeck'
import { StagePage } from './components/StagePage'
import { WorkflowBoard } from './components/WorkflowBoard'
import { stageNumber } from './data/workflow'
import { applyScroll, href, scrollToSection, useRoute, type Route } from './lib/route'
import './styles/lab.css'
import './styles/workflow.css'

const SITE_TITLE = 'Nataliya · 硬件工程师工作流程与测试手册'

function titleOf(route: Route) {
  switch (route.view) {
    case 'stage':
      return `${route.stage.name} · 硬件工作流程 · Nataliya`
    case 'test':
      return `${route.test.name} · 测试目录 · Nataliya`
    case 'missing':
      return '页面不存在 · Nataliya'
    default:
      return SITE_TITLE
  }
}

function pageKeyOf(route: Route) {
  if (route.view === 'stage') return `stage/${route.stage.id}`
  if (route.view === 'test') return `test/${route.test.id}`
  return route.view
}

export default function App() {
  const { route, hash } = useRoute()
  const [filter, setFilter] = useState(ALL)
  const page = pageKeyOf(route)
  const title = titleOf(route)
  const section = 'section' in route ? route.section : undefined
  const lastPage = useRef(page)

  useLayoutEffect(() => {
    applyScroll(section)
  }, [hash, section])

  useEffect(() => {
    document.title = title
    if (lastPage.current === page) return
    lastPage.current = page
    document
      .querySelector<HTMLElement>('[data-page-title]')
      ?.focus({ preventScroll: true })
  }, [page, title])

  // Re-clicking the current link fires no hashchange, so scroll explicitly.
  const onClick = (e: MouseEvent) => {
    const link = (e.target as Element).closest('a')
    if (link?.hash.startsWith('#/') && link.hash === window.location.hash) {
      scrollToSection(section, 'smooth')
    }
  }

  const area =
    route.view === 'stage' || section === 'workflow'
      ? 'workflow'
      : route.view === 'test' || section === 'tests'
        ? 'tests'
        : undefined

  return (
    <div className="lab" onClick={onClick}>
      <div className="lab-field" aria-hidden="true" />
      <BrandMast area={area} />
      <main className="lab-inner">
        {route.view === 'home' ? (
          <>
            <IntroStage />

            <section id="section-workflow" className="bench" aria-labelledby="flow-title">
              <div className="flow-intro">
                <h2 id="flow-title">工作流程</h2>
                <p>
                  八个阶段分成三段，每段以一次评审收尾。评审没通过，就回到对应阶段修改，不带着问题往下走。
                </p>
              </div>
              <WorkflowBoard />
            </section>

            <section id="section-tests" className="bench" aria-labelledby="bench-title">
              <div className="bench-band">
                <div className="bench-head">
                  <p className="bench-kicker">阶段 {stageNumber('validation')} · 测试验证</p>
                  <h2 id="bench-title" className="bench-title">
                    测试目录
                  </h2>
                  <p className="bench-note">
                    每个条目对应一类台架测试：目的、设备、接线、步骤、指标与安全注意，并注明它和哪些设计阶段有关。
                  </p>
                </div>
                <a className="control control--ghost" href={href.stage('validation')}>
                  看测试如何安排
                </a>
              </div>
              <IndexBench filter={filter} onFilter={setFilter} />
            </section>
          </>
        ) : null}

        {route.view === 'stage' ? <StagePage key={route.stage.id} stage={route.stage} /> : null}
        {route.view === 'test' ? <ReadingDeck key={route.test.id} test={route.test} /> : null}
        {route.view === 'missing' ? (
          <section className="missing">
            <h1 data-page-title tabIndex={-1}>
              没有找到这个页面
            </h1>
            <p>链接可能写错了，或者条目已经改名。</p>
            <div className="stage-ctas">
              <a className="control control--solid" href={href.workflow}>
                查看工作流程
              </a>
              <a className="control control--ghost" href={href.tests}>
                查看测试目录
              </a>
            </div>
          </section>
        ) : null}

        <Colophon />
      </main>
    </div>
  )
}
