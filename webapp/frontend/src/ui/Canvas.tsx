import { useState } from 'react'
import { MAX_NODES, type Tool } from '../edit'
import { STATE, type NodeState } from '../model'
import NetworkView from '../NetworkView'
import type { CheckReply, LogEntry, Network, RunReply } from '../types'
import { Dot } from './common'

export const TOOLS: { tool: Tool; label: string; key: string }[] = [
  { tool: 'select', label: 'Select', key: 'V' }, { tool: 'node', label: 'Add node', key: 'N' },
  { tool: 'link', label: 'Add link', key: 'L' }, { tool: 'delete', label: 'Delete', key: 'D' },
]

interface Props {
  view: number; network: Network; attackers: number[]; run: RunReply | null; step: number; selected: number | null
  tool: Tool; twoWay: boolean; from: number | null; check: CheckReply | null; accusations: LogEntry[]
  setTool: (t: Tool) => void; setTwoWay: (v: boolean) => void
  onNode: (i: number) => void; onPane: (x: number, y: number) => void; onLink: (a: number, b: number) => void
  onMove: (i: number, x: number, y: number) => void; onMoveStart: () => void; onGuide: () => void; onToggleAttacker: (i: number) => void
}

export default function Canvas(p: Props) {
  const [open, setOpen] = useState(false)
  const failed = p.check?.checks.filter((c) => c.passed === false).length ?? 0
  const badge = !p.check ? { text: p.network.nodes.length ? 'Checking…' : 'Nothing to check', cls: 'border-neutral-300 bg-white' }
    : failed ? { text: `⚠ ${failed} ${failed === 1 ? 'condition fails' : 'conditions fail'}`, cls: 'border-amber-400 bg-amber-50' }
    : p.check.verdict === 'unverified' ? { text: '? Not fully verified', cls: 'border-neutral-300 bg-neutral-100' }
    : { text: "✓ Meets the paper's conditions", cls: 'border-green-400 bg-green-50' }
  const hint = {
    select: '',
    node: p.network.nodes.length < MAX_NODES ? 'Click empty space to place a node' : `The limit is ${MAX_NODES} nodes`,
    link: p.from === null ? 'Click the node the link starts at' : `From node ${p.from + 1}: click the other node`,
    delete: 'Click a node or link to delete it',
  }[p.tool]

  return (
    <div className="panel relative flex h-full flex-col">
      <div className="relative z-20 flex flex-wrap items-center gap-1 border-b border-neutral-200 p-1">
      <div className="flex flex-wrap items-center gap-1">
        <div role="toolbar" aria-label="Editing tools" className="flex gap-1 ">
          {TOOLS.map((t) => (
            <button key={t.tool} aria-pressed={p.tool === t.tool} title={`${t.label} (${t.key})`} onClick={() => p.setTool(t.tool)}
              className={p.tool === t.tool ? 'btn-dark !px-2' : 'btn !border-transparent !px-2'}>{t.label}</button>
          ))}
        </div>
        {p.tool === 'link' && <label className="flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[13px]"><input type="checkbox" checked={p.twoWay} onChange={(e) => p.setTwoWay(e.target.checked)} />Two-way</label>}
        {hint && <span className="rounded-md bg-neutral-900 px-2 py-1 text-[13px] text-white">{hint}</span>}
      </div>
      <div className="relative ml-auto">
        <button className={`rounded-full border px-3 py-1 text-[13px] font-medium ${badge.cls}`} aria-expanded={open} disabled={!p.check} onClick={() => setOpen(!open)}>{badge.text} {p.check ? (open ? '▴' : '▾') : ''}</button>
        {open && p.check && (
          <ul className="panel absolute right-0 top-full z-30 mt-1 max-h-72 w-80 space-y-2 overflow-y-auto p-3 text-sm shadow-lg">
            {p.check.checks.map((c) => (
              <li key={c.name}>
                <b>{c.passed === true ? '✓' : c.passed === false ? '✗ Fails:' : '?'}</b> {c.name}
                <div className="muted">{c.detail}</div>
              </li>
            ))}
            {p.check.verdict === 'outside' && <li className="muted">You can still run it. The paper gives no guarantee for this case.</li>}
            <li><button className="link" onClick={() => { setOpen(false); p.onGuide() }}>What do these conditions mean?</button></li>
          </ul>
        )}
      </div>
      </div>
      <div className="min-h-0 flex-1">
        <NetworkView key={p.view} network={p.network} attackers={p.attackers} run={p.run} step={p.step}
        selected={p.tool === 'link' ? p.from : p.selected} tool={p.tool} accusations={p.accusations}
        onNode={p.onNode} onPane={p.onPane} onToggleAttacker={p.onToggleAttacker} onLink={p.onLink} onMove={p.onMove} onMoveStart={p.onMoveStart} />
      </div>
      {p.network.nodes.length === 0 && <p className="muted pointer-events-none absolute inset-x-0 top-1/3 flex items-center justify-center">Empty canvas. Choose Add node, or pick a preset.</p>}
      <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-neutral-200 px-3 py-1.5 text-xs">
        {(Object.keys(STATE) as NodeState[]).map((k) => <span key={k} className="flex items-center gap-1"><Dot state={k} />{STATE[k].label}</span>)}
        <span className="flex items-center gap-1"><span className="w-4 border-t-2 border-dashed border-[#8a5a00]" />Accusation</span>
      </div>
    </div>
  )
}
