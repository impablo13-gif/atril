// Genera los PNG del icono a partir de public/icono.svg
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage(), svg = readFileSync('public/icono.svg', 'utf8')
for (const s of [180, 192, 512]) { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>body{margin:0${s === 180 ? ';background:#1546D0' : ''}}svg{display:block;width:100vw}</style>${svg}`); await p.screenshot({ path: `public/icono-${s}.png`, omitBackground: true }) }
await b.close()
