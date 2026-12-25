import { closeToast, useStore } from '../store.ts'
import { Editor } from './Editor.tsx'
import { Home } from './Home.tsx'

export function App() {
  const { doc, toast } = useStore()
  return <>{doc ? <Editor doc={doc} /> : <Home />}
    <div className="avisos" role="status" aria-live="polite">{toast && <div key={toast.id}>{toast.text}{toast.undo && <button onClick={() => { toast.undo!(); closeToast() }}>Deshacer</button>}</div>}</div></>
}
