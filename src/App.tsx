import { useEffect, useRef, useState } from 'react'
import { BrandMast } from './components/BrandMast'
import { Colophon } from './components/Colophon'
import { IndexBench } from './components/IndexBench'
import { IntroStage } from './components/IntroStage'
import { ReadingDeck } from './components/ReadingDeck'
import { type TestCard } from './data/tests'
import './styles/lab.css'

export default function App() {
  const [active, setActive] = useState<TestCard | null>(null)
  const benchRef = useRef<HTMLElement>(null)
  const deckRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (active && deckRef.current) {
      deckRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [active])

  const browse = () => {
    benchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="lab">
      <div className="lab-field" aria-hidden="true" />
      <div className="lab-inner">
        <BrandMast />
        <IntroStage onBrowse={browse} />

        <section
          id="bench"
          className="bench"
          ref={benchRef}
          aria-labelledby="bench-title"
        >
          <div className="bench-head">
            <h2 id="bench-title" className="bench-title">
              测试索引
            </h2>
            <p className="bench-note">
              点选一项即可展开知识条目：目的、对象、设备、选型、接线、步骤、指标、注意与常见错误。
            </p>
          </div>

          <IndexBench activeId={active?.id ?? null} onPick={setActive} />

          <div ref={deckRef}>
            {active ? (
              <ReadingDeck test={active} onDismiss={() => setActive(null)} />
            ) : null}
          </div>
        </section>

        <Colophon />
      </div>
    </div>
  )
}
