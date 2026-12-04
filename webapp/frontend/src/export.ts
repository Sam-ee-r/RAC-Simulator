// Files a researcher can take away.
import { APP_VERSION, type Experiment } from './experiment'
import type { CheckReply, RunReply } from './types'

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
export const resultJson = (experiment: Experiment, run: RunReply, ranAt: string, check: CheckReply | null) =>
  JSON.stringify({ app: APP_VERSION, build: BUILD, ranAt, experiment, conditions: check, result: run }) + '\n'

export const fileStem = (name: string) => name.trim().replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'experiment'

export function download(name: string, text: string, type: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 0)
}

/** The chart on screen as a standalone SVG picture. */
export function svgText(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('font-family', 'sans-serif')
  const back = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  back.setAttribute('width', '100%'); back.setAttribute('height', '100%'); back.setAttribute('fill', '#ffffff')
  copy.insertBefore(back, copy.firstChild)
  return new XMLSerializer().serializeToString(copy)
}
