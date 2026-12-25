import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, StickyNote, X } from 'lucide-react'
import { H, W } from '../model.ts'
import type { Doc } from '../model.ts'
import { SlideView } from './SlideView.tsx'

export function Present({ doc, from, onClose }: { doc: Doc; from: number; onClose(i: number): void }) {
  const [i, setI] = useState(from), [notes, setNotes] = useState(false), [k, setK] = useState(0), box = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null), x0 = useRef<number | null>(null)
  const n = doc.slides.length, go = (by: number) => setI(v => Math.min(n - 1, Math.max(0, v + by))), now = useRef(i); now.current = i
  const close = useRef(onClose); close.current = onClose
  useEffect(() => { const e = box.current!, r = new ResizeObserver(() => setK(Math.min(e.clientWidth / W, e.clientHeight / H))); r.observe(e); return () => r.disconnect() }, [])
  useEffect(() => {
    const e = root.current!; let was = false
    e.focus(); e.requestFullscreen?.().then(() => { was = true }, () => {}) // iPhone no lo permite: la capa ya ocupa la ventana
    const f = () => { if (!document.fullscreenElement && was) close.current(now.current) }
    document.addEventListener('fullscreenchange', f)
    return () => { document.removeEventListener('fullscreenchange', f); if (document.fullscreenElement) void document.exitFullscreen() }
  }, [])
  const key = (e: React.KeyboardEvent) => {
    const inBtn = (e.target as HTMLElement).closest('button')
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (!inBtn && (e.key === ' ' || e.key === 'Enter'))) { e.preventDefault(); go(1) }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1) }
    else if (e.key === 'Home') setI(0); else if (e.key === 'End') setI(n - 1); else if (e.key.toLowerCase() === 'n') setNotes(!notes); else if (e.key === 'Escape') onClose(i)
  }
  return <div className="presenta" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Presentación" onKeyDown={key}>
    <div className="escena" ref={box} onPointerDown={e => { x0.current = e.clientX }} onPointerUp={e => { if (x0.current === null) return; const d = e.clientX - x0.current; x0.current = null; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); else go(e.clientX < innerWidth * 0.3 ? -1 : 1) }}>
      <div key={i} className="pasa" style={{ width: W * k, height: H * k }}><div style={{ transform: `scale(${k})`, transformOrigin: '0 0', width: W, height: H }}><SlideView slide={doc.slides[i]} theme={doc.theme} /></div></div></div>
    {notes && <div className="notas">{doc.slides[i].notes || 'Esta lámina no tiene notas.'}</div>}
    <div className="mandos"><button aria-label="Lámina anterior" onClick={() => go(-1)} disabled={!i}><ChevronLeft /></button><span aria-live="polite">{i + 1} de {n}</span><button aria-label="Lámina siguiente" onClick={() => go(1)} disabled={i === n - 1}><ChevronRight /></button><button aria-label="Notas" aria-pressed={notes} onClick={() => setNotes(!notes)}><StickyNote size={20} /></button><button aria-label="Salir de la presentación" onClick={() => onClose(i)}><X /></button></div>
  </div>
}
