// Shared look for the stats charts: a flat dark panel with a hairline border, so the
// text stays readable whatever theme or viewer shows the README.
import { writeFileSync } from 'node:fs'

const OUTER = 840, PAD = 24
export const WIDTH = OUTER - 2 * PAD

export const theme = {
  surface: '#0d1117', border: '#30363d',
  ink: '#f0f6fc', muted: '#9198a1', rule: '#30363d', accent: '#4fd1c5',
  empty: '#21262d', ramp: ['#0e4a45', '#167a70', '#2bb3a3', '#6ee7d8'],
  other: '#656d76',
  // Logo colours, lifted where needed to read on the dark panel. Unlisted languages use GitHub's colour.
  languages: {
    Java: '#ed8b00', TypeScript: '#3178c6', JavaScript: '#f7df1e', Python: '#5a9fd4', HTML: '#e34f26',
    CSS: '#663399', Kotlin: '#7f52ff', Go: '#00add8', Rust: '#dea584', 'C++': '#f34b7d', C: '#a8b9cc',
    'C#': '#9b4f96', Shell: '#89e051', Dockerfile: '#2496ed', Lua: '#5c6bc0',
  },
  difficulty: { Easy: '#9be15d', Medium: '#ffc01e', Hard: '#e5384f' },
}

export const fmt = n => n.toLocaleString('en-US')
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export function text(x, y, label, fill, { size = 13, anchor = 'start', weight = 400 } = {}) {
  const attrs = [`x="${x}"`, `y="${y}"`, `fill="${fill}"`]
  if (size !== 13) attrs.push(`font-size="${size}"`)
  if (anchor !== 'start') attrs.push(`text-anchor="${anchor}"`)
  if (weight !== 400) attrs.push(`font-weight="${weight}"`)
  return `<text ${attrs.join(' ')}>${escape(label)}</text>`
}

// Title on the left, context on the right, hairline underneath.
export function header(t, title, meta) {
  return [
    text(0, 18, title, t.ink, { size: 15, weight: 600 }),
    text(WIDTH, 18, meta, t.muted, { anchor: 'end' }),
    `<path d="M0 32.5H${WIDTH}" stroke="${t.rule}"/>`,
  ]
}

// A row of figures: the number in ink (or its own colour), its label in muted ink below.
// With anchor 'end' the row is packed against the right edge instead.
export function stats(t, y, items, column = WIDTH / 5, anchor = 'start') {
  return items.flatMap(([label, value, color = t.ink], i) => {
    const x = anchor === 'end' ? WIDTH - (items.length - 1 - i) * column : i * column
    return [
      text(x, y, fmt(value), color, { size: 26, weight: 600, anchor }),
      text(x, y + 22, label, t.muted, { anchor }),
    ]
  })
}

// `height` is the content height; the panel adds padding around it.
export function save(name, height, title, desc, draw) {
  const h = height + 2 * PAD
  writeFileSync(`assets/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${OUTER}" height="${h}" viewBox="0 0 ${OUTER} ${h}" role="img" aria-labelledby="title desc" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif" font-size="13">
  <title id="title">${escape(title)}</title>
  <desc id="desc">${escape(desc)}</desc>
  <rect x=".5" y=".5" width="${OUTER - 1}" height="${h - 1}" fill="${theme.surface}" stroke="${theme.border}"/>
  <g transform="translate(${PAD} ${PAD})">
  ${draw(theme).join('\n  ')}
  </g>
</svg>\n`)
}
