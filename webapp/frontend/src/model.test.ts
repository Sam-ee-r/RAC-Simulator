import { describe, expect, it } from 'vitest'
import { chartRows, drawnLinks, honestAccusations, inputProblem, nodeState, out, seenBy, twoFaced, undefinedFrom, valueRange } from './model'
import type { Network, RunReply } from './types'

const net: Network = {
  nodes: [{ value: 1, x: 0, y: 0 }, { value: 5, x: 1, y: 0 }, { value: 9, x: 0, y: 1 }],
  links: [[0, 1], [1, 0], [1, 2], [2, 0]],
  f: 1,
}

const run: RunReply = {
  detector: 'alg3', steps: 2, normal: [0, 1], attackers: [2], target: 3,
  estimates: [[1, 5, 9], [2, 4, null], [3, null, 0]],
  detected: [[[], [], []], [[], [2], [0]], [[1], [2], [0]]],
  log: [
    { step: 1, by: 1, whom: 2, reason: 'lie' },
    { step: 1, by: 2, whom: 0, reason: 'by the attacker' },
    { step: 2, by: 0, whom: 1, reason: 'honest' },
    { step: 2, by: 0, whom: 1, reason: 'again' },
  ],
  summary: { honest_accused: [1], attackers_flagged: [2], final_error: null },
}

describe('node state', () => {
  it('shows an attacker as caught once a normal node flags it', () => {
    expect(nodeState(2, 0, [2], run)).toBe('attacker')
    expect(nodeState(2, 1, [2], run)).toBe('caught')
    expect(nodeState(2, 0, [2], null)).toBe('attacker')
  })
  it('shows an undefined estimate unless the node is accused', () => {
    expect(nodeState(1, 2, [], { ...run, detected: run.detected.map((row) => row.map(() => [])) })).toBe('undefined')
    expect(nodeState(1, 2, [2], run)).toBe('accused')
  })
  it('shows what one node believes', () => {
    expect(seenBy(1, 2, 1, run)).toBe('flagged')     // node 2 has detected the attacker
    expect(seenBy(0, 2, 1, run)).toBe('normal')      // node 1 has not, so it looks normal
    expect(seenBy(0, 1, 2, run)).toBe('flagged')     // an honest node it detected looks the same
    expect(seenBy(1, 1, 2, run)).toBe('undefined')   // it knows its own estimate is lost, not that it is accused
  })
  it('recognises a two-faced attacker', () => {
    expect(twoFaced(net, { node: 1, at: 1, lie: 1, recipients: [2] })).toEqual({ lied: [2], told: [0] })
    expect(twoFaced(net, { node: 1, at: 1, lie: 1, recipients: [0, 2] })).toBeNull()
  })
  it('marks a normal node accused only when a normal node flags it', () => {
    expect(nodeState(0, 2, [2], run)).toBe('normal')   // only the attacker flagged node 0
    expect(nodeState(1, 1, [2], run)).toBe('normal')
    expect(nodeState(1, 2, [2], run)).toBe('accused')
  })
  it('lists each honest accusation once, up to the step', () => {
    expect(honestAccusations(run, 1)).toEqual([])
    expect(honestAccusations(run, 2)).toEqual([{ step: 2, by: 0, whom: 1, reason: 'honest' }])
  })
})

describe('network', () => {
  it('draws a two-way link once', () => {
    expect(drawnLinks(net.links)).toEqual([
      { from: 0, to: 1, both: true }, { from: 1, to: 2, both: false }, { from: 2, to: 0, both: false },
    ])
  })
  it('knows who a node sends to', () => expect(out(net, 1)).toEqual([0, 2]))
  it('explains input that cannot run', () => {
    expect(inputProblem(net, [], 10)).toBeNull()
    expect(inputProblem({ ...net, nodes: [] }, [], 10)).toMatch(/no nodes/)
    expect(inputProblem(net, [{ node: 2, at: 3, lie: 4, recipients: [] }], 10)).toMatch(/Attacker 3/)
    expect(inputProblem(net, [], 2000)).toMatch(/Steps/)
  })
})

describe('chart', () => {
  it('keeps undefined estimates as gaps', () => {
    expect(chartRows(run)[1]).toEqual({ step: 1, target: 3, n0: 2, n1: 4, n2: null })
  })
  it('says from which step an estimate stays undefined', () => {
    expect(undefinedFrom(run)).toEqual([{ node: 1, step: 2 }])   // node 3 recovers, so it is not listed
    expect(undefinedFrom({ ...run, estimates: [[1, 5, 9], [2, null, 4], [3, null, null]] }))
      .toEqual([{ node: 1, step: 1 }, { node: 2, step: 2 }])
  })
  it('ranges around the starting values', () => expect(valueRange(net)).toEqual([-2, 12]))
})
