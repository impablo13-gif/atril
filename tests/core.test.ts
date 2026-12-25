import test from 'node:test'
import assert from 'node:assert/strict'
import { H, THEMES, W, parseNum, patchObj, readDoc, rowsToChart } from '../src/model.ts'
import type { Obj, TextObj } from '../src/model.ts'
import { STARTERS, applyTheme, compose, overflows } from '../src/layouts.ts'
import { draftFromBrief, draftFromScript, readBrief } from '../src/draft.ts'
import { buildPptx } from '../src/pptx.ts'

test('números españoles y datos desconocidos', () => {
  assert.equal(parseNum('1.234,5'), 1234.5); assert.equal(parseNum('12,5 %'), 12.5); assert.equal(parseNum('3.5'), 3.5); assert.equal(parseNum(''), null); assert.equal(parseNum('unos 20'), null)
  const c = rowsToChart([['Año', 'Socios'], ['2024', '1.200'], ['2025', 's/d']])!
  assert.deepEqual(c.series[0].values, [1200, null])
  assert.equal(rowsToChart([['Quién', 'Qué'], ['Ana', 'Portera']]), null)
})
test('contraste suficiente en todos los temas', () => {
  const L = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
  const R = (a: string, b: string) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  for (const { id, c } of THEMES) { for (const [a, b] of [[c.ink, c.bg], [c.ink, c.soft], [c.muted, c.bg], [c.onAccent, c.accent], [c.bg, c.ink]]) assert.ok(R(a, b) >= 4.5, `${id} ${a}/${b} ${R(a, b)}`); assert.ok(R(c.accent, c.bg) >= 3 && R(c.accent2, c.bg) >= 2.5, id + ' acento') }
})
test('las composiciones caben en la lámina en los seis temas', () => {
  for (const t of THEMES) for (const s of STARTERS) for (const o of compose(s.kind, s.c, t).objects) {
    if (o.slot![0] !== '_') assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.w <= W + 1 && o.y + o.h <= H + 1, `${t.id} ${s.kind} ${o.slot}`)
    if (o.type === 'text') assert.ok(!overflows(o, t), `desborda: ${t.id} ${s.kind} ${o.slot} «${o.text}»`)
  }
})
test('el encargo se interpreta y respeta el número de láminas', () => {
  const b = readBrief({ text: 'Ponencia sobre la presión tras pérdida para entrenadores de base, de 40 minutos. Incluye conceptos, errores frecuentes y tareas.' })
  assert.deepEqual([b.title, b.audience, b.minutes, b.points], ['La presión tras pérdida', 'entrenadores de base', 40, ['Conceptos', 'Errores frecuentes', 'Tareas']])
  for (const n of [4, 5, 12, 30]) assert.equal(draftFromBrief({ text: 'Charla sobre pan', count: n }, 'cobalto').slides.length, n)
})
const GUION = '# Plan 2027\nPara la junta\n\n## Socios\n| Año | Socios |\n|---|---|\n| 2023 | 310 |\n| 2024 | |\n| 2025 | 402 |\n| 2026 | 455 |\nNotas: explicar el hueco\n\n## Ideas\n- Primera idea\n- Segunda idea\n\nUn párrafo suelto.\n\n## Fases\n- Enero: preparar\n- Marzo: lanzar\n- Junio: medir\n'
test('el guion no pierde texto y separa notas y datos', () => {
  const d = draftFromScript(GUION, 'taller'), all = JSON.stringify(d.slides)
  for (const s of ['Plan 2027', 'Para la junta', 'Primera idea', 'Segunda idea', 'Un párrafo suelto.', 'preparar', 'Junio']) assert.ok(all.includes(s), s)
  assert.deepEqual(d.slides.map(s => s.kind), ['portada', 'grafico', 'texto', 'proceso']); assert.equal(d.slides[1].notes, 'explicar el hueco')
  const largo = 'Una frase cualquiera que se repite. '.repeat(60), t = draftFromScript('# A\n## B\n' + largo, 'cobalto')
  assert.equal(t.slides.slice(1).flatMap(s => s.objects).filter(o => o.slot === 'body').map(o => (o as TextObj).text.replace(/\s/g, '')).join(''), largo.replace(/\s/g, ''))
  assert.equal(draftFromScript('Hola\nEsto es todo.\n\nOtra cosa\nMás texto.', 'cobalto').slides.length, 2)
})
test('cambiar de tema conserva textos, datos, notas y lo tocado a mano', () => {
  let d = draftFromScript(GUION, 'cobalto')
  const s = d.slides[1], i = s.objects.findIndex(o => o.slot === 'title'), extra: Obj = { id: 'x', type: 'text', text: 'Mío', font: 'body', size: 20, color: 'ink', x: 1, y: 2, w: 200, h: 40 }
  s.objects[i] = patchObj(s.objects[i], { x: 333, color: '#ABCDEF' } as Partial<Obj>); s.objects.push(extra)
  const before = s.objects.find(o => o.type === 'chart')!
  for (const t of THEMES) {
    d = applyTheme(d, t.id); const n = d.slides[1], title = n.objects.find(o => o.slot === 'title') as TextObj, chart = n.objects.find(o => o.type === 'chart')!
    assert.deepEqual([title.x, title.color, title.text], [333, '#ABCDEF', 'Socios']); assert.ok(n.objects.includes(extra)); assert.equal(chart.type === 'chart' && chart.data, before.type === 'chart' && before.data); assert.equal(n.notes, 'explicar el hueco')
  }
})
test('la copia se reimporta y lo dañado se rechaza', () => {
  const d = draftFromScript(GUION, 'revista'), r = readDoc(JSON.stringify(d))
  assert.equal(r.slides.length, d.slides.length); assert.notEqual(r.id, d.id)
  assert.throws(() => readDoc('{'), /no se puede leer/); assert.throws(() => readDoc('{"v":1,"slides":[{"bg":"bg","objects":[{"type":"text"}]}]}'), /incompleta/)
  assert.throws(() => readDoc(JSON.stringify(d).replace('"bg":"accent"', '"bg":"url(https://x)"')), /incompleta/)
})
test('30 láminas a PPTX', async () => { const b = await buildPptx(draftFromBrief({ text: 'Charla sobre pan', count: 30 }, 'nocturno')).write({ outputType: 'nodebuffer' }) as Buffer; assert.ok(b.length > 50000) })
test('las barras apiladas no llevan una posición de etiqueta que PowerPoint rechaza', async () => {
  const s = compose('grafico', {}, THEMES[0]), o = s.objects.find(o => o.type === 'chart')!; if (o.type === 'chart') o.kind = 'apiladas'
  const b = await buildPptx({ v: 1, id: 'x', name: 'x', theme: 'cobalto', updated: 0, rev: 0, slides: [s] }).write({ outputType: 'nodebuffer', compression: false }) as Buffer
  assert.ok(b.includes('grouping val="stacked"')); assert.ok(!b.includes('dLblPos val="outEnd"'))
})
