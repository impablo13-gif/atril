import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bold, ChartColumn, Circle, Copy, Eye, EyeOff, ImagePlus, Italic, List, Lock, Minus, MoveRight, Plus, Square, Table2, Trash2, Type, Unlock, X } from 'lucide-react'
import { CHART_KINDS, FONTS, H, THEMES, W, col, fontId, parseNum, rowsToChart, themeOf, uid } from '../model.ts'
import type { ChartObj, Color, Doc, FontId, ImageObj, Obj, ShapeObj, Slide, TableObj, TextObj, ThemeId, Token } from '../model.ts'
import { SAMPLE, STARTERS, applyTheme, compose, overflows } from '../layouts.ts'
import type { Kind } from '../model.ts'
import { Thumb } from './SlideView.tsx'
import { objName } from './Canvas.tsx'
import { toast } from '../store.ts'

/** Cambia el objeto; `key` une los cambios seguidos en un solo deshacer. */
type P<T extends Obj> = { o: T; theme: ThemeId; patch(p: Partial<T>, key?: string): void }

export const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="sec"><h3>{title}</h3>{children}</section>
export const Tog = ({ on, label, children, onClick, disabled }: { on?: boolean; label: string; children: ReactNode; onClick(): void; disabled?: boolean }) => <button className="tog" aria-pressed={on} aria-label={label} title={label} onClick={onClick} disabled={disabled}>{children}</button>

export function Step({ label, value, set, min = -9999, max = 9999, by = 1, unit = '' }: { label: string; value: number; set(n: number): void; min?: number; max?: number; by?: number; unit?: string }) {
  const [raw, setRaw] = useState<string | null>(null), id = useId(), put = (n: number) => set(Math.min(max, Math.max(min, Math.round(n * 100) / 100)))
  const done = () => { if (raw !== null) { const n = parseNum(raw); if (n !== null) put(n); setRaw(null) } }
  return <div className="step"><label htmlFor={id}>{label}</label><div>
    <button aria-label={`Reducir ${label.toLowerCase()}`} onClick={() => put(value - by)} disabled={value <= min}><Minus size={16} /></button>
    <input id={id} inputMode="decimal" value={raw ?? `${Math.round(value * 100) / 100}${unit}`} onFocus={e => { setRaw(String(Math.round(value * 100) / 100)); const t = e.target; setTimeout(() => t.select()) }} onChange={e => setRaw(e.target.value)} onBlur={done} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />
    <button aria-label={`Aumentar ${label.toLowerCase()}`} onClick={() => put(value + by)} disabled={value >= max}><Plus size={16} /></button>
  </div></div>
}

const TOKENS: [Token, string][] = [['ink', 'Texto'], ['accent', 'Acento'], ['accent2', 'Segundo acento'], ['muted', 'Texto suave'], ['soft', 'Fondo suave'], ['onAccent', 'Claro sobre acento'], ['bg', 'Fondo']]
export function Swatches({ label, value, theme, set, none }: { label: string; value?: Color; theme: ThemeId; set(c: Color | undefined): void; none?: boolean }) {
  const t = themeOf(theme)
  return <div className="muestras" role="group" aria-label={label}><span className="lab">{label}</span><div>
    {none && <button className="muestra nada" aria-label="Sin color" title="Sin color" aria-pressed={!value} onClick={() => set(undefined)} />}
    {TOKENS.map(([k, n]) => <button key={k} className="muestra" style={{ background: t.c[k] }} aria-label={n} title={n} aria-pressed={value === k} onClick={() => set(k)} />)}
    <label className="muestra otro" title="Otro color" data-on={value?.[0] === '#' || undefined} style={value?.[0] === '#' ? { background: value } : undefined}><Plus size={16} /><input type="color" aria-label="Otro color" value={value ? col(t, value) : '#000000'} onChange={e => set(e.target.value)} /></label>
  </div></div>
}

export function TextEdit({ o, patch, theme }: P<TextObj>) {
  const id = useId()
  return <><label className="lab" htmlFor={id}>Texto</label><textarea id={id} className="campo" rows={3} value={o.text} onChange={e => patch({ text: e.target.value }, 'text' + o.id)} />
    {overflows(o, themeOf(theme)) && <p className="aviso">El texto no cabe en su caja. Acórtalo, reduce el tamaño o agranda la caja.</p>}</>
}

export function TypePanel({ o, theme, patch }: P<TextObj>) {
  const t = themeOf(theme), now = fontId(t, o.font)
  return <>
    <div className="letras" role="radiogroup" aria-label="Tipo de letra">{(Object.keys(FONTS) as FontId[]).map(f => <button key={f} role="radio" aria-checked={f === now} style={{ fontFamily: FONTS[f].css }} onClick={() => patch({ font: f })}><span>Aá</span><small>{FONTS[f].name}</small></button>)}</div>
    <Step label="Tamaño" value={o.size} by={2} min={10} max={400} set={size => patch({ size }, 'size' + o.id)} />
    <Step label="Interlineado" value={o.lh ?? 1.2} by={0.05} min={0.8} max={2.4} set={lh => patch({ lh }, 'lh' + o.id)} />
    <div className="fila">
      <Tog label="Negrita" on={!!o.bold} onClick={() => patch({ bold: !o.bold })}><Bold size={18} /></Tog>
      <Tog label="Cursiva" on={!!o.italic} onClick={() => patch({ italic: !o.italic })}><Italic size={18} /></Tog>
      <Tog label="Mayúsculas" on={!!o.upper} onClick={() => patch({ upper: !o.upper })}><b>AA</b></Tog>
      <Tog label="Lista con viñetas" on={!!o.bullets} onClick={() => patch({ bullets: !o.bullets })}><List size={18} /></Tog>
    </div>
    <div className="fila">
      {([['left', 'Alinear a la izquierda', AlignLeft], ['center', 'Centrar', AlignCenter], ['right', 'Alinear a la derecha', AlignRight]] as const).map(([a, n, I]) => <Tog key={a} label={n} on={(o.align ?? 'left') === a} onClick={() => patch({ align: a })}><I size={18} /></Tog>)}
      <Tog label="Arriba en la caja" on={(o.valign ?? 'top') === 'top'} onClick={() => patch({ valign: 'top' })}><ArrowUp size={18} /></Tog>
      <Tog label="Centro de la caja" on={o.valign === 'middle'} onClick={() => patch({ valign: 'middle' })}><Minus size={18} /></Tog>
      <Tog label="Abajo en la caja" on={o.valign === 'bottom'} onClick={() => patch({ valign: 'bottom' })}><ArrowDown size={18} /></Tog>
    </div>
  </>
}

/** Rejilla compartida por gráficos y tablas. Pegar desde una hoja de cálculo llena varias celdas. */
function Grid({ rows, cell, put, head }: { rows: string[][]; cell(i: number, j: number): string; put(cells: { i: number; j: number; s: string }[], key: string): void; head: boolean }) {
  const paste = (e: React.ClipboardEvent, i: number, j: number) => {
    const s = e.clipboardData.getData('text')
    if (!/[\t\n]/.test(s.trim())) return
    e.preventDefault()
    put(s.replace(/\r/g, '').replace(/\n$/, '').split('\n').flatMap((l, a) => l.split('\t').map((c, b) => ({ i: i + a, j: j + b, s: c.trim() }))), '')
  }
  return <div className="rejilla"><table><tbody>{rows.map((r, i) => <tr key={i}>{r.map((_, j) => <td key={j}>{head && !i && !j ? null :
    <Cell label={`Fila ${i + 1}, columna ${j + 1}`} num={head && i > 0 && j > 0} value={cell(i, j)} set={s => put([{ i, j, s }], `c${i}-${j}`)} onPaste={e => paste(e, i, j)} />}</td>)}</tr>)}</tbody></table></div>
}
function Cell({ value, set, label, num, onPaste }: { value: string; set(s: string): void; label: string; num: boolean; onPaste(e: React.ClipboardEvent): void }) {
  const [raw, setRaw] = useState<string | null>(null), bad = num && raw !== null && raw.trim() !== '' && parseNum(raw) === null
  return <input aria-label={label} aria-invalid={bad} className={num ? 'num' : ''} inputMode={num ? 'decimal' : 'text'} placeholder={num ? 'sin dato' : ''} value={raw ?? value} onFocus={e => { setRaw(value); e.target.select() }} onPaste={e => { onPaste(e); if (e.defaultPrevented) setRaw(null) }}
    onChange={e => { setRaw(e.target.value); if (!num || e.target.value.trim() === '' || parseNum(e.target.value) !== null) set(e.target.value) }} onBlur={() => setRaw(null)}
    onKeyDown={e => { if (e.key === 'Enter') { const all = [...e.currentTarget.closest('table')!.querySelectorAll('input')], cols = e.currentTarget.closest('tr')!.querySelectorAll('input').length, k = all.indexOf(e.currentTarget); (all[k + cols] ?? e.currentTarget).focus() } }} />
}

export function ChartData({ o, patch }: P<ChartObj>) {
  const d = o.data, set = (p: Partial<typeof d>, key?: string) => patch({ data: { ...d, ...p } }, key && key + o.id)
  const rows = [['', ...d.series.map(s => s.name)], ...d.labels.map((l, i) => [l, ...d.series.map(s => s.values[i] == null ? '' : String(s.values[i]).replace('.', ','))])]
  const put = (cs: { i: number; j: number; s: string }[], key: string) => {
    const g = rows.map(r => [...r])
    for (const { i, j, s } of cs) { if (i > 60 || j > 8) continue; while (g.length <= i) g.push(g[0].map(() => '')); while (g[0].length <= j) g.forEach(r => r.push('')); g[i][j] = s }
    const whole = cs.length > 1 && cs.some(c => !c.i) && cs.some(c => !c.j)
    set({ labels: g.slice(1).map(r => r[0]), series: g[0].slice(1).map((name, k) => ({ name, values: g.slice(1).map(r => parseNum(r[k + 1])) })), ...(whole && { sample: false }) }, key)
  }
  return <>
    <Grid rows={rows} cell={(i, j) => rows[i][j]} put={put} head />
    <div className="fila texto">
      <button className="btn" onClick={() => set({ labels: [...d.labels, `Dato ${d.labels.length + 1}`], series: d.series.map(s => ({ ...s, values: [...d.labels.map((_, i) => s.values[i] ?? null), null] })) })}><Plus size={16} />Fila</button>
      <button className="btn" onClick={() => set({ series: [...d.series, { name: `Serie ${d.series.length + 1}`, values: d.labels.map(() => null) }] })} disabled={d.series.length >= 4}><Plus size={16} />Serie</button>
      <button className="btn" onClick={() => set({ labels: d.labels.slice(0, -1), series: d.series.map(s => ({ ...s, values: s.values.slice(0, d.labels.length - 1) })) })} disabled={d.labels.length < 2}><Minus size={16} />Fila</button>
      <button className="btn" onClick={() => set({ series: d.series.slice(0, -1) })} disabled={d.series.length < 2}><Minus size={16} />Serie</button>
    </div>
    <div className="par"><label>Unidad<input className="campo" value={d.unit ?? ''} maxLength={12} placeholder="%, €, horas" onChange={e => set({ unit: e.target.value }, 'unit')} /></label>
      <label>Fuente<input className="campo" value={d.source ?? ''} placeholder="De dónde salen" onChange={e => set({ source: e.target.value }, 'src')} /></label></div>
    <label className="check"><input type="checkbox" checked={!!d.sample} onChange={e => set({ sample: e.target.checked })} />Son datos de ejemplo</label>
    <p className="nota">Puedes pegar una tabla de Excel. Una celda vacía se trata como dato desconocido, no como cero.</p>
  </>
}
export const ChartKindPanel = ({ o, patch }: P<ChartObj>) => <><div className="fila texto" role="radiogroup" aria-label="Tipo de gráfico">{CHART_KINDS.map(k => <button key={k.id} role="radio" className="btn" aria-checked={o.kind === k.id} onClick={() => patch({ kind: k.id })}>{k.name}</button>)}</div>
  {o.kind === 'circular' && o.data.series.length > 1 && <p className="aviso">El circular solo muestra la primera serie. Las demás siguen guardadas.</p>}</>

export function TablePanel({ o, patch }: P<TableObj>) {
  const n = o.rows[0].length
  const put = (cs: { i: number; j: number; s: string }[], key: string) => { const g = o.rows.map(r => [...r]); for (const { i, j, s } of cs) { if (i > 30 || j > 9) continue; while (g.length <= i) g.push(g[0].map(() => '')); while (g[0].length <= j) g.forEach(r => r.push('')); g[i][j] = s } patch({ rows: g }, key && key + o.id) }
  const chart = rowsToChart(o.rows)
  return <><Grid rows={o.rows} cell={(i, j) => o.rows[i][j]} put={put} head={false} />
    <div className="fila texto">
      <button className="btn" onClick={() => patch({ rows: [...o.rows, Array(n).fill('')] })}><Plus size={16} />Fila</button><button className="btn" onClick={() => patch({ rows: o.rows.map(r => [...r, '']) })} disabled={n > 8}><Plus size={16} />Columna</button>
      <button className="btn" onClick={() => patch({ rows: o.rows.slice(0, -1) })} disabled={o.rows.length < 2}><Minus size={16} />Fila</button><button className="btn" onClick={() => patch({ rows: o.rows.map(r => r.slice(0, -1)) })} disabled={n < 2}><Minus size={16} />Columna</button>
    </div>{chart && <p className="nota">Esta tabla es numérica. Si quieres verla como gráfico, añade uno y pega ahí los datos.</p>}</>
}

/** Reduce fotos enormes del móvil antes de guardarlas en el proyecto. */
export async function readImage(f: File): Promise<Pick<ImageObj, 'src' | 'iw' | 'ih' | 'alt'>> {
  const url = URL.createObjectURL(f), img = new Image()
  try {
    img.src = url; await img.decode()
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas')
    c.width = Math.round((img.naturalWidth || 1000) * k); c.height = Math.round((img.naturalHeight || 750) * k)
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return { src: /png|svg|webp|gif/.test(f.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.88), iw: c.width, ih: c.height, alt: '' }
  } catch { throw new Error('No se puede abrir esa imagen. Prueba con JPG, PNG o WebP.') } finally { URL.revokeObjectURL(url) }
}
export function PickImage({ onPick, children, className = 'btn' }: { onPick(p: Pick<ImageObj, 'src' | 'iw' | 'ih' | 'alt'>): void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return <><button className={className} onClick={() => ref.current!.click()}>{children}</button><input ref={ref} hidden type="file" accept="image/*" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) try { onPick(await readImage(f)) } catch (x) { toast((x as Error).message) } }} /></>
}
export function ImagePanel({ o, patch }: P<ImageObj>) {
  return <><PickImage onPick={p => patch(o.alt ? { src: p.src, iw: p.iw, ih: p.ih } : p)}><ImagePlus size={18} />{o.src ? 'Cambiar imagen' : 'Elegir imagen'}</PickImage>
    {o.src && <><div className="fila texto" role="radiogroup" aria-label="Encaje">{([['cover', 'Llenar el marco'], ['contain', 'Verla entera']] as const).map(([m, n]) => <button key={m} role="radio" className="btn" aria-checked={(o.mode ?? 'cover') === m} onClick={() => patch({ mode: m })}>{n}</button>)}</div>
      {o.mode !== 'contain' && ([['fx', 'Encuadre horizontal'], ['fy', 'Encuadre vertical']] as const).map(([k, n]) => <label className="desliza" key={k}>{n}<input type="range" min={0} max={100} value={o[k] ?? 50} onChange={e => patch({ [k]: +e.target.value }, k + o.id)} /></label>)}
      <label className="lab">Descripción para quien no la ve<input className="campo" value={o.alt ?? ''} onChange={e => patch({ alt: e.target.value }, 'alt' + o.id)} /></label></>}</>
}
export const ShapePanel = ({ o, theme, patch }: P<ShapeObj>) => <>
  {(o.shape === 'rect' || o.shape === 'ellipse') && <Swatches label="Relleno" none theme={theme} value={o.fill} set={fill => patch({ fill })} />}
  <Swatches label={o.shape === 'rect' || o.shape === 'ellipse' ? 'Borde' : 'Trazo'} none={o.shape === 'rect' || o.shape === 'ellipse'} theme={theme} value={o.stroke} set={stroke => patch({ stroke })} />
  {o.stroke && <Step label="Grosor" value={o.sw ?? 3} min={1} max={40} set={sw => patch({ sw }, 'sw' + o.id)} />}</>

export function PositionPanel({ o, patch }: P<Obj>) {
  const [by, setBy] = useState(10), nudge = (x: number, y: number) => patch({ x: o.x + x * by, y: o.y + y * by }, 'pos' + o.id)
  return <><div className="cruceta" role="group" aria-label="Mover"><button aria-label="Mover arriba" onClick={() => nudge(0, -1)}><ArrowUp size={20} /></button><button aria-label="Mover a la izquierda" onClick={() => nudge(-1, 0)}><ArrowLeft size={20} /></button><button className="paso" onClick={() => setBy(by === 10 ? 1 : by === 1 ? 50 : 10)} aria-label={`Paso de ${by}. Cambiar`}>{by}</button><button aria-label="Mover a la derecha" onClick={() => nudge(1, 0)}><ArrowRight size={20} /></button><button aria-label="Mover abajo" onClick={() => nudge(0, 1)}><ArrowDown size={20} /></button></div>
    <div className="dos"><Step label="Ancho" value={o.w} by={20} min={24} max={2 * W} set={w => patch({ w }, 'w' + o.id)} /><Step label="Alto" value={o.h} by={20} min={4} max={2 * H} set={h => patch({ h }, 'h' + o.id)} /><Step label="Giro" unit="°" value={o.rot ?? 0} by={5} min={-180} max={180} set={rot => patch({ rot }, 'rot' + o.id)} /><Step label="Opacidad" unit=" %" value={Math.round((o.opacity ?? 1) * 100)} by={10} min={10} max={100} set={v => patch({ opacity: v / 100 }, 'op' + o.id)} /></div>
    <div className="fila texto"><button className="btn" onClick={() => patch({ x: Math.round((W - o.w) / 2) })}>Centrar a lo ancho</button><button className="btn" onClick={() => patch({ y: Math.round((H - o.h) / 2) })}>Centrar a lo alto</button></div></>
}

export function LayersPanel({ slide, sel, onSel, setObjs, patchId }: { slide: Slide; sel: string | null; onSel(id: string): void; setObjs(f: (o: Obj[]) => Obj[]): void; patchId(id: string, p: Partial<Obj>): void }) {
  const shift = (id: string, by: number) => setObjs(l => { const i = l.findIndex(o => o.id === id), j = i + by; if (j < 0 || j >= l.length) return l; const n = [...l]; [n[i], n[j]] = [n[j], n[i]]; return n })
  const list = [...slide.objects].reverse()
  if (!list.length) return <p className="nota">Esta lámina está vacía. Añade un texto, una imagen o un gráfico.</p>
  return <ul className="capas">{list.map((o, i) => <li key={o.id} data-on={o.id === sel || undefined}>
    <button className="nombre" onClick={() => onSel(o.id)} aria-pressed={o.id === sel}>{o.type === 'text' ? <Type size={16} /> : o.type === 'image' ? <ImagePlus size={16} /> : o.type === 'chart' ? <ChartColumn size={16} /> : o.type === 'table' ? <Table2 size={16} /> : <Square size={16} />}<span>{objName(o)}</span></button>
    <button aria-label={`Subir ${objName(o)}`} onClick={() => shift(o.id, 1)} disabled={!i}><ArrowUp size={16} /></button><button aria-label={`Bajar ${objName(o)}`} onClick={() => shift(o.id, -1)} disabled={i === list.length - 1}><ArrowDown size={16} /></button>
    <button aria-label={`${o.hidden ? 'Mostrar' : 'Ocultar'} ${objName(o)}`} aria-pressed={!!o.hidden} onClick={() => patchId(o.id, { hidden: !o.hidden })}>{o.hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
    <button aria-label={`${o.locked ? 'Desbloquear' : 'Bloquear'} ${objName(o)}`} aria-pressed={!!o.locked} onClick={() => patchId(o.id, { locked: !o.locked })}>{o.locked ? <Lock size={16} /> : <Unlock size={16} />}</button></li>)}</ul>
}

export function ThemePanel({ doc, base, slide, onPreview }: { doc: Doc; base: ThemeId; slide: number; onPreview(id: ThemeId): void }) {
  return <div className="temas">{THEMES.map(t => <button key={t.id} aria-pressed={doc.theme === t.id} onClick={() => onPreview(t.id)}><ThemeThumb doc={doc} i={slide} id={t.id} /><b>{t.name}</b><small>{t.id === base ? 'En uso' : t.hint}</small></button>)}</div>
}
function ThemeThumb({ doc, i, id }: { doc: Doc; i: number; id: ThemeId }) {
  const one = applyTheme({ ...doc, slides: [doc.slides[i]] }, id)
  return <Thumb slide={one.slides[0]} theme={id} />
}

export const NewSlide = ({ theme, onAdd }: { theme: ThemeId; onAdd(s: Slide): void }) => <div className="temas">{STARTERS.map(s => <button key={s.kind} onClick={() => onAdd(compose(s.kind, s.c, themeOf(theme)))}><Starter kind={s.kind} theme={theme} /><b>{s.name}</b></button>)}</div>
function Starter({ kind, theme }: { kind: Kind; theme: ThemeId }) { const [s] = useState(() => compose(kind, STARTERS.find(s => s.kind === kind)!.c, themeOf(theme))); return <Thumb slide={s} theme={theme} /> }

export function AddPanel({ add }: { add(o: Obj): void }) {
  const at = (w: number, h: number) => ({ id: uid(), x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), w, h })
  return <div className="anadir">
    <button onClick={() => add({ ...at(560, 90), type: 'text', text: 'Escribe aquí', font: 'body', size: 36, color: 'ink' })}><Type size={22} />Texto</button>
    <PickImage className="" onPick={p => { const k = Math.min(620 / p.iw!, 460 / p.ih!); add({ ...at(Math.round(p.iw! * k), Math.round(p.ih! * k)), type: 'image', mode: 'cover', fx: 50, fy: 50, ...p }) }}><ImagePlus size={22} />Imagen</PickImage>
    <button onClick={() => add({ ...at(720, 400), type: 'chart', kind: 'columnas', data: SAMPLE })}><ChartColumn size={22} />Gráfico</button>
    <button onClick={() => add({ ...at(760, 240), type: 'table', rows: [['', 'Columna 1', 'Columna 2'], ['Fila 1', '', ''], ['Fila 2', '', '']] })}><Table2 size={22} />Tabla</button>
    <button onClick={() => add({ ...at(320, 200), type: 'shape', shape: 'rect', fill: 'accent' })}><Square size={22} />Rectángulo</button>
    <button onClick={() => add({ ...at(240, 240), type: 'shape', shape: 'ellipse', fill: 'accent2' })}><Circle size={22} />Elipse</button>
    <button onClick={() => add({ ...at(320, 24), type: 'shape', shape: 'arrow', stroke: 'ink', sw: 5 })}><MoveRight size={22} />Flecha</button>
    <button onClick={() => add({ ...at(400, 24), type: 'shape', shape: 'line', stroke: 'ink', sw: 4 })}><Minus size={22} />Línea</button>
  </div>
}

export const ObjActions = ({ o, dup, del, patch }: { o: Obj; dup(): void; del(): void; patch(p: Partial<Obj>): void }) => <div className="fila">
  <Tog label="Duplicar" onClick={dup}><Copy size={18} /></Tog><Tog label={o.locked ? 'Desbloquear' : 'Bloquear'} on={!!o.locked} onClick={() => patch({ locked: !o.locked })}>{o.locked ? <Lock size={18} /> : <Unlock size={18} />}</Tog><Tog label="Borrar" onClick={del}><Trash2 size={18} /></Tog></div>

export function SlidePanel({ slide, i, n, theme, patch, move, dup, del }: { slide: Slide; i: number; n: number; theme: ThemeId; patch(p: Partial<Slide>, key?: string): void; move(by: number): void; dup(): void; del(): void }) {
  const id = useId()
  return <><label className="lab" htmlFor={id}>Notas para quien presenta</label><textarea id={id} className="campo" rows={5} value={slide.notes} placeholder="Lo que quieres decir en esta lámina" onChange={e => patch({ notes: e.target.value }, 'notes' + slide.id)} />
    <Swatches label="Fondo" theme={theme} value={slide.bg} set={bg => bg && patch({ bg, over: { ...slide.over, bg } })} />
    <div className="fila texto"><button className="btn" onClick={() => move(-1)} disabled={!i}><ArrowLeft size={16} />Antes</button><button className="btn" onClick={() => move(1)} disabled={i === n - 1}>Después<ArrowRight size={16} /></button><button className="btn" onClick={dup}><Copy size={16} />Duplicar</button><button className="btn" onClick={del} disabled={n < 2}><Trash2 size={16} />Borrar</button></div></>
}
export const Close = ({ onClick, label }: { onClick(): void; label: string }) => <button className="ico" aria-label={label} title={label} onClick={onClick}><X size={20} /></button>
