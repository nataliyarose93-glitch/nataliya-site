const LONGEST = 7

/** What stays of a typed text: digits and one point. A Chinese keyboard types full-width ones. */
export function cleanEntry(text: string) {
  const plain = text.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[，。．、,]/g, '.')
  const [whole, ...rest] = plain.replace(/[^\d.]/g, '').split('.')
  return (rest.length ? `${whole}.${rest.join('')}` : whole).slice(0, LONGEST)
}

/** The number in a field, or undefined while there is none. Zero is never an answer. */
export function numberIn(text = '') {
  const value = Number.parseFloat(text)
  return value > 0 ? value : undefined
}
