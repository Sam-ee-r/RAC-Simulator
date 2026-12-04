import { describe, expect, it } from 'vitest'
import { flows, shade, spread } from './motion'
import type { Network, RunReply } from './types'

const net: Network = { nodes: [0, 1, 2].map((v) => ({ value: v, x: 0, y: 0 })), links: [[0, 1], [1, 0], [2, 0], [2, 1]], f: 1 }
const liar = [{ node: 2, at: 3, lie: 4, recipients: [0] }]

describe('messages', () => {
  it('sends on every link and marks the lie only at its step and only to the deceived', () => {
    expect(flows(net, liar, 4, null)).toEqual([
      { from: 0, to: 1, lie: false }, { from: 1, to: 0, lie: false }, { from: 2, to: 0, lie: true }, { from: 2, to: 1, lie: false },
    ])
    expect(flows(net, liar, 5, null).some((f) => f.lie)).toBe(false)
  })
  it('can show only some senders', () => expect(flows(net, liar, 4, [2]).map((f) => f.from)).toEqual([2, 2]))
})

describe('consensus', () => {
  const run = { normal: [0, 1], estimates: [[1, 5, 9], [3, 3.5, 9], [3, null, 9]] } as unknown as RunReply
  it('measures the spread of normal nodes', () => {
    expect(spread(run, 0)).toBe(4)
    expect(spread(run, 1)).toBe(0.5)
    expect(spread(run, 2)).toBeNull()
  })
  it('gives equal values the same shade', () => {
    expect(shade(3, 0, 10)).toBe(shade(3, 0, 10))
    expect(shade(0, 0, 10)).not.toBe(shade(10, 0, 10))
    expect(shade(null, 0, 10)).toBeNull()
  })
})
