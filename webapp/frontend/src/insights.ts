// Turning a run into plain statements.
import { fmt, undefinedFrom } from './model'
import type { Attacker, LogEntry, RunReply } from './types'

export const CLOSE = 1e-6            // same threshold as the experiment harness

const list = (ids: number[]) => {
  const n = ids.map((i) => i + 1)
  return n.length < 2 ? String(n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`
}
const nodes = (ids: number[]) => `${ids.length === 1 ? 'Node' : 'Nodes'} ${list(ids)}`

export interface Verdict { tone: 'good' | 'warn' | 'bad'; title: string; detail: string; converging?: boolean }

/** Largest distance of a normal node from the correct average; null if any is undefined. */
export function gapAt(run: RunReply, step: number): number | null {
  const values = run.normal.map((i) => run.estimates[step][i])
  return values.some((v) => v === null) ? null : Math.max(...values.map((v) => Math.abs(v! - run.target)))
}

/** Not there yet, but the gap is still clearly shrinking over the last quarter of the run. */
export function stillConverging(run: RunReply): boolean {
  const now = gapAt(run, run.steps), before = gapAt(run, Math.floor(run.steps * 0.75))
  return now !== null && before !== null && now >= CLOSE && now < before * 0.8
}

export function verdict(run: RunReply): Verdict {
  const { honest_accused: accused, attackers_flagged: flagged, final_error: error } = run.summary
  const average = error === null ? 'Some normal node ends with an undefined estimate.'
    : error < CLOSE ? `Normal nodes reached the correct average, ${fmt(run.target)}.`
    : `The correct average is ${fmt(run.target)}. At step ${run.steps} the largest gap from it is ${fmt(error)}.`
  if (accused.length) {
    return { tone: 'bad', title: `${accused.length} honest ${accused.length === 1 ? 'node was' : 'nodes were'} wrongly accused`,
      detail: `${nodes(accused)}. ${average}` }
  }
  const missed = run.attackers.filter((a) => !flagged.includes(a))
  const exact = error !== null && error < CLOSE
  if (!missed.length && stillConverging(run)) {
    return { tone: 'warn', converging: true, title: run.attackers.length ? 'Attackers detected, still converging' : 'Still converging, nobody accused',
      detail: `No honest node was accused. The correct average is ${fmt(run.target)}. At step ${run.steps} the gap from it is ${fmt(error)} and still shrinking.` }
  }
  if (run.attackers.length === 0) {
    return { tone: exact ? 'good' : 'warn', title: exact ? 'Correct average, nobody accused' : 'Correct average not reached', detail: average }
  }
  if (missed.length) {
    return { tone: exact ? 'warn' : 'bad', title: `${missed.length === 1 ? 'An attacker was' : `${missed.length} attackers were`} not detected`,
      detail: `${nodes(missed)}. ${average}` }
  }
  return { tone: exact ? 'good' : 'warn', title: exact ? 'Attack handled' : 'Attackers detected, average not reached',
    detail: `No honest node was accused. ${average}` }
}

export interface Landmark { label: string; step: number }

/** Steps worth jumping to. */
export function landmarks(run: RunReply, attackStarts: number[]): Landmark[] {
  const found: Landmark[] = []
  const starts = attackStarts.filter((s) => s <= run.steps)
  if (starts.length) found.push({ label: 'First lie', step: Math.min(...starts) })
  const first = (honest: boolean) => run.detected.findIndex((row) =>
    run.normal.some((i) => row[i].some((j) => (honest ? run.normal.includes(j) : run.attackers.includes(j)))))
  const caught = first(false), wrong = first(true)
  if (caught >= 0) found.push({ label: 'Attacker detected', step: caught })
  if (wrong >= 0) found.push({ label: 'First honest accused', step: wrong })
  const lost = undefinedFrom(run).filter((u) => run.normal.includes(u.node))
  if (lost.length) found.push({ label: 'Estimate undefined', step: Math.min(...lost.map((u) => u.step)) })
  return found
}

/** Last step of the interesting early part, for the zoomed chart. */
export function focusEnd(run: RunReply, attackStarts: number[]): number {
  let last = attackStarts.length ? Math.max(...attackStarts) : 0
  for (let k = 1; k < run.detected.length; k++) {
    if (run.detected[k].some((set, i) => set.length !== run.detected[k - 1][i].length)) last = Math.max(last, k)
  }
  return Math.min(run.steps, Math.max(20, last + 12))
}

const REASONS: Record<string, string> = {
  silent: 'it sent nothing',
  vote: 'enough relays reported it as faulty',
  badA: 'its detected list named a node that is not its neighbour',
  step1: 'its detected list differs from the shared list',
  step2: 'it reported values for the wrong set of in-neighbours',
  step3: 'a value it says it received does not match the real value',
  step4: 'the value it sent does not follow the averaging rule',
  '1a': 'its detected list disagreed about one of its in-neighbours',
  '1b': 'its detected list disagreed about one of its out-neighbours',
}

export const plainReason = (code: string) => REASONS[code] ?? code
const CODES: Record<string, string> = { '1a': 'Step 1a', '1b': 'Step 1b', step1: 'Step 1', step2: 'Step 2', step3: 'Step 3', step4: 'Step 4' }
export const paperTerm = (code: string) => CODES[code] ?? code

const firstPerPair = (entries: LogEntry[]) => {
  const seen = new Set<string>()
  return entries.filter((e) => !seen.has(`${e.by}>${e.whom}`) && seen.add(`${e.by}>${e.whom}`))
}

/**
 * Accusation arrows to draw: normal against normal, new at this step (or all so far).
 * A selected node also shows everything by or against it up to this step.
 */
export function arrows(run: RunReply, step: number, selected: number | null, all: boolean): LogEntry[] {
  const normal = new Set(run.normal)
  return firstPerPair(run.log.filter((e) => normal.has(e.by))).filter((e) =>
    e.step <= step && ((normal.has(e.whom) && (all || e.step === step)) || e.by === selected || e.whom === selected))
}

/** Entries with the same step and reason, so long lists read as one line each. */
export function grouped(entries: LogEntry[], other: (e: LogEntry) => number) {
  const groups: { step: number; reason: string; nodes: number[] }[] = []
  for (const e of entries) {
    const g = groups.find((x) => x.step === e.step && x.reason === e.reason)
    if (g) g.nodes.push(other(e))
    else groups.push({ step: e.step, reason: e.reason, nodes: [other(e)] })
  }
  return groups
}

/** What one node did and what was done to it, up to this step. Includes attackers' own accusations. */
export function nodeStory(run: RunReply, node: number, step: number) {
  const entries = firstPerPair(run.log).filter((e) => e.step <= step)
  const unexplained = run.normal.filter((i) =>
    i !== node && run.detected[step][i].includes(node) && !entries.some((e) => e.by === i && e.whom === node))
  return { against: entries.filter((e) => e.whom === node), by: entries.filter((e) => e.by === node), unexplained }
}

export type HappeningKind = 'lie' | 'detect' | 'accuse' | 'undefined' | 'agree'
export interface Happening { step: number; kind: HappeningKind; text: string; nodes: number[] }
const ORDER: HappeningKind[] = ['lie', 'detect', 'accuse', 'undefined', 'agree']

/** What happened in a run, in order: lies, detections, accusations, undefined estimates, agreement. */
export function happenings(run: RunReply, attackers: Attacker[], outOf: (node: number) => number[]): Happening[] {
  const found: Happening[] = []
  const normal = run.normal
  for (const a of attackers) {
    if (a.at > run.steps) continue
    const all = outOf(a.node).every((r) => a.recipients.includes(r))
    const to = all ? 'all its neighbours' : `${a.recipients.length === 1 ? 'node' : 'nodes'} ${list(a.recipients)}`
    found.push({ step: a.at, kind: 'lie', text: `Node ${a.node + 1} lies to ${to}`, nodes: [a.node, ...a.recipients] })
  }
  for (let k = 1; k < run.detected.length; k++) {
    const fresh = (target: number) => normal.filter((j) => j !== target && run.detected[k][j].includes(target) && !run.detected[k - 1][j].includes(target))
    for (const a of run.attackers) {
      const by = fresh(a)
      if (by.length) found.push({ step: k, kind: 'detect', text: `${nodes(by)} ${by.length === 1 ? 'detects' : 'detect'} attacker ${a + 1}`, nodes: [...by, a] })
    }
    for (const t of normal) {
      const by = fresh(t)
      if (by.length) found.push({ step: k, kind: 'accuse', text: `${nodes(by)} ${by.length === 1 ? 'accuses' : 'accuse'} honest node ${t + 1}`, nodes: [...by, t] })
    }
  }
  for (const u of undefinedFrom(run).filter((x) => normal.includes(x.node))) {
    found.push({ step: u.step, kind: 'undefined', text: `Node ${u.node + 1}'s estimate becomes undefined`, nodes: [u.node] })
  }
  if (gapAt(run, run.steps) !== null && gapAt(run, run.steps)! < CLOSE) {
    let k = run.steps
    while (k > 0 && (gapAt(run, k - 1) ?? Infinity) < CLOSE) k--
    found.push({ step: k, kind: 'agree', text: 'Normal nodes reach the correct average', nodes: normal })
  }
  return found.sort((x, y) => x.step - y.step || ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind))
}
