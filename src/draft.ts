import { compose } from './layouts.ts'
import type { Content } from './layouts.ts'
import { rowsToChart, themeOf, uid } from './model.ts'
import type { Doc, Kind, ThemeId } from './model.ts'

export interface Brief { text: string; audience?: string; minutes?: number; count?: number }
type Plan = { kind: Kind; c: Content }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const clip = (s: string, n: number) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n) > 20 ? s.lastIndexOf(' ', n) : n) + '…'
const build = (name: string, plan: Plan[], theme: ThemeId): Doc =>
  ({ v: 1, id: uid(), name: name || 'Sin título', theme, updated: Date.now(), rev: 0, slides: plan.map(p => compose(p.kind, p.c, themeOf(theme))) })

/** Entiende el encargo con reglas locales: no hay modelo de IA detrás. */
export function readBrief(b: Brief) {
  const t = b.text.trim().replace(/\s+/g, ' ')
  const topic = t.match(/\b(?:sobre|acerca de|titulad[ao]|llamad[ao])\s+(.+?)(?=\s+(?:para|dirigid[ao]|de \d+|en \d+|con \d+|que incluya)\b|[.;:,]|$)/i)?.[1]
  const title = cap(clip((topic ?? t.split(/(?<=[.!?])\s|\n/)[0].replace(/^(?:quiero|necesito|prepara|haz|crea)(?:me)?\s+(?:una?\s+)?(?:presentación|ponencia|charla)?\s*(?:de|para)?\s*/i, '')).replace(/[«»"“”.]/g, '').trim(), 80))
  const audience = b.audience?.trim() || t.match(/\b(?:para|dirigid[ao] a)\s+((?:el|la|los|las|un|una|mi|mis|nuestr[oa]s?)?\s*[^,.;:]+?)(?=\s+(?:de|en|con) \d+|\s+(?:con|que|sobre)\b|[,.;:]|$)/i)?.[1]?.trim() || ''
  const minutes = b.minutes || Number(t.match(/(\d+)\s*(?:min|minutos|')/i)?.[1]) || 0
  const count = Math.min(40, Math.max(4, b.count || Number(t.match(/(\d+)\s*(?:láminas|laminas|diapositivas|slides)/i)?.[1]) || (minutes ? Math.min(20, Math.max(6, Math.round(minutes / 2.5))) : 9)))
  const list = t.match(/\b(?:incluy[ea]n?|incluir|habl[ae] de|hablar de|trat[ae]|tratar|explica|explicar|puntos|temas|secciones|bloques)\s*:?\s+(.+?)(?:\.|$)/i)?.[1]
  const points = list ? list.split(/\s*[,;]\s*(?:y\s+)?|\s+y\s+/).map(s => cap(s.trim())).filter(s => s.length > 2).slice(0, 8) : []
  return { title, audience, minutes, count, points }
}

export function draftFromBrief(b: Brief, theme: ThemeId): Doc {
  const { title, audience, minutes, count, points: given } = readBrief(b)
  const points = given.length ? given : ['Punto de partida', 'Qué está cambiando', 'Qué proponemos']
  const forWhom = audience ? ` para ${audience}` : ''
  const facets: ((p: string) => Plan)[] = [
    p => ({ kind: 'textoImagen', c: { title: p, body: `Escribe aquí la idea principal de este bloque${forWhom}. Dos o tres frases bastan.` } }),
    p => ({ kind: 'grafico', c: { title: `${p}: qué dicen los datos`, items: ['Resume aquí la conclusión que se ve en el gráfico.'] } }),
    p => ({ kind: 'comparacion', c: { title: `${p}: antes y después`, heads: ['Antes', 'Después'], items: ['Cómo era la situación.', 'Qué ha cambiado.'] } }),
    p => ({ kind: 'proceso', c: { title: `${p}, paso a paso`, heads: ['Primero', 'Después', 'Al final'], items: ['Qué se hace primero.', 'Qué viene a continuación.', 'Qué se consigue.'] } }),
    p => ({ kind: 'cifra', c: { title: `${p} en una cifra`, heads: ['00'], items: ['Escribe tu cifra, qué mide y de dónde sale.'] } }),
    p => ({ kind: 'cita', c: { title: `Una frase o un caso real sobre ${p.toLowerCase()}.`, sub: 'Quién lo cuenta' } }),
  ]
  const agenda = count >= 6, body = count - 2 - (agenda ? 1 : 0), shown = points.slice(0, body)
  const each = minutes ? `Reserva unos ${String(Math.max(0.5, Math.round((minutes / count) * 2) / 2)).replace('.', ',')} min.` : ''
  const plan: Plan[] = [{ kind: 'portada', c: { title, sub: [audience && cap(audience), minutes && `${minutes} minutos`].filter(Boolean).join(', ') || 'Tu nombre o el del evento' } }]
  if (agenda) plan.push({ kind: 'agenda', c: { title: 'Qué veremos', items: points } })
  for (let i = 0; i < body; i++) plan.push(facets[i % facets.length](shown[Math.floor((i * shown.length) / body)]))
  plan.push({ kind: 'cierre', c: { title: 'Lo que me gustaría que recordaras', sub: 'Escribe tu mensaje final y qué quieres que haga el público' } })
  plan.forEach(p => { p.c.notes = each })
  return build(title, plan, theme)
}

const HEAD = /^(#{1,6})\s+(.*)$/, ITEM = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/
const plain = (s: string) => s.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|`)(.+?)\1/g, '$2').replace(/(^|\s)[*_](\S.*?)[*_](?=\s|$)/g, '$1$2').trim()

/** Trocea sin perder una palabra: el texto del guion es literal. */
function chunks(parts: string[], n = 6, max = 420): string[][] {
  const units = parts.flatMap(p => p.length <= max ? [p] : p.match(/[^.!?]+[.!?]*\s*/g)!.reduce<string[]>((a, s) => { if (a.length && (a[a.length - 1] + s).length <= max) a[a.length - 1] += s; else a.push(s); return a }, []).map(s => s.trim()))
  const out: string[][] = [[]]
  for (const u of units) { const l = out[out.length - 1]; if (l.length && (l.length >= n || l.join('').length + u.length > max)) out.push([u]); else l.push(u) }
  return out
}

/** Guion en Markdown o texto → presentación. «# » abre bloque, «## » lámina, «Notas:» va al orador. */
export function draftFromScript(src: string, theme: ThemeId): Doc {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  type Block = { level: number; title: string; paras: string[]; items: string[]; subs: { h: string; t: string[] }[]; rows: string[][]; quote: string[]; notes: string[]; image: boolean }
  const nb = (level: number, title: string): Block => ({ level, title, paras: [], items: [], subs: [], rows: [], quote: [], notes: [], image: false })
  const blocks: Block[] = []
  if (!lines.some(l => HEAD.test(l))) {
    // Texto corrido: cada párrafo separado por una línea en blanco es una lámina
    for (const p of src.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)) {
      const [first, ...rest] = p.split('\n')
      const heading = first.length <= 80 && !/[.;,]$/.test(first) && !ITEM.test(first)
      const b = nb(blocks.length ? 2 : 1, heading ? plain(first) : clip(plain(first.split(/(?<=[.!?])\s/)[0]), 70))
      feed(b, heading ? rest : p.split('\n')); blocks.push(b)
    }
  } else {
    let cur: Block | null = null, buf: string[] = []
    const flush = () => { if (cur) feed(cur, buf); else if (buf.some(l => l.trim())) { cur = nb(2, 'Introducción'); feed(cur, buf); blocks.push(cur) } buf = [] }
    for (const l of lines) {
      const h = l.match(HEAD)
      if (h && h[1].length <= 2) { flush(); cur = nb(h[1].length, plain(h[2])); blocks.push(cur) } else buf.push(l)
    }
    flush()
    // Un guion hecho solo con «#»: el primero es la portada y el resto, láminas
    if (blocks.every(b => b.level === 1)) blocks.slice(1).forEach(b => { b.level = 2 })
  }
  function feed(b: Block, ls: string[]) {
    let notes = false, open = false
    for (const l of ls) {
      const s = l.trim()
      if (!s) { open = false; continue }
      const n = s.match(/^(?:\*\*)?notas?(?: del? (?:orador|ponente))?:?(?:\*\*)?:?\s*(.*)$/i)
      if (n && /^(\*\*)?notas?[^:]{0,20}:/i.test(s)) { notes = true; if (n[1]) b.notes.push(plain(n[1])); continue }
      if (/^#{3,}\s/.test(s)) { notes = false; b.subs.push({ h: plain(s.replace(/^#+/, '')), t: [] }); continue }
      if (notes) { b.notes.push(plain(s)); continue }
      if (s.startsWith('|')) { const c = s.replace(/^\||\|$/g, '').split('|').map(plain); if (!c.every(x => /^:?-+:?$/.test(x))) b.rows.push(c); continue }
      if (s.startsWith('>')) { b.quote.push(plain(s.slice(1))); continue }
      if (/^!\[/.test(s)) { b.image = true; if (plain(s)) b.notes.push(`Imagen prevista: ${plain(s)}`); continue }
      const it = l.match(ITEM), txt = plain(it ? it[1] : s), sub = b.subs[b.subs.length - 1]
      if (sub) sub.t.push(txt)
      else if (it) { b.items.push(txt); open = false }
      else if (open) b.paras[b.paras.length - 1] += ' ' + txt
      else { b.paras.push(txt); open = true }
    }
  }
  const plan: Plan[] = []
  blocks.forEach((b, i) => {
    const notes = b.notes.join('\n')
    const slides: Plan[] = []
    let paras = b.paras
    if (b.level === 1) {
      const sub = paras[0] && paras[0].length <= 160 ? paras[0] : ''
      if (sub) paras = paras.slice(1)
      slides.push({ kind: i ? 'seccion' : 'portada', c: { title: b.title, sub } })
    }
    const pairs = b.items.map(s => s.match(/^([^:]{1,40}):\s+(.+)$/))
    const table = b.rows.length > 1 ? b.rows.map(r => Array.from({ length: Math.max(...b.rows.map(x => x.length)) }, (_, k) => r[k] ?? '')) : null
    const chart = table && rowsToChart(table)
    if (chart) { slides.push({ kind: 'grafico', c: { title: b.title, chart, chartKind: chart.labels.every(l => /^\d{4}$|^(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)/i.test(l)) && chart.labels.length > 3 ? 'lineas' : 'columnas', items: paras.length === 1 && paras[0].length < 200 ? paras.splice(0) : [] } }) }
    else if (table) slides.push({ kind: 'tabla', c: { title: b.title, rows: table } })
    if (b.quote.length) { const by = b.quote.length > 1 && /^[—–-]/.test(b.quote[b.quote.length - 1]) ? b.quote.pop()!.replace(/^[—–-]\s*/, '') : b.level === 1 ? '' : b.title; slides.push({ kind: 'cita', c: { title: b.quote.join(' '), sub: by } }) }
    let items = b.items
    const seq = pairs.length >= 3 && pairs.length <= 5 && pairs.every(p => p && p[2].length <= 110)
    if (seq) { slides.push({ kind: pairs.every(p => /\d/.test(p![1])) ? 'cronologia' : 'proceso', c: { title: b.title, heads: pairs.map(p => p![1]), items: pairs.map(p => p![2]) } }); items = [] }
    else if (items.length === 1 && pairs[0] && /^[\d.,]+\s*\S{0,3}$/.test(pairs[0][1])) { slides.push({ kind: 'cifra', c: { title: b.title, heads: [pairs[0][1]], items: [pairs[0][2]] } }); items = [] }
    if (b.subs.length === 2) slides.push({ kind: 'comparacion', c: { title: b.title, heads: b.subs.map(s => s.h), items: b.subs.map(s => s.t.join('\n')) } })
    else for (const s of b.subs) chunks(s.t.length ? s.t : [s.h]).forEach(t => slides.push({ kind: 'texto', c: { title: s.h, items: t } }))
    if (paras.length || items.length || !slides.length) {
      const mixed = [...paras, ...items]
      chunks(mixed).forEach(t => slides.push({ kind: b.image ? 'textoImagen' : 'texto', c: { title: b.title, items: t } }))
    }
    if (notes) slides[0].c.notes = notes
    plan.push(...slides)
  })
  if (!plan.length) throw new Error('El guion está vacío. Escribe o pega algo de texto.')
  return build(blocks[0].title, plan, theme)
}

/** Word → el mismo Markdown que entiende draftFromScript. */
export async function docxToScript(buf: ArrayBuffer): Promise<string> {
  const mammoth = (await import('mammoth')).default
  const { value } = await mammoth.convertToHtml({ arrayBuffer: buf })
  const root = new DOMParser().parseFromString(value, 'text/html').body
  return [...root.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,tr')].map(e => {
    const s = e.textContent!.replace(/\s+/g, ' ').trim()
    if (e.tagName === 'TR') return '|' + [...e.children].map(c => c.textContent!.replace(/[\s|]+/g, ' ').trim()).join('|') + '|'
    if (e.closest('td,th') || !s) return ''
    if (e.tagName === 'LI') return `- ${s}`
    return e.tagName[0] === 'H' ? `\n${'#'.repeat(+e.tagName[1])} ${s}` : `\n${s}\n`
  }).filter(Boolean).join('\n')
}
