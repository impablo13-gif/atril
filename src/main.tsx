import { createRoot } from 'react-dom/client'
import '@fontsource/young-serif/latin.css'
import '@fontsource/young-serif/latin-ext.css'
import '@fontsource-variable/instrument-sans'
import '@fontsource/carlito/400.css'
import '@fontsource/carlito/700.css'
import '@fontsource/carlito/400-italic.css'
import '@fontsource/carlito/700-italic.css'
import '@fontsource/anton/400.css'
import '@fontsource/arimo/400.css'
import '@fontsource/arimo/700.css'
import '@fontsource/arimo/400-italic.css'
import '@fontsource/arimo/700-italic.css'
import '@fontsource-variable/jost'
import '@fontsource-variable/jost/wght-italic.css'
import '@fontsource-variable/gelasio'
import '@fontsource-variable/gelasio/wght-italic.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/courier-prime/700.css'
import '@fontsource/courier-prime/400-italic.css'
import '@fontsource/courier-prime/700-italic.css'
import '@fontsource-variable/libre-bodoni'
import '@fontsource-variable/libre-bodoni/wght-italic.css'
import './styles.css'
import { FONTS } from './model.ts'
import { App } from './ui/App.tsx'

const root = document.getElementById('root')!
// Las composiciones miden el texto: hacen falta las fuentes antes de pintar
const fonts = Object.values(FONTS).flatMap(f => ['', 'bold ', 'italic ', 'italic bold '].map(s => document.fonts.load(`${s}40px ${f.css}`, 'aáñ€')))
Promise.race([Promise.allSettled(fonts), new Promise(r => setTimeout(r, 5000))]).then(() => createRoot(root).render(<App />))

// Alto útil real, también con el teclado del móvil abierto
const vv = window.visualViewport
const fit = () => document.documentElement.style.setProperty('--alto', `${vv?.height ?? innerHeight}px`)
vv?.addEventListener('resize', fit); window.addEventListener('resize', fit); fit()
