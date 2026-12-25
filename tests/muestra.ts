// Deck de fidelidad: lo que más se rompe al pasar a PowerPoint. Escribe salidas/muestra.{json,pptx}
import { readFileSync, writeFileSync } from 'node:fs'
import { themeOf, uid } from '../src/model.ts'
import type { ChartKind, Obj, Slide } from '../src/model.ts'
import { buildPptx } from '../src/pptx.ts'
import { compose } from '../src/layouts.ts'
const t = themeOf('cobalto'), src = 'data:image/png;base64,' + readFileSync('salidas/rejilla.png').toString('base64'), im = { type: 'image' as const, src, iw: 800, ih: 600, alt: 'Rejilla' }
const S = (title: string, objects: Obj[]): Slide => { const s = compose('blanco', {}, t); return { ...s, objects: [{ id: uid(), type: 'text', x: 60, y: 20, w: 1100, h: 60, text: title, font: 'display', size: 38, color: 'ink' }, ...objects] } }
const ch = (kind: ChartKind, x: number, y: number, n = 2): Obj => ({ id: uid(), type: 'chart', x, y, w: 560, h: 290, kind, data: { labels: ['Norte', 'Sur', 'Este'], unit: '%', source: 'elaboración propia', series: [{ name: 'Año 2025', values: [32.5, null, 18] }, { name: 'Año 2026', values: [41, 27, 22] }].slice(0, n) } })
const slides = [
  S('Imágenes, giro y opacidad', [{ ...im, id: uid(), x: 60, y: 110, w: 500, h: 180, fx: 0, fy: 100 }, { ...im, id: uid(), x: 620, y: 110, w: 240, h: 500, fx: 50 }, { ...im, id: uid(), x: 60, y: 330, w: 500, h: 280, mode: 'contain' }, { ...im, id: uid(), x: 940, y: 160, w: 240, h: 180, rot: 20 },
    { id: uid(), type: 'text', x: 920, y: 420, w: 300, h: 120, rot: -12, text: 'Texto girado con ñ y €', font: 'body', size: 34, color: 'accent', bold: true, align: 'center', valign: 'middle' }, { id: uid(), type: 'shape', shape: 'ellipse', x: 960, y: 540, w: 140, h: 140, fill: 'accent2', opacity: 0.5 }, { id: uid(), type: 'shape', shape: 'arrow', x: 1110, y: 600, w: 130, h: 20, stroke: 'ink', sw: 5 }]),
  S('Gráficos', [ch('barras', 50, 95, 1), ch('apiladas', 660, 95), ch('circular', 50, 410), ch('columnas', 660, 410)]),
  S('Tabla', [{ id: uid(), type: 'table', x: 60, y: 120, w: 1100, h: 300, rows: [['Bloque', 'Tiempo', 'Material'], ['Activación', '15 min', 'Conos y petos'], ['Parte principal', '45 min', 'Balones'], ['Vuelta a la calma', '10 min', '']] }]),
]
writeFileSync('salidas/muestra.json', JSON.stringify({ v: 1, id: 'm', name: 'Muestra', theme: 'cobalto', updated: 0, rev: 0, slides }))
await buildPptx({ v: 1, id: 'm', name: 'Muestra', theme: 'cobalto', updated: 0, rev: 0, slides }).writeFile({ fileName: 'salidas/muestra.pptx' })
