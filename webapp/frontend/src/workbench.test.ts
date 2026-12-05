import { describe, expect, it } from 'vitest'
import { EMPTY, experimentText, parseExperiment, runKey, type Experiment } from './experiment'
import { accusationsCsv, estimatesCsv, figure, fileStem, forPrint, resultJson } from './export'
import { change, redo, start, undo } from './history'
import { conditions, tidy } from './conditions'
import { findProblem } from './model'
import { arrows, focusEnd, grouped, happenings, landmarks, nodeStory, verdict } from './insights'
import { inputProblem } from './model'
import type { RunReply } from './types'

const experiment: Experiment = {
  name: 'Two-faced node', algorithm: 3, steps: 50,
  network: { nodes: [{ value: 1, x: 0, y: 0 }, { value: 5, x: 1, y: 0 }, { value: 9, x: 0, y: 1 }], links: [[0, 1], [1, 0], [2, 0]], f: 1 },
  attackers: [{ node: 2, at: 1, lie: 4, recipients: [0] }],
}

const run: RunReply = {
  detector: 'alg3', steps: 3, normal: [0, 1], attackers: [2], target: 3,
  estimates: [[1, 5, 9], [2, 4, 9], [3, null, 9], [3, null, 9]],
  detected: [[[], [], []], [[], [], []], [[2], [], [0]], [[1, 2], [], [0]]],
  log: [{ step: 2, by: 0, whom: 2, reason: 'step4' }, { step: 2, by: 2, whom: 0, reason: '1b' }, { step: 3, by: 0, whom: 1, reason: '1a' }],
  summary: { honest_accused: [1], attackers_flagged: [2], final_error: null },
}
const summary = (s: Partial<RunReply['summary']>, attackers = [2]) =>
  verdict({ ...run, attackers, summary: { honest_accused: [], attackers_flagged: attackers, final_error: 0, ...s } })

describe('verdict', () => {
  it('leads with wrongly accused honest nodes', () => {
    expect(verdict(run)).toMatchObject({ tone: 'bad', title: '1 honest node was wrongly accused' })
    expect(verdict(run).detail).toMatch(/Node 2\. .*undefined/)
  })
  it('says when an attack was handled, missed, or left the average wrong', () => {
    expect(summary({})).toMatchObject({ tone: 'good', title: 'Attack handled' })
    expect(summary({ attackers_flagged: [], final_error: 2 })).toMatchObject({ tone: 'bad', title: 'An attacker was not detected' })
    expect(summary({ final_error: 0.5 }).title).toBe('Attackers detected, average not reached')
    expect(summary({}, []).title).toBe('Correct average, nobody accused')
  })
})

describe('honest statements', () => {
  const slow: RunReply = { ...run, steps: 4, normal: [0, 1], attackers: [], target: 3,
    estimates: [[9, 1, 0], [4, 2, 0], [3.1, 2.9, 0], [3.001, 2.999, 0], [3.00001, 2.99999, 0]],
    detected: [[[], [], []], [[], [], []], [[], [], []], [[], [], []], [[], [], []]], log: [],
    summary: { honest_accused: [], attackers_flagged: [], final_error: 0.00001 } }
  it('does not call slow convergence a failure', () => {
    expect(verdict(slow)).toMatchObject({ converging: true, title: 'Still converging, nobody accused' })
    const stuck = { ...slow, estimates: slow.estimates.map(() => [4, 4, 0]), summary: { ...slow.summary, final_error: 1 } }
    expect(verdict(stuck).title).toBe('Correct average not reached')
  })
  it('states whether a run was inside the paper\'s guarantees', () => {
    expect(tidy('node(s) 2 send different messages')).toBe('node 2 sends different messages')
    expect(tidy('node(s) 2, 5 hear more than 1 attackers')).toBe('nodes 2, 5 hear more than 1 attackers')
    const c = (passed: boolean | null) => ({ name: 'Same message', passed, detail: 'node 6 differs' })
    expect(conditions({ verdict: 'outside', checks: [c(false)] })).toMatchObject({ inside: false, reasons: ['Fails: Same message. Node 6 differs'] })
    expect(conditions({ verdict: 'unverified', checks: [c(null)] }).inside).toBeNull()
    expect(conditions({ verdict: 'guaranteed', checks: [c(true)] }).inside).toBe(true)
    expect(conditions(null).title).toMatch(/not recorded/)
  })
  it('says where to fix an input problem', () => {
    const net = experiment.network
    expect(findProblem(net, experiment.attackers, 5000)?.tab).toBe('Settings')
    expect(findProblem(net, [{ ...experiment.attackers[0], lie: 0 }], 50)).toMatchObject({ tab: 'Attack', attacker: 2 })
    expect(findProblem({ ...net, nodes: [] }, [], 50)?.tab).toBe('Network')
  })
})

describe('timeline', () => {
  it('finds the steps worth jumping to', () => {
    expect(landmarks(run, [1])).toEqual([
      { label: 'First lie', step: 1 }, { label: 'Attacker detected', step: 2 },
      { label: 'First honest accused', step: 3 }, { label: 'Estimate undefined', step: 2 },
    ])
  })
  it('keeps the zoom inside the run', () => {
    expect(focusEnd(run, [1])).toBe(3)
    expect(focusEnd({ ...run, steps: 500 }, [1])).toBe(20)
  })
})

describe('accusations', () => {
  it('draws only new honest-against-honest arrows unless asked for more', () => {
    expect(arrows(run, 2, null, false)).toEqual([])
    expect(arrows(run, 3, null, false).map((e) => e.whom)).toEqual([1])
    expect(arrows(run, 3, 2, false).map((e) => [e.by, e.whom])).toEqual([[0, 2], [0, 1]])
  })
  it('joins entries with the same step and reason', () => {
    const e = (by: number, step: number) => ({ step, by, whom: 3, reason: '1a' })
    expect(grouped([e(0, 6), e(1, 6), e(2, 7)], (x) => x.by).map((g) => g.nodes)).toEqual([[0, 1], [2]])
  })
  it('tells one node\'s story', () => {
    const s = nodeStory(run, 0, 3)
    expect(s.by.map((e) => e.whom)).toEqual([2, 1])
    expect(s.against.map((e) => e.by)).toEqual([2])
    expect(s.unexplained).toEqual([])
  })
})

describe('experiment files', () => {
  it('reads back everything it saved', () => expect(parseExperiment(experimentText(experiment))).toEqual(experiment))
  it('still opens a network saved earlier', () => {
    const e = parseExperiment(JSON.stringify(experiment.network), 'old.json')
    expect(e).toEqual({ ...EMPTY, name: 'old', network: experiment.network })
  })
  it('rejects an attacker without a link to its recipient', () => {
    const bad = { ...experiment, attackers: [{ node: 2, at: 1, lie: 4, recipients: [1] }] }
    expect(() => parseExperiment(experimentText(bad))).toThrow(/attackers/)
  })
  it('ignores positions when deciding whether a result is out of date', () => {
    const moved = { ...experiment, network: { ...experiment.network, nodes: experiment.network.nodes.map((n) => ({ ...n, x: 99 })) } }
    expect(runKey(moved)).toBe(runKey(experiment))
    expect(runKey({ ...experiment, steps: 51 })).not.toBe(runKey(experiment))
  })
  it('blocks the two attacks the server rejects', () => {
    const a = experiment.attackers[0]
    expect(inputProblem(experiment.network, [{ ...a, lie: 0 }], 50)).toMatch(/lie of 0/)
    expect(inputProblem(experiment.network, [{ ...a, at: 50 }], 50)).toMatch(/too late/)
  })
})

describe('what happened', () => {
  it('lists lies, detections, accusations and undefined estimates in order', () => {
    const outs = (n: number) => (n === 2 ? [0] : [])
    expect(happenings(run, experiment.attackers, outs).map((h) => [h.step, h.kind, h.text])).toEqual([
      [1, 'lie', 'Node 3 lies to all its neighbours'],
      [2, 'detect', 'Node 1 detects attacker 3'],
      [2, 'undefined', "Node 2's estimate becomes undefined"],
      [3, 'accuse', 'Node 1 accuses honest node 2'],
    ])
  })
  it('names who heard a partial lie', () => {
    const outs = () => [0, 1]
    expect(happenings(run, experiment.attackers, outs)[0].text).toBe('Node 3 lies to node 1')
  })
})

describe('undo and export', () => {
  it('turns screen colours into print colours', () => {
    expect(forPrint('<line stroke="#5AA9FF"/><text fill="#e6e8eb"/><rect fill="#123456"/>'))
      .toBe('<line stroke="#1f5fbf"/><text fill="#1c1c1a"/><rect fill="#123456"/>')
  })
  it('undoes and redoes, joining changes with the same tag', () => {
    let h = start(1)
    h = change(h, 2); h = change(h, 3, 'typing'); h = change(h, 4, 'typing')
    expect(undo(h).present).toBe(2)
    expect(undo(undo(h)).present).toBe(1)
    expect(redo(undo(h)).present).toBe(4)
    expect(change(undo(h), 9).future).toEqual([])
  })
  it('also converts the rgb() colours the browser writes into styles', () => {
    expect(forPrint('<text style="fill: rgb(230, 232, 235);"/><text style="fill: rgb(154,161,171)"/>'))
      .toBe('<text style="fill: #1c1c1a;"/><text style="fill: #55555a"/>')
  })
  it('makes a chart figure with a title, setup and key', () => {
    const svg = figure('<svg/>', { width: 400, height: 200 }, 'Fig <5b> & more', 'Alg 3')
    expect(svg).toContain('Fig &lt;5b&gt; &amp; more')
    expect(svg).toContain('Alg 3')
    expect(svg).toContain('honest node accused')
    expect(svg).toContain('width="620"')
    expect(svg).not.toContain('>undefined<')
  })
  it('records the simulator with an exported result', () => {
    const sim = { rac_sim: 'abc', python: '3.12', numpy: '2.0' }
    expect(JSON.parse(resultJson(experiment, run, 'now', null, sim)).simulator).toEqual(sim)
    expect(JSON.parse(resultJson(experiment, run, 'now', null)).simulator).toBeNull()
  })
  it('writes CSV with blanks for undefined and 1-indexed nodes', () => {
    expect(estimatesCsv(run).split('\n').slice(0, 4)).toEqual(['step,node_1,node_2,node_3', '0,1,5,9', '1,2,4,9', '2,3,,9'])
    expect(accusationsCsv(run).split('\n')[3]).toBe('3,1,normal,2,normal,1a')
    expect(fileStem(' Fig 5(b): lie! ')).toBe('Fig-5-b-lie')
  })
})
