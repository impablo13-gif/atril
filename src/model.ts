export const W = 1280, H = 720

export type Token = 'bg' | 'ink' | 'accent' | 'accent2' | 'soft' | 'onAccent' | 'muted'
/** Token del tema o color #RRGGBB */
export type Color = string
export type FontId = 'young' | 'carlito' | 'anton' | 'arimo' | 'jost' | 'gelasio' | 'courier' | 'bodoni'
export type FontRef = 'display' | 'body' | FontId

/** `ppt` es la fuente que se escribe en el PPTX: viene con Office y ocupa casi lo mismo. */
export const FONTS: Record<FontId, { name: string; css: string; ppt: string; bold?: boolean }> = {
  young: { name: 'Young Serif', css: "'Young Serif', Georgia, serif", ppt: 'Georgia', bold: true },
  gelasio: { name: 'Gelasio', css: "'Gelasio Variable', Georgia, serif", ppt: 'Georgia' },
  bodoni: { name: 'Libre Bodoni', css: "'Libre Bodoni Variable', 'Bodoni MT', serif", ppt: 'Bodoni MT' },
  anton: { name: 'Anton', css: "'Anton', Impact, sans-serif", ppt: 'Impact' },
  jost: { name: 'Jost', css: "'Jost Variable', 'Tw Cen MT', sans-serif", ppt: 'Tw Cen MT' },
  carlito: { name: 'Carlito', css: "'Carlito', Calibri, sans-serif", ppt: 'Calibri' },
  arimo: { name: 'Arimo', css: "'Arimo', Arial, sans-serif", ppt: 'Arial' },
  courier: { name: 'Courier Prime', css: "'Courier Prime', 'Courier New', monospace", ppt: 'Courier New' },
}

export type ThemeId = 'cobalto' | 'cartel' | 'nocturno' | 'botanica' | 'taller' | 'revista'
export interface Theme {
  id: ThemeId; name: string; hint: string
  display: FontId; body: FontId; upper?: boolean; bold?: boolean; italic?: boolean
  c: Record<Token, string>
}
export const THEMES: Theme[] = [
  { id: 'cobalto', name: 'Cobalto', hint: 'Sereno y editorial', display: 'young', body: 'carlito',
    c: { bg: '#FBF6E6', ink: '#14172B', accent: '#1546D0', accent2: '#E8743B', soft: '#E2E7F6', onAccent: '#FFFDF6', muted: '#575A70' } },
  { id: 'cartel', name: 'Cartel', hint: 'Titulares enormes', display: 'anton', body: 'arimo', upper: true,
    c: { bg: '#FFC92E', ink: '#17130A', accent: '#C81E0C', accent2: '#1C5D8C', soft: '#FFDF85', onAccent: '#FFF6DC', muted: '#574612' } },
  { id: 'nocturno', name: 'Nocturno', hint: 'Para salas a oscuras', display: 'jost', body: 'jost', bold: true,
    c: { bg: '#141C33', ink: '#F5EFE2', accent: '#FFB59A', accent2: '#86A9FF', soft: '#25304F', onAccent: '#141C33', muted: '#AEB6CC' } },
  { id: 'botanica', name: 'Botánica', hint: 'Clásico y pausado', display: 'gelasio', body: 'gelasio', italic: true,
    c: { bg: '#EAF0E2', ink: '#16352A', accent: '#1F6B4A', accent2: '#B9501F', soft: '#D2DFC7', onAccent: '#F5FAEF', muted: '#48604F' } },
  { id: 'taller', name: 'Taller', hint: 'Técnico, con retícula', display: 'courier', body: 'arimo', bold: true,
    c: { bg: '#FFFFFF', ink: '#111C2E', accent: '#D12A19', accent2: '#1E6E8C', soft: '#ECF0F4', onAccent: '#FFFFFF', muted: '#566070' } },
  { id: 'revista', name: 'Revista', hint: 'Elegante y con carácter', display: 'bodoni', body: 'carlito', bold: true,
    c: { bg: '#FCE6EA', ink: '#3B0A2A', accent: '#B80F50', accent2: '#A35F00', soft: '#F6CDD6', onAccent: '#FFF3F5', muted: '#74405D' } },
]
export const themeOf = (id: ThemeId) => THEMES.find(t => t.id === id) ?? THEMES[0]
export const col = (t: Theme, c: Color) => (c[0] === '#' ? c : t.c[c as Token] ?? t.c.ink)
export const fontId = (t: Theme, f: FontRef): FontId => (f === 'display' ? t.display : f === 'body' ? t.body : f)

export type ChartKind = 'columnas' | 'barras' | 'apiladas' | 'lineas' | 'circular'
export const CHART_KINDS: { id: ChartKind; name: string }[] = [
  { id: 'columnas', name: 'Columnas' }, { id: 'barras', name: 'Barras' }, { id: 'apiladas', name: 'Apiladas' },
  { id: 'lineas', name: 'Líneas' }, { id: 'circular', name: 'Circular' },
]
/** null = dato desconocido: nunca se convierte en cero */
export interface ChartData { labels: string[]; series: { name: string; values: (number | null)[] }[]; unit?: string; source?: string; sample?: boolean }

interface Base {
  id: string; x: number; y: number; w: number; h: number; rot?: number; opacity?: number
  locked?: boolean; hidden?: boolean
  /** Hueco de la composición. Los que empiezan por «_» son decoración del tema. */
  slot?: string
  /** Lo que la persona cambió a mano: sobrevive al cambio de tema. */
  over?: Record<string, unknown>
}
export interface TextObj extends Base { type: 'text'; text: string; font: FontRef; size: number; fit?: number; color: Color; bold?: boolean; italic?: boolean; upper?: boolean; align?: 'left' | 'center' | 'right'; valign?: 'top' | 'middle' | 'bottom'; bullets?: boolean; lh?: number }
export interface ImageObj extends Base { type: 'image'; src: string; iw?: number; ih?: number; alt?: string; fx?: number; fy?: number; mode?: 'cover' | 'contain' }
export interface ShapeObj extends Base { type: 'shape'; shape: 'rect' | 'ellipse' | 'line' | 'arrow'; fill?: Color; stroke?: Color; sw?: number }
export interface ChartObj extends Base { type: 'chart'; kind: ChartKind; data: ChartData }
export interface TableObj extends Base { type: 'table'; rows: string[][] }
export type Obj = TextObj | ImageObj | ShapeObj | ChartObj | TableObj

export type Kind = 'portada' | 'agenda' | 'seccion' | 'texto' | 'textoImagen' | 'dobleImagen' | 'comparacion' | 'cronologia' | 'proceso' | 'cifra' | 'grafico' | 'tabla' | 'cita' | 'cierre' | 'blanco'
export interface Slide { id: string; kind: Kind; bg: Color; over?: Record<string, unknown>; objects: Obj[]; notes: string; gone?: string[] }
export interface Doc { v: 1; id: string; name: string; theme: ThemeId; slides: Slide[]; updated: number; rev: number }

// Sin crypto.randomUUID: no existe al abrir la app por http desde el móvil.
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)

/** Contenido: siempre se conserva, así que no hace falta anotarlo como cambio de estilo. */
export const CONTENT: Record<Obj['type'], string[]> = { text: ['text', 'bullets'], image: ['src', 'iw', 'ih', 'alt', 'fx', 'fy', 'mode'], chart: ['kind', 'data'], table: ['rows'], shape: [] }

/** Cambio hecho por la persona: queda anotado para respetarlo al cambiar de tema. */
export const patchObj = <T extends Obj>(o: T, p: Partial<Obj>): T => {
  const style = Object.fromEntries(Object.entries(p).filter(([k]) => !CONTENT[o.type].includes(k)))
  const n = { ...o, ...p, over: { ...o.over, ...style } } as T
  if (n.type === 'text') {
    if ('size' in p) delete (n as TextObj).fit
    else if (n.fit) (n as TextObj).size = 0 // se recalcula en refit
  }
  return n
}

/** Lee números escritos a la española (1.234,5) o a la inglesa (1234.5). Lo dudoso es null. */
export function parseNum(s: string): number | null {
  let t = s.replace(/[\s%€$]/g, '').replace('−', '-')
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '')
  t = t.replace(',', '.')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null
}
export const fmt = (n: number, unit = '') => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(n) + (unit ? '\u00a0' + unit : '')

/** Tabla de texto → datos de gráfico, o null si no es numérica. */
export function rowsToChart(rows: string[][]): ChartData | null {
  if (rows.length < 2 || rows[0].length < 2) return null
  const body = rows.slice(1), cells = body.flatMap(r => r.slice(1))
  const nums = cells.map(parseNum)
  if (!nums.some(n => n !== null) || cells.some((c, i) => nums[i] === null && !/^(\s*|-|–|n\/?[da]|s\/?d|\?)$/i.test(c))) return null
  const filled = cells.filter(c => parseNum(c) !== null)
  const unit = filled.every(c => c.includes('%')) ? '%' : filled.every(c => c.includes('€')) ? '€' : ''
  return { labels: body.map(r => r[0]), series: rows[0].slice(1).map((name, i) => ({ name, values: body.map(r => parseNum(r[i + 1] ?? '')) })), unit }
}
export const chartToRows = (d: ChartData) => [['', ...d.series.map(s => s.name)], ...d.labels.map((l, i) => [l, ...d.series.map(s => s.values[i] == null ? '' : String(s.values[i]).replace('.', ','))])]

export const isColor = (c: unknown) => typeof c === 'string' && (/^#[0-9a-f]{6}$/i.test(c) || ['bg', 'ink', 'accent', 'accent2', 'soft', 'onAccent', 'muted'].includes(c))
/** Valida una copia importada; lanza un error legible si no sirve. */
export function readDoc(raw: string): Doc {
  let d: any
  try { d = JSON.parse(raw) } catch { throw new Error('El archivo no es una copia de Bastidor: no se puede leer.') }
  const num = (n: unknown) => typeof n === 'number' && isFinite(n)
  const objOk = (o: any) => o && [o.x, o.y, o.w, o.h].every(num) && (
    o.type === 'text' ? typeof o.text === 'string' && num(o.size) && isColor(o.color) :
    o.type === 'image' ? o.src === '' || /^data:image\/(png|jpeg|webp|gif);/.test(o.src) :
    o.type === 'shape' ? ['rect', 'ellipse', 'line', 'arrow'].includes(o.shape) :
    o.type === 'chart' ? CHART_KINDS.some(k => k.id === o.kind) && Array.isArray(o.data?.labels) && Array.isArray(o.data?.series) && o.data.series.every((s: any) => Array.isArray(s?.values) && s.values.every((v: unknown) => v === null || num(v))) :
    o.type === 'table' && Array.isArray(o.rows) && o.rows.length > 0 && o.rows.every((r: any) => Array.isArray(r) && r.every(c => typeof c === 'string')))
  if (d?.v !== 1 || !Array.isArray(d.slides) || !d.slides.length || !d.slides.every((s: any) => s && isColor(s.bg) && Array.isArray(s.objects) && s.objects.every(objOk)))
    throw new Error('La copia está incompleta o es de otra versión. No se ha cambiado nada.')
  return { v: 1, id: uid(), name: String(d.name || 'Sin título'), theme: themeOf(d.theme).id, updated: Date.now(), rev: 0,
    slides: d.slides.map((s: any) => ({ ...s, id: uid(), notes: String(s.notes ?? ''), objects: s.objects.map((o: any) => ({ ...o, id: uid() })) })) }
}
