import { CirclePlus, Eye, MousePointer2, ShieldAlert, ShieldCheck, ShieldQuestion, Spline, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MAX_NODES, type Tool } from '../edit'
import { fmt, STATE, type NodeState } from '../model'
import { spread } from '../motion'
import NetworkView from '../NetworkView'
import type { Attacker, CheckReply, LogEntry, Network, RunReply } from '../types'
import { Dot } from './common'

export const TOOLS: { tool: Tool; label: string; key: string; Icon: typeof MousePointer2 }[] = [
  { tool: 'select', label: 'Select', key: 'V', Icon: MousePointer2 }, { tool: 'node', label: 'Add node', key: 'N', Icon: CirclePlus },
  { tool: 'link', label: 'Add link', key: 'L', Icon: Spline }, { tool: 'delete', label: 'Delete', key: 'D', Icon: Trash2 },
]

const SHORT: Record<NodeState, string> = { normal: 'Normal', attacker: 'Attacker', caught: 'Detected', accused: 'Accused', undefined: 'Undefined', flagged: 'Detected by it' }
const rank = (passed: boolean | null) => (passed === false ? 0 : passed === null ? 1 : 2)
const Deceived = () => <span className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px] bg-attacker" aria-hidden="true" />

interface Props {
  view: number; network: Network; attackers: number[]; run: RunReply | null; step: number; selected: number | null
  tool: Tool; twoWay: boolean; from: number | null; check: CheckReply | null; accusations: LogEntry[]
  setTool: (t: Tool) => void; setTwoWay: (v: boolean) => void
  onNode: (i: number) => void; onPane: (x: number, y: number) => void; onLink: (a: number, b: number) => void
  onMove: (i: number, x: number, y: number) => void; onMoveStart: () => void; onGuide: () => void
  onStart: (preset: string) => void
  /** the setup cannot be checked until this is fixed */
  unchecked: string | null
  splits: Record<number, number>; deceived: Record<number, number>; liars: Attacker[]; travel: number; card: ReactNode; viewAs: number | null; setViewAs: (n: number | null) => void
}

export default function Canvas(p: Props) {
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState(false)
  const conditionsBox = useRef<HTMLDivElement>(null)
  // the conditions list closes with Esc or a click elsewhere, and focus returns to its badge
  useEffect(() => {
    if (!open) return
    const box = conditionsBox.current
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box?.querySelector('button')?.focus() } }
    const click = (e: PointerEvent) => { if (box && !box.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', click)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', click) }
  }, [open])
  const dense = p.network.nodes.length > 16
  useEffect(() => {
    if (!key) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setKey(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [key])
  const failed = p.check?.checks.filter((c) => c.passed === false).length ?? 0
  const badge = !p.check ? { text: !p.network.nodes.length ? 'Nothing to check' : p.unchecked ? 'Not checked: fix the setup' : 'Checking…', cls: 'border-line text-ink-2', Icon: ShieldQuestion }
    : failed ? { text: `${failed} ${failed === 1 ? 'condition fails' : 'conditions fail'}`, cls: 'border-accused/60 text-accused', Icon: ShieldAlert }
    : p.check.verdict === 'unverified' ? { text: 'Not fully verified', cls: 'border-line text-ink-2', Icon: ShieldQuestion }
    : { text: "Meets the paper's conditions", cls: 'border-accent/50 text-accent', Icon: ShieldCheck }
  const hint = {
    select: '',
    node: p.network.nodes.length < MAX_NODES ? 'Click empty space to place a node' : `The limit is ${MAX_NODES} nodes`,
    link: p.from === null ? 'Click the node the link starts at' : `From node ${p.from + 1}: click the other node`,
    delete: 'Click a node or link to delete it',
  }[p.tool]

  return (
    <div className="panel @container relative flex h-full flex-col">
      <div className="relative z-20 flex flex-wrap items-center gap-1 border-b border-line px-1.5 py-1">
        <div role="toolbar" aria-label="Editing tools" className="flex gap-0.5">
          {TOOLS.map(({ tool, label, key, Icon }) => (
            <button key={tool} aria-pressed={p.tool === tool} aria-label={label} title={`${label} (${key})`} onClick={() => p.setTool(tool)}
              className={p.tool === tool ? 'btn-on !px-2' : 'btn-ghost'}><Icon size={15} aria-hidden="true" /><span className="hidden @[700px]:inline">{label}</span></button>
          ))}
        </div>
        {p.tool === 'link' && <label className="muted flex items-center gap-1.5 px-1"><input type="checkbox" checked={p.twoWay} onChange={(e) => p.setTwoWay(e.target.checked)} />Two-way</label>}
        {hint && <span className="muted px-1">{hint}</span>}
        {p.run && (
          <label className={`ml-1 flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[13px] ${p.viewAs !== null ? 'border-accent/60 text-accent' : 'border-line text-ink-2'}`}>
            <Eye size={15} aria-hidden="true" />View as
            <select aria-label="View the network as one node sees it" className="bg-transparent text-ink outline-none" value={p.viewAs ?? ''}
              onChange={(e) => p.setViewAs(e.target.value === '' ? null : Number(e.target.value))}>
              <option value="">everyone</option>
              {p.network.nodes.map((_, i) => <option key={i} value={i}>node {i + 1}</option>)}
            </select>
          </label>
        )}
        <div ref={conditionsBox} className="relative ml-auto">
          <button className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] ${badge.cls}`} aria-expanded={open} disabled={!p.check}
            title={!p.check && p.unchecked ? p.unchecked : undefined} onClick={() => setOpen(!open)}>
            <badge.Icon size={15} aria-hidden="true" />{badge.text}
          </button>
          {open && p.check && (
            <ul className="panel absolute right-0 top-full z-30 mt-1 max-h-72 w-80 space-y-2 overflow-y-auto p-3 text-[13px] shadow-[0_8px_24px_rgb(0_0_0/0.45)]">
              {[...p.check.checks].sort((a, b) => rank(a.passed) - rank(b.passed)).map((c) => (
                <li key={c.name} className="flex gap-2">
                  <span className={`num w-8 shrink-0 ${c.passed === true ? 'text-accent' : c.passed === false ? 'text-accused' : 'text-ink-2'}`}>{c.passed === true ? 'pass' : c.passed === false ? 'fail' : '?'}</span>
                  <div>{c.name}<div className="text-ink-2">{c.detail}</div></div>
                </li>
              ))}
              {p.check.verdict === 'outside' && <li className="muted">You can still run it. The paper gives no guarantee for this case.</li>}
              <li><button className="link" onClick={() => { setOpen(false); p.onGuide() }}>What do these conditions mean?</button></li>
            </ul>
          )}
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <NetworkView key={p.view} network={p.network} attackers={p.attackers} splits={p.splits} deceived={p.deceived} liars={p.liars} travel={p.travel} run={p.run} step={p.step}
          selected={p.tool === 'link' ? p.from : p.selected} viewAs={p.run ? p.viewAs : null} tool={p.tool} accusations={p.accusations}
          card={p.tool === 'select' ? p.card : null}
          onNode={p.onNode} onPane={p.onPane} onLink={p.onLink} onMove={p.onMove} onMoveStart={p.onMoveStart} />
        {p.run && p.viewAs === null && dense && (
          <p className="pointer-events-none absolute bottom-2 left-2 max-w-sm rounded-md border border-line bg-panel/90 px-2.5 py-1.5 text-[13px] text-ink-2">
            Large network: {p.attackers.length || p.selected !== null ? 'only messages from attackers and the selected node are drawn.' : 'select a node to see its messages and value.'}
          </p>
        )}
        {p.run && p.viewAs !== null && (
          <p className="pointer-events-none absolute bottom-2 left-2 max-w-sm rounded-md border border-accent/40 bg-panel/90 px-2.5 py-1.5 text-[13px]">
            Seen by node {p.viewAs + 1}: it knows only whom it has detected and the values of the nodes it hears from. It cannot tell an attacker from an honest node it detected.
          </p>
        )}
        {p.network.nodes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="panel max-w-sm p-4 text-center">
              <h2 className="font-medium">Start an experiment</h2>
              <p className="muted mt-1">Use the tools above to draw a network, or start from one of these.</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button className="btn" onClick={() => p.onStart('paper-fig5b')}>Paper Fig. 5(b)</button>
                <button className="btn" onClick={() => p.onStart('random-8')}>Random graph</button>
                <button className="btn" onClick={() => p.setTool('node')}>Draw my own</button>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="relative flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-3 py-1 text-xs text-ink-2">
        {((p.run && p.viewAs !== null ? ['normal', 'flagged', 'undefined'] : ['normal', 'attacker', 'caught', 'accused']) as NodeState[])
          .map((k) => <span key={k} className="flex items-center gap-1.5"><Dot state={k} size={13} />{k === 'flagged' && p.viewAs !== null ? `Detected by node ${p.viewAs + 1}` : SHORT[k]}</span>)}
        {!(p.run && p.viewAs !== null) && <span className="flex items-center gap-1.5"><Deceived />Hears the lie</span>}
        {p.run && p.viewAs === null && (() => {
          const s = spread(p.run, p.step)
          return (
            <span title="Largest minus smallest estimate of the honest nodes; zero means they agree" className="num ml-auto whitespace-nowrap text-ink">
              <span className="text-ink-2">spread </span>{s === null ? 'undefined' : fmt(s)}
            </span>
          )
        })()}
        <button className={`link !text-xs ${p.run && p.viewAs === null ? '' : 'ml-auto'}`} aria-expanded={key} onClick={() => setKey(!key)}>Full key</button>
        {key && (
          <ul aria-label="Full key" className="panel absolute bottom-full right-1 z-30 mb-1 max-h-64 w-72 space-y-1.5 overflow-y-auto p-3 text-[13px] text-ink shadow-[0_8px_24px_rgb(0_0_0/0.45)]">
            {(Object.keys(STATE) as NodeState[]).map((k) => <li key={k} className="flex items-center gap-2"><Dot state={k} size={14} />{STATE[k].label}</li>)}
            <li className="flex items-center gap-2"><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5.5" fill="none" stroke="#ff6b5e" strokeWidth="2.5" strokeDasharray="12 30" /><circle cx="7" cy="7" r="5.5" fill="none" stroke="#5aa9ff" strokeWidth="2.5" strokeDasharray="20 30" strokeDashoffset="-14" /></svg>Two-faced attacker</li>
            <li className="flex items-center gap-2"><Deceived />Hears the lie while others hear the truth</li>
            <li className="flex items-center gap-2"><span className="h-3.5 w-3.5 rounded-full border-2 border-normal/60" aria-hidden="true" />Ring shade: estimate (same shade, agreeing)</li>
            <li className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-accused" aria-hidden="true" />Accusation, from accuser to accused</li>
          </ul>
        )}
      </div>
    </div>
  )
}
