import { Shuffle } from 'lucide-react'
import { useState } from 'react'
import { MAX_F, MAX_NODES } from '../edit'
import type { Experiment } from '../experiment'
import { MAX_STEPS, out, type Problem } from '../model'
import type { Algorithm, Attacker, PresetName } from '../types'
import { Dot, Fault, NumberField, Section } from './common'

export type Tab = 'Network' | 'Attack' | 'Settings'

interface Props {
  open: Record<Tab, boolean>
  onToggle: (t: Tab) => void
  exp: Experiment
  presets: PresetName[]
  busy: boolean
  canCompare: boolean
  onPreset: (name: string) => void
  onChange: (next: Experiment, tag?: string) => void
  onSelect: (node: number) => void
  onCompare: () => void
  problem: Problem | null
  onAddNode: () => void
  onAddLink: (from: number, to: number, twoWay: boolean) => void
}

/** Link form, so a network can be built without the pointer. */
function LinkForm({ count, onAdd }: { count: number; onAdd: Props['onAddLink'] }) {
  const [from, setFrom] = useState(0)
  const [to, setTo] = useState(1)
  const [both, setBoth] = useState(true)
  const a = Math.min(from, count - 1), b = Math.min(to, count - 1)
  const pick = (label: string, value: number, set: (n: number) => void) => (
    <label className="muted block">{label}
      <select className="field mt-0.5" value={value} onChange={(e) => set(Number(e.target.value))}>
        {Array.from({ length: count }, (_, i) => <option key={i} value={i}>Node {i + 1}</option>)}
      </select>
    </label>
  )
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">{pick('Link from', a, setFrom)}{pick('to', b, setTo)}</div>
      <div className="mt-2 flex items-center justify-between">
        <label className="muted flex items-center gap-1.5"><input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} />Two-way</label>
        <button className="btn" disabled={a === b} onClick={() => onAdd(a, b, both)}>Add link</button>
      </div>
    </div>
  )
}

/** All starting values as one block of text, for networks too large for a box per node. */
function ValueList({ values, onApply }: { values: number[]; onApply: (v: number[]) => void }) {
  const [text, setText] = useState(() => values.join(', '))
  const [fault, setFault] = useState('')
  const apply = () => {
    const parts = text.split(/[\s,;]+/).filter(Boolean).map(Number)
    if (parts.length !== values.length) return setFault(`Give ${values.length} values; there are ${parts.length}.`)
    if (parts.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)) return setFault('Every value must be a number between -1000000 and 1000000.')
    setFault(''); onApply(parts)
  }
  return (
    <div className="space-y-1">
      <textarea aria-label="Starting values, in node order" className="field num h-32 !text-[13px]" value={text} onChange={(e) => setText(e.target.value)} />
      <p className="muted">In node order, separated by commas, spaces or new lines.</p>
      {fault && <Fault text={fault} />}
      <button className="btn" onClick={apply}>Apply values</button>
    </div>
  )
}

export default function LeftPanel({ open, onToggle, exp, presets, busy, canCompare, onPreset, onChange, onSelect, onCompare, problem, onAddNode, onAddLink }: Props) {
  const { network, attackers } = exp
  // a loaded preset names the experiment; renaming it clears the choice
  const loaded = presets.find((p) => exp.name === p.title || exp.name.startsWith(`${p.title}, seed `))?.name ?? ''
  const patch = (node: number, change: Partial<Attacker>, tag?: string) =>
    onChange({ ...exp, attackers: attackers.map((a) => (a.node === node ? { ...a, ...change } : a)) }, tag)
  const setValues = (values: number[], tag?: string) =>
    onChange({ ...exp, network: { ...network, nodes: network.nodes.map((n, i) => ({ ...n, value: values[i] })) } }, tag)
  const warn = (t: Tab) => problem?.tab === t ? <span className="text-attacker" aria-label="has a problem">●</span> : null
  const count = (n: number) => <span className="num text-xs text-ink-2">{n}</span>

  return (
    <aside aria-label="Setup" className="panel flex min-h-0 flex-col overflow-y-auto">
      <Section title="Network" open={open.Network} onToggle={() => onToggle('Network')} badge={<>{warn('Network')}{count(network.nodes.length)}</>}>
        <label className="muted block">Start from
          <select aria-label="Preset" className="field mt-0.5" value={loaded} onChange={(e) => e.target.value && onPreset(e.target.value)}>
            <option value="">Choose a preset…</option>
            {presets.map((p) => <option key={p.name} value={p.name}>{p.title}</option>)}
          </select>
        </label>
        {loaded.startsWith('random-') && <button className="btn w-full" onClick={() => onPreset(loaded)}><Shuffle size={15} aria-hidden="true" />Another random graph</button>}
        <p className="muted"><span className="num text-ink">{network.nodes.length}</span> nodes, <span className="num text-ink">{network.links.length}</span> one-way links. Draw on the canvas, or build here.</p>
        {problem?.tab === 'Network' && <Fault text={problem.message} />}
        <button className="btn" disabled={network.nodes.length >= MAX_NODES} onClick={onAddNode}>Add a node</button>
        {network.nodes.length > 1 && <LinkForm count={network.nodes.length} onAdd={onAddLink} />}
        {network.nodes.length > 0 && (
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <h3 className="text-sm font-medium">Starting values</h3>
              <button className="link" onClick={() => setValues(network.nodes.map(() => Math.floor(Math.random() * 21) - 10))}>Randomise</button>
            </div>
            {network.nodes.length > 12
              ? <ValueList key={network.nodes.map((n) => n.value).join()} values={network.nodes.map((n) => n.value)} onApply={(v) => setValues(v)} />
              : <div className="grid grid-cols-3 gap-2">
                {network.nodes.map((n, i) => (
                  <label key={i} className="muted">Node {i + 1}
                    <input type="number" className="field num mt-0.5" value={Number.isNaN(n.value) ? '' : n.value} onFocus={() => onSelect(i)}
                      onChange={(e) => setValues(network.nodes.map((m, j) => (j === i ? e.target.valueAsNumber : m.value)), `value-${i}`)} />
                  </label>
                ))}
              </div>}
          </div>
        )}
      </Section>

      <Section title="Attack" open={open.Attack} onToggle={() => onToggle('Attack')} badge={<>{warn('Attack')}{count(attackers.length)}</>}>
        <p className="muted">{attackers.length === 0 ? 'No attackers yet. ' : ''}Click a node on the canvas, then <b className="font-medium text-ink">Make attacker</b>, or press A.</p>
        {attackers.map((a) => (
          <div key={a.node} className="rounded-md border border-line bg-base/50 p-2.5">
            <div className="flex items-center justify-between">
              <button className="flex items-center gap-2 font-medium" onClick={() => onSelect(a.node)}><Dot state="attacker" />Node {a.node + 1} lies</button>
              <button className="link" onClick={() => onChange({ ...exp, attackers: attackers.filter((b) => b.node !== a.node) })}>Remove</button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <NumberField label="At step" min={0} value={a.at} onChange={(at) => patch(a.node, { at }, `at-${a.node}`)} />
              <NumberField label="Size of lie" value={a.lie} onChange={(lie) => patch(a.node, { lie }, `lie-${a.node}`)} />
            </div>
            {problem?.tab === 'Attack' && (problem.attacker === a.node || problem.attacker === undefined) && <div className="mt-1"><Fault text={problem.message} /></div>}
            <div className="muted mt-2">Who hears the lie</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {out(network, a.node).map((r) => {
                const on = a.recipients.includes(r)
                return (
                  <button key={r} aria-pressed={on} className={on ? 'btn-on num !px-2' : 'btn num !px-2'}
                    onClick={() => patch(a.node, { recipients: on ? a.recipients.filter((x) => x !== r) : [...a.recipients, r].sort((x, y) => x - y) })}>{r + 1}</button>
                )
              })}
            </div>
            <div className="mt-2 flex gap-3">
              <button className="link" onClick={() => patch(a.node, { recipients: out(network, a.node) })}>All neighbours</button>
              <button className="link" onClick={() => patch(a.node, { recipients: out(network, a.node).slice(-1) })}>Only one</button>
            </div>
          </div>
        ))}
        <button className="btn w-full" disabled={!canCompare || busy} onClick={onCompare}>Compare: all neighbours vs only one</button>
        <p className="muted">Runs this attack twice, changing only who hears the lie.</p>
      </Section>

      <Section title="Algorithm and settings" open={open.Settings} onToggle={() => onToggle('Settings')} badge={<>{warn('Settings')}<span className="num text-xs text-ink-2">Alg {exp.algorithm}</span></>}>
        <label className="muted block">Algorithm
          <select aria-label="Algorithm" className="field mt-0.5" value={exp.algorithm} onChange={(e) => onChange({ ...exp, algorithm: Number(e.target.value) as Algorithm })}>
            <option value={1}>1: averaging, perfect detection</option>
            <option value={2}>2: shared detection</option>
            <option value={3}>3: distributed detection</option>
          </select>
        </label>
        <NumberField label="f, the number of attackers to withstand" min={0} max={MAX_F} value={network.f}
          onChange={(f) => { if (f >= 0 && f <= MAX_F) onChange({ ...exp, network: { ...network, f: Math.round(f) } }) }} />
        <NumberField label={`Steps (1 to ${MAX_STEPS})`} min={1} max={MAX_STEPS} value={exp.steps} onChange={(steps) => onChange({ ...exp, steps }, 'steps')} />
        {problem?.tab === 'Settings' && <Fault text={problem.message} />}
      </Section>
    </aside>
  )
}
