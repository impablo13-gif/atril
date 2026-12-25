import { useSyncExternalStore } from 'react'
import { uid } from './model.ts'
import type { Doc } from './model.ts'

const db = new Promise<IDBDatabase>((ok, ko) => {
  // Nombre interno anterior: cambiarlo ocultaría los proyectos ya guardados
  const q = indexedDB.open('bastidor', 1)
  q.onupgradeneeded = () => q.result.createObjectStore('docs', { keyPath: 'id' })
  q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error)
})
db.catch(() => {}) // cada operación vuelve a mostrar el error
async function tx<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db
  return new Promise((ok, ko) => { const t = d.transaction('docs', mode), q = f(t.objectStore('docs')); t.oncomplete = () => ok(q.result); t.onabort = t.onerror = () => ko(t.error) })
}
export const listDocs = () => tx<Doc[]>('readonly', s => s.getAll()).then(l => l.sort((a, b) => b.updated - a.updated))
export const removeDoc = (id: string) => tx('readwrite', s => s.delete(id))
export const putDoc = (d: Doc) => tx('readwrite', s => s.put(d))

type Save = 'guardado' | 'guardando' | 'error'
interface State { doc: Doc | null; past: Doc[]; future: Doc[]; save: Save; toast: { id: number; text: string; undo?: () => void } | null }
let S: State = { doc: null, past: [], future: [], save: 'guardado', toast: null }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { S = { ...S, ...p }; subs.forEach(f => f()) }
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => S)
export const getDoc = () => S.doc

export function toast(text: string, undo?: () => void) { const id = Date.now(); set({ toast: { id, text, undo } }); setTimeout(() => S.toast?.id === id && set({ toast: null }), undo ? 7000 : 3200) }
export const closeToast = () => set({ toast: null })

let timer = 0, dirty = false, lastKey = '', lastAt = 0, chain: Promise<unknown> = Promise.resolve()
export function flush() {
  clearTimeout(timer)
  return (chain = chain.then(save))
}
async function save() {
  if (!dirty || !S.doc) return
  dirty = false
  const sent = S.doc
  try {
    const old = await tx<Doc | undefined>('readonly', s => s.get(sent.id))
    // Otra pestaña guardó antes: se conserva todo como copia aparte en vez de pisarla
    const clash = !!old && old.rev > sent.rev
    const next = { ...sent, rev: clash ? 1 : sent.rev + 1, updated: Date.now(), ...(clash && { id: uid(), name: `${sent.name} (copia)` }) }
    await putDoc(next)
    if (S.doc) set({ doc: { ...S.doc, id: next.id, rev: next.rev, updated: next.updated, ...(clash && { name: next.name }) }, save: dirty ? 'guardando' : 'guardado' })
    if (clash) toast('Este proyecto cambió en otra pestaña. Tus cambios se han guardado como copia.')
  } catch { dirty = true; set({ save: 'error' }) }
}
const touch = () => { dirty = true; clearTimeout(timer); timer = +setTimeout(flush, 600) }

export function openDoc(doc: Doc, isNew = false) { set({ doc, past: [], future: [], save: isNew ? 'guardando' : 'guardado' }); lastKey = ''; if (isNew) touch() }
export async function closeDoc() { await flush(); if (S.save !== 'error') set({ doc: null, past: [], future: [] }); else toast('No se ha podido guardar. Descarga una copia desde Exportar antes de salir.') }
/** `key` agrupa cambios seguidos del mismo control en un solo paso de deshacer. */
export function commit(f: (d: Doc) => Doc, key = '') {
  if (!S.doc) return
  const next = f(S.doc)
  if (next === S.doc) return
  const join = key && key === lastKey && Date.now() - lastAt < 1200
  lastKey = key; lastAt = Date.now()
  set({ doc: next, past: join ? S.past : [...S.past.slice(-99), S.doc], future: [], save: 'guardando' }); touch()
}
function travel(from: 'past' | 'future', to: 'past' | 'future') {
  const list = S[from], d = S.doc
  if (!list.length || !d) return
  const { id, rev, updated } = d
  lastKey = ''
  set({ doc: { ...list[list.length - 1], id, rev, updated }, [from]: list.slice(0, -1), [to]: [...S[to], d], save: 'guardando' } as Partial<State>); touch()
}
export const undo = () => travel('past', 'future')
export const redo = () => travel('future', 'past')
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.hidden && flush())
  window.addEventListener('beforeunload', e => { if (dirty) { flush(); e.preventDefault() } })
}
