// Page logic with no React in it, so it can be tested on its own.
import type { Attacker, LogEntry, Network, RunReply } from './types'

export const MAX_STEPS = 1000

export type NodeState = 'normal' | 'attacker' | 'caught' | 'accused'

export const STATE: Record<NodeState, { label: string; colour: string; mark: string }> = {
  normal: { label: 'Normal', colour: '#2a78d6', mark: '' },
  attacker: { label: 'Attacker', colour: '#b8232f', mark: 'A' },
  caught: { label: 'Attacker caught', colour: '#b8232f', mark: '✕' },
  accused: { label: 'Honest node accused', colour: '#eda100', mark: '⚠' },
}

export const out = (net: Network, node: number) =>
  net.links.filter(([a]) => a === node).map(([, b]) => b).sort((a, b) => a - b)

/** What node i is at this step. Only flags raised by normal nodes count. */
export function nodeState(i: number, step: number, attackers: number[], run: RunReply | null): NodeState {
  const liar = attackers.includes(i)
  const flagged = run !== null && run.normal.some((j) => j !== i && run.detected[step][j].includes(i))
  if (liar) return flagged ? 'caught' : 'attacker'
  return flagged ? 'accused' : 'normal'
}

/** First accusation of each (normal node, by normal node) pair up to this step. */
export function honestAccusations(run: RunReply, step: number): LogEntry[] {
  const normal = new Set(run.normal)
  const seen = new Set<string>()
  return run.log.filter((e) => {
    const key = `${e.by}>${e.whom}`
    if (e.step > step || !normal.has(e.by) || !normal.has(e.whom) || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** One entry per pair of connected nodes, so a two-way link is drawn once. */
export function drawnLinks(links: [number, number][]) {
  const all = new Set(links.map(([a, b]) => `${a}>${b}`))
  return links
    .filter(([a, b]) => a < b || !all.has(`${b}>${a}`))
    .map(([from, to]) => ({ from, to, both: all.has(`${to}>${from}`) }))
}

/** Why Run is disabled, or null if the input can be run. */
export function inputProblem(net: Network, attackers: Attacker[], steps: number): string | null {
  if (net.nodes.length === 0) return 'The network has no nodes. Add some, or pick a preset.'
  if (net.nodes.some((n) => !Number.isFinite(n.value))) return 'Every node needs a starting value.'
  if (!Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS) return `Steps must be 1 to ${MAX_STEPS}.`
  for (const a of attackers) {
    if (a.recipients.length === 0) return `Attacker ${a.node + 1} needs at least one node to lie to.`
    if (!Number.isInteger(a.at) || a.at < 0 || a.at > MAX_STEPS) return `Attacker ${a.node + 1} needs a valid start step.`
    if (!Number.isFinite(a.lie)) return `Attacker ${a.node + 1} needs a lie size.`
  }
  if (attackers.length === net.nodes.length) return 'At least one node must be normal.'
  return null
}

export function chartRows(run: RunReply) {
  return run.estimates.map((row, step) => {
    const point: Record<string, number | null> = { step, target: run.target }
    row.forEach((v, i) => { point[`n${i}`] = v })
    return point
  })
}

/** Nodes whose estimate is undefined at the end, with the step from which it stays so. */
export function undefinedFrom(run: RunReply) {
  return (run.estimates[0] ?? []).flatMap((_, node) => {
    let step = run.estimates.length
    while (step > 0 && run.estimates[step - 1][node] === null) step--
    return step < run.estimates.length ? [{ node, step }] : []
  })
}

/** Fixed range around the starting values, so one runaway estimate cannot flatten the rest. */
export function valueRange(net: Network): [number, number] {
  const v = net.nodes.map((n) => n.value)
  const lo = Math.min(...v), hi = Math.max(...v)
  const pad = Math.max(1, (hi - lo) * 0.35)
  return [Math.floor(lo - pad), Math.ceil(hi + pad)]
}

export const fmt = (v: number | null) =>
  v === null ? 'undefined' : Math.abs(v) >= 1e5 || (v !== 0 && Math.abs(v) < 1e-3) ? v.toExponential(1) : String(+v.toFixed(3))
