/**
 * Every deploy deletes the files of the version before it, so a page that is still open cannot load
 * a game it has not opened yet. One reload fetches the new version.
 */
const RELOADED_KEY = 'nataliya:reloaded'

/** Read once and removed: a page that is itself the result of a reload never reloads on its own. */
const cameFromReload = takeMark()

function takeMark() {
  try {
    const marked = sessionStorage.getItem(RELOADED_KEY) !== null
    sessionStorage.removeItem(RELOADED_KEY)
    return marked
  } catch {
    return false
  }
}

function leaveMark() {
  try {
    sessionStorage.setItem(RELOADED_KEY, '1')
    return true
  } catch {
    return false
  }
}

const loadErrors = new WeakSet<Error>()
// Vite sends this for a missing script or stylesheet, then throws the same error to React.
window.addEventListener('vite:preloadError', (e) => loadErrors.add(e.payload))

export type LoadFailure = 'offline' | 'missing' | 'crashed'

/** `navigator.onLine` also says yes on a network without internet, so ask the site itself. */
async function siteAnswers() {
  try {
    const page = await fetch(window.location.pathname, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) })
    return page.ok
  } catch {
    return false
  }
}

/** WebKit can answer a reload with the bad copy it kept in memory, so fetch this page's files again. */
function refreshFiles() {
  const files = performance.getEntriesByType('resource').filter((e) => e.name.startsWith(`${window.location.origin}/assets/`))
  const signal = AbortSignal.timeout(8000)
  return Promise.allSettled(files.map((e) => fetch(e.name, { cache: 'reload', signal })))
}

/** Reloading without a connection would replace the whole site with the browser's error page. */
export async function reloadIfOnline() {
  if (!(await siteAnswers())) return false
  await refreshFiles()
  leaveMark()
  window.location.reload()
  return true
}

/** Reloads once if that can help. Otherwise says what to tell the player. */
export async function recover(error: unknown): Promise<LoadFailure | 'reloading'> {
  if (!(error instanceof Error && loadErrors.has(error))) return 'crashed'
  if (!(await siteAnswers())) return 'offline'
  // Without the mark the next page could not know that it has already been reloaded.
  if (cameFromReload || !leaveMark()) return 'missing'
  window.location.reload()
  return 'reloading'
}
