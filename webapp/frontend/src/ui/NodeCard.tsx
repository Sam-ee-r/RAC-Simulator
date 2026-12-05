import { X } from 'lucide-react'
import type { Experiment } from '../experiment'
import { grouped, nodeStory, paperTerm, plainReason } from '../insights'
import { fmt, nodeState, out, STATE } from '../model'
import type { RunReply } from '../types'
import { Dot, names } from './common'

interface Props {
  docked?: boolean
  exp: Experiment; node: number; run: RunReply | null; step: number
  onChange: (next: Experiment, tag?: string) => void; onToggleAttacker: (node: number) => void
  onDelete: (node: number) => void; onRemoveLink: (a: number, b: number) => void; onClose: () => void
}

function Entries({ list, attackers }: { list: ReturnType<typeof grouped>; attackers: number[] }) {
  return (
    <ul className="mt-1 space-y-1">
      {list.map((g) => (
        <li key={`${g.step}-${g.reason}`}>
          <span className="num text-ink-2">{g.step}</span> {g.nodes.length === 1 ? 'node' : 'nodes'} <span className="num">{g.nodes.map((n) => `${n + 1}${attackers.includes(n) ? ' (attacker)' : ''}`).join(', ')}</span>: {plainReason(g.reason)}{' '}
          <span className="text-ink-2" title="The check's name in the paper">[{paperTerm(g.reason)}]</span>
        </li>
      ))}
    </ul>
  )
}

/** Details of one node, floating beside it on the canvas. */
export default function NodeCard({ docked, exp, node, run, step, onChange, onToggleAttacker, onDelete, onRemoveLink, onClose }: Props) {
  const n = exp.network.nodes[node]
  const liar = exp.attackers.some((a) => a.node === node)
  const sends = out(exp.network, node)
  const hears = exp.network.links.filter(([, b]) => b === node).map(([a]) => a).sort((a, b) => a - b)
  const state = run ? nodeState(node, step, run.attackers, run) : liar ? 'attacker' : 'normal'
  const story = run ? nodeStory(run, node, step) : null
  return (
    <div role="dialog" aria-label={`Node ${node + 1}`} className={`nodrag nopan nowheel panel cursor-default p-3 text-[13px] ${docked ? 'w-full' : 'max-h-[min(22rem,60vh)] w-64 overflow-y-auto shadow-[0_8px_24px_rgb(0_0_0/0.45)]'}`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <div className="flex items-center gap-2">
        <Dot state={state} />
        <h2 className="flex-1 text-[15px] font-medium">Node {node + 1}</h2>
        <button className="btn-ghost !p-1" aria-label="Close (Esc)" title="Close (Esc)" onClick={onClose}><X size={15} aria-hidden="true" /></button>
      </div>
      <p className="mt-0.5 text-ink-2">{STATE[state].label}{run ? ` at step ${step}` : ''}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-ink-2">Starting value
          <input type="number" className="field num mt-0.5" value={Number.isNaN(n.value) ? '' : n.value}
            onChange={(e) => onChange({ ...exp, network: { ...exp.network, nodes: exp.network.nodes.map((m, i) => (i === node ? { ...m, value: e.target.valueAsNumber } : m)) } }, `value-${node}`)} />
        </label>
        {run && <div className="text-ink-2">Estimate<div className="num mt-1.5 text-[15px] text-ink">{fmt(run.estimates[step][node])}</div></div>}
      </div>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2">
        <dt className="text-ink-2">Sends to</dt><dd className="num">{names(sends)}</dd>
        <dt className="text-ink-2">Hears from</dt><dd className="num">{names(hears)}</dd>
      </dl>
      <div className="mt-2 flex gap-1.5">
        <button className={liar ? 'btn' : 'btn-on'} title="Key: A" disabled={!liar && sends.length === 0} onClick={() => onToggleAttacker(node)}>
          {liar ? 'Remove attacker' : sends.length ? 'Make attacker' : 'No outgoing links'}
        </button>
        <button className="btn" onClick={() => onDelete(node)}>Delete</button>
      </div>
      {sends.length > 0 && (
        <select className="field mt-2" aria-label="Remove a link from this node" value="" onChange={(e) => e.target.value !== '' && onRemoveLink(node, Number(e.target.value))}>
          <option value="">Remove a link…</option>
          {sends.map((r) => <option key={r} value={r}>to node {r + 1}</option>)}
        </select>
      )}
      {story && run && (story.against.length + story.unexplained.length + story.by.length > 0) && (
        <div className="mt-3 space-y-2 border-t border-line pt-2">
          {(story.against.length + story.unexplained.length > 0) && (
            <div><b className="font-medium">Accused by</b>
              <Entries list={grouped(story.against, (e) => e.by)} attackers={run.attackers} />
              {story.unexplained.length > 0 && <p className="mt-1">Nodes {names(story.unexplained)} hold it as detected (shared or assumed detection)</p>}
            </div>
          )}
          {story.by.length > 0 && <div><b className="font-medium">It accused</b><Entries list={grouped(story.by, (e) => e.whom)} attackers={run.attackers} /></div>}
        </div>
      )}
    </div>
  )
}
