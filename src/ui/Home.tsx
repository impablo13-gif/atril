import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, FileUp, FolderOpen, Trash2 } from 'lucide-react'
import { THEMES, readDoc, themeOf, uid } from '../model.ts'
import type { Doc, ThemeId } from '../model.ts'
import { compose } from '../layouts.ts'
import { docxToScript, draftFromBrief, draftFromScript, readBrief } from '../draft.ts'
import { listDocs, openDoc, putDoc, removeDoc, toast } from '../store.ts'
import { Thumb } from './SlideView.tsx'

export function Home() {
  const [way, setWay] = useState<'encargo' | 'guion'>('encargo'), [text, setText] = useState(''), [script, setScript] = useState(''), [from, setFrom] = useState('')
  const [aud, setAud] = useState(''), [min, setMin] = useState(''), [num, setNum] = useState(''), [theme, setTheme] = useState<ThemeId>('cobalto'), [error, setError] = useState(''), [over, setOver] = useState(false)
  const [docs, setDocs] = useState<Doc[] | null>(null), up = useRef<HTMLInputElement>(null), back = useRef<HTMLInputElement>(null), field = useRef<HTMLTextAreaElement>(null)
  const load = () => listDocs().then(setDocs, () => { setDocs([]); setError('Este navegador no permite guardar proyectos. Puedes trabajar, pero descarga una copia antes de cerrar.') })
  useEffect(() => { void load() }, [])

  const brief = { text, audience: aud, minutes: +min || undefined, count: +num || undefined }
  // La portada se compone en vivo con lo que la persona escribe
  const live = useDeferredValue(JSON.stringify(way === 'encargo' ? [text, aud, min] : [script]))
  const cover = useMemo(() => {
    const [a, b, c] = JSON.parse(live) as string[]
    if (!a?.trim()) return { title: 'Tu próxima presentación', sub: 'Escribe el encargo y mírala tomar forma' }
    if (way === 'guion') { const l = a.split('\n').map(s => s.trim()).filter(Boolean); return { title: l[0].replace(/^#+\s*/, '').slice(0, 90), sub: l[1] && !/^(#|-|\|)/.test(l[1]) ? l[1].slice(0, 120) : '' } }
    const r = readBrief({ text: a, audience: b, minutes: +c || undefined })
    return { title: r.title, sub: [r.audience && r.audience[0].toUpperCase() + r.audience.slice(1), r.minutes && `${r.minutes} minutos`].filter(Boolean).join(', ') }
  }, [live, way])
  const covers = useMemo(() => Object.fromEntries(THEMES.map(t => [t.id, compose('portada', cover, themeOf(t.id))])), [cover])

  const create = () => {
    setError('')
    if (!(way === 'encargo' ? text : script).trim()) { setError(way === 'encargo' ? 'Escribe primero de qué va la presentación.' : 'Sube un guion o pégalo en el cuadro.'); field.current?.focus(); return }
    try { openDoc(way === 'encargo' ? draftFromBrief(brief, theme) : draftFromScript(script, theme), true) } catch (e) { setError((e as Error).message) }
  }
  const read = async (f?: File | null) => {
    if (!f) return
    setError(''); setWay('guion')
    try {
      if (f.size > 20e6) throw new Error('El archivo supera los 20 MB. Quita las imágenes del guion y vuelve a subirlo.')
      const s = /\.docx$/i.test(f.name) ? await docxToScript(await f.arrayBuffer()) : /\.(md|markdown|txt)$/i.test(f.name) || f.type.startsWith('text/') ? await f.text() : null
      if (s === null) throw new Error('Ese formato no se puede leer. Sube un Word (.docx), un Markdown o un texto.')
      if (!s.trim()) throw new Error('El archivo no contiene texto.')
      setScript(s); setFrom(f.name)
    } catch (e) { setError(/^(El archivo|Ese formato)/.test((e as Error).message) ? (e as Error).message : 'No se ha podido leer el archivo. Comprueba que no esté dañado.') }
  }
  const restore = async (f?: File | null) => { if (f) try { openDoc(readDoc(await f.text()), true) } catch (e) { setError((e as Error).message) } }
  const kill = async (d: Doc) => { await removeDoc(d.id); await load(); toast(`«${d.name}» borrada`, () => { void putDoc(d).then(load) }) }

  return <div className="inicio" onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={e => { if (!e.relatedTarget) setOver(false) }} onDrop={e => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]) }}>
    <header><span className="marca"><img src="./icono.svg" alt="" width={30} height={30} />Bastidor</span><button className="btn" onClick={() => back.current!.click()}><FolderOpen size={18} />Abrir una copia</button><input ref={back} hidden type="file" accept=".json,application/json" onChange={e => { void restore(e.target.files?.[0]); e.target.value = '' }} /></header>
    <main>
      <section className="nueva">
        <div className="pide">
          <h1>Nueva presentación</h1>
          <div className="vias" role="tablist" aria-label="Cómo empezar">{([['encargo', 'Describir el encargo'], ['guion', 'Subir un guion']] as const).map(([w, n]) => <button key={w} role="tab" id={'t-' + w} aria-controls="via" aria-selected={way === w} tabIndex={way === w ? 0 : -1} onKeyDown={e => { if (/Arrow(Left|Right)/.test(e.key)) { const o = w === 'encargo' ? 'guion' : 'encargo'; setWay(o); document.getElementById('t-' + o)?.focus() } }} onClick={() => { setWay(w); setError('') }}>{n}</button>)}</div>
          <div id="via" role="tabpanel" aria-labelledby={'t-' + way}>
            {way === 'encargo' ? <>
              <textarea ref={field} className="encargo" aria-label="Encargo" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder="Ponencia sobre la presión tras pérdida para entrenadores de base, de 40 minutos. Incluye conceptos, errores frecuentes y tareas." />
              <div className="datos"><label>Público<input className="campo" value={aud} onChange={e => setAud(e.target.value)} placeholder={text && readBrief({ text }).audience || 'Opcional'} /></label><label>Minutos<input className="campo" inputMode="numeric" value={min} onChange={e => setMin(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder={text && String(readBrief({ text }).minutes || '') || 'Opcional'} /></label><label>Láminas<input className="campo" inputMode="numeric" value={num} onChange={e => setNum(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder={String(readBrief({ ...brief, count: undefined }).count)} /></label></div>
              <p className="nota">El borrador monta la estructura y las composiciones en tu dispositivo, sin IA. Los textos guía y los datos de ejemplo los sustituyes tú.</p>
            </> : <>
              <button className={'subir' + (over ? ' encima' : '')} onClick={() => up.current!.click()}><FileUp size={26} /><span><b>{from || 'Elegir un archivo'}</b>{from ? 'Pulsa para cambiarlo' : 'Word, Markdown o texto. También puedes soltarlo aquí.'}</span></button>
              <input ref={up} hidden type="file" accept=".docx,.md,.markdown,.txt,text/plain,text/markdown" onChange={e => { void read(e.target.files?.[0]); e.target.value = '' }} />
              <textarea ref={field} className="encargo guion" aria-label="Guion" rows={6} value={script} onChange={e => setScript(e.target.value)} placeholder={'O pégalo aquí\n\n# Título\n## Primera lámina\n- Una idea por línea\nNotas: lo que dirás en voz alta'} />
              <p className="nota">Tu texto se conserva tal cual. Las tablas con números se convierten en gráficos y lo que siga a «Notas:» va a las notas.</p>
            </>}
          </div>
          {error && <p className="aviso" role="alert">{error}</p>}
          <div className="acciones"><button className="btn pri grande" onClick={create}>Crear borrador</button><button className="btn grande" onClick={() => openDoc({ v: 1, id: uid(), name: 'Sin título', theme, updated: Date.now(), rev: 0, slides: [compose('portada', { title: 'Escribe tu título', sub: 'Y aquí el subtítulo' }, themeOf(theme))] }, true)}>Empezar en blanco</button></div>
        </div>
        <div className="campo-azul">
          <Live slide={covers[theme]} theme={theme} />
          <div className="elige" role="radiogroup" aria-label="Tema">{THEMES.map(t => <button key={t.id} role="radio" aria-checked={theme === t.id} onClick={() => setTheme(t.id)}><Thumb slide={covers[t.id]} theme={t.id} /><b>{t.name}</b><small>{t.hint}</small></button>)}</div>
        </div>
      </section>
      <section className="recientes"><h2>Proyectos recientes</h2>
        {docs?.length === 0 && <p>Aquí aparecerán tus presentaciones. Se guardan solo en este navegador.</p>}
        <ul>{docs?.map(d => <li key={d.id}><button className="abre" onClick={() => openDoc(d)} aria-label={`Abrir ${d.name}`}><Thumb slide={d.slides[0]} theme={d.theme} /></button><div><span><b>{d.name}</b><small>{d.slides.length === 1 ? '1 lámina' : `${d.slides.length} láminas`}, {new Date(d.updated).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</small></span>
          <button className="ico" aria-label={`Duplicar ${d.name}`} title="Duplicar" onClick={() => void putDoc({ ...d, id: uid(), rev: 0, name: `${d.name} (copia)`, updated: Date.now() }).then(load)}><Copy size={18} /></button><button className="ico" aria-label={`Borrar ${d.name}`} title="Borrar" onClick={() => void kill(d)}><Trash2 size={18} /></button></div></li>)}</ul></section>
    </main>
  </div>
}
function Live({ slide, theme }: { slide: Doc['slides'][0]; theme: ThemeId }) { return <div className="viva" key={theme}><Thumb slide={slide} theme={theme} /></div> }
