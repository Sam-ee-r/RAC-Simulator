import { describe, expect, it } from 'vitest'
import { chapters, matchCommands, parseJump, type Command } from './story'

describe('story', () => {
  it('groups events by step and explains a partial lie', () => {
    const c = chapters([
      { step: 3, kind: 'lie', text: 'Node 6 lies to node 4', nodes: [] },
      { step: 6, kind: 'accuse', text: 'Node 1 accuses honest node 4', nodes: [] },
      { step: 6, kind: 'accuse', text: 'Node 2 accuses honest node 4', nodes: [] },
    ])
    expect(c.map((x) => [x.step, x.lines.length])).toEqual([[3, 1], [6, 2]])
    expect(c[0].lines[0].why).toMatch(/others hear the truth/)
    expect(chapters([{ step: 1, kind: 'lie', text: 'Node 2 lies to all its neighbours', nodes: [] }])[0].lines[0].why).toMatch(/same false value/)
  })
})

describe('command bar', () => {
  const cmd = (label: string, group = 'Run'): Command => ({ id: label, label, group, run: () => {} })
  const all = [cmd('Run'), cmd('Paper Fig. 5(b): 6 nodes', 'Load'), cmd('Save experiment', 'File')]
  it('needs every typed word', () => {
    expect(matchCommands(all, 'fig 5').map((c) => c.id)).toEqual(['Paper Fig. 5(b): 6 nodes'])
    expect(matchCommands(all, 'load').length).toBe(1)
    expect(matchCommands(all, '').length).toBe(3)
  })
  it('reads jumps', () => {
    expect(parseJump('12')).toEqual({ kind: 'step', n: 12 })
    expect(parseJump('node 3')).toEqual({ kind: 'node', n: 3 })
    expect(parseJump('fig 5')).toBeNull()
  })
})
