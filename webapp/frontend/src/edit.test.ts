import { describe, expect, it } from 'vitest'
import { addLink, addNode, moveNode, parseNetwork, removeLink, removeNode, saveText, type Draft } from './edit'

const node = (value: number) => ({ value, x: 0, y: 0 })
const draft: Draft = {
  network: { nodes: [node(1), node(2), node(3), node(4)], links: [[0, 1], [2, 3], [3, 2], [3, 0], [1, 3]], f: 1 },
  attackers: [{ node: 3, at: 3, lie: 4, recipients: [0, 2] }],
}

describe('editing', () => {
  it('adds a node, up to the limit', () => {
    expect(addNode(draft, 5.6, 7).network.nodes[4]).toEqual({ value: 0, x: 6, y: 7 })
    let full = draft
    for (let i = 0; i < 40; i++) full = addNode(full, 0, 0)
    expect(full.network.nodes).toHaveLength(30)
  })
  it('renumbers links and attackers when a node is removed', () => {
    const d = removeNode(draft, 1)
    expect(d.network.nodes.map((n) => n.value)).toEqual([1, 3, 4])
    expect(d.network.links).toEqual([[1, 2], [2, 1], [2, 0]])
    expect(d.attackers).toEqual([{ node: 2, at: 3, lie: 4, recipients: [0, 1] }])
    expect(removeNode(draft, 3).attackers).toEqual([])
  })
  it('adds one-way or two-way links without duplicates or self-links', () => {
    expect(addLink(draft, 0, 2, false).network.links).toHaveLength(6)
    expect(addLink(draft, 0, 2, true).network.links).toHaveLength(7)
    expect(addLink(draft, 1, 0, true).network.links).toHaveLength(6)   // 0->1 already there
    expect(addLink(draft, 0, 1, false)).toBe(draft)
    expect(addLink(draft, 2, 2, true)).toBe(draft)
  })
  it('removes both directions and drops lost recipients', () => {
    const d = removeLink(draft, 2, 3)
    expect(d.network.links).toEqual([[0, 1], [3, 0], [1, 3]])
    expect(d.attackers[0].recipients).toEqual([0])
  })
  it('moves a node', () => expect(moveNode(draft.network, 0, 10.4, -3).nodes[0]).toEqual({ value: 1, x: 10, y: -3 }))
})

describe('saved files', () => {
  it('reads back what it saved', () => expect(parseNetwork(saveText(draft.network))).toEqual(draft.network))
  it.each([
    ['nonsense', /valid JSON/],
    ['{"a":1}', /not a saved network/],
    ['{"nodes":[{"value":"x"}],"links":[]}', /Node 1/],
    ['{"nodes":[{"value":1}],"links":[[0,0]]}', /link/],
    ['{"nodes":[{"value":1}],"links":[[0,5]]}', /link/],
    ['{"nodes":[{"value":1}],"links":[],"f":9}', /f must/],
  ])('rejects %s', (text, why) => expect(() => parseNetwork(text)).toThrow(why))
})
