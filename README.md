# Bastidor

Estudio de presentaciones que funciona en el navegador, en ordenador y en móvil. Describe un encargo o sube un guion, edita cada objeto y exporta a PowerPoint editable, PDF o copia del proyecto.

No tiene servidor, cuentas ni IA: el borrador se monta con reglas locales y todo se guarda en el navegador (IndexedDB). Borrar los datos del sitio borra los proyectos, así que descarga una copia de lo importante. Cada navegador tiene los suyos: para pasar un proyecto de un dispositivo a otro, usa «Copia del proyecto» y «Abrir una copia».

## Usar y desarrollar

    npm install
    npm run dev      # http://localhost:5220
    npm run movil    # igual, y además accesible desde el móvil en la misma wifi
    npm run build    # tipos y compilación en dist/
    npm test         # núcleo: datos, composiciones, temas, guion, PPTX
    npm run e2e      # recorrido en escritorio y móvil (necesita Chrome y un build previo)

En Windows también sirve `Abrir Bastidor.cmd`. `tests/muestra.ts`, `tests/powerpoint.ps1` y `tests/capturas.mjs` comparan la app con PowerPoint.

## Formato del guion

Word (.docx), Markdown o texto. `#` abre bloque, `##` lámina, `Notas:` va a las notas, una tabla numérica se convierte en gráfico, `>` en cita y dos `###` en comparación. Sin títulos, cada párrafo es una lámina. Una celda vacía es un dato desconocido, nunca un cero.

## Cómo está hecho

- `src/model.ts`: documento, temas, fuentes, validación de copias.
- `src/layouts.ts`: 15 composiciones y el cambio de tema. Los cambios a mano se anotan en `over` y sobreviven.
- `src/draft.ts`: encargo o guion a presentación. `src/pptx.ts`: exportación. `src/store.ts`: guardado y deshacer.
- `src/ui/`: inicio, editor (escritorio y móvil comparten paneles), lienzo, presentar y exportar.

## Qué pasa al exportar a PowerPoint

| Elemento | Resultado |
|---|---|
| Texto, listas, formas, flechas | Objetos nativos |
| Gráficos | Nativos, con su libro de datos. La celda vacía queda como hueco |
| Tablas y notas | Nativas |
| Imágenes | Recorte nativo: la imagen completa sigue dentro |
| Fuentes | Se sustituyen por equivalentes que vienen con Office; la app avisa antes |
| Huecos de imagen vacíos | No se exportan |

## Pendiente

Generación con IA, texto con formatos mezclados dentro de una caja, selección múltiple y grupos, 4:3, importar PPTX/PDF/XLSX, OCR y extracción de datos desde fotos, historial de versiones, vista del orador en segunda pantalla.

Las fuentes son de Fontsource, con licencias libres (OFL o Apache 2.0). PptxGenJS, Mammoth, React y Lucide conservan las suyas.
