import { href } from '../lib/route'

export function BrandMast({ area }: { area?: 'workflow' | 'tests' }) {
  return (
    <header className="mast">
      <div className="mast-inner">
        <a className="mast-wordmark" href={href.home}>
          Nataliya
        </a>
        <nav className="mast-nav" aria-label="主导航">
          <a href={href.workflow} aria-current={area === 'workflow' ? 'true' : undefined}>
            工作流程
          </a>
          <a href={href.tests} aria-current={area === 'tests' ? 'true' : undefined}>
            测试目录
          </a>
        </nav>
      </div>
    </header>
  )
}
