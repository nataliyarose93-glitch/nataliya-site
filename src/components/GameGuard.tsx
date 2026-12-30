import { Component, useEffect, useState, type ReactNode } from 'react'
import { recover, reloadIfOnline, type LoadFailure } from '../lib/missingFile'

const MESSAGES: Record<LoadFailure, { title: string; text: string }> = {
  offline: { title: '连不上网络，小游戏打不开', text: '网络恢复以后，再点“重新加载”。' },
  missing: { title: '小游戏没有打开', text: '有个文件没下载成功。过一会儿再点“重新加载”。' },
  crashed: { title: '小游戏出错了', text: '点“重新加载”，再玩一次。' },
}

/** Keeps the rest of the page when a game cannot be loaded or breaks. */
export class GameGuard extends Component<{ loading: ReactNode; children: ReactNode }, { failed: boolean; error?: unknown }> {
  state: { failed: boolean; error?: unknown } = { failed: false }

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error }
  }

  render() {
    return this.state.failed ? <Failed error={this.state.error} loading={this.props.loading} /> : this.props.children
  }
}

function Failed({ error, loading }: { error: unknown; loading: ReactNode }) {
  const [failure, setFailure] = useState<LoadFailure>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    recover(error).then((result) => {
      if (current && result !== 'reloading') setFailure(result)
    })
    return () => {
      current = false
    }
  }, [error])

  if (!failure) return loading

  const retry = async () => {
    setBusy(true)
    if (await reloadIfOnline()) return
    setFailure('offline')
    setBusy(false)
  }
  const { title, text } = MESSAGES[failure]
  return (
    <div className="game-failed" role="alert">
      <strong>{title}</strong>
      <p>{text}已经拿到的星星不会丢。</p>
      <button type="button" className="btn-outline btn-solid" onClick={retry} disabled={busy}>
        {busy ? '正在连接…' : '重新加载'}
      </button>
    </div>
  )
}
