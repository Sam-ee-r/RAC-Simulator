import { CircleCheck, Download, ShieldAlert, ShieldCheck, ShieldQuestion, TriangleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { conditions } from '../conditions'
import type { Experiment } from '../experiment'
import { grouped, happenings, nodeStory, paperTerm, plainReason, verdict, type HappeningKind } from '../insights'
import { fmt, MAX_STEPS, nodeState, out, STATE } from '../model'
import { Dot, names, NumberField } from './common'
import type { Run } from './runs'

const TONE = { good: 'border-accent/50', warn: 'border-accused/60', bad: 'border-attacker/60' }
const KIND: Record<HappeningKind, string> = { lie: 'bg-attacker', detect: 'bg-normal', accuse: 'bg-accused', undefined: 'bg-undef', agree: 'bg-accent' }

interface Props {
  exp: Experiment
  active: Run | null
  stale: boolean
  step: number
  selected: number | null
  onStep: (s: number) => void
  onChange: (next: Experiment, tag?: string) => void
  onToggleAttacker: (node: number) => void
  onDelete: (node: number) => void
  onRestore: () => void
  onMoreSteps: () => void
  onRemoveLink: (a: number, b: number) => void
  onExport: (kind: 'json' | 'values' | 'accusations' | 'chart') => void
}

function Entries({ list, attackers }: { list: ReturnType<typeof grouped>; attackers: number[] }) {
  return (
    <ul className="mt-1 space-y-1">
      {list.map((g) => (
        <li key={`${g.step}-${g.reason}`}>
          <span className="num text-ink-2">{g.step}</span> {g.nodes.length === 1 ? 'node' : 'nodes'} {g.nodes.map((n) => `${n + 1}${attackers.includes(n) ? ' (attacker)' : ''}`).join(', ')}: {plainReason(g.reason)}{' '}
          <span className="text-ink-2" title="The check's name in the paper">[{paperTerm(g.reason)}]</span>
        </li>
      ))}
    </ul>
  )
}

export default function Inspector(p: Props) {
  const { exp, active, stale, step, selected } = p
  const result = active?.result ?? null
  const v = result && verdict(result)
  const paper = active && conditions(active.check)
  const node = selected !== null ? exp.network.nodes[selected] : undefined
  const shown = result && !stale ? result : null
  const story = shown && selected !== null ? nodeStory(shown, selected, step) : null
  const liar = selected !== null && exp.attackers.some((a) => a.node === selected)
  const events = active ? happenings(active.result, active.experiment.attackers, (n) => out(active.experiment.network, n)) : []
  const current = events.reduce((at, e, i) => (e.step <= step ? i : at), -1)
  const feed = useRef<HTMLOListElement>(null)
  useEffect(() => { feed.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' }) }, [current])
  const Shield = paper?.inside === true ? ShieldCheck : paper?.inside === false ? ShieldAlert : ShieldQuestion

  return (
    <aside aria-label="Result" className="flex min-h-0 flex-col gap-2">
      <section id="result" aria-live="polite" className={`panel shrink-0 p-3 ${v ? TONE[v.tone] : ''}`}>
        {!v || !result || !paper ? <><h2 className="text-[17px] font-medium">Verdict</h2><p className="muted mt-1">The result appears here after you press Run.</p></> : (
          <>
            {stale && (
              <p className="mt-2 rounded-md border border-line bg-raised p-2 text-[13px]">
                <b className="font-medium">Run {active!.id} used a different setup</b> from the one on screen. <button className="link" onClick={p.onRestore}>Restore its setup</button>
              </p>
            )}
            <h2 className="flex items-start gap-2 text-xl font-medium leading-snug">
              {v.tone === 'bad' ? <TriangleAlert size={20} className="mt-0.5 shrink-0 text-attacker" aria-hidden="true" /> : v.tone === 'good' ? <CircleCheck size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /> : <TriangleAlert size={20} className="mt-0.5 shrink-0 text-accused" aria-hidden="true" />}
              {v.title}
            </h2>
            <p className="mt-1 text-[13px] text-ink-2">{v.detail} <span className="num">Run {active!.id}.</span></p>
            {v.converging && !stale && result.steps < MAX_STEPS && (
              <button className="btn mt-2" onClick={p.onMoreSteps}>Run {Math.min(result.steps * 2, MAX_STEPS)} steps</button>
            )}
            <div className={`mt-2 flex gap-2 rounded-md border p-2 text-[13px] ${paper.inside === false ? 'border-accused/50 bg-accused/5' : 'border-line bg-base/40'}`}>
              <Shield size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${paper.inside === false ? 'text-accused' : paper.inside ? 'text-accent' : 'text-ink-2'}`} />
              <div><b className="font-medium">{paper.title}</b>{paper.reasons.map((r) => <div key={r} className="text-ink-2">{r}</div>)}</div>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-1 text-[13px]">
              {([['Attackers', names(result.attackers)], ['Detected', names(result.summary.attackers_flagged)],
                ['Honest accused', names(result.summary.honest_accused)], ['Final error', fmt(result.summary.final_error)]] as const).map(([k, val]) => (
                <div key={k} className="rounded-md bg-base/50 px-2 py-1"><dt className="text-ink-2">{k}</dt><dd className="num">{val}</dd></div>
              ))}
            </dl>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <Download size={15} aria-hidden="true" className="text-ink-2" />
              <button className="btn-ghost" onClick={() => p.onExport('json')}>JSON</button>
              <button className="btn-ghost" onClick={() => p.onExport('values')}>Values CSV</button>
              {result.log.length > 0 && <button className="btn-ghost" onClick={() => p.onExport('accusations')}>Accusations CSV</button>}
              <button className="btn-ghost" onClick={() => p.onExport('chart')}>Chart SVG</button>
            </div>
          </>
        )}
      </section>

      {node && selected !== null && (
        <section className="panel shrink-0 p-3">
          <h2 className="flex items-center gap-2 text-sm font-medium">
            <Dot state={shown ? nodeState(selected, step, shown.attackers, shown) : liar ? 'attacker' : 'normal'} />
            Node {selected + 1}
            {shown && <span className="muted font-normal">{STATE[nodeState(selected, step, shown.attackers, shown)].label.toLowerCase()} at step {step}</span>}
          </h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <NumberField label="Starting value" value={node.value}
              onChange={(value) => p.onChange({ ...exp, network: { ...exp.network, nodes: exp.network.nodes.map((n, i) => (i === selected ? { ...n, value } : n)) } }, `value-${selected}`)} />
            {shown && <div className="muted">Estimate, step {step}<div className="num mt-1.5 text-base text-ink">{fmt(shown.estimates[step][selected])}</div></div>}
          </div>
          <p className="muted mt-2">Sends to <span className="num text-ink">{names(out(exp.network, selected))}</span>. Hears from <span className="num text-ink">{names(exp.network.links.filter(([, b]) => b === selected).map(([a]) => a).sort((a, b) => a - b))}</span>.</p>
          {out(exp.network, selected).length > 0 && (
            <label className="muted mt-2 block">Remove a link from this node
              <select className="field mt-0.5" aria-label="Remove a link" value="" onChange={(e) => e.target.value !== '' && p.onRemoveLink(selected, Number(e.target.value))}>
                <option value="">Choose a neighbour…</option>
                {out(exp.network, selected).map((r) => <option key={r} value={r}>to node {r + 1}</option>)}
              </select>
            </label>
          )}
          <div className="mt-2 flex gap-2">
            <button className="btn" disabled={!liar && out(exp.network, selected).length === 0} onClick={() => p.onToggleAttacker(selected)}>{liar ? 'Remove attacker' : 'Make attacker'}</button>
            <button className="btn" onClick={() => p.onDelete(selected)}>Delete node</button>
          </div>
          {story && (
            <div className="mt-3 space-y-2 border-t border-line pt-2 text-[13px]">
              <div><b className="font-medium">Accused by</b>
                {story.against.length + story.unexplained.length === 0 ? <span className="text-ink-2"> nobody so far</span> : (
                  <>
                    <Entries list={grouped(story.against, (e) => e.by)} attackers={shown!.attackers} />
                    {story.unexplained.length > 0 && <p className="mt-1">Nodes {names(story.unexplained)} hold it as detected (shared or assumed detection)</p>}
                  </>
                )}
              </div>
              {story.by.length > 0 && <div><b className="font-medium">It accused</b><Entries list={grouped(story.by, (e) => e.whom)} attackers={shown!.attackers} /></div>}
            </div>
          )}
        </section>
      )}

      <section className="panel flex min-h-[160px] flex-1 flex-col">
        <h2 className="border-b border-line px-3 py-2 text-[17px] font-medium">What happened</h2>
        {!active ? <p className="muted p-3">Lies, detections and accusations are listed here in order. Click one to jump to its step.</p> : (
          <ol ref={feed} className={`min-h-0 flex-1 overflow-y-auto p-2 ${stale ? 'opacity-70' : ''}`}>
            {events.length === 0 && <li className="muted p-1">Nothing notable happened.</li>}
            {events.map((e, i) => (
              <li key={`${e.step}-${e.kind}-${i}`} className="relative pl-5">
                <span className={`absolute left-1.5 top-3 h-2 w-2 rounded-full ${KIND[e.kind]}`} aria-hidden="true" />
                {i < events.length - 1 && <span className="absolute bottom-0 left-[9px] top-5 w-px bg-line" aria-hidden="true" />}
                <button aria-current={i === current ? 'step' : undefined} onClick={() => p.onStep(e.step)}
                  className={`w-full rounded-md px-2 py-1.5 text-left text-[13px] ${i === current ? 'bg-raised text-ink' : i > current ? 'text-ink-2 hover:bg-raised' : 'hover:bg-raised'}`}>
                  {e.text}<span className="num block text-xs text-ink-2">step {e.step}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </aside>
  )
}
