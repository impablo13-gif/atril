import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ImageIcon } from 'lucide-react'
import { FONTS, H, W, col, fmt, fontId, themeOf } from '../model.ts'
import type { ChartObj, Obj, Slide, TextObj, Theme, ThemeId } from '../model.ts'
import { chartAlt, chartFoot, pieColors, seriesColors, tableSize } from '../pptx.ts'

function niceMax(v: number) { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k >= v * 1.0001) ?? 10 * p }

export function Chart({ o, t, bg }: { o: ChartObj; t: Theme; bg: string }) {
  const { data: d, kind, w, h } = o, foot = chartFoot(d), one = d.series.length === 1
  const ink = col(t, bg === 'accent' ? 'onAccent' : bg === 'ink' ? 'bg' : 'ink'), grid = col(t, 'soft'), colors = seriesColors(t)
  const font = FONTS[t.body].css, S = 18
  const body = (): ReactNode => {
    const H0 = h - (foot ? 34 : 0), n = Math.max(d.labels.length, 1), all = d.series.flatMap(s => s.values).filter(v => v != null) as number[]
    if (!all.length) return <text x={w / 2} y={H0 / 2} textAnchor="middle" fill={ink} fontSize={22}>Sin datos todavía</text>
    if (kind === 'circular') {
      const vs = d.labels.map((_, i) => Math.max(0, d.series[0].values[i] ?? 0)), sum = vs.reduce((a, b) => a + b, 0), R = Math.min(H0 / 2, w * 0.3) - 6, cx = R + 8, cy = H0 / 2, cs = pieColors(t, n)
      let a = -Math.PI / 2
      return <>
        {sum > 0 && vs.map((v, i) => {
          if (!v) return null
          const a0 = a, a1 = (a += (Math.min(v / sum, 0.99999)) * Math.PI * 2), r = R * 0.58, p = (q: number, k: number) => `${cx + Math.cos(q) * k} ${cy + Math.sin(q) * k}`
          return <path key={i} d={`M${p(a0, R)}A${R} ${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${p(a1, R)}L${p(a1, r)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 0 ${p(a0, r)}Z`} fill={cs[i]} stroke={col(t, bg)} strokeWidth={2} />
        })}
        {d.labels.map((l, i) => <g key={i} transform={`translate(${2 * R + 40} ${cy + (i - (n - 1) / 2) * Math.min(38, H0 / n)})`}><rect y={-8} width={16} height={16} fill={cs[i]} /><text x={26} y={6} fontSize={S + 1} fill={ink}>{l} <tspan fontWeight={700}>{d.series[0].values[i] == null ? 'sin dato' : fmt(d.series[0].values[i]!, d.unit)}</tspan></text></g>)}
      </>
    }
    const horiz = kind === 'barras', stack = kind === 'apiladas', line = kind === 'lineas'
    const tops = stack ? d.labels.flatMap((_, i) => { const v = d.series.map(s => s.values[i] ?? 0); return [v.filter(x => x > 0).reduce((a, b) => a + b, 0), v.filter(x => x < 0).reduce((a, b) => a + b, 0)] }) : all
    const hi = Math.max(0, ...tops), lo = Math.min(0, ...tops), max = hi > 0 ? niceMax(hi) : 0, min = lo < 0 ? -niceMax(-lo) : 0, span = max - min || 1
    const leg = one ? 0 : 38, tick = (v: number) => fmt(v, d.unit)
    const longest = Math.max(...d.labels.map(l => l.length)), left = horiz ? Math.min(w * 0.34, longest * 9.5 + 16) : one ? 4 : Math.max(tick(max).length, tick(min).length) * 9.5 + 12
    const px = left, pw = w - left - (horiz ? (one ? 90 : 20) : 4), py = leg + (one && !horiz ? 28 : 10), ph = H0 - py - (horiz && one ? 4 : 32)
    const val = (v: number) => horiz ? px + ((v - min) / span) * pw : py + ph - ((v - min) / span) * ph
    const band = (horiz ? ph : pw) / n, ns = stack ? 1 : d.series.length, bar = Math.min((band * 0.66) / ns, 120)
    return <>
      {!one && d.series.map((s, i) => <g key={i} transform={`translate(${px + i * Math.min(220, pw / d.series.length)} 14)`}><rect y={-10} width={15} height={15} fill={colors[i % 4]} /><text x={23} y={4} fontSize={S} fill={ink}>{s.name}</text></g>)}
      {!one && [0, 1, 2, 3, 4].map(i => { const v = min + (span * i) / 4, p = val(v); return <g key={i}>{horiz ? <line x1={p} x2={p} y1={py} y2={py + ph} stroke={grid} strokeWidth={1.5} /> : <line x1={px} x2={px + pw} y1={p} y2={p} stroke={grid} strokeWidth={1.5} />}<text x={horiz ? p : px - 10} y={horiz ? py + ph + 24 : p + 6} fontSize={16} textAnchor={horiz ? 'middle' : 'end'} fill={ink}>{tick(v)}</text></g> })}
      {horiz ? <line x1={val(0)} x2={val(0)} y1={py} y2={py + ph} stroke={ink} strokeWidth={1.5} /> : <line x1={px} x2={px + pw} y1={val(0)} y2={val(0)} stroke={ink} strokeWidth={1.5} />}
      {d.labels.map((l, i) => { const c = (i + 0.5) * band, m = Math.max(3, Math.floor(horiz ? left / 9.5 : band / 9.2)); const s = l.length > m ? l.slice(0, m - 1) + '…' : l; return <text key={i} x={horiz ? px - 12 : px + c} y={horiz ? py + c + 6 : py + ph + 25} textAnchor={horiz ? 'end' : 'middle'} fontSize={S} fill={ink}>{s}</text> })}
      {line ? d.series.map((s, k) => {
        const pt = d.labels.map((_, i) => s.values[i] == null ? null : [px + (i + 0.5) * band, val(s.values[i]!)] as const)
        return <g key={k}><path fill="none" stroke={colors[k % 4]} strokeWidth={4} strokeLinejoin="round" d={pt.map((p, i) => p ? `${pt[i - 1] ? 'L' : 'M'}${p[0]} ${p[1]}` : '').join('')} />
          {pt.map((p, i) => p && <g key={i}><circle cx={p[0]} cy={p[1]} r={6} fill={colors[k % 4]} />{one && <text x={p[0]} y={p[1] - 14} textAnchor="middle" fontSize={S} fontWeight={700} fill={ink}>{fmt(s.values[i]!, d.unit)}</text>}</g>)}</g>
      }) : d.labels.map((_, i) => { let up = 0, down = 0; return d.series.map((s, k) => {
        const v = s.values[i]
        if (v == null) return one && <text key={k} x={horiz ? val(0) + 10 : px + (i + 0.5) * band} y={horiz ? py + (i + 0.5) * band + 6 : val(0) - 10} textAnchor={horiz ? 'start' : 'middle'} fontSize={16} fill={ink}>sin dato</text>
        const base = stack ? (v >= 0 ? up : down) : 0; if (stack) { if (v >= 0) up += v; else down += v }
        const a = val(base), b = val(base + v), c = (i + 0.5) * band - (bar * ns) / 2 + (stack ? 0 : k * bar), g = ns > 1 ? 2 : 0
        return <g key={k}>{horiz ? <rect x={Math.min(a, b)} y={py + c + g / 2} width={Math.abs(b - a)} height={bar - g} fill={colors[k % 4]} /> : <rect x={px + c + g / 2} y={Math.min(a, b)} width={bar - g} height={Math.abs(b - a)} fill={colors[k % 4]} />}
          {one && (horiz ? <text x={Math.max(a, b) + 10} y={py + c + bar / 2 + 6} fontSize={S} fontWeight={700} fill={ink}>{fmt(v, d.unit)}</text> : <text x={px + c + bar / 2} y={v >= 0 ? b - 10 : b + 22} textAnchor="middle" fontSize={S} fontWeight={700} fill={ink}>{fmt(v, d.unit)}</text>)}</g>
      }) })}
    </>
  }
  return <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" role="img" aria-label={`Gráfico. ${chartAlt(d)}`} style={{ fontFamily: font, display: 'block', overflow: 'visible' }}>
    {body()}{foot && <text x={0} y={h - 8} fontSize={15} fill={ink}>{foot}</text>}
  </svg>
}

export const textStyle = (o: TextObj, t: Theme): CSSProperties => ({
  fontFamily: FONTS[fontId(t, o.font)].css, fontSize: o.size, lineHeight: o.lh ?? 1.2, color: col(t, o.color), fontWeight: o.bold ? 700 : 400, fontStyle: o.italic ? 'italic' : 'normal',
  textTransform: o.upper ? 'uppercase' : 'none', textAlign: o.align ?? 'left', justifyContent: o.valign === 'middle' ? 'center' : o.valign === 'bottom' ? 'flex-end' : 'flex-start',
})

function Inside({ o, t, bg }: { o: Obj; t: Theme; bg: string }) {
  if (o.type === 'text') return <div className="o-text" style={textStyle(o, t)}>{o.bullets
    ? o.text.split('\n').map((p, i) => <p key={i} style={{ paddingLeft: '.9em', marginTop: i ? '.4em' : 0 }}><i style={{ color: o.color === 'ink' ? col(t, 'accent') : undefined }}>•</i>{p || '\u200b'}</p>)
    : <p>{o.text || '\u200b'}</p>}</div>
  if (o.type === 'image') return o.src
    ? <img src={o.src} alt={o.alt ?? ''} draggable={false} style={{ objectFit: o.mode ?? 'cover', objectPosition: `${o.fx ?? 50}% ${o.fy ?? 50}%` }} />
    : <div className="o-hole" style={{ background: col(t, 'soft'), color: col(t, 'ink') }}><ImageIcon size={64} strokeWidth={1.4} /><span style={{ fontFamily: FONTS[t.body].css }}>Tu imagen</span></div>
  if (o.type === 'chart') return <Chart o={o} t={t} bg={bg} />
  if (o.type === 'table') return <table style={{ fontFamily: FONTS[t.body].css, fontSize: tableSize(o.h, o.rows.length) }}><tbody>{o.rows.map((r, i) => <tr key={i} style={{ background: col(t, i ? (i % 2 ? 'soft' : 'bg') : 'accent'), color: col(t, i ? 'ink' : 'onAccent') }}>{r.map((c, j) => <td key={j} style={{ fontWeight: i && j ? 400 : 700 }}>{c}</td>)}</tr>)}</tbody></table>
  const fill = o.fill ? col(t, o.fill) : 'none', stroke = o.stroke ? col(t, o.stroke) : 'none', sw = o.sw ?? 3
  return <svg width={o.w} height={o.h} style={{ overflow: 'visible', display: 'block' }}>
    {o.shape === 'rect' ? <rect width={o.w} height={o.h} fill={fill} stroke={stroke} strokeWidth={sw} /> :
      o.shape === 'ellipse' ? <ellipse cx={o.w / 2} cy={o.h / 2} rx={o.w / 2} ry={o.h / 2} fill={fill} stroke={stroke} strokeWidth={sw} /> :
        <><line x1={0} y1={o.h / 2} x2={o.w - (o.shape === 'arrow' ? sw * 2 : 0)} y2={o.h / 2} stroke={stroke} strokeWidth={sw} />{o.shape === 'arrow' && <path d={`M${o.w} ${o.h / 2}l${-sw * 3} ${-sw * 1.6}v${sw * 3.2}z`} fill={stroke} />}</>}
  </svg>
}
export const ObjView = memo(Inside)

export const boxStyle = (o: Obj): CSSProperties => ({ left: o.x, top: o.y, width: o.w, height: o.h, transform: o.rot ? `rotate(${o.rot}deg)` : undefined, opacity: o.opacity ?? 1 })

export const SlideView = memo(function SlideView({ slide, theme }: { slide: Slide; theme: ThemeId }) {
  const t = themeOf(theme)
  return <div className="slide" style={{ background: col(t, slide.bg) }}>{slide.objects.map(o => !o.hidden && <div key={o.id} className="obj" style={boxStyle(o)}><ObjView o={o} t={t} bg={slide.bg} /></div>)}</div>
})

/** Miniatura a escala del hueco disponible. Decorativa: el botón que la contiene lleva la etiqueta. */
export function Thumb({ slide, theme }: { slide: Slide; theme: ThemeId }) {
  const ref = useRef<HTMLDivElement>(null), [k, setK] = useState(0)
  useLayoutEffect(() => { const e = ref.current!, m = () => setK(e.clientWidth / W); m(); const r = new ResizeObserver(m); r.observe(e); return () => r.disconnect() }, [])
  return <div className="thumb" ref={ref} aria-hidden="true" style={{ aspectRatio: `${W}/${H}` }}>{k > 0 && <div style={{ transform: `scale(${k})`, transformOrigin: '0 0', width: W, height: H }}><SlideView slide={slide} theme={theme} /></div>}</div>
}
