/** Colour families in `tokens.css`. Set `data-tone` on an element to colour everything inside it. */
export type Tone = 'blue' | 'teal' | 'violet' | 'orange' | 'lime' | 'slate'

/** Bench tests by category. */
export const TEST_TONES: Record<string, Tone> = {
  功率开关: 'violet',
  电源质量: 'teal',
  整机验证: 'lime',
  保护安规: 'orange',
}
