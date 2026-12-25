import { CONTENT, FONTS, H, W, fontId, themeOf, uid } from './model.ts'
import type { ChartData, Color, Doc, Kind, Obj, ShapeObj, Slide, TextObj, Theme, ThemeId } from './model.ts'

export interface Content { title?: string; sub?: string; body?: string; heads?: string[]; items?: string[]; chart?: ChartData; chartKind?: 'columnas' | 'lineas' | 'barras'; rows?: string[][]; notes?: string }

let ctx: CanvasRenderingContext2D | null | undefined
function measure(text: string, css: string) {
  if (ctx === undefined) ctx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!ctx) return text.length * 52 // en pruebas sin navegador: 0,52 em por letra
  ctx.font = css
  return ctx.measureText(text).width
}
/** Alto que ocupa un texto al cuerpo dado, con el mismo corte por palabras que el navegador. */
export function textHeight(o: TextObj, t: Theme, size = o.size) {
  const f = FONTS[fontId(t, o.font)], css = `${o.italic ? 'italic ' : ''}${o.bold ? 700 : 400} 100px ${f.css}`
  const k = size / 100, max = o.w - (o.bullets ? size * 0.9 : 0)
  let lines = 0
  for (const p of o.text.split('\n')) {
    let x = 0; lines++
    for (const word of (o.upper ? p.toUpperCase() : p).split(' ')) {
      const w = measure(word, css) * k, sp = x ? measure(' ', css) * k : 0
      if (w > max) return Infinity
      if (x + sp + w > max) { lines++; x = w } else x += sp + w
    }
  }
  return lines * size * (o.lh ?? 1.2) + (o.bullets ? (o.text.split('\n').length - 1) * size * 0.4 : 0)
}
const MIN = 16
export const overflows = (o: TextObj, t: Theme) => textHeight(o, t) > o.h + 2
export function refit(o: Obj, t: Theme): Obj {
  if (o.type !== 'text' || !o.fit) return o
  let s = o.fit
  while (s > MIN && textHeight(o, t, s) > o.h) s -= s > 60 ? 4 : 2
  return { ...o, size: Math.max(s, MIN) }
}

type R = { x: number; y: number; w: number; h: number }
const r = (x: number, y: number, w: number, h: number): R => ({ x, y, w, h })

export function compose(kind: Kind, c: Content, t: Theme): Slide {
  const out: Obj[] = []
  const text = (slot: string, s: string, b: R, fit: number, p: Partial<TextObj> = {}) =>
    out.push(refit({ id: uid(), type: 'text', slot, ...b, text: s, font: 'body', fit, size: fit, color: 'ink', lh: 1.25, ...p } as TextObj, t))
  const disp = (slot: string, s: string, b: R, fit: number, p: Partial<TextObj> = {}) =>
    text(slot, s, b, fit, { font: 'display', lh: t.id === 'cartel' ? 1.12 : 1.1, bold: t.bold, italic: t.italic, upper: t.upper, ...p })
  const deco = (slot: string, shape: ShapeObj['shape'], b: R, fill?: Color, stroke?: Color, sw?: number) =>
    out.push({ id: uid(), type: 'shape', slot: '_' + slot, shape, ...b, fill, stroke, sw, locked: true })
  const image = (slot: string, b: R) => out.push({ id: uid(), type: 'image', slot, ...b, src: '', mode: 'cover', fx: 50, fy: 50 })
  const { title = '', sub = '', heads = [], items = [] } = c
  let bg: Color = 'bg'

  const cover = (closing: boolean) => {
    const T = closing ? 0.85 : 1
    if (t.id === 'cobalto') {
      if (closing) { bg = 'accent'; deco('luna', 'ellipse', r(860, 150, 640, 640), 'ink') }
      else { deco('campo', 'rect', r(820, 0, 460, H), 'accent'); deco('luna', 'ellipse', r(700, 340, 460, 460), 'accent2') }
      const k = closing ? 'onAccent' : 'ink'
      disp('title', title, r(80, 90, 640, 370), 92 * T, { color: k, valign: closing ? 'bottom' : 'top' })
      text('sub', sub, r(80, 500, 560, 130), 30, { color: k, valign: closing ? 'top' : 'bottom' })
    } else if (t.id === 'cartel') {
      if (closing) bg = 'accent'
      const k = closing ? 'onAccent' : 'ink'
      disp('title', title, r(64, 48, 1152, 480), 230 * T, { color: k })
      deco('linea', 'rect', r(64, 556, 1152, 12), k)
      text('sub', sub, r(64, 590, 1152, 80), 32, { color: k, bold: true })
    } else if (t.id === 'nocturno') {
      deco('halo', 'ellipse', closing ? r(-260, -260, 900, 900) : r(690, -90, 780, 780), closing ? 'soft' : 'accent')
      deco('luna', 'ellipse', closing ? r(980, 470, 180, 180) : r(1000, 430, 330, 330), closing ? 'accent' : 'soft')
      disp('title', title, r(80, 150, closing ? 900 : 590, 330), 88 * T, { valign: 'bottom' })
      text('sub', sub, r(80, 508, 560, 120), 30, { color: 'muted' })
    } else if (t.id === 'botanica') {
      if (closing) bg = 'accent'
      const k = closing ? 'onAccent' : 'ink'
      deco('marco', 'rect', r(36, 36, W - 72, H - 72), undefined, closing ? 'onAccent' : 'accent', 3)
      deco('hoja1', 'ellipse', r(590, 96, 48, 88), closing ? 'soft' : 'accent')
      deco('hoja2', 'ellipse', r(642, 120, 48, 64), 'accent2')
      disp('title', title, r(170, 210, 940, 260), 88 * T, { align: 'center', valign: 'middle', color: k })
      text('sub', sub, r(260, 496, 760, 110), 28, { align: 'center', color: k })
    } else if (t.id === 'taller') {
      if (closing) bg = 'soft'
      for (let i = 1; i < 8; i++) deco('v' + i, 'rect', r(i * 160, 0, 1, H), closing ? 'bg' : 'soft')
      for (let i = 1; i < 5; i++) deco('h' + i, 'rect', r(0, i * 160 - 40, W, 1), closing ? 'bg' : 'soft')
      deco('pieza1', 'rect', r(960, 120, 160, 160), 'accent'); deco('pieza2', 'rect', r(1120, 280, 160, 160), 'accent2')
      disp('title', title, r(80, 290, 860, 270), 76 * T, { valign: 'bottom' })
      text('sub', sub, r(80, 584, 860, 90), 28, { color: 'muted' })
    } else {
      bg = closing ? 'ink' : 'accent'
      deco('faja', 'rect', r(0, 560, W, 160), closing ? 'accent' : 'soft')
      disp('title', title, r(80, 70, 1120, 450), 128 * T, { color: 'onAccent', valign: 'bottom' })
      text('sub', sub, r(80, 584, 1120, 110), 32, { color: closing ? 'onAccent' : 'ink', valign: 'middle' })
    }
  }

  /** Coloca el título según el carácter del tema y devuelve el área libre. */
  const frame = (): R => {
    if (t.id === 'cartel') { deco('linea', 'rect', r(64, 540, 1152, 10), 'ink'); disp('title', title, r(64, 566, 1152, 110), 84, { valign: 'middle' }); return r(64, 56, 1152, 450) }
    if (t.id === 'nocturno') { deco('halo', 'ellipse', r(-170, 470, 420, 420), 'soft'); disp('title', title, r(64, 72, 330, 400), 50); return r(450, 76, 766, 568) }
    if (t.id === 'botanica') { deco('marco', 'rect', r(24, 24, W - 48, H - 48), undefined, 'accent', 2); disp('title', title, r(140, 60, 1000, 104), 50, { align: 'center', valign: 'middle' }); return r(110, 196, 1060, 440) }
    if (t.id === 'taller') { deco('banda', 'rect', r(0, 0, W, 150), 'soft'); deco('marca', 'rect', r(0, 0, 40, 150), 'accent'); disp('title', title, r(80, 24, 1120, 102), 44, { valign: 'middle' }); return r(80, 200, 1120, 456) }
    if (t.id === 'revista') { deco('columna', 'rect', r(880, 0, 400, H), 'soft'); disp('title', title, r(920, 72, 304, 480), 56); return r(64, 76, 752, 568) }
    deco('barra', 'rect', r(0, 72, 40, 104), 'accent'); disp('title', title, r(80, 64, 1120, 120), 54, { valign: 'middle' }); return r(80, 222, 1120, 430)
  }

  if (kind === 'portada' || kind === 'cierre') cover(kind === 'cierre')
  else if (kind === 'seccion') {
    bg = t.id === 'nocturno' ? 'soft' : 'accent'
    const k = bg === 'soft' ? 'ink' : 'onAccent', mid = t.id === 'botanica'
    disp('title', title, r(120, 170, 1040, 270), t.id === 'cartel' ? 190 : 92, { color: k, valign: 'bottom', align: mid ? 'center' : 'left' })
    deco('raya', 'rect', mid ? r(580, 470, 120, 6) : r(120, 470, 200, 8), k)
    text('sub', sub, r(120, 505, 1040, 110), 30, { color: k, align: mid ? 'center' : 'left' })
  } else if (kind === 'cita') {
    bg = 'soft'
    deco('filete', 'rect', r(100, 130, 12, 380), 'accent')
    disp('title', title, r(160, 120, 980, 400), 62, { valign: 'middle', upper: false })
    text('sub', sub, r(160, 552, 980, 70), 28, { color: 'ink' })
  } else if (kind !== 'blanco') {
    const a = frame(), wide = a.w > 900, right = a.x + a.w
    if (kind === 'texto') text('body', c.body ?? items.join('\n'), r(a.x, a.y, Math.min(a.w, 1000), a.h), 42, { bullets: c.body === undefined && items.length > 1, lh: 1.35 })
    if (kind === 'textoImagen') {
      const iw = Math.round(a.w * 0.48)
      text('body', c.body ?? items.join('\n'), r(a.x, a.y, a.w - iw - 40, a.h), 34, { bullets: c.body === undefined && items.length > 1, lh: 1.35 })
      image('img0', r(right - iw, a.y, iw, a.h))
    }
    if (kind === 'dobleImagen') {
      const w = (a.w - 32) / 2
      for (const i of [0, 1]) { image('img' + i, r(a.x + i * (w + 32), a.y, w, a.h - 84)); text('item' + i, items[i] ?? '', r(a.x + i * (w + 32), a.y + a.h - 68, w, 68), 22, { color: 'muted' }) }
    }
    if (kind === 'agenda') {
      const n = Math.max(items.length, 1), cols = n > 5 && wide ? 2 : 1, rows = Math.ceil(n / cols), rh = Math.min(a.h / rows, 116), w = (a.w - (cols - 1) * 48) / cols
      items.forEach((s, i) => {
        const x = a.x + Math.floor(i / rows) * (w + 48), y = a.y + (i % rows) * rh
        disp('num' + i, String(i + 1), r(x, y, 64, rh), Math.min(52, rh * 0.6), { color: 'accent', valign: 'middle' })
        text('item' + i, s, r(x + 84, y, w - 84, rh), 38, { valign: 'middle' })
      })
    }
    if (kind === 'comparacion') {
      const w = (a.w - 28) / 2
      for (const i of [0, 1]) {
        const x = a.x + i * (w + 28), k = i ? 'onAccent' : 'ink'
        deco('panel' + i, 'rect', r(x, a.y, w, a.h), i ? 'accent' : t.id === 'cartel' ? 'soft' : 'soft')
        disp('head' + i, heads[i] ?? '', r(x + 32, a.y + 26, w - 64, 84), 36, { color: k, valign: 'middle' })
        text('item' + i, items[i] ?? '', r(x + 32, a.y + 126, w - 64, a.h - 152), 32, { color: k, lh: 1.35 })
      }
    }
    if (kind === 'cronologia' || kind === 'proceso') {
      const n = Math.max(items.length, 1), stack = !wide && n > 3, line = kind === 'cronologia'
      if (stack) {
        const rh = a.h / n
        if (line) deco('eje', 'rect', r(a.x + 9, a.y + 20, 4, a.h - rh), 'accent')
        items.forEach((s, i) => {
          const y = a.y + i * rh
          deco('punto' + i, 'ellipse', r(a.x, y + 12, 22, 22), 'accent')
          disp('head' + i, heads[i] ?? '', r(a.x + 48, y, 220, rh - 12), 28, { color: 'accent' })
          text('item' + i, s, r(a.x + 284, y + 4, a.w - 284, rh - 16), 24)
        })
      } else {
        const w = (a.w - (n - 1) * 28) / n
        if (line) deco('eje', 'rect', r(a.x, a.y + 100, a.w, 4), 'accent')
        items.forEach((s, i) => {
          const x = a.x + i * (w + 28)
          if (line) deco('punto' + i, 'ellipse', r(x, a.y + 91, 22, 22), 'accent')
          else { deco('paso' + i, 'rect', r(x, a.y, w, a.h), i === n - 1 ? 'accent' : 'soft'); if (i < n - 1) deco('flecha' + i, 'arrow', r(x + w + 2, a.y + a.h / 2 - 8, 24, 16), undefined, 'accent', 3) }
          const p = line ? 0 : 24, k = !line && i === n - 1 ? 'onAccent' : 'ink'
          disp('head' + i, heads[i] ?? '', r(x + p, a.y + (line ? 10 : 24), w - 2 * p, 74), 34, { color: line ? 'accent' : k, valign: line ? 'bottom' : 'top' })
          text('item' + i, s, r(x + p, a.y + (line ? 140 : 118), w - 2 * p, a.h - (line ? 140 : 142)), 30, { color: k })
        })
      }
    }
    if (kind === 'cifra') {
      disp('big', heads[0] ?? '', r(a.x, a.y, wide ? a.w * 0.6 : a.w, wide ? a.h : a.h * 0.56), 260, { color: 'accent', valign: 'middle', italic: false })
      text('item0', items[0] ?? '', wide ? r(a.x + a.w * 0.6 + 32, a.y, a.w * 0.4 - 32, a.h) : r(a.x, a.y + a.h * 0.6, a.w, a.h * 0.4), 32, { valign: wide ? 'middle' : 'top' })
    }
    if (kind === 'grafico') {
      const has = !!items[0]
      const b = !has ? a : wide ? r(a.x, a.y, a.w * 0.68, a.h) : r(a.x, a.y, a.w, a.h * 0.76)
      out.push({ id: uid(), type: 'chart', slot: 'chart', ...b, kind: c.chartKind ?? 'columnas', data: c.chart ?? SAMPLE })
      if (has) text('item0', items[0], wide ? r(a.x + a.w * 0.68 + 40, a.y, a.w * 0.32 - 40, a.h) : r(a.x, a.y + a.h * 0.8, a.w, a.h * 0.2), 26, { valign: 'middle', lh: 1.35 })
    }
    if (kind === 'tabla') { const rows = c.rows ?? [['', 'Columna 1', 'Columna 2'], ['Fila 1', '', ''], ['Fila 2', '', '']]; out.push({ id: uid(), type: 'table', slot: 'table', ...a, h: Math.min(a.h, rows.length * 60), rows }) }
  }
  return { id: uid(), kind, bg, objects: out, notes: c.notes ?? '' }
}

export const SAMPLE: ChartData = { labels: ['A', 'B', 'C', 'D'], series: [{ name: 'Serie 1', values: [12, 19, 15, 26] }], unit: '', sample: true }

/** Miniaturas del selector de láminas: enseñan lo mismo que se va a insertar. */
export const STARTERS: { kind: Kind; name: string; c: Content }[] = [
  { kind: 'texto', name: 'Texto', c: { title: 'Título de la lámina', items: ['Primera idea', 'Segunda idea', 'Tercera idea'] } },
  { kind: 'textoImagen', name: 'Texto e imagen', c: { title: 'Título de la lámina', body: 'Explica la idea en dos o tres frases y apóyala con una imagen.' } },
  { kind: 'grafico', name: 'Gráfico', c: { title: 'Qué dicen los datos', items: ['Explica la conclusión principal.'] } },
  { kind: 'cifra', name: 'Cifra', c: { title: 'La cifra clave', heads: ['00'], items: ['Qué mide esta cifra y de dónde sale.'] } },
  { kind: 'comparacion', name: 'Comparación', c: { title: 'Dos opciones', heads: ['Opción A', 'Opción B'], items: ['Describe la primera.', 'Describe la segunda.'] } },
  { kind: 'proceso', name: 'Proceso', c: { title: 'Cómo se hace', heads: ['Paso 1', 'Paso 2', 'Paso 3'], items: ['Qué ocurre primero.', 'Qué ocurre después.', 'Cómo termina.'] } },
  { kind: 'cronologia', name: 'Cronología', c: { title: 'El recorrido', heads: ['Inicio', 'Mitad', 'Hoy'], items: ['Primer hito.', 'Segundo hito.', 'Tercer hito.'] } },
  { kind: 'dobleImagen', name: 'Dos imágenes', c: { title: 'Dos miradas', items: ['Pie de la primera imagen', 'Pie de la segunda imagen'] } },
  { kind: 'cita', name: 'Cita o caso', c: { title: 'Una frase que merezca su propia lámina.', sub: 'Quién lo dijo' } },
  { kind: 'tabla', name: 'Tabla', c: { title: 'Los detalles' } },
  { kind: 'agenda', name: 'Agenda', c: { title: 'Qué veremos', items: ['Primer bloque', 'Segundo bloque', 'Tercer bloque'] } },
  { kind: 'seccion', name: 'Separador', c: { title: 'Nuevo bloque', sub: 'De qué trata' } },
  { kind: 'portada', name: 'Portada', c: { title: 'Título de la presentación', sub: 'Autor o evento' } },
  { kind: 'cierre', name: 'Cierre', c: { title: 'Gracias', sub: 'Tu contacto' } },
  { kind: 'blanco', name: 'En blanco', c: {} },
]

function rethemeSlide(s: Slide, t: Theme): Slide {
  const get = (slot: string) => { const o = s.objects.find(o => o.slot === slot); return o?.type === 'text' ? o.text : undefined }
  const many = (p: string) => { const l: string[] = []; for (let i = 0; i < 12; i++) { const v = get(p + i); if (v !== undefined) l[i] = v } return Array.from(l, v => v ?? '') }
  const chart = s.objects.find(o => o.slot === 'chart'), table = s.objects.find(o => o.slot === 'table'), big = get('big')
  const fresh = compose(s.kind, { title: get('title'), sub: get('sub'), body: get('body'), heads: big !== undefined ? [big] : many('head'), items: many('item'),
    chart: chart?.type === 'chart' ? chart.data : undefined, rows: table?.type === 'table' ? table.rows : undefined }, t)
  const bySlot = new Map(fresh.objects.map(o => [o.slot!, o])), used = new Set<string>()
  const kept = s.objects.flatMap((o): Obj[] => {
    const f = o.slot ? bySlot.get(o.slot) : undefined
    if (!o.slot || o.over?.locked) { if (o.slot) used.add(o.slot); return [o.type === 'text' ? refit(o, t) : o] }
    if (!f) return o.slot[0] === '_' && !o.over ? [] : [o]
    used.add(o.slot)
    const m: any = { ...f, id: o.id }
    for (const k of CONTENT[o.type]) m[k] = (o as any)[k]
    Object.assign(m, o.over, { over: o.over })
    if (o.over && 'size' in o.over) delete m.fit
    return [refit(m, t)]
  })
  const nuevos = fresh.objects.filter(o => o.slot![0] === '_' && !used.has(o.slot!) && !s.gone?.includes(o.slot!))
  return { ...s, bg: (s.over?.bg as Color) ?? fresh.bg, objects: [...nuevos, ...kept] }
}
/** Cambia de dirección visual: conserva textos, datos, notas y todo lo tocado a mano. */
export const applyTheme = (d: Doc, id: ThemeId): Doc => d.theme === id ? d : { ...d, theme: id, slides: d.slides.map(s => rethemeSlide(s, themeOf(id))) }
