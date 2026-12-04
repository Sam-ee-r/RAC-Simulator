import { useCallback, useEffect, useRef, useState } from 'react'
import { getPreset, getPresets, postCheck, postRun, ServerDown } from './api'
import { addLink, addNode, MAX_F, MAX_NODES, moveNode, parseNetwork, removeLink, removeNode, saveText, type Draft, type Tool } from './edit'
import { fmt, honestAccusations, inputProblem, MAX_STEPS, out, STATE, undefinedFrom, type NodeState } from './model'
import NetworkView from './NetworkView'
import RunChart from './RunChart'
import type { Algorithm, Attacker, CheckReply, Network, PresetName, RunReply } from './types'

const EMPTY: Network = { nodes: [], links: [], f: 1 }
const VERDICT = { guaranteed: "Inside the paper's guarantees", outside: "Outside the paper's guarantees (you can still run it)", unverified: 'Not everything could be verified' }
const names = (ids: number[]) => ids.map((i) => i + 1).join(', ') || 'none'
const TOOLS: { tool: Tool; label: string }[] = [
  { tool: 'select', label: 'Select / move' }, { tool: 'node', label: 'Add node' },
  { tool: 'link', label: 'Add link' }, { tool: 'delete', label: 'Delete' },
]

export default function App() {
  const [presets, setPresets] = useState<PresetName[]>([])
  const [preset, setPreset] = useState('paper-fig5b')
  const [loads, setLoads] = useState(0)
  const [network, setNetwork] = useState<Network>(EMPTY)
  const [algorithm, setAlgorithm] = useState<Algorithm>(3)
  const [attackers, setAttackers] = useState<Attacker[]>([])
  const [steps, setSteps] = useState(120)
  const [selected, setSelected] = useState<number | null>(null)
  const [check, setCheck] = useState<CheckReply | null>(null)
  const [run, setRun] = useState<RunReply | null>(null)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [down, setDown] = useState(false)
  const [tool, setTool] = useState<Tool>('select')
  const [twoWay, setTwoWay] = useState(true)
  const [from, setFrom] = useState<number | null>(null)       // first end of a link being added
  const [fileError, setFileError] = useState('')
  const filePicker = useRef<HTMLInputElement>(null)

  const report = useCallback((e: unknown) => {
    if (e instanceof ServerDown) setDown(true)
    else setError(e instanceof Error ? e.message : String(e))
  }, [])

  const clearRun = () => { setRun(null); setStep(0); setPlaying(false); setError('') }

  const load = useCallback(async (name: string) => {
    try {
      const p = await getPreset(name)
      setPreset(name); setNetwork(p.network); setAlgorithm(p.algorithm); setAttackers([])
      setSelected(null); setFrom(null); setFileError(''); setCheck(null); setRun(null); setStep(0); setPlaying(false); setError('')
      setLoads((n) => n + 1); setDown(false)
    } catch (e) { report(e) }
  }, [report])

  useEffect(() => {
    getPresets().then(setPresets).catch(report)
    load('paper-fig5b')
  }, [load, report])

  const problem = inputProblem(network, attackers, steps)

  // moving a node does not change what is checked, so positions are left out of this key
  const checkKey = JSON.stringify([network.nodes.map((n) => n.value), network.links, network.f, algorithm, attackers])

  // live check shortly after the last change; replies for outdated input are dropped
  useEffect(() => {
    setCheck(null)
    if (inputProblem(network, attackers, 1)) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      postCheck(network, algorithm, attackers, abort.signal)
        .then((r) => { setCheck(r); setDown(false) })
        .catch((e) => { if (!abort.signal.aborted) report(e) })
    }, 300)
    return () => { clearTimeout(timer); abort.abort() }
  }, [checkKey, report])   // positions are deliberately not a reason to check again

  useEffect(() => {
    if (!playing || !run) return
    if (step >= run.steps) { setPlaying(false); return }
    const timer = setTimeout(() => setStep(step + 1), 350)
    return () => clearTimeout(timer)
  }, [playing, step, run])

  async function start() {
    setBusy(true); clearRun()
    try { setRun(await postRun(network, algorithm, attackers, steps)); setDown(false) }
    catch (e) { report(e) }
    finally { setBusy(false) }
  }

  const changeNetwork = (n: Network) => { setNetwork(n); clearRun() }
  const changeAttackers = (a: Attacker[]) => { setAttackers(a); clearRun() }
  const patch = (node: number, change: Partial<Attacker>) =>
    changeAttackers(attackers.map((a) => (a.node === node ? { ...a, ...change } : a)))
  const addAttacker = (node: number) =>
    changeAttackers([...attackers, { node, at: 3, lie: 4, recipients: out(network, node) }])
  const attackerIds = attackers.map((a) => a.node)

  const draft: Draft = { network, attackers }
  const apply = (d: Draft) => {
    if (d === draft) return
    setNetwork(d.network); setAttackers(d.attackers); clearRun()
  }
  const pickTool = (t: Tool) => { setTool(t); setFrom(null) }
  const deleteNode = (i: number) => { apply(removeNode(draft, i)); setSelected(null); setFrom(null) }
  const onNode = (i: number) => {
    if (tool === 'delete') deleteNode(i)
    else if (tool === 'link') {
      if (from === null) setFrom(i)
      else { apply(addLink(draft, from, i, twoWay)); setFrom(null) }
    } else setSelected(i)
  }
  const onPane = (x: number, y: number) => {
    if (tool !== 'node') { setSelected(null); setFrom(null) }
    else if (network.nodes.length < MAX_NODES) { apply(addNode(draft, x, y)); setSelected(network.nodes.length) }
  }

  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setTool('select'); setFrom(null) } }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])

  function save() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([saveText(network)], { type: 'application/json' }))
    link.download = 'network.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 0)
  }

  async function open(file: File) {
    try {
      const net = parseNetwork(await file.text())
      setNetwork(net); setAttackers([]); setSelected(null); setFrom(null); setCheck(null)
      setFileError(''); clearRun(); setLoads((n) => n + 1)
    } catch (e) { setFileError(e instanceof Error ? e.message : String(e)) }
  }

  const hint = {
    select: 'Click a node to set its value or make it an attacker. Drag to move it.',
    node: network.nodes.length < MAX_NODES ? 'Click empty space to place a node.' : `The limit is ${MAX_NODES} nodes.`,
    link: from === null ? 'Click the node the link starts at.' : `From node ${from + 1}: click the other node (Esc cancels).`,
    delete: 'Click a node or a link to delete it. A two-way link goes in both directions.',
  }[tool]
  const accusations = run ? honestAccusations(run, step) : []

  return (
    <div className="flex h-full flex-col gap-2 p-2">
      <header className="flex items-baseline gap-3 px-1">
        <h1 className="text-lg font-bold">RAC network builder</h1>
        <span className="text-neutral-500">Resilient average consensus, Yuan and Ishii</span>
      </header>
      {down && (
        <div role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2">
          The server is not running. Start it with <code>python webapp/run.py</code>, then{' '}
          <button className="underline" onClick={() => { getPresets().then(setPresets).catch(report); load(preset) }}>try again</button>.
        </div>
      )}

      {/* wide: three columns; narrow: drawing and chart on top, side panels under them */}
      <div className="grid min-h-0 flex-1 grid-cols-2 auto-rows-max content-start gap-2 overflow-y-auto lg:auto-rows-auto lg:grid-cols-[250px_minmax(0,1fr)_280px] lg:content-stretch lg:overflow-hidden">
        <aside className="flex flex-col gap-2 lg:overflow-y-auto">
          <section className="panel">
            <h2 className="heading">Network</h2>
            <select aria-label="Preset" className="field" value={preset} onChange={(e) => load(e.target.value)}>
              {presets.map((p) => <option key={p.name} value={p.name}>{p.title}</option>)}
            </select>
            {preset.startsWith('random-') && <button className="btn mt-2 w-full" onClick={() => load(preset)}>Another random graph</button>}
            <div className="mt-2 grid grid-cols-2 gap-1" role="group" aria-label="Editing tool">
              {TOOLS.map((t) => (
                <button key={t.tool} aria-pressed={tool === t.tool} onClick={() => pickTool(t.tool)}
                  className={tool === t.tool ? 'rounded-md border border-neutral-900 bg-neutral-900 px-2 py-1 text-white' : 'btn !px-2'}>{t.label}</button>
              ))}
            </div>
            {tool === 'link' && (
              <label className="mt-2 flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={twoWay} onChange={(e) => setTwoWay(e.target.checked)} />
                Two-way link (both directions)
              </label>
            )}
            <p className="mt-2 text-xs text-neutral-500">{hint}</p>
            <div className="mt-2 flex gap-1">
              <button className="btn flex-1 !px-2" disabled={network.nodes.length === 0} onClick={save}>Save file</button>
              <button className="btn flex-1 !px-2" onClick={() => filePicker.current?.click()}>Open file</button>
              <input ref={filePicker} type="file" accept=".json,application/json" className="hidden" aria-label="Network file"
                onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) open(file) }} />
            </div>
            {fileError && <p role="alert" className="mt-1 text-xs text-red-700">{fileError}</p>}
            {selected !== null && network.nodes[selected] ? (
              <div className="mt-3 border-t border-neutral-200 pt-2">
                <div className="mb-1 font-semibold">Node {selected + 1}</div>
                <label className="block text-xs text-neutral-500">Starting value
                  <input type="number" className="field text-sm text-neutral-900" value={Number.isNaN(network.nodes[selected].value) ? '' : network.nodes[selected].value}
                    onChange={(e) => changeNetwork({ ...network, nodes: network.nodes.map((n, i) => (i === selected ? { ...n, value: e.target.valueAsNumber } : n)) })} />
                </label>
                <div className="mt-1 text-xs text-neutral-500">Sends to: {names(out(network, selected))}</div>
                {!attackerIds.includes(selected) &&
                  <button className="btn mt-2 w-full" disabled={out(network, selected).length === 0} onClick={() => addAttacker(selected)}>Make attacker</button>}
                <button className="btn mt-1 w-full" onClick={() => deleteNode(selected)}>Delete node</button>
              </div>
            ) : null}
          </section>

          <section className="panel">
            <h2 className="heading">Attackers</h2>
            {attackers.length === 0 && <p className="text-xs text-neutral-500">None. Every node follows the protocol.</p>}
            {attackers.map((a) => (
              <div key={a.node} className="mb-3 border-b border-neutral-200 pb-3 last:mb-0 last:border-0 last:pb-0">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Node {a.node + 1}</span>
                  <button className="text-xs underline" onClick={() => changeAttackers(attackers.filter((b) => b.node !== a.node))}>remove</button>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-2 text-xs text-neutral-500">
                  <label>Lies at step
                    <input type="number" min={0} className="field text-sm text-neutral-900" value={Number.isNaN(a.at) ? '' : a.at} onChange={(e) => patch(a.node, { at: e.target.valueAsNumber })} />
                  </label>
                  <label>Lie size
                    <input type="number" className="field text-sm text-neutral-900" value={Number.isNaN(a.lie) ? '' : a.lie} onChange={(e) => patch(a.node, { lie: e.target.valueAsNumber })} />
                  </label>
                </div>
                <div className="mt-2 text-xs text-neutral-500">Lies to</div>
                <div className="flex flex-wrap gap-x-3">
                  {out(network, a.node).map((r) => (
                    <label key={r} className="flex items-center gap-1">
                      <input type="checkbox" checked={a.recipients.includes(r)}
                        onChange={(e) => patch(a.node, { recipients: e.target.checked ? [...a.recipients, r].sort((x, y) => x - y) : a.recipients.filter((x) => x !== r) })} />
                      {r + 1}
                    </label>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <button className="btn flex-1" onClick={() => patch(a.node, { recipients: out(network, a.node) })}>Lie to all</button>
                  <button className="btn flex-1" onClick={() => patch(a.node, { recipients: out(network, a.node).slice(-1) })}>Lie to one</button>
                </div>
              </div>
            ))}
          </section>
        </aside>

        <main className="order-first col-span-2 flex flex-col lg:min-h-0 gap-2 lg:order-none lg:col-span-1">
          <div className="panel h-[420px] shrink-0 !p-0 lg:h-auto lg:min-h-0 lg:flex-[3] lg:shrink">
            <NetworkView key={loads} network={network} attackers={attackerIds} run={run} step={step}
              selected={tool === 'link' ? from : selected} tool={tool} onNode={onNode} onPane={onPane}
              onLink={(a, b) => { if (tool === 'delete') apply(removeLink(draft, a, b)) }}
              onMove={(i, x, y) => setNetwork((n) => moveNode(n, i, x, y))} />
            </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs">
              {(Object.keys(STATE) as NodeState[]).map((k) => (
                <div key={k} className="flex items-center gap-1.5">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 text-[9px] font-bold"
                    style={{ borderColor: STATE[k].colour, background: k === 'normal' ? '#fff' : STATE[k].colour, color: k === 'accused' ? '#191919' : '#fff' }}>{STATE[k].mark}</span>
                  {STATE[k].label}
                </div>
              ))}
              <div className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-[#8a5a00]" />Accusation of an honest node</div>
          </div>
          <div className="panel flex h-[320px] shrink-0 flex-col lg:h-auto lg:min-h-0 lg:flex-[2] lg:shrink">
            {run ? (
              <>
                <div className="flex items-center gap-2">
                  <button className="btn w-20" onClick={() => { if (!playing && step >= run.steps) setStep(0); setPlaying(!playing) }}>{playing ? 'Pause' : 'Play'}</button>
                  <button className="btn" aria-label="Back one step" disabled={step === 0} onClick={() => { setPlaying(false); setStep(step - 1) }}>‹</button>
                  <button className="btn" aria-label="Forward one step" disabled={step === run.steps} onClick={() => { setPlaying(false); setStep(step + 1) }}>›</button>
                  <input aria-label="Step" type="range" className="flex-1" min={0} max={run.steps} value={step} onChange={(e) => { setPlaying(false); setStep(Number(e.target.value)) }} />
                  <span className="w-24 text-right tabular-nums">step {step} / {run.steps}</span>
                </div>
                <div className="min-h-0 flex-1"><RunChart network={network} run={run} step={step} selected={selected} onStep={(s) => { setPlaying(false); setStep(s) }} /></div>
                <div className="text-xs text-neutral-500">Each line is one node's estimate; dashed lines are attackers. Colours show each node's state at the end of the run.
                  {undefinedFrom(run).map((u) => <span key={u.node} className="ml-2 font-semibold text-neutral-900">Node {u.node + 1}: estimate undefined from step {u.step}.</span>)}
                </div>
              </>
            ) : <p className="m-auto text-neutral-500">Press Run to see the estimates over time.</p>}
          </div>
        </main>

        <aside className="flex flex-col gap-2 lg:overflow-y-auto">
          <section className="panel">
            <h2 className="heading">Check and run</h2>
            <div className="grid grid-cols-2 gap-2 text-xs text-neutral-500">
              <label>Algorithm
                <select className="field text-sm text-neutral-900" value={algorithm} onChange={(e) => { setAlgorithm(Number(e.target.value) as Algorithm); clearRun() }}>
                  <option value={1}>1: averaging</option><option value={2}>2: shared</option><option value={3}>3: distributed</option>
                </select>
              </label>
              <label>f (attacker limit)
                <input type="number" min={0} max={MAX_F} className="field text-sm text-neutral-900" value={network.f}
                  onChange={(e) => { const f = e.target.valueAsNumber; if (f >= 0 && f <= MAX_F) changeNetwork({ ...network, f: Math.round(f) }) }} />
              </label>
              <label className="col-span-2">Steps
                <input type="number" min={1} max={MAX_STEPS} className="field text-sm text-neutral-900" value={Number.isNaN(steps) ? '' : steps} onChange={(e) => { setSteps(e.target.valueAsNumber); clearRun() }} />
              </label>
            </div>
            {algorithm === 1 && <p className="mt-2 text-xs text-neutral-500">Algorithm 1 has no detector of its own, so it runs with perfect detection.</p>}
            <button className="btn-primary mt-3 w-full" disabled={busy || problem !== null} onClick={start}>{busy ? 'Running…' : 'Run'}</button>
            {(problem || error) && <p role="alert" className="mt-2 text-xs text-red-700">{problem ?? error}</p>}
          </section>

          {run && (
            <section className="panel">
              <h2 className="heading">Result</h2>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt className="text-neutral-500">Correct average</dt><dd className="font-semibold">{fmt(run.target)}</dd>
                <dt className="text-neutral-500">Final error</dt><dd className="font-semibold">{fmt(run.summary.final_error)}</dd>
                <dt className="text-neutral-500">Attackers flagged</dt><dd className="font-semibold">{names(run.summary.attackers_flagged)}</dd>
                <dt className="text-neutral-500">Honest accused</dt><dd className="font-semibold">{run.summary.honest_accused.length ? '⚠ ' : ''}{names(run.summary.honest_accused)}</dd>
              </dl>
              {accusations.length > 0 && (
                <>
                  <h3 className="heading mt-3">Honest accusations up to step {step}</h3>
                  <ul className="max-h-40 overflow-y-auto text-xs">
                    {accusations.map((e) => <li key={`${e.by}-${e.whom}`}>Step {e.step}: node {e.by + 1} accused node {e.whom + 1} ({e.reason})</li>)}
                  </ul>
                </>
              )}
            </section>
          )}

          <section className="panel">
            <h2 className="heading">Paper's conditions</h2>
            {!check ? <p className="text-xs text-neutral-500">{network.nodes.length === 0 || inputProblem(network, attackers, 1) ? 'Nothing to check yet.' : 'Checking…'}</p> : (
              <>
                <p className="mb-2 font-semibold">{VERDICT[check.verdict]}</p>
                <ul className="space-y-2">
                  {check.checks.map((c) => (
                    <li key={c.name}>
                      <span className={`mr-1 rounded px-1 text-[10px] font-bold ${c.passed === true ? 'bg-green-100 text-green-900' : c.passed === false ? 'bg-red-100 text-red-900' : 'bg-neutral-200'}`}>
                        {c.passed === true ? 'PASS' : c.passed === false ? 'FAIL' : '????'}
                      </span>
                      {c.name}<div className="text-xs text-neutral-500">{c.detail}</div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
