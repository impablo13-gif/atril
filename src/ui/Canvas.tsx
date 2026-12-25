import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import { H, W, col, themeOf } from '../model.ts'
import type { Obj, Slide, TextObj, ThemeId } from '../model.ts'
import { ObjView, boxStyle, textStyle } from './SlideView.tsx'

const NAMES = { text: 'Texto', image: 'Imagen', shape: 'Forma', chart: 'Gráfico', table: 'Tabla' }
export const objName = (o: Obj) => o.type === 'text' ? (o.text.trim().slice(0, 40) || 'Texto vacío') : o.type === 'image' ? o.alt || (o.src ? 'Imagen' : 'Hueco de imagen') : o.type === 'chart' ? 'Gráfico' : o.type === 'table' ? 'Tabla' : o.slot?.[0] === '_' ? 'Adorno del tema' : ({ rect: 'Rectángulo', ellipse: 'Elipse', line: 'Línea', arrow: 'Flecha' })[o.shape]

interface Props { slide: Slide; theme: ThemeId; sel: string | null; editing: string | null; touch: boolean; anim: string
  onSel(id: string | null, tap?: boolean): void; onEdit(id: string | null): void; onPatch(id: string, p: Partial<Obj>): void }
type Drag = { id: string; mode: string; px: number; py: number; o: Obj; moved: boolean }

export function Canvas({ slide, theme, sel, editing, touch, anim, onSel, onEdit, onPatch }: Props) {
  const box = useRef<HTMLDivElement>(null), t = themeOf(theme)
  const [size, setSize] = useState({ w: 0, h: 0 }), [view, setView] = useState({ z: 1, x: 0, y: 0 })
  const [live, setLive] = useState<{ id: string; p: Partial<Obj> } | null>(null), [guides, setGuides] = useState<{ x?: number; y?: number }>({})
  const pts = useRef(new Map<number, { x: number; y: number }>()), drag = useRef<Drag | null>(null), pinch = useRef<{ d: number; cx: number; cy: number; v: typeof view } | null>(null), pan = useRef<{ x: number; y: number; v: typeof view; moved: boolean } | null>(null)
  const liveRef = useRef(live); liveRef.current = live
  useLayoutEffect(() => { const e = box.current!, m = () => setSize({ w: e.clientWidth, h: e.clientHeight }); m(); const r = new ResizeObserver(m); r.observe(e); return () => r.disconnect() }, [])
  const pad = touch ? 10 : 36, base = Math.max(0.05, Math.min((size.w - pad * 2) / W, (size.h - pad * 2) / H)), k = base * view.z
  const clampView = (v: typeof view) => { const z = Math.min(6, Math.max(1, v.z)), mx = Math.max(0, (W * base * z - size.w) / 2 + pad), my = Math.max(0, (H * base * z - size.h) / 2 + pad); return z <= 1.01 ? { z: 1, x: 0, y: 0 } : { z, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) } }
  const zoomAt = (f: number, cx = 0, cy = 0) => setView(v => { const z = Math.min(6, Math.max(1, v.z * f)), r = z / v.z; return clampView({ z, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }) })
  useEffect(() => setView({ z: 1, x: 0, y: 0 }), [slide.id])

  const rel = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 } }
  // La rueda necesita un oyente no pasivo para no mover la página
  useEffect(() => {
    const e = box.current!, f = (ev: WheelEvent) => { ev.preventDefault(); if (ev.ctrlKey || ev.metaKey) { const p = rel(ev); zoomAt(Math.exp(-ev.deltaY / 240), p.x, p.y) } else setView(v => clampView({ ...v, x: v.x - ev.deltaX, y: v.y - ev.deltaY })) }
    e.addEventListener('wheel', f, { passive: false }); return () => e.removeEventListener('wheel', f)
  })

  const cancel = () => { drag.current = null; setLive(null); setGuides({}) }
  const down = (e: React.PointerEvent) => {
    const el = e.target as HTMLElement
    if (el.closest('.zoom') || el.isContentEditable) return
    if (e.button) return
    box.current!.setPointerCapture(e.pointerId)
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pts.current.size === 2) {
      cancel(); pan.current = null
      const [a, b] = [...pts.current.values()], c = rel({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: c.x, cy: c.y, v: view }; return
    }
    if (editing) onEdit(null)
    const handle = el.closest<HTMLElement>('[data-h]')?.dataset.h, id = handle ? sel : el.closest<HTMLElement>('[data-id]')?.dataset.id ?? null
    const o = slide.objects.find(o => o.id === id)
    if (o && !o.locked && (handle || !touch || o.id === sel)) { if (o.id !== sel) onSel(o.id); drag.current = { id: o.id, mode: handle ?? 'move', px: e.clientX, py: e.clientY, o, moved: false } }
    else pan.current = { x: e.clientX, y: e.clientY, v: view, moved: false }
  }
  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()], c = rel({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }), p = pinch.current, z = Math.min(6, Math.max(1, p.v.z * Math.hypot(a.x - b.x, a.y - b.y) / p.d)), r = z / p.v.z
      setView(clampView({ z, x: c.x - (p.cx - p.v.x) * r, y: c.y - (p.cy - p.v.y) * r })); return
    }
    if (pan.current) { const p = pan.current, dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.hypot(dx, dy) > 5) p.moved = true; if (p.moved && view.z > 1) setView(clampView({ ...p.v, x: p.v.x + dx, y: p.v.y + dy })); return }
    const d = drag.current
    if (!d) return
    let dx = (e.clientX - d.px) / k, dy = (e.clientY - d.py) / k
    if (!d.moved && Math.hypot(e.clientX - d.px, e.clientY - d.py) < (touch ? 6 : 3)) return
    d.moved = true
    const o = d.o, snap = 7 / k
    if (d.mode === 'move') {
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0 }
      let x = o.x + dx, y = o.y + dy
      const g: typeof guides = {}, others = slide.objects.filter(q => q.id !== o.id && !q.hidden && q.slot?.[0] !== '_')
      const xs = [W / 2, 80, W - 80, ...others.flatMap(q => [q.x, q.x + q.w / 2, q.x + q.w])], ys = [H / 2, 64, H - 64, ...others.flatMap(q => [q.y, q.y + q.h / 2, q.y + q.h])]
      const near = (v: number, l: number, list: number[]) => { let best: { at: number; by: number } | null = null; for (const s of [0, l / 2, l]) for (const q of list) { const by = q - v - s; if (Math.abs(by) < snap && (!best || Math.abs(by) < Math.abs(best.by))) best = { at: q, by } } return best }
      if (!e.altKey) { const a = near(x, o.w, xs), b = near(y, o.h, ys); if (a) { x += a.by; g.x = a.at } if (b) { y += b.by; g.y = b.at } }
      setGuides(g); setLive({ id: d.id, p: { x: Math.round(x), y: Math.round(y) } }); return
    }
    // Redimensionar en los ejes del objeto, con el lado opuesto fijo aunque esté girado
    const a = ((o.rot ?? 0) * Math.PI) / 180, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a)
    const sx = d.mode.includes('e') ? 1 : d.mode.includes('w') ? -1 : 0, sy = d.mode.includes('s') ? 1 : d.mode.includes('n') ? -1 : 0
    let w = Math.max(24, o.w + lx * sx), h = Math.max(o.type === 'shape' ? 4 : 24, o.h + ly * sy)
    if (sx && sy && (e.shiftKey || (o.type === 'image' && !e.altKey))) { const q = Math.max(w / o.w, h / o.h); w = o.w * q; h = o.h * q }
    const cx = ((w - o.w) / 2) * sx, cy = ((h - o.h) / 2) * sy, mx = o.x + o.w / 2 + cx * Math.cos(a) - cy * Math.sin(a), my = o.y + o.h / 2 + cx * Math.sin(a) + cy * Math.cos(a)
    setLive({ id: d.id, p: { x: Math.round(mx - w / 2), y: Math.round(my - h / 2), w: Math.round(w), h: Math.round(h) } })
  }
  const up = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return
    if (pinch.current) { if (!pts.current.size) pinch.current = null; return }
    const d = drag.current, l = liveRef.current, p = pan.current
    pan.current = null
    if (e.type === 'pointercancel') return cancel()
    if (d) { if (d.moved && l) onPatch(l.id, l.p); else if (d.mode === 'move') { if (touch && d.o.type === 'text') onEdit(d.id); else onSel(d.id, true) } }
    else if (p && !p.moved) { const el = document.elementsFromPoint(e.clientX, e.clientY).find(q => q instanceof HTMLElement && q.dataset.id) as HTMLElement | undefined, o = slide.objects.find(q => q.id === el?.dataset.id && !q.locked); onSel(o?.id ?? null, true) }
    cancel()
  }
  const cur = slide.objects.map(o => live?.id === o.id ? { ...o, ...live.p } as Obj : o), so = cur.find(o => o.id === sel && !o.hidden)

  return <div className={'canvas' + (live ? ' moviendo' : '')} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
    onDoubleClick={e => { const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id ?? sel, o = slide.objects.find(o => o.id === id); if (o?.type === 'text' && !o.locked) onEdit(o.id) }}>
    <div className="paper" style={{ width: W, height: H, background: col(t, slide.bg), transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${k})`, ['--q' as string]: 1 / k }}>
      <div className={'slide ' + anim} key={anim + slide.id} style={{ background: col(t, slide.bg) }}>
        {cur.map(o => !o.hidden && <div key={o.id} data-id={o.locked ? undefined : o.id} className={'obj' + (live?.id === o.id ? ' alzado' : '')} style={{ ...boxStyle(o), pointerEvents: o.locked ? 'none' : undefined }} role={o.locked ? undefined : 'button'} aria-label={`${NAMES[o.type]}: ${objName(o)}`} aria-pressed={o.id === sel} tabIndex={o.locked ? -1 : 0} onFocus={() => { if (!drag.current && !pan.current && o.id !== sel && !o.locked) onSel(o.id) }}>
          {editing === o.id && o.type === 'text' && !touch ? <Inline o={o} t={t} done={s => { if (s !== o.text) onPatch(o.id, { text: s }); onEdit(null) }} /> : <ObjView o={o} t={t} bg={slide.bg} />}
        </div>)}
      </div>
      {guides.x !== undefined && <i className="guia v" style={{ left: guides.x }} />}{guides.y !== undefined && <i className="guia h" style={{ top: guides.y }} />}
      {so && editing !== so.id && <div className={'marco' + (so.locked ? ' fijo' : '')} style={{ ...boxStyle(so), opacity: 1 }}>{!so.locked && (so.type === 'shape' && so.h < 30 ? ['w', 'e'] : ['nw', 'ne', 'sw', 'se', 'w', 'e', 'n', 's']).map(h => <b key={h} data-h={h} className={h} />)}</div>}
    </div>
    <div className="zoom" role="group" aria-label="Zoom">
      <button onClick={() => zoomAt(1 / 1.4)} disabled={view.z <= 1} aria-label="Alejar"><Minus size={18} /></button>
      <button className="pct" onClick={() => setView({ z: 1, x: 0, y: 0 })} aria-label={`Zoom ${Math.round(view.z * 100)} %. Ajustar a la pantalla`}>{view.z > 1 ? `${Math.round(view.z * 100)} %` : <Maximize size={16} />}</button>
      <button onClick={() => zoomAt(1.4)} disabled={view.z >= 6} aria-label="Acercar"><Plus size={18} /></button>
    </div>
  </div>
}

function Inline({ o, t, done }: { o: TextObj; t: ReturnType<typeof themeOf>; done(s: string): void }) {
  const ref = useRef<HTMLDivElement>(null), end = useRef(false)
  useEffect(() => { const e = ref.current!; e.textContent = o.text; e.focus(); getSelection()?.selectAllChildren(e) }, [])
  const finish = (s: string) => { if (!end.current) { end.current = true; done(s) } }
  return <div className="o-text" style={textStyle(o, t)}><div ref={ref} className="escribir" contentEditable="plaintext-only" suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Editar texto"
    onBlur={e => finish(e.currentTarget.innerText.replace(/\n$/, ''))} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); finish(e.currentTarget.innerText.replace(/\n$/, '')) } }} /></div>
}
