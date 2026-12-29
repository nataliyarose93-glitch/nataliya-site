const keyFor = (stageId: string) => `nataliya:checklist:${stageId}`

/** Stored by item text, so editing the copy un-ticks an item instead of ticking the wrong one. */
export function loadTicks(stageId: string, items: string[]): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(keyFor(stageId)) ?? '[]')
    return new Set(Array.isArray(saved) ? items.filter((i) => saved.includes(i)) : [])
  } catch {
    return new Set()
  }
}

export function saveTicks(stageId: string, ticks: Set<string>) {
  try {
    localStorage.setItem(keyFor(stageId), JSON.stringify([...ticks]))
  } catch {
    // Ticks still work for this visit when storage is unavailable.
  }
}
