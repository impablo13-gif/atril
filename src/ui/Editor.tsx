import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, Check, Download, LayoutGrid, Layers, Loader, PanelLeft, PanelRight, Play, Plus, Redo2, SlidersHorizontal, SwatchBook, Trash2, TriangleAlert, Type, Undo2, Palette, Move, Image as ImageIcon, Table2, ChartColumn, Pencil, StickyNote } from 'lucide-react'
import { patchObj, themeOf, uid } from '../model.ts'
import type { Doc, Obj, Slide, ThemeId } from '../model.ts'
import { applyTheme, refit } from '../layouts.ts'
import { closeDoc, commit, flush, getDoc, redo, toast, undo, useStore } from '../store.ts'
import { Canvas } from './Canvas.tsx'
import { Thumb } from './SlideView.tsx'
import { AddPanel, ChartData, ChartKindPanel, Close, ImagePanel, LayersPanel, NewSlide, ObjActions, PositionPanel, Section, ShapePanel, SlidePanel, Swatches, TablePanel, TextEdit, ThemePanel, TypePanel } from './Panels.tsx'
import { Present } from './Present.tsx'
import { Export } from './Export.tsx'

const COMPACT = '(max-width: 820px), (max-height: 500px) and (pointer: coarse)'
function useMedia(q: string) { const [m, set] = useState(() => matchMedia(q).matches); useEffect(() => { const l = matchMedia(q), f = () => set(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f) }, [q]); return m }

type Pane = 'editar' | 'letra' | 'color' | 'datos' | 'tipo' | 'imagen' | 'tabla' | 'posicion' | 'capas' | 'tema' | 'anadir' | 'lamina' | 'nueva' | 'orden'
const TITLES: Record<Pane, string> = { editar: 'Editar texto', letra: 'Tipografía', color: 'Color', datos: 'Datos del gráfico', tipo: 'Tipo de gráfico', imagen: 'Imagen', tabla: 'Tabla', posicion: 'Posición y tamaño', capas: 'Capas', tema: 'Tema', anadir: 'Añadir', lamina: 'Lámina', nueva: 'Nueva lámina', orden: 'Ordenar láminas' }
const BY_TYPE: Record<Obj['type'], [Pane, string, typeof Type][]> = {
  text: [['editar', 'Editar', Pencil], ['letra', 'Letra', Type], ['color', 'Color', Palette]],
  image: [['imagen', 'Imagen', ImageIcon]], chart: [['datos', 'Datos', Table2], ['tipo', 'Tipo', ChartColumn]], shape: [['color', 'Color', Palette]], table: [['tabla', 'Datos', Table2]],
}

export function Editor({ doc: real }: { doc: Doc }) {
  const { save, past, future } = useStore(), compact = useMedia(COMPACT)
  const [i0, setI] = useState(0), [sel, setSel] = useState<string | null>(null), [editing, setEditing] = useState<string | null>(null)
  const [pane, setPane] = useState<Pane | null>(null), [left, setLeft] = useState(true), [right, setRight] = useState(true)
  const [preview, setPreview] = useState<ThemeId | null>(null), [present, setPresent] = useState(false), [exp, setExp] = useState(false), [anim, setAnim] = useState('')
  const clip = useRef<Obj | null>(null)
  const doc = useMemo(() => preview ? applyTheme(real, preview) : real, [real, preview])
  const i = Math.min(i0, doc.slides.length - 1), slide = doc.slides[i], obj = slide.objects.find(o => o.id === sel) ?? null, t = themeOf(doc.theme)
  const go = useCallback((n: number) => { setI(n); setSel(null); setEditing(null); setAnim('') }, [])

  const setSlide = (f: (s: Slide) => Slide, key?: string) => commit(d => ({ ...d, slides: d.slides.map((s, k) => k === i ? f(s) : s) }), key)
  const setObjs = (f: (o: Obj[]) => Obj[], key?: string) => setSlide(s => ({ ...s, objects: f(s.objects) }), key)
  const patchId = (id: string, p: Partial<Obj>, key?: string) => { if (preview) return; setObjs(l => l.map(o => o.id === id ? refit(patchObj(o, p), t) : o), key) }
  const patch = (p: Partial<Obj>, key?: string) => obj && patchId(obj.id, p, key)
  const add = (o: Obj) => { setObjs(l => [...l, o]); setSel(o.id); setPane(compact ? (o.type === 'chart' ? 'datos' : o.type === 'text' ? 'editar' : null) : null) }
  const del = () => { if (!obj) return; const o = obj; setSlide(s => ({ ...s, objects: s.objects.filter(x => x.id !== o.id), gone: o.slot ? [...(s.gone ?? []), o.slot] : s.gone })); setSel(null); setPane(null); toast('Objeto borrado', undo) }
  const clone = (o: Obj): Obj => ({ ...o, id: uid(), slot: undefined, x: o.x + 24, y: o.y + 24 })
  const dup = () => obj && add(clone(obj))
  const move = (from: number, to: number) => { if (to < 0 || to >= real.slides.length || from === to) return; commit(d => { const l = [...d.slides]; l.splice(to, 0, ...l.splice(from, 1)); return { ...d, slides: l } }); setI(to); setSel(null) }
  const addSlide = (s: Slide) => { commit(d => ({ ...d, slides: [...d.slides.slice(0, i + 1), s, ...d.slides.slice(i + 1)] })); go(i + 1); setPane(null) }
  const dupSlide = (k = i) => { commit(d => ({ ...d, slides: d.slides.flatMap((s, n) => n === k ? [s, { ...s, id: uid(), objects: s.objects.map(o => ({ ...o, id: uid() })) }] : [s]) })); go(k + 1) }
  const delSlide = (k = i) => { if (real.slides.length < 2) return; commit(d => ({ ...d, slides: d.slides.filter((_, n) => n !== k) })); go(Math.max(0, k <= i ? i - 1 : i)); toast('Lámina borrada', undo) }

  const see = (id: ThemeId) => { setEditing(null); setPreview(id === real.theme ? null : id); setAnim(anim === 'revela' ? 'revela2' : 'revela') }
  const apply = () => { if (!preview) return; const id = preview; commit(d => applyTheme(d, id)); setPreview(null); setPane(null); toast(`Tema ${themeOf(id).name} aplicado`, undo) }
  const drop = () => { setPreview(null); setAnim(anim === 'revela' ? 'revela2' : 'revela') }
  const open = (p: Pane) => { if (p !== 'tema' && preview) setPreview(null); setPane(p) }
  const shut = () => { setPreview(null); setPane(null); setEditing(null) }

  const pick = (id: string | null, tap?: boolean) => {
    if (preview) return
    setSel(id); setEditing(null)
    const o = slide.objects.find(o => o.id === id)
    if (!compact) { if (pane && id) setPane(null); if (id && tap && o?.type === 'chart') setRight(true); return }
    if (tap && o?.type === 'chart') setPane('datos'); else if (o?.id !== sel) setPane(null)
  }
  const edit = (id: string | null) => { if (preview) return; setEditing(id); if (id) { setSel(id); if (compact) setPane('editar') } }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase()
      if (mod && k === 's') { e.preventDefault(); void flush(); return }
      if (present || exp || el.closest('input, textarea, select, dialog, [contenteditable]')) return
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo() }
      else if (mod && k === 'y') { e.preventDefault(); redo() }
      else if (mod && k === 'd') { e.preventDefault(); dup() }
      else if (mod && k === 'c') { if (obj) clip.current = obj }
      else if (mod && k === 'v') { if (clip.current) { e.preventDefault(); add(clone(clip.current)) } }
      else if (k === 'escape') { if (preview) drop(); else if (pane) shut(); else setSel(null) }
      else if (k === 'pagedown') { e.preventDefault(); go(Math.min(i + 1, doc.slides.length - 1)) }
      else if (k === 'pageup') { e.preventDefault(); go(Math.max(i - 1, 0)) }
      else if (k === 'f5') { e.preventDefault(); setPresent(true) }
      else if (obj && !obj.locked && !preview) {
        if (k === 'delete' || k === 'backspace') { e.preventDefault(); del() }
        else if (k === 'enter' && obj.type === 'text' && el.closest('.canvas, body') && !el.closest('button')) { e.preventDefault(); edit(obj.id) }
        else if (k.startsWith('arrow') && !el.closest('.strip, .der')) { e.preventDefault(); const s = e.shiftKey ? 20 : 4; patch({ x: obj.x + (k === 'arrowright' ? s : k === 'arrowleft' ? -s : 0), y: obj.y + (k === 'arrowdown' ? s : k === 'arrowup' ? -s : 0) }, 'tecla' + obj.id) }
      }
    }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  })

  const pos = obj && <PositionPanel o={obj} theme={doc.theme} patch={patch} />, acts = obj && <ObjActions o={obj} dup={dup} del={del} patch={patch} />
  const layers = <LayersPanel slide={slide} sel={sel} onSel={id => { setSel(id); setEditing(null) }} setObjs={setObjs} patchId={patchId} />
  const themes = <ThemePanel doc={doc} base={real.theme} slide={i} onPreview={see} />
  const slideP = <SlidePanel slide={slide} i={i} n={doc.slides.length} theme={doc.theme} patch={(p, key) => setSlide(s => ({ ...s, ...p }), key)} move={by => move(i, i + by)} dup={() => dupSlide()} del={() => delSlide()} />
  const colors = obj?.type === 'text' ? <Swatches label="Color del texto" theme={doc.theme} value={obj.color} set={c => c && patch({ color: c } as Partial<Obj>, 'col' + obj.id)} /> : obj?.type === 'shape' ? <ShapePanel o={obj} theme={doc.theme} patch={patch} /> : null
  const bar = preview && <div className="prueba" role="status"><span>Estás probando <b>{t.name}</b></span><button className="btn" onClick={drop}>Descartar</button><button className="btn pri" onClick={apply}>Aplicar</button></div>

  const body = (p: Pane): ReactNode => {
    const common = { theme: doc.theme, patch: patch as any }
    switch (p) {
      case 'tema': return themes
      case 'capas': return layers
      case 'anadir': return <AddPanel add={add} />
      case 'nueva': return <NewSlide theme={doc.theme} onAdd={addSlide} />
      case 'lamina': return slideP
      case 'orden': return <Organize doc={doc} i={i} go={go} move={move} dup={dupSlide} del={delSlide} />
    }
    if (!obj) return null
    if (p === 'posicion') return <>{pos}{acts}</>
    if (p === 'color') return colors
    if (obj.type === 'text') return p === 'editar' ? <TextEdit o={obj} {...common} /> : p === 'letra' ? <TypePanel o={obj} {...common} /> : null
    if (obj.type === 'chart') return p === 'datos' ? <ChartData o={obj} {...common} /> : p === 'tipo' ? <ChartKindPanel o={obj} {...common} /> : null
    if (obj.type === 'image') return p === 'imagen' ? <ImagePanel o={obj} {...common} /> : null
    if (obj.type === 'table') return p === 'tabla' ? <TablePanel o={obj} {...common} /> : null
    return null
  }
  const strip = <Strip doc={doc} i={i} vertical={!compact} go={go} move={move} onNew={() => { open('nueva'); if (!compact) setRight(true) }} />
  const canvas = <Canvas slide={slide} theme={doc.theme} sel={preview ? null : sel} editing={editing} touch={compact} anim={anim} onSel={pick} onEdit={edit} onPatch={patchId} />
  const saved = <span className={'guardado ' + save} role="status" key={save}>{save === 'guardado' ? <Check size={16} /> : save === 'error' ? <TriangleAlert size={16} /> : <Loader size={16} />}<span>{save === 'guardado' ? 'Guardado' : save === 'error' ? 'Sin guardar' : 'Guardando'}</span>{save === 'error' && <button className="btn" onClick={() => void flush()}>Reintentar</button>}</span>
  const name = <input className="titulo" aria-label="Nombre del proyecto" value={real.name} onChange={e => { const name = e.target.value; commit(d => ({ ...d, name }), 'nombre') }} onBlur={() => { if (!getDoc()?.name.trim()) commit(d => ({ ...d, name: 'Sin título' })) }} />
  const hist = <><button className="ico" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!past.length} onClick={undo}><Undo2 size={20} /></button><button className="ico" aria-label="Rehacer" title="Rehacer (Ctrl+Y)" disabled={!future.length} onClick={redo}><Redo2 size={20} /></button></>
  const extra = <>{present && <Present doc={doc} from={i} onClose={n => { setPresent(false); go(n) }} />}{exp && <Export doc={real} onClose={() => setExp(false)} />}</>

  if (compact) {
    const kind = obj && !preview ? BY_TYPE[obj.type] : null
    const tools: [Pane, string, typeof Type][] = kind ? [...kind, ['posicion', 'Posición', Move], ['capas', 'Capas', Layers]] : [['anadir', 'Añadir', Plus], ['tema', 'Tema', SwatchBook], ['lamina', 'Notas', StickyNote], ['orden', 'Ordenar', LayoutGrid], ['capas', 'Capas', Layers]]
    const content = pane && body(pane)
    return <div className="ed movil">
      <header><button className="ico" aria-label="Volver al inicio" onClick={() => void closeDoc()}><ArrowLeft size={22} /></button><div className="nom">{name}{saved}</div>{hist}<button className="ico" aria-label="Presentar" onClick={() => setPresent(true)}><Play size={20} /></button><button className="ico azul" aria-label="Exportar" onClick={() => setExp(true)}><Download size={20} /></button></header>
      <main>{canvas}</main>
      {content ? <Sheet title={TITLES[pane]} tall={pane === 'orden' || pane === 'nueva'} foot={pane === 'tema' ? bar : null} onClose={shut}>{content}</Sheet> : <>
        {strip}
        <nav className="barra" aria-label={obj ? 'Herramientas del objeto' : 'Herramientas'}>{tools.map(([p, n, I]) => <button key={p} onClick={() => { open(p); if (p === 'editar' && obj) setEditing(obj.id) }}><I size={22} /><span>{n}</span></button>)}{obj && <button onClick={del} disabled={obj.locked}><Trash2 size={22} /><span>Borrar</span></button>}</nav></>}
      {extra}
    </div>
  }

  const special = pane && ['tema', 'capas', 'nueva', 'anadir'].includes(pane) ? pane : null
  return <div className={`ed mesa${left ? '' : ' sin-izq'}${right ? '' : ' sin-der'}`}>
    <header>
      <button className="ico" aria-label="Volver al inicio" title="Volver al inicio" onClick={() => void closeDoc()}><ArrowLeft size={20} /></button>
      <button className="ico" aria-label={left ? 'Plegar láminas' : 'Mostrar láminas'} title={left ? 'Plegar láminas' : 'Mostrar láminas'} aria-pressed={left} onClick={() => setLeft(!left)}><PanelLeft size={20} /></button>
      {name}{saved}<span className="hueco" />{hist}
      <button className="btn" aria-pressed={special === 'anadir'} onClick={() => { setSel(null); open('anadir'); setRight(true) }}><Plus size={18} />Añadir</button>
      <button className="btn" aria-pressed={special === 'tema'} onClick={() => { setSel(null); open('tema'); setRight(true) }}><SwatchBook size={18} />Tema</button>
      <button className="btn" onClick={() => setPresent(true)}><Play size={18} />Presentar</button>
      <button className="btn pri" onClick={() => setExp(true)}><Download size={18} />Exportar</button>
      <button className="ico" aria-label={right ? 'Plegar propiedades' : 'Mostrar propiedades'} title={right ? 'Plegar propiedades' : 'Mostrar propiedades'} aria-pressed={right} onClick={() => setRight(!right)}><PanelRight size={20} /></button>
    </header>
    <aside className="izq" aria-label="Láminas" inert={!left}>{strip}</aside>
    <main>{canvas}{bar}</main>
    <aside className="der" aria-label="Propiedades" inert={!right}><div className="dentro" key={special ?? obj?.id ?? slide.id}>
      {special ? <><div className="cab"><h2>{TITLES[special]}</h2><Close label="Cerrar panel" onClick={shut} /></div>{special === 'tema' && <p className="nota">Pulsa un tema para verlo en tu lámina. No cambia nada hasta que lo apliques.</p>}{body(special)}</> :
        obj ? <>
          {obj.type === 'text' && <><Section title="Tipografía">{body('letra')}</Section><Section title="Color">{colors}</Section><Section title="Contenido">{body('editar')}</Section></>}
          {obj.type === 'chart' && <><Section title="Datos">{body('datos')}</Section><Section title="Tipo de gráfico">{body('tipo')}</Section></>}
          {obj.type === 'image' && <Section title="Imagen">{body('imagen')}</Section>}
          {obj.type === 'table' && <Section title="Tabla">{body('tabla')}</Section>}
          {obj.type === 'shape' && <Section title="Forma">{colors}</Section>}
          <Section title="Posición y tamaño">{pos}{acts}</Section><Section title="Capas">{layers}</Section></> :
          <><Section title={`Lámina ${i + 1} de ${doc.slides.length}`}>{slideP}</Section><Section title="Capas">{layers}</Section></>}
    </div></aside>
    {extra}
  </div>
}

/** Panel inferior. El tirador se arrastra hacia abajo; «Listo» hace lo mismo. */
function Sheet({ title, children, onClose, tall, foot }: { title: string; children: ReactNode; onClose(): void; tall?: boolean; foot?: ReactNode }) {
  const y0 = useRef<number | null>(null), [dy, setDy] = useState(0)
  return <section className={'hoja' + (tall ? ' alta' : '')} aria-label={title} style={dy ? { transform: `translateY(${dy}px)`, transition: 'none' } : undefined}>
    <div className="cab" onPointerDown={e => { if ((e.target as HTMLElement).closest('button')) return; y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={e => { if (y0.current !== null) setDy(Math.max(0, e.clientY - y0.current)) }} onPointerUp={() => { if (y0.current !== null) { y0.current = null; if (dy > 70) onClose(); setDy(0) } }} onPointerCancel={() => { y0.current = null; setDy(0) }}>
      <h2>{title}</h2><button className="btn pri" onClick={onClose}>Listo</button></div>
    <div className="dentro">{children}</div>{foot}
  </section>
}

function Organize({ doc, i, go, move, dup, del }: { doc: Doc; i: number; go(n: number): void; move(a: number, b: number): void; dup(k: number): void; del(k: number): void }) {
  return <ol className="orden">{doc.slides.map((s, k) => <li key={s.id} data-on={k === i || undefined}><button className="mini" aria-label={`Ir a la lámina ${k + 1}`} onClick={() => go(k)}><Thumb slide={s} theme={doc.theme} /></button><div><b>{k + 1}</b>
    <button className="ico" aria-label={`Adelantar la lámina ${k + 1}`} disabled={!k} onClick={() => move(k, k - 1)}><ArrowLeft className="gira" size={20} /></button><button className="ico" aria-label={`Retrasar la lámina ${k + 1}`} disabled={k === doc.slides.length - 1} onClick={() => move(k, k + 1)}><ArrowLeft className="gira2" size={20} /></button>
    <button className="ico" aria-label={`Duplicar la lámina ${k + 1}`} onClick={() => dup(k)}><Plus size={20} /></button><button className="ico" aria-label={`Borrar la lámina ${k + 1}`} disabled={doc.slides.length < 2} onClick={() => del(k)}><Trash2 size={18} /></button></div></li>)}</ol>
}

/** Tira de láminas. Con ratón se arrastra directamente; con el dedo, tras mantener pulsado. */
function Strip({ doc, i, vertical, go, move, onNew }: { doc: Doc; i: number; vertical: boolean; go(n: number): void; move(a: number, b: number): void; onNew(): void }) {
  const ref = useRef<HTMLDivElement>(null), [d, setD] = useState<{ from: number; to: number; by: number } | null>(null), dRef = useRef(d); dRef.current = d
  useEffect(() => { ref.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [i, doc.slides.length])
  useEffect(() => { const e = ref.current!, f = (ev: TouchEvent) => { if (dRef.current) ev.preventDefault() }; e.addEventListener('touchmove', f, { passive: false }); return () => e.removeEventListener('touchmove', f) }, [])
  const start = (e: React.PointerEvent<HTMLButtonElement>, from: number) => {
    if (e.button) return
    const el = e.currentTarget, id = e.pointerId, p0 = vertical ? e.clientY : e.clientX, q0 = [e.clientX, e.clientY], step = (vertical ? el.offsetHeight : el.offsetWidth) + 12, touch = e.pointerType === 'touch'
    let on = false
    const begin = () => { on = true; try { el.setPointerCapture(id) } catch { /* el dedo ya se levantó */ } navigator.vibrate?.(12); setD({ from, to: from, by: 0 }) }
    const timer = touch ? setTimeout(begin, 320) : 0
    const mv = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return
      const by = (vertical ? ev.clientY : ev.clientX) - p0
      if (!on) { const far = Math.hypot(ev.clientX - q0[0], ev.clientY - q0[1]) > 6; if (far && touch) return end(); if (!far) return; begin() }
      setD({ from, by, to: Math.min(doc.slides.length - 1, Math.max(0, from + Math.round(by / step))) })
    }
    const end = () => { clearTimeout(timer); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', end); setD(null) }
    const up = (ev: PointerEvent) => { if (ev.pointerId !== id) return; const c = dRef.current; end(); if (on && c) { move(c.from, c.to); el.addEventListener('click', x => x.stopPropagation(), { once: true, capture: true }) } }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', end)
  }
  return <div className={'strip' + (vertical ? ' vert' : '')} ref={ref}>
    {doc.slides.map((s, k) => {
      const shift = !d ? 0 : k === d.from ? d.by : k > d.from && k <= d.to ? -1 : k < d.from && k >= d.to ? 1 : 0, v = !shift ? undefined : k === d!.from ? `${shift}px` : `calc(${shift * 100}% + ${shift * 12}px)`
      return <button key={s.id} className={'mini' + (d?.from === k ? ' alzado' : '')} style={v ? { transform: vertical ? `translateY(${v})` : `translateX(${v})` } : undefined} aria-label={`Lámina ${k + 1}`} aria-current={k === i || undefined} title={vertical ? 'Arrastra para ordenar, o usa Alt y las flechas' : undefined}
        onPointerDown={e => start(e, k)} onContextMenu={e => e.preventDefault()} onClick={() => go(k)} onKeyDown={e => { const by = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (!by) return; e.preventDefault(); const n = k + by; if (n < 0 || n >= doc.slides.length) return; e.altKey ? move(k, n) : go(n); requestAnimationFrame(() => (ref.current?.querySelectorAll<HTMLElement>('.mini')[n])?.focus()) }}>
        <Thumb slide={s} theme={doc.theme} /><span>{k + 1}</span></button>
    })}
    <button className="mini mas" onClick={onNew} aria-label="Nueva lámina"><Plus size={24} />{vertical && <span>Nueva lámina</span>}</button>
  </div>
}
