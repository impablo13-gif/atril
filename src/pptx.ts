import pptxgen from 'pptxgenjs'
import { FONTS, W, col, fontId, themeOf } from './model.ts'
import type { Doc, Obj, Theme } from './model.ts'

const inch = (px: number) => px / 96, pt = (px: number) => Math.round(px * 7.5) / 10
const hex = (t: Theme, c: string) => col(t, c).slice(1).toUpperCase()

/** Lo que cambia al pasar a PowerPoint, para avisar antes de exportar. */
export function pptxNotices(d: Doc): string[] {
  const t = themeOf(d.theme), objs = d.slides.flatMap(s => s.objects.filter(o => !o.hidden))
  const fonts = [...new Set(objs.flatMap(o => o.type === 'text' ? [fontId(t, o.font)] : o.type === 'chart' || o.type === 'table' ? [t.body] : []))]
  const out = fonts.map(f => `${FONTS[f].name} pasa a ${FONTS[f].ppt}, que ya viene con Office.`)
  if (objs.some(o => o.type === 'image' && !o.src)) out.push('Los huecos de imagen vacíos no se incluyen.')
  if (objs.some(o => o.type === 'chart' && o.data.sample)) out.push('Hay gráficos con datos de ejemplo. Salen marcados como tales.')
  return out
}
export const seriesColors = (t: Theme) => [t.c.accent, t.c.accent2, t.c.muted, t.c.ink]

export function buildPptx(d: Doc) {
  const t = themeOf(d.theme), P = new pptxgen(), body = FONTS[t.body].ppt
  P.defineLayout({ name: 'E', width: inch(W), height: 7.5 }); P.layout = 'E'; P.title = d.name
  P.theme = { headFontFace: FONTS[t.display].ppt, bodyFontFace: body }
  for (const s of d.slides) {
    const S = P.addSlide()
    S.background = { color: hex(t, s.bg) }
    if (s.notes) S.addNotes(s.notes)
    for (const o of s.objects) if (!o.hidden) add(S, o, s.bg)
  }
  function add(S: pptxgen.Slide, o: Obj, bg: string) {
    const pos = { x: inch(o.x), y: inch(o.y), w: inch(o.w), h: inch(o.h) }, rotate = ((o.rot ?? 0) + 360) % 360
    const transparency = Math.round((1 - (o.opacity ?? 1)) * 100), name = o.slot?.replace('_', '') || o.type
    if (o.type === 'text') {
      const f = FONTS[fontId(t, o.font)], size = pt(o.size)
      const paras = (o.upper ? o.text.toUpperCase() : o.text).split('\n')
      S.addText(paras.map((p, i) => ({ text: p, options: { breakLine: i < paras.length - 1, ...(o.bullets && { bullet: { indent: size * 0.9 }, paraSpaceAfter: i < paras.length - 1 ? size * 0.4 : 0 }) } })),
        { ...pos, rotate, objectName: name, fontFace: f.ppt, fontSize: size, bold: o.bold || f.bold, italic: o.italic, color: hex(t, o.color), transparency, align: o.align ?? 'left', valign: o.valign ?? 'top', margin: 0, lineSpacing: Math.round(size * (o.lh ?? 1.2) * 10) / 10, fit: 'none' })
    } else if (o.type === 'shape') {
      const line = o.stroke ? { color: hex(t, o.stroke), width: pt(o.sw ?? 3), transparency } : undefined
      if (o.shape === 'line' || o.shape === 'arrow') S.addShape('line', { ...pos, y: inch(o.y + o.h / 2), h: 0, rotate, objectName: name, line: { ...line, endArrowType: o.shape === 'arrow' ? 'triangle' : 'none' } })
      else S.addShape(o.shape, { ...pos, rotate, objectName: name, fill: o.fill ? { color: hex(t, o.fill), transparency } : { type: 'none' }, line })
    } else if (o.type === 'image' && o.src) {
      const iw = o.iw || o.w, ih = o.ih || o.h, contain = o.mode === 'contain'
      const k = (contain ? Math.min : Math.max)(o.w / iw, o.h / ih), w = iw * k, h = ih * k
      const opt = { data: o.src, altText: o.alt || '', rotate, transparency, objectName: name }
      if (contain) S.addImage({ ...opt, x: inch(o.x + (o.w - w) / 2), y: inch(o.y + (o.h - h) / 2), w: inch(w), h: inch(h) })
      // Recorte nativo: la imagen entera viaja en el archivo y se puede reencuadrar en PowerPoint
      else S.addImage({ ...opt, x: pos.x, y: pos.y, w: inch(w), h: inch(h), sizing: { type: 'crop', w: pos.w, h: pos.h, x: inch((w - o.w) * (o.fx ?? 50) / 100), y: inch((h - o.h) * (o.fy ?? 50) / 100) } })
    } else if (o.type === 'table') {
      const rows = o.rows.map((r, i) => r.map((c, j) => ({ text: c, options: { bold: i === 0 || j === 0, color: hex(t, i ? 'ink' : 'onAccent'), fill: { color: hex(t, i ? (i % 2 ? 'soft' : 'bg') : 'accent') } } })))
      S.addTable(rows, { ...pos, objectName: name, rowH: inch(o.h / o.rows.length), colW: inch(o.w / o.rows[0].length), fontFace: body, fontSize: pt(tableSize(o.h, o.rows.length)), valign: 'middle', border: { type: 'none' }, margin: [0, 0.12, 0, 0.12] })
    } else if (o.type === 'chart') {
      const { data: D } = o, pie = o.kind === 'circular', foot = chartFoot(D), fh = foot ? 34 : 0
      const series = (pie ? D.series.slice(0, 1) : D.series).map(s => ({ name: s.name || 'Serie', labels: D.labels, values: D.labels.map((_, i) => s.values[i] ?? null) as number[] }))
      const ink = hex(t, bg === 'accent' ? 'onAccent' : bg === 'ink' ? 'bg' : 'ink'), one = series.length === 1
      const whole = D.series.every(s => s.values.every(v => v == null || Number.isInteger(v)))
      const code = (whole ? '#,##0' : 'General') + (D.unit ? `" ${D.unit.replace(/"/g, '')}"` : '')
      S.addChart(pie ? 'doughnut' : o.kind === 'lineas' ? 'line' : 'bar', series, {
        ...pos, h: inch(o.h - fh), altText: chartAlt(D), objectName: name, barDir: o.kind === 'barras' ? 'bar' : 'col', barGrouping: o.kind === 'apiladas' ? 'stacked' : 'clustered', barGapWidthPct: 55,
        chartColors: (pie ? pieColors(t, D.labels.length) : seriesColors(t).slice(0, series.length)).map(c => c.slice(1)), showLegend: !one || pie, legendPos: pie ? 'r' : 't', legendColor: ink, legendFontFace: body, legendFontSize: 13,
        catAxisLabelColor: ink, valAxisLabelColor: ink, catAxisLabelFontFace: body, valAxisLabelFontFace: body, catAxisLabelFontSize: 13, valAxisLabelFontSize: 12, catAxisOrientation: o.kind === 'barras' ? 'maxMin' : 'minMax',
        valAxisHidden: one && !pie, valGridLine: one ? { style: 'none' } : { color: hex(t, 'soft'), size: 1 }, valAxisLabelFormatCode: code, dataLabelFormatCode: code, holeSize: 58,
        ...(D.series.every(s => s.values.every(v => v == null || v >= 0)) && !pie ? { valAxisMinVal: 0 } : {}),
        showValue: one, showPercent: false, dataLabelColor: pie ? hex(t, 'onAccent') : ink, dataLabelFontFace: body, dataLabelFontSize: 13, // «outEnd» en apiladas invalida el archivo entero en PowerPoint
        dataLabelPosition: pie ? undefined : o.kind === 'lineas' ? 't' : o.kind === 'apiladas' ? 'ctr' : 'outEnd', lineSize: 3, lineDataSymbolSize: 9, displayBlanksAs: 'gap',
      } as pptxgen.IChartOpts)
      if (foot) S.addText(foot, { x: pos.x, y: inch(o.y + o.h - 26), w: pos.w, h: inch(26), margin: 0, fontFace: body, fontSize: 11, color: ink, valign: 'middle' })
    }
  }
  return P
}
export const tableSize = (h: number, rows: number) => Math.min(24, Math.max(14, (h / rows) * 0.42))
export const chartFoot = (d: { sample?: boolean; source?: string }) => [d.sample && 'Datos de ejemplo, sin valor real.', d.source && `Fuente: ${d.source}`].filter(Boolean).join(' ')
export const chartAlt = (d: { labels: string[]; series: { name: string; values: (number | null)[] }[]; unit?: string }) =>
  d.series.map(s => `${s.name}: ${d.labels.map((l, i) => `${l} ${s.values[i] ?? 'sin dato'}${s.values[i] != null && d.unit ? ' ' + d.unit : ''}`).join(', ')}`).join('. ')
/** Sectores: los cuatro colores de serie y, a partir de ahí, versiones aclaradas hacia el fondo. */
export function pieColors(t: Theme, n: number) {
  const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')
  return Array.from({ length: n }, (_, i) => mix(seriesColors(t)[i % 4], t.c.bg, Math.min(0.7, Math.floor(i / 4) * 0.35)))
}
