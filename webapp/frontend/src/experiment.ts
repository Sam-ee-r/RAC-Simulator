// An experiment is everything needed to repeat a run: network, attackers and settings.
import { parseNetwork } from './edit'
import type { Algorithm, Attacker, Network } from './types'

export const APP_VERSION = '0.2.0'
const FORMAT = 'rac-experiment'

export interface Experiment {
  name: string
  algorithm: Algorithm
  steps: number
  network: Network
  attackers: Attacker[]
}

export const EMPTY: Experiment = { name: 'Untitled', algorithm: 3, steps: 120, network: { nodes: [], links: [], f: 1 }, attackers: [] }

/** Changes exactly when a run would give a different result. Node positions do not count. */
export const runKey = (e: Experiment) =>
  JSON.stringify([e.network.nodes.map((n) => n.value), e.network.links, e.network.f, e.algorithm, e.steps, e.attackers])

export const experimentText = (e: Experiment) =>
  JSON.stringify({ format: FORMAT, version: 1, app: APP_VERSION, ...e }, null, 2) + '\n'

/** Reads a saved experiment, or a network saved by the earlier version. Throws a plain reason. */
export function parseExperiment(text: string, fileName = 'Opened file'): Experiment {
  let data: any
  try { data = JSON.parse(text) } catch { throw new Error('That file is not valid JSON.') }
  const name = fileName.replace(/\.json$/i, '')
  if (!data || data.format !== FORMAT) return { ...EMPTY, name, network: parseNetwork(text) }
  const network = parseNetwork(JSON.stringify(data.network ?? null))
  if (![1, 2, 3].includes(data.algorithm)) throw new Error('The algorithm in that file must be 1, 2 or 3.')
  if (!Number.isInteger(data.steps) || data.steps < 1 || data.steps > 1000) throw new Error('Steps in that file must be 1 to 1000.')
  if (!Array.isArray(data.attackers)) throw new Error('The attackers in that file are not valid.')
  const seen = new Set<number>()
  const attackers: Attacker[] = data.attackers.map((a: any) => {
    const linked = (r: unknown) => network.links.some(([u, v]) => u === a?.node && v === r)
    const good = a && Number.isInteger(a.node) && a.node >= 0 && a.node < network.nodes.length && !seen.has(a.node)
      && Number.isInteger(a.at) && a.at >= 0 && a.at <= 1000 && Number.isFinite(a.lie) && Math.abs(a.lie) <= 1e6
      && Array.isArray(a.recipients) && a.recipients.every(linked)
    if (!good) throw new Error('The attackers in that file are not valid.')
    seen.add(a.node)
    return { node: a.node, at: a.at, lie: a.lie, recipients: [...new Set<number>(a.recipients)] }
  })
  return { name: typeof data.name === 'string' && data.name ? data.name.slice(0, 80) : name,
    algorithm: data.algorithm, steps: data.steps, network, attackers }
}
