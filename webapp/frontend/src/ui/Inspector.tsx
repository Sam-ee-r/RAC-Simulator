import { CircleCheck, Download, ShieldAlert, ShieldCheck, ShieldQuestion, TriangleAlert } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { conditions } from '../conditions'
import { happenings, verdict, type HappeningKind } from '../insights'
import { fmt, MAX_STEPS, out } from '../model'
import { nodeNames } from './common'
import type { Run } from './runs'

const TONE = { good: 'border-accent/50', warn: 'border-accused/60', bad: 'border-attacker/60' }
const KIND: Record<HappeningKind, string> = { lie: 'bg-attacker', detect: 'bg-normal', accuse: 'bg-accused', undefined: 'bg-undef', agree: 'bg-accent' }

interface Props {
  active: Run | null
  stale: boolean
  step: number
  onStep: (s: number) => void
  onRestore: () => void
  onMoreSteps: () => void
  onExport: (kind: 'json' | 'values' | 'accusations' | 'chart') => void
}

export default function Inspector(p: Props) {
  const { active, stale, step } = p
  const result = active?.result ?? null
  const v = result && verdict(result)
  const paper = active && conditions(active.check)
  const events = active ? happenings(active.result, active.experiment.attackers, (n) => out(active.experiment.network, n)) : []
  const current = events.reduce((at, e, i) => (e.step <= step ? i : at), -1)
  const feed = useRef<HTMLOListElement>(null)
  // keep the current event in view inside the list, without scrolling the page
  useEffect(() => {
    const list = feed.current, item = list?.querySelector('[aria-current="step"]')?.closest('li')
    if (!list || !item) return
    if (item.offsetTop < list.scrollTop || item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop - list.clientHeight / 2
    }
  }, [current])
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
              {([['Attackers', nodeNames(result.attackers)], ['Detected', nodeNames(result.summary.attackers_flagged)],
                ['Honest accused', nodeNames(result.summary.honest_accused)], ['Final error', fmt(result.summary.final_error)]] as const).map(([k, val]) => (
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

      <section className="panel flex min-h-[160px] flex-1 flex-col">
        <h2 className="border-b border-line px-3 py-2 text-[17px] font-medium">What happened</h2>
        {!active ? <p className="muted p-3">Lies, detections and accusations are listed here in order. Click one to jump to its step.</p> : (
          <ol ref={feed} className={`relative min-h-0 flex-1 overflow-y-auto p-2 ${stale ? 'opacity-70' : ''}`}>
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
