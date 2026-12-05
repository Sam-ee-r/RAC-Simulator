import { ChevronDown, ChevronUp } from 'lucide-react'
import { paperTerm, plainReason } from '../insights'
import { fmt, nodeState, STATE } from '../model'
import type { CheckReply } from '../types'
import { Dot } from './common'
import type { Run } from './runs'

export type DrawerTab = 'Events' | 'Values' | 'Conditions'
const TABS: DrawerTab[] = ['Events', 'Values', 'Conditions']

interface Props { open: boolean; tab: DrawerTab; run: Run | null; step: number; selected: number | null; check: CheckReply | null
  onTab: (t: DrawerTab) => void; onToggle: () => void; onSelect: (n: number) => void; onStep: (s: number) => void }

export default function Drawer({ open, tab, run, step, selected, check, onTab, onToggle, onSelect, onStep }: Props) {
  const result = run?.result
  const conditionsShown = run?.check ?? check
  return (
    <section aria-label="Data" className="panel flex min-h-0 flex-col">
      <div className="flex items-center gap-1 px-1.5 py-1">
        <div role="tablist" aria-label="Data views" className="flex gap-1">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={open && tab === t} className={open && tab === t ? 'btn-on !py-0.5' : 'btn-ghost'}
              onClick={() => { if (open && tab === t) onToggle(); else { onTab(t); if (!open) onToggle() } }}>
              {t}{t === 'Events' && result ? <span className="num text-ink-2">{result.log.length}</span> : null}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <button className="btn-ghost" aria-expanded={open} aria-label={open ? 'Close data' : 'Open data'} onClick={onToggle}>
          {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
        </button>
      </div>
      {open && (
        <div className="h-48 overflow-y-auto border-t border-line text-[13px]">
          {tab === 'Events' && (!result ? <p className="muted p-3">Run an experiment to see every detection.</p> : result.log.length === 0
            ? <p className="muted p-3">{result.detector === 'oracle' ? 'Algorithm 1 uses perfect detection, so no reasons are recorded.' : 'No detections in this run.'}</p> : (
            <table className="w-full">
              <thead className="sticky top-0 bg-panel text-left text-ink-2"><tr><th className="px-3 py-1.5 font-normal">Step</th><th className="font-normal">By</th><th className="font-normal">Whom</th><th className="font-normal">Reason</th><th className="pr-3 font-normal">Paper</th></tr></thead>
              <tbody>
                {result.log.map((e, i) => {
                  const role = (n: number) => (result.normal.includes(n) ? '' : ' (attacker)')
                  return (
                    <tr key={i} onClick={() => onStep(e.step)} className={`cursor-pointer border-t border-line hover:bg-raised ${e.step === step ? 'bg-raised' : ''}`}>
                      <td className="num px-3 py-1">{e.step}</td><td className="num">{e.by + 1}{role(e.by)}</td><td className="num">{e.whom + 1}{role(e.whom)}</td>
                      <td>{plainReason(e.reason)}</td><td className="pr-3 text-ink-2">{paperTerm(e.reason)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ))}
          {tab === 'Values' && (!result ? <p className="muted p-3">Run an experiment to see each node's estimate.</p> : (
            <table className="w-full">
              <thead className="sticky top-0 bg-panel text-left text-ink-2"><tr><th className="px-3 py-1.5 font-normal">Node</th><th className="font-normal">State at step {step}</th><th className="font-normal">Start</th><th className="pr-3 text-right font-normal">Estimate</th></tr></thead>
              <tbody>
                {result.estimates[0].map((start, i) => {
                  const s = nodeState(i, step, result.attackers, result)
                  return (
                    <tr key={i} onClick={() => onSelect(i)} className={`cursor-pointer border-t border-line hover:bg-raised ${selected === i ? 'bg-raised' : ''}`}>
                      <td className="num px-3 py-1">{i + 1}</td><td><span className="flex items-center gap-2"><Dot state={s} size={12} />{STATE[s].label}</span></td>
                      <td className="num">{fmt(start)}</td><td className="num pr-3 text-right">{fmt(result.estimates[step][i])}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ))}
          {tab === 'Conditions' && (!conditionsShown ? <p className="muted p-3">Checking…</p> : (
            <ul className="space-y-2 p-3">
              <li className="muted">{run?.check ? `As checked for run ${run.id}.` : 'For the setup on screen.'}</li>
              {conditionsShown.checks.map((c) => (
                <li key={c.name} className="flex gap-2">
                  <span className={`num w-10 shrink-0 ${c.passed === true ? 'text-accent' : c.passed === false ? 'text-accused' : 'text-ink-2'}`}>{c.passed === true ? 'pass' : c.passed === false ? 'fail' : '?'}</span>
                  <div>{c.name}<div className="text-ink-2">{c.detail}</div></div>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </section>
  )
}
