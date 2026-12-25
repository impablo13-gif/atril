import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileDown, Presentation, Printer } from 'lucide-react'
import type { Doc } from '../model.ts'
import { Close } from './Panels.tsx'
import { SlideView } from './SlideView.tsx'
import { flush, toast } from '../store.ts'
import { buildPptx, pptxNotices } from '../pptx.ts'

const file = (d: Doc) => d.name.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'Presentación'
export function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }

export function Export({ doc, onClose }: { doc: Doc; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [print, setPrint] = useState(false), notices = pptxNotices(doc)
  useEffect(() => { ref.current!.showModal(); void flush() }, [])
  const pptx = async () => {
    setBusy(true); setError('')
    try { download(await buildPptx(doc).write({ outputType: 'blob' }) as Blob, file(doc) + '.pptx'); toast('PowerPoint descargado'); ref.current?.close() }
    catch (e) { console.error(e); setError('No se ha podido crear el PowerPoint. Tu proyecto sigue guardado: vuelve a intentarlo.') }
    finally { setBusy(false) }
  }
  useEffect(() => {
    if (!print) return
    const old = document.title, off = () => { document.title = old; setPrint(false) }
    document.title = file(doc); window.addEventListener('afterprint', off, { once: true })
    const t = setTimeout(() => window.print(), 300)
    return () => { clearTimeout(t); window.removeEventListener('afterprint', off); document.title = old }
  }, [print])
  return <><dialog ref={ref} className="exporta" aria-label="Exportar" onClose={onClose} onClick={e => { if (e.target === ref.current) ref.current!.close() }}><div>
    <div className="cab"><h2>Exportar</h2><Close label="Cerrar" onClick={() => ref.current!.close()} /></div>
    <button className="salida pri" onClick={pptx} disabled={busy}><Presentation size={26} /><span><b>{busy ? 'Creando el archivo…' : 'PowerPoint'}</b>Textos, tablas y gráficos editables, con notas</span></button>
    {error && <p className="aviso" role="alert">{error}</p>}
    {notices.length > 0 && <details open><summary>Qué cambia en PowerPoint</summary><ul>{notices.map(n => <li key={n}>{n}</li>)}</ul></details>}
    <button className="salida" onClick={() => setPrint(true)}><Printer size={24} /><span><b>PDF</b>Se abre el diálogo de impresión: elige «Guardar como PDF»</span></button>
    <button className="salida" onClick={() => { download(new Blob([JSON.stringify(doc)], { type: 'application/json' }), file(doc) + '.bastidor.json'); toast('Copia descargada') }}><FileDown size={24} /><span><b>Copia del proyecto</b>Para seguir editando en otro dispositivo</span></button>
  </div></dialog>{print && createPortal(<div className="imprime">{doc.slides.map(s => <div key={s.id}><SlideView slide={s} theme={doc.theme} /></div>)}</div>, document.body)}</>
}
