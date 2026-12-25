// Recorrido completo en escritorio y móvil (390 px). Uso: npm run e2e [url]
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
const url = process.argv[2] ?? 'http://localhost:5221', out = 'salidas'; mkdirSync(out, { recursive: true })
const server = process.argv[2] ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '5221', '--strictPort'], { stdio: 'ignore' })
for (let i = 0; i < 50; i++) try { await fetch(url); break } catch { await new Promise(r => setTimeout(r, 200)) }
const browser = await chromium.launch({ channel: 'chrome' })
const BRIEF = 'Ponencia sobre la presión tras pérdida para entrenadores de base, de 40 minutos y 9 láminas. Incluye conceptos, errores frecuentes y tareas.'

async function run(name, opts, steps) {
  const c = await browser.newContext({ locale: 'es-ES', acceptDownloads: true, ...opts }), p = await c.newPage(), errors = []
  p.setDefaultTimeout(6000)
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()))
  const shot = n => p.screenshot({ path: `${out}/${name}-${n}.png` }), b = (n, o) => p.getByRole('button', { name: n, ...o })
  const noScroll = async w => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: desplazamiento lateral en ${w}`)
  try {
    await p.goto(url); await p.getByRole('textbox', { name: 'Encargo' }).fill(BRIEF); await p.getByRole('radio', { name: /Nocturno/ }).click(); await p.getByRole('radio', { name: /Cobalto/ }).click()
    await p.waitForTimeout(500); await shot('1-inicio'); await noScroll('inicio')
    await b('Crear borrador').click(); await p.locator('.canvas').waitFor()
    await steps({ p, c, b, shot })
    await p.getByText('Guardado', { exact: true }).waitFor(); await noScroll('editor')
    // PowerPoint
    await b('Exportar').first().click(); await p.waitForTimeout(300); await shot('6-exportar')
    const [d] = await Promise.all([p.waitForEvent('download'), b(/^PowerPoint/).click()]); await d.saveAs(`${out}/${name}.pptx`)
    // Recargar y reabrir
    await p.reload(); await b(/^Abrir La presión/).first().click(); await b(/Texto: Presionar en tres segundos/).first().waitFor()
    assert.deepEqual(errors, []); console.log('OK', name)
  } catch (e) { await shot('fallo'); console.error('FALLO', name, e.message, errors); process.exitCode = 1 }
  await c.close()
}

const escritorio = () => run('escritorio', { viewport: { width: 1440, height: 900 } }, async ({ p, b, shot }) => {
  await p.waitForTimeout(400); await shot('2-editor')
  // Título: doble clic y escribir
  await b(/^Texto: La presión/).dblclick(); await p.keyboard.type('Presionar en tres segundos'); await p.keyboard.press('Escape')
  await b(/Texto: Presionar en tres segundos/).click(); await p.getByRole('heading', { name: 'Tipografía' }).waitFor(); await shot('3-texto')
  // Mover con ratón, deshacer y rehacer
  const o = b(/Texto: Presionar en tres segundos/), a = await o.boundingBox(); await p.mouse.move(a.x + 60, a.y + 30); await p.mouse.down(); await p.mouse.move(a.x + 160, a.y + 95, { steps: 6 }); await shot('3b-mover'); await p.mouse.up()
  const m = await o.boundingBox(); assert.ok(m.x - a.x > 40, 'mover'); await p.keyboard.press('Control+z'); await p.waitForTimeout(80); assert.ok(Math.abs((await o.boundingBox()).x - a.x) < 2, 'deshacer')
  // Gráfico: sus datos aparecen al seleccionarlo
  await b('Lámina 4', { exact: true }).click(); await b(/^Gráfico:/).click(); await p.getByRole('heading', { name: 'Datos' }).waitFor()
  await p.getByLabel('Fila 2, columna 2').fill('42,5'); await p.getByLabel('Fila 3, columna 2').fill(''); await p.keyboard.press('Tab'); await shot('4-grafico'); assert.ok(await p.locator('.paper svg text', { hasText: '42,5' }).count(), 'valor en el gráfico')
  // Tema: probar, descartar, aplicar
  await b('Tema', { exact: true }).click(); await b(/^Cartel/).click(); await p.getByText('Estás probando').waitFor(); await p.waitForTimeout(500); await shot('5-tema'); await b('Descartar').click()
  await b(/^Botánica/).click(); await b('Aplicar', { exact: true }).click(); await p.getByText('Tema Botánica aplicado').waitFor()
  // Reordenar arrastrando y plegar paneles
  const s = await b('Lámina 2', { exact: true }).boundingBox(); await p.mouse.move(s.x + 50, s.y + 40); await p.mouse.down(); await p.mouse.move(s.x + 50, s.y + 40 + s.height + 20, { steps: 8 }); await p.mouse.up()
  assert.equal(await b('Lámina 3', { exact: true }).getAttribute('aria-current'), 'true', 'reordenar')
  const w = (await p.locator('.canvas').boundingBox()).width; await b('Plegar láminas').click(); await b('Plegar propiedades').click(); await p.waitForTimeout(400); assert.ok((await p.locator('.canvas').boundingBox()).width > w + 500, 'plegar'); await shot('5b-plegado')
  await b('Presentar').click(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); await shot('7-presentar'); await b('Salir de la presentación').click()
})
const movil = () => run('movil', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, async ({ p, c, b, shot }) => {
  await p.waitForTimeout(400); await shot('2-editor')
  await b(/^Texto: La presión/).tap(); await b('Editar').tap(); await p.getByLabel('Texto', { exact: true }).fill('Presionar en tres segundos'); await shot('3-texto'); await b('Listo').tap()
  await b('Letra').tap(); await p.waitForTimeout(300); await shot('3b-letra'); await b('Listo').tap()
  // Arrastrar el texto con el dedo
  const cdp = await c.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) })
  const o = b(/Texto: Presionar en tres segundos/), a = await o.boundingBox(); await T('touchStart', [[a.x + 40, a.y + 20]]); for (let i = 1; i < 6; i++) await T('touchMove', [[a.x + 40 + i * 6, a.y + 20 + i * 5]]); await T('touchEnd', [])
  assert.ok((await o.boundingBox()).x - a.x > 15, 'mover con el dedo')
  // Pellizco y su alternativa
  const k = await p.locator('.canvas').boundingBox(), cx = k.x + k.width / 2, cy = k.y + k.height / 2, w0 = (await p.locator('.paper').boundingBox()).width
  await T('touchStart', [[cx - 40, cy], [cx + 40, cy]]); for (let i = 1; i < 6; i++) await T('touchMove', [[cx - 40 - i * 12, cy], [cx + 40 + i * 12, cy]]); await T('touchEnd', [])
  assert.ok((await p.locator('.paper').boundingBox()).width > w0 * 1.8, 'pellizco'); await shot('3c-zoom'); await b(/^Zoom/).tap(); assert.ok(Math.abs((await p.locator('.paper').boundingBox()).width - w0) < 2); await b('Acercar').tap(); assert.ok((await p.locator('.paper').boundingBox()).width > w0 * 1.3); await b(/^Zoom/).tap()
  // Gráfico
  await b('Lámina 4', { exact: true }).tap(); await b(/^Gráfico:/).tap(); await p.getByRole('heading', { name: 'Datos del gráfico' }).waitFor()
  await p.getByLabel('Fila 2, columna 2').fill('42,5'); await p.getByLabel('Fila 3, columna 2').fill(''); await p.waitForTimeout(300); await shot('4-grafico'); assert.ok(await p.locator('.paper svg text', { hasText: '42,5' }).count(), 'valor en el gráfico'); await b('Listo').tap()
  await p.locator('.canvas').tap({ position: { x: 20, y: 12 } })
  // Tema
  await b('Tema').tap(); await b(/^Nocturno/).tap(); await p.waitForTimeout(500); await shot('5-tema'); await b('Aplicar', { exact: true }).tap(); await p.getByText('Tema Nocturno aplicado').waitFor()
  // Ordenar con botones y con pulsación larga
  await b('Ordenar').tap(); await b('Retrasar la lámina 2').tap(); await p.waitForTimeout(300); await shot('5b-ordenar'); await b('Listo').tap(); await p.waitForTimeout(400)
  assert.equal(await b('Lámina 3', { exact: true }).getAttribute('aria-current'), 'true', 'ordenar con botones')
  const s = await b('Lámina 3', { exact: true }).boundingBox(); await T('touchStart', [[s.x + 50, s.y + 30]]); await p.waitForTimeout(420); for (let i = 1; i < 9; i++) await T('touchMove', [[s.x + 50 + i * 16, s.y + 30]]); await p.waitForTimeout(60); await T('touchEnd', []); await p.waitForTimeout(200)
  assert.equal(await b('Lámina 4', { exact: true }).getAttribute('aria-current'), 'true', 'ordenar con el dedo')
  await b('Añadir').tap(); await p.waitForTimeout(300); await shot('5c-anadir'); await b('Listo').tap()
  await b('Presentar').tap(); await b('Lámina siguiente').tap(); await p.waitForTimeout(400); await shot('7-presentar'); await b('Salir de la presentación').tap()
  const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && r.height < 40 }).map(b => b.ariaLabel || b.textContent)); assert.deepEqual(small, [], 'controles pequeños')
})
// Guion subido, seis temas, PDF, copia y movimiento reducido
const extras = async () => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage(); p.setDefaultTimeout(6000)
  try {
    await p.goto(url); await p.getByRole('tab', { name: 'Subir un guion' }).click()
    await p.locator('input[type=file][accept*=docx]').setInputFiles({ name: 'guion.md', mimeType: 'text/markdown', buffer: Buffer.from('# Plan 2027\nPara la junta\n\n## Socios por año\n| Año | Alta | Baja |\n|---|---|---|\n| 2023 | 310 | 40 |\n| 2024 | | 35 |\n| 2025 | 402 | 28 |\n| 2026 | 455 | 31 |\nNotas: explicar el hueco de 2024\n\n## Prioridades\n- Retener a quien ya está\n- Abrir la cantera los sábados\n- Contar mejor lo que hacemos\n\n## Calendario\n- Enero: preparar\n- Marzo: lanzar\n- Junio: medir\n') })
    await p.getByText('guion.md').waitFor(); await p.getByRole('button', { name: 'Crear borrador' }).click(); await p.locator('.canvas').waitFor()
    assert.equal(await p.locator('.strip .mini').count(), 5)
    await p.evaluate(() => { window.print = () => {} }); await p.getByRole('button', { name: 'Exportar' }).click()
    const [j] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^Copia del proyecto/ }).click()]); await j.saveAs(`${out}/copia.json`)
    const [x] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /^PowerPoint/ }).click()]); await x.saveAs(`${out}/guion.pptx`)
    await p.getByRole('button', { name: 'Exportar' }).click(); await p.getByRole('button', { name: /^PDF/ }).click(); await p.locator('.imprime').waitFor({ state: 'attached' }); writeFileSync(`${out}/guion.pdf`, await p.pdf({ preferCSSPageSize: true, printBackground: true }))
    await p.reload(); await p.locator('input[type=file][accept*=json]').setInputFiles(`${out}/copia.json`); await p.locator('.canvas').waitFor(); assert.equal(await p.locator('.strip .mini').count(), 5)
    assert.equal(await p.locator('.paper .slide').evaluate(e => getComputedStyle(e).animationName), 'none'); console.log('OK extras')
  } catch (e) { await p.screenshot({ path: `${out}/extras-fallo.png` }); console.error('FALLO extras', e.message); process.exitCode = 1 }
  await c.close()
}
await Promise.all([escritorio(), movil(), extras()])
await browser.close(); server?.kill()
