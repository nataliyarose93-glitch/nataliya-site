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
          <div className="bench-band">
            <div className="bench-head">
              <p className="bench-kicker">CATALOGUE · 台架</p>
              <h2 id="bench-title" className="bench-title">
                测试目录
              </h2>
              <p className="bench-note">
                每张卡片对应一类台架测试：点选查看目的、设备、接线、步骤、指标与安全注意。
              </p>
            </div>
          </div>

          <IndexBench activeId={active?.id ?? null} onPick={setActive} />

          <div ref={deckRef}>
            {active ? (
              <ReadingDeck
                key={active.id}
                test={active}
                onDismiss={() => setActive(null)}
              />
            ) : null}
          </div>
        </section>

        <Colophon />
      </div>
    </div>
  )
}
