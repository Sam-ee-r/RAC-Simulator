import { conditions } from '../conditions'
import { runKey, type Experiment } from '../experiment'
import { grouped, nodeStory, paperTerm, plainReason, verdict } from '../insights'
import { fmt, MAX_STEPS, nodeState, out, STATE } from '../model'
import { Dot, names, NumberField } from './common'
import { runLabel, type Run } from './runs'

const TONE = { good: 'border-green-300 bg-green-50', warn: 'border-amber-300 bg-amber-50', bad: 'border-red-300 bg-red-50' }

interface Props {
  exp: Experiment
  runs: Run[]
  active: Run | null
  stale: boolean
  step: number
  selected: number | null
  picked: number[]
  onChange: (next: Experiment, tag?: string) => void
  onAddAttacker: (node: number) => void
  onDelete: (node: number) => void
  onOpenRun: (id: number) => void
  onRestore: () => void
  onPick: (id: number) => void
  onCompare: () => void
  onRemoveRun: (id: number) => void
  removed: Run | null
  onUndoRemove: () => void
  saveFailed: boolean
  onMoreSteps: () => void
  onRemoveLink: (a: number, b: number) => void
  onExport: (kind: 'json' | 'values' | 'accusations') => void
}

function Entries({ list, attackers }: { list: ReturnType<typeof grouped>; attackers: number[] }) {
  return (
    <ul className="mt-1 space-y-1">
      {list.map((g) => (
        <li key={`${g.step}-${g.reason}`}>
          Step {g.step}, {g.nodes.length === 1 ? 'node' : 'nodes'} {g.nodes.map((n) => `${n + 1}${attackers.includes(n) ? ' (attacker)' : ''}`).join(', ')}: {plainReason(g.reason)}{' '}
          <span className="text-neutral-600" title="The check's name in the paper">[{paperTerm(g.reason)}]</span>
        </li>
      ))}
    </ul>
  )
}

export default function Inspector(p: Props) {
  const { exp, active, stale, step, selected, runs, picked } = p
  const result = active?.result ?? null
  const v = result && verdict(result)
  const paper = active && conditions(active.check)
  const node = selected !== null ? exp.network.nodes[selected] : undefined
  const shown = result && !stale ? result : null
  const story = shown && selected !== null ? nodeStory(shown, selected, step) : null
  const liar = selected !== null && exp.attackers.some((a) => a.node === selected)

  return (
    <aside className="flex min-h-0 flex-col gap-2 lg:overflow-y-auto">
      <section id="result" className={`panel p-3 ${v ? TONE[v.tone] : ''}`} aria-live="polite">
        <h2 className="sr-only">Result</h2>
        {!v || !result || !paper ? <p className="muted">The result appears here after you press Run.</p> : (
          <>
            {stale && (
              <div className="mb-2 rounded-md border border-neutral-400 bg-white p-2 text-[13px]">
                <b>Run {active!.id} used a different setup</b> from the one on screen. <button className="link" onClick={p.onRestore}>Restore its setup</button>
              </div>
            )}
            <h3 className="text-xl font-semibold leading-snug">{v.tone === 'bad' ? '⚠ ' : v.tone === 'good' ? '✓ ' : ''}{v.title}</h3>
            <p className="mt-1 text-sm">{v.detail}</p>
            {v.converging && !stale && result.steps < MAX_STEPS && (
              <button className="btn mt-2" onClick={p.onMoreSteps}>Run {Math.min(result.steps * 2, MAX_STEPS)} steps</button>
            )}
            <div className="mt-2 rounded-md border border-neutral-300 bg-white p-2 text-[13px]">
              <b>{paper.inside === false ? '⚠ ' : ''}{paper.title}</b>
              {paper.reasons.map((r) => <div key={r} className="text-neutral-700">{r}</div>)}
            </div>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 text-sm">
              <dt className="text-neutral-600">Attackers set</dt><dd>{names(result.attackers)}</dd>
              <dt className="text-neutral-600">Attackers detected</dt><dd>{names(result.summary.attackers_flagged)}</dd>
              <dt className="text-neutral-600">Honest accused</dt><dd>{names(result.summary.honest_accused)}</dd>
              <dt className="text-neutral-600">Final error</dt><dd>{fmt(result.summary.final_error)}</dd>
            </dl>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[13px] text-neutral-700">Export run {active!.id}:</span>
              <button className="btn" onClick={() => p.onExport('json')}>Everything (JSON)</button>
              <button className="btn" onClick={() => p.onExport('values')}>Values (CSV)</button>
              {result.log.length > 0 && <button className="btn" onClick={() => p.onExport('accusations')}>Accusations (CSV)</button>}
            </div>
          </>
        )}
      </section>

      <section className="panel p-3">
        {!node || selected === null ? <p className="muted">Click a node to see and edit it.</p> : (
          <>
            <h2 className="heading flex items-center gap-2">
              <Dot state={shown ? nodeState(selected, step, shown.attackers, shown) : liar ? 'attacker' : 'normal'} />
              Node {selected + 1}
              {shown && <span className="muted font-normal">{STATE[nodeState(selected, step, shown.attackers, shown)].label.toLowerCase()} at step {step}</span>}
            </h2>
            <NumberField label="Starting value" value={node.value}
              onChange={(value) => p.onChange({ ...exp, network: { ...exp.network, nodes: exp.network.nodes.map((n, i) => (i === selected ? { ...n, value } : n)) } }, `value-${selected}`)} />
            {shown && <p className="mt-1 text-sm">Estimate at step {step}: <b>{fmt(shown.estimates[step][selected])}</b></p>}
            <p className="muted mt-1">Sends to {names(out(exp.network, selected))}. Hears from {names(exp.network.links.filter(([, b]) => b === selected).map(([a]) => a).sort((a, b) => a - b))}.</p>
            {out(exp.network, selected).length > 0 && (
              <label className="muted mt-1 block">Remove a link from this node
                <select className="field" aria-label="Remove a link" value="" onChange={(e) => e.target.value !== '' && p.onRemoveLink(selected, Number(e.target.value))}>
                  <option value="">Choose a neighbour…</option>
                  {out(exp.network, selected).map((r) => <option key={r} value={r}>to node {r + 1}</option>)}
                </select>
              </label>
            )}
            <div className="mt-2 flex gap-2">
              {!liar && <button className="btn" disabled={out(exp.network, selected).length === 0} onClick={() => p.onAddAttacker(selected)}>Make attacker</button>}
              <button className="btn" onClick={() => p.onDelete(selected)}>Delete node</button>
            </div>
            {story && (
              <div className="mt-3 space-y-2 border-t border-neutral-200 pt-2 text-[13px]">
                <div><b>Accused by</b>
                  {story.against.length + story.unexplained.length === 0 ? <span className="text-neutral-500"> nobody so far</span> : (
                    <>
                      <Entries list={grouped(story.against, (e) => e.by)} attackers={shown!.attackers} />
                      {story.unexplained.length > 0 && <p className="mt-1">Nodes {names(story.unexplained)} hold it as detected (shared or assumed detection)</p>}
                    </>
                  )}
                </div>
                {story.by.length > 0 && <div><b>It accused</b><Entries list={grouped(story.by, (e) => e.whom)} attackers={shown!.attackers} /></div>}
              </div>
            )}
          </>
        )}
      </section>

      <section className="panel p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="heading !mb-0">Runs</h2>
          <button className="btn" disabled={picked.length !== 2} onClick={p.onCompare}>Compare 2</button>
        </div>
        {p.saveFailed && <p role="alert" className="mb-2 text-[13px] text-red-800">Runs can't be saved in this browser, so they will be lost on reload. Export the ones you need.</p>}
        {p.removed && <p className="mb-2 text-[13px]" role="status">Run {p.removed.id} removed. <button className="link" onClick={p.onUndoRemove}>Undo</button></p>}
        {runs.length === 0 ? <p className="muted">Runs are kept in this browser until you remove them.</p> : (
          <ul className="space-y-1">
            {[...runs].reverse().map((r) => (
              <li key={r.id} className={`flex items-start gap-2 rounded-md p-1 ${active?.id === r.id ? 'bg-neutral-100' : ''}`}>
                <input type="checkbox" className="mt-1" aria-label={`Pick run ${r.id} to compare`} checked={picked.includes(r.id)} onChange={() => p.onPick(r.id)} />
                <button className="min-w-0 flex-1 text-left" onClick={() => p.onOpenRun(r.id)}>
                  <div className="text-sm">{r.id}. {runLabel(r.experiment)}{runKey(r.experiment) === runKey(exp) ? '' : ' ·'}</div>
                  <div className="muted truncate">{verdict(r.result).title}</div>
                </button>
                <button className="link" aria-label={`Remove run ${r.id}`} onClick={() => p.onRemoveRun(r.id)}>×</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  )
}
