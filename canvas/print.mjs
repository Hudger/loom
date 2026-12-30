import { ditherTile } from '../hudger/assets.mjs'

// A small portable style sheet for script-free exports. Use system font
// fallbacks so recipients need neither the kit nor third-party font files.
const files = ['base', 'data', 'plot', 'insights', 'clay'].map((name) => `hudger/${name}.css`)
files.push('hudger_ui/canvas.css')
const styles = await Promise.all(files.map((path) => Bun.file(path).text()))
const css = styles.join('\n').replace(/@font-face\s*\{[^}]*\}/g, '')
await Bun.write(
  'dist/assets/canvas-print.css',
  `${css}
:root{--hudger-dither:url("data:image/svg+xml,${encodeURIComponent(ditherTile())}")}
main{max-width:900px;margin:0 auto;padding:clamp(14px,4vw,48px)}
:disabled{opacity:1!important}
*,*::before,*::after{animation:none!important;transition:none!important;print-color-adjust:exact}
@media print { .h-panel,.hc-key,li,tr,figure{break-inside:avoid} }
`,
)
