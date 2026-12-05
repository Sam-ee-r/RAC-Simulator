// Page logic with no React in it, so it can be tested on its own.
import type { Attacker, LogEntry, Network, RunReply } from './types'

export const MAX_STEPS = 1000

export type NodeState = 'normal' | 'attacker' | 'caught' | 'accused' | 'undefined' | 'flagged'

export const STATE: Record<NodeState, { label: string; colour: string; mark: string }> = {
  normal: { label: 'Normal', colour: '#5aa9ff', mark: '' },
  attacker: { label: 'Attacker', colour: '#ff6b5e', mark: 'A' },
  caught: { label: 'Attacker detected', colour: '#ff6b5e', mark: '✕' },
  accused: { label: 'Honest node accused', colour: '#ffbf47', mark: '!' },
  undefined: { label: 'Estimate undefined', colour: '#8b93a0', mark: '?' },
  flagged: { label: 'Detected by the node viewed as', colour: '#e6e8eb', mark: '✕' },
}

/** Line style in the chart, so states differ by more than colour. */
export const LINE: Record<NodeState, string | undefined> = { normal: undefined, attacker: '5 3', caught: '5 3', accused: '10 3 2 3', undefined: '2 3', flagged: '5 3' }

export const out = (net: Network, node: number) =>
  net.links.filter(([a]) => a === node).map(([, b]) => b).sort((a, b) => a - b)

/** What node i is at this step. Only flags raised by normal nodes count. */
export function nodeState(i: number, step: number, attackers: number[], run: RunReply | null): NodeState {
  const liar = attackers.includes(i)
  const flagged = run !== null && run.normal.some((j) => j !== i && run.detected[step][j].includes(i))
  if (liar) return flagged ? 'caught' : 'attacker'
  if (flagged) return 'accused'
  return run !== null && run.estimates[step][i] === null ? 'undefined' : 'normal'
}

/**
 * What node `viewer` knows about node i at this step. It cannot tell an attacker from an honest
 * node it has wrongly detected, so both are just 'flagged'; anything it has not detected looks
 * normal. About itself it knows only whether its own estimate is undefined, not who accuses it.
 */
export function seenBy(viewer: number, i: number, step: number, run: RunReply): NodeState {
  if (i === viewer) return run.estimates[step][viewer] === null ? 'undefined' : 'normal'
  return run.detected[step][viewer].includes(i) ? 'flagged' : 'normal'
}

/** Truth and lie recipients of an attacker that lies to only some of its out-neighbours. */
export function twoFaced(net: Network, attacker: Attacker) {
  const all = out(net, attacker.node)
  const lied = all.filter((r) => attacker.recipients.includes(r))
  return lied.length > 0 && lied.length < all.length ? { lied, told: all.filter((r) => !lied.includes(r)) } : null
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

export type ProblemPlace = 'Network' | 'Attack' | 'Settings'
export interface Problem { message: string; tab: ProblemPlace; attacker?: number }

/** Why Run is disabled and where to fix it, or null if the input can be run. */
export function findProblem(net: Network, attackers: Attacker[], steps: number): Problem | null {
  const message = inputProblem(net, attackers, steps)
  if (message === null) return null
  const node = /^Attacker (\d+)/.exec(message)
  if (node) return { message, tab: 'Attack', attacker: Number(node[1]) - 1 }
  return { message, tab: message.startsWith('Steps') ? 'Settings' : 'Network' }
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
    if (a.lie === 0) return `Attacker ${a.node + 1}: a lie of 0 changes nothing. Use another size.`
    if (a.at >= steps) return `Attacker ${a.node + 1} starts at step ${a.at}, too late for ${steps} steps.`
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
