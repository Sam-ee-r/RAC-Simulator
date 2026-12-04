// Files a researcher can take away.
import { APP_VERSION, type Experiment } from './experiment'
import { LINE } from './model'
import type { CheckReply, RunReply, Simulator } from './types'

export function estimatesCsv(run: RunReply): string {
  const nodes = run.estimates[0].map((_, i) => `node_${i + 1}`)
  const rows = run.estimates.map((row, step) => [step, ...row.map((v) => v ?? '')].join(','))
  return [['step', ...nodes].join(','), ...rows].join('\n') + '\n'
}

/** Node numbers are 1-indexed, as on screen. */
export function accusationsCsv(run: RunReply): string {
  const normal = new Set(run.normal)
  const role = (i: number) => (normal.has(i) ? 'normal' : 'attacker')
  const rows = run.log.map((e) => [e.step, e.by + 1, role(e.by), e.whom + 1, role(e.whom), e.reason].join(','))
  return ['step,by,by_role,whom,whom_role,reason', ...rows].join('\n') + '\n'
}

/** The code the page was built from (git commit), set by the build. */
export const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'unknown'

/** Settings, the paper-condition check and the full result, so a run can be checked or
 * repeated. IDs are 0-indexed. */
export const resultJson = (experiment: Experiment, run: RunReply, ranAt: string, check: CheckReply | null, simulator: Simulator | null = null) =>
  JSON.stringify({ app: APP_VERSION, build: BUILD, simulator, ranAt, experiment, conditions: check, result: run }) + '\n'

export const fileStem = (name: string) => name.trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'experiment'

export function download(name: string, text: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 0)
}

/** Screen colours (dark theme) and their print versions (light background). */
export const PRINT: Record<string, string> = {
  '#5aa9ff': '#1f5fbf', '#ff6b5e': '#b8232f', '#ffbf47': '#8a5a00', '#8b93a0': '#6b7280',
  '#e6e8eb': '#1c1c1a', '#9aa1ab': '#55555a', '#2b2f37': '#e3e3e3', '#2dd4bf': '#0f766e',
}
const hex = (n: string) => Number(n).toString(16).padStart(2, '0')

/** Screen colours become print colours, whether the browser wrote them as #hex or rgb(). */
export const forPrint = (svg: string) => svg
  .replace(/rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)/g, (_, r, g, b) => `#${hex(r)}${hex(g)}${hex(b)}`)
  .replace(/#[0-9a-f]{6}\b/gi, (c) => PRINT[c.toLowerCase()] ?? c)

const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A chart with what a reader needs on the page: title, setup and a key to the line styles. */
export function figure(chart: string, size: { width: number; height: number }, title: string, subtitle: string, undefinedShown = false): string {
  const width = Math.max(Math.round(size.width), 620), top = 52, height = Math.round(size.height) + top + 34
  const keys: [string, string, string | undefined][] = [
    ['normal', '#1f5fbf', LINE.normal], ['honest node accused', '#8a5a00', LINE.accused], ['attacker', '#b8232f', LINE.attacker],
    ...(undefinedShown ? [['undefined', '#6b7280', LINE.undefined] as [string, string, string | undefined]] : []),
    ['correct average', '#1c1c1a', '2 3'],
  ]
  let x = 12
  const key = keys.map(([label, colour, dash]) => {
    const part = `<line x1="${x}" y1="${height - 16}" x2="${x + 26}" y2="${height - 16}" stroke="${colour}" stroke-width="2.4"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`
      + `<text x="${x + 32}" y="${height - 12}" font-size="12" fill="#1c1c1a">${label}</text>`
    x += 32 + label.length * 6.6 + 22
    return part
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="IBM Plex Sans, Helvetica, sans-serif">`
    + `<rect width="100%" height="100%" fill="#ffffff"/>`
    + `<text x="12" y="22" font-size="15" font-weight="600" fill="#1c1c1a">${escape(title)}</text>`
    + `<text x="12" y="41" font-size="12" fill="#55555a">${escape(subtitle)}</text>`
    + `<g transform="translate(0 ${top})">${chart}</g>${key}</svg>`
}

/** The chart on screen, in print colours, as an SVG fragment of its own. */
export function svgText(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  return forPrint(new XMLSerializer().serializeToString(copy))
}
