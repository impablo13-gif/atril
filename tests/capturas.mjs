// Láminas de salidas/muestra.json tal como las pinta la app, para comparar con PowerPoint
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
const s = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '5222', '--strictPort'], { stdio: 'ignore' }), url = 'http://localhost:5222'
for (let i = 0; i < 50; i++) try { await fetch(url); break } catch { await new Promise(r => setTimeout(r, 200)) }
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1280, height: 800 } })
await p.goto(url); await p.evaluate(() => { window.print = () => {} }); await p.locator('input[accept*=json]').setInputFiles('salidas/muestra.json'); await p.getByRole('button', { name: 'Exportar' }).click(); await p.getByRole('button', { name: /^PDF/ }).click(); await p.locator('.imprime').waitFor({ state: 'attached' }); await p.emulateMedia({ media: 'print' }); await p.waitForTimeout(300)
const l = p.locator('.imprime > div'); for (let i = 0; i < await l.count(); i++) await l.nth(i).screenshot({ path: `salidas/app-muestra-${i + 1}.png` })
await b.close(); s.kill()
