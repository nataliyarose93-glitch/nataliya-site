/**
 * Export each wiring schematic crop via Playwright preview.
 * Usage: node scripts/export-schematics.mjs
 */
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const OUT =
  '/cursor/stores/bc-c3c42cef-ee39-44c8-b675-2ed1e4fdd8f9/media'
const BASE = 'http://127.0.0.1:4173/'

const TESTS = [
  ['double-pulse', '双脉冲测试'],
  ['gate-drive', '栅极驱动测试'],
  ['voltage-ripple', '电压纹波测试'],
  ['current-ripple', '电流纹波测试'],
  ['switching-spike', '开关尖峰测试'],
  ['efficiency', '效率测试'],
  ['thermal-rise', '温升测试'],
  ['dynamic-response', '动态响应测试'],
  ['ocp', '过流保护测试'],
  ['hipot', '绝缘耐压测试'],
]

await mkdir(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_CHROMIUM_PATH ||
    undefined,
})
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
})

await page.goto(BASE, { waitUntil: 'networkidle' })

for (const [id, name] of TESTS) {
  await page.goto(BASE, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: new RegExp(name) }).click()
  await page.waitForSelector('.schematic', { timeout: 8000 })
  await page.locator('#section-wiring').scrollIntoViewIfNeeded()
  const schematic = page.locator('.schematic').first()
  await schematic.waitFor({ state: 'visible' })
  const path = `${OUT}/schematic-${id}.png`
  await schematic.screenshot({ path, type: 'png' })
  console.log('wrote', path)
}

await browser.close()
