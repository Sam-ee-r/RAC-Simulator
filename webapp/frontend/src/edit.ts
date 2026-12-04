// Changes to a network and its attackers, and reading a saved file. No React here.
import type { Attacker, Network } from './types'

export type Tool = 'select' | 'node' | 'link' | 'delete'

export const MAX_NODES = 30
export const MAX_F = 5
const BIG = 1e6

export interface Draft { network: Network; attackers: Attacker[] }

export function addNode(d: Draft, x: number, y: number): Draft {
  if (d.network.nodes.length >= MAX_NODES) return d
  const node = { value: 0, x: Math.round(x), y: Math.round(y) }
  return { ...d, network: { ...d.network, nodes: [...d.network.nodes, node] } }
}

/** Removes a node. Later nodes move down by one, in links and attackers too. */
export function removeNode(d: Draft, gone: number): Draft {
  const shift = (i: number) => (i > gone ? i - 1 : i)
  return {
    network: {
      ...d.network,
      nodes: d.network.nodes.filter((_, i) => i !== gone),
      links: d.network.links.filter(([a, b]) => a !== gone && b !== gone).map(([a, b]) => [shift(a), shift(b)]),
    },
    attackers: d.attackers.filter((a) => a.node !== gone)
      .map((a) => ({ ...a, node: shift(a.node), recipients: a.recipients.filter((r) => r !== gone).map(shift) })),
  }
}

export function addLink(d: Draft, from: number, to: number, twoWay: boolean): Draft {
  if (from === to) return d
  const wanted: [number, number][] = twoWay ? [[from, to], [to, from]] : [[from, to]]
  const fresh = wanted.filter(([a, b]) => !d.network.links.some(([c, e]) => a === c && b === e))
  if (fresh.length === 0) return d
  return { ...d, network: { ...d.network, links: [...d.network.links, ...fresh] } }
}

/** Removes the link between two nodes, in both directions. */
export function removeLink(d: Draft, a: number, b: number): Draft {
  const links = d.network.links.filter(([u, v]) => !((u === a && v === b) || (u === b && v === a)))
  const has = (u: number, v: number) => links.some(([c, e]) => c === u && e === v)
  return {
    network: { ...d.network, links },
    attackers: d.attackers.map((x) => ({ ...x, recipients: x.recipients.filter((r) => has(x.node, r)) })),
  }
}

export function moveNode(net: Network, node: number, x: number, y: number): Network {
  return { ...net, nodes: net.nodes.map((n, i) => (i === node ? { ...n, x: Math.round(x), y: Math.round(y) } : n)) }
}

export const saveText = (net: Network) => JSON.stringify(net, null, 2) + '\n'

/** Reads a saved network. Throws an Error with a plain reason if the file is not usable. */
export function parseNetwork(text: string): Network {
  let data: any
  try { data = JSON.parse(text) } catch { throw new Error('That file is not valid JSON.') }
  const ok = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= BIG
  if (!data || !Array.isArray(data.nodes) || !Array.isArray(data.links)) throw new Error('That file is not a saved network.')
  if (data.nodes.length > MAX_NODES) throw new Error(`A network can have at most ${MAX_NODES} nodes.`)
  const nodes = data.nodes.map((n: any, i: number) => {
    if (!n || !ok(n.value) || !ok(n.x ?? 0) || !ok(n.y ?? 0)) throw new Error(`Node ${i + 1} in that file is not valid.`)
    return { value: n.value, x: n.x ?? 0, y: n.y ?? 0 }
  })
  let draft: Draft = { network: { nodes, links: [], f: 1 }, attackers: [] }
  for (const link of data.links) {
    const [a, b] = Array.isArray(link) && link.length === 2 ? link : []
    const exists = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < nodes.length
    if (!exists(a) || !exists(b) || a === b) throw new Error('A link in that file is not valid.')
    draft = addLink(draft, a, b, false)
  }
  const f = data.f ?? 1
  if (!Number.isInteger(f) || f < 0 || f > MAX_F) throw new Error(`f must be a whole number from 0 to ${MAX_F}.`)
  return { ...draft.network, f }
}
