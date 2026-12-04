import { useRef, useState } from 'react'
import { download, fileStem, svgText } from '../export'
import { focusEnd, landmarks } from '../insights'
import { fmt, LINE, nodeState, STATE, undefinedFrom } from '../model'
import RunChart from '../RunChart'
import { type Run } from './runs'

interface Props { run: Run | null; stale: boolean; step: number; playing: boolean; selected: number | null; allArrows: boolean
  onStep: (s: number) => void; onPlay: () => void; onAllArrows: (v: boolean) => void }

export default function Timeline({ run, stale, step, playing, selected, allArrows, onStep, onPlay, onAllArrows }: Props) {
  const [whole, setWhole] = useState(false)
  const [table, setTable] = useState(false)
  const chart = useRef<HTMLDivElement>(null)
  if (!run) return <div className="panel flex h-full items-center justify-center p-3"><p className="muted">Press Run to see the estimates over time.</p></div>
  const { result, experiment } = run
  const starts = experiment.attackers.map((a) => a.at)
  const zoom = focusEnd(result, starts)
  const end = whole || step > zoom ? result.steps : zoom
  const lost = undefinedFrom(result)

  const saveChart = () => {
    const svg = chart.current?.querySelector<SVGSVGElement>('svg.recharts-surface')
    if (svg) download(`${fileStem(experiment.name)}-run${run.id}-chart.svg`, svgText(svg), 'image/svg+xml')
  }

  return (
    <div className="panel flex h-full min-h-0 flex-col gap-1 p-3">
      <div className="flex items-center gap-2">
        <button className="btn-dark w-20" title="Play or pause (Space)" onClick={onPlay}>{playing ? 'Pause' : 'Play'}</button>
        <button className="btn" title="Left arrow" aria-label="Back one step" disabled={step === 0} onClick={() => onStep(step - 1)}>‹</button>
        <button className="btn" title="Right arrow" aria-label="Forward one step" disabled={step === result.steps} onClick={() => onStep(step + 1)}>›</button>
        <input aria-label="Step" type="range" className="min-w-0 flex-1" min={0} max={end} value={Math.min(step, end)} onChange={(e) => onStep(Number(e.target.value))} />
        <span className="w-28 text-right text-sm tabular-nums">step {step} of {result.steps}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {landmarks(result, starts).map((m) => (
          <button key={m.label} className={step === m.step ? 'btn-dark !text-[13px]' : 'btn !text-[13px]'} onClick={() => onStep(m.step)}>{m.label} · {m.step}</button>
        ))}
        <span className="flex-1" />
        <label className="muted flex items-center gap-1"><input type="checkbox" checked={allArrows} onChange={(e) => onAllArrows(e.target.checked)} />Keep earlier accusations</label>
        <button className="link" onClick={() => setWhole(!whole)}>{end < result.steps ? 'Show whole run' : 'Zoom to the action'}</button>
        <button className="link" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>
        {!table && <button className="link" onClick={saveChart}>Save chart</button>}
      </div>
      {table ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full text-[13px] tabular-nums">
            <thead><tr className="text-left text-neutral-600"><th className="font-normal">Node</th><th className="font-normal">State at step {step}</th><th className="text-right font-normal">Estimate</th></tr></thead>
            <tbody>
              {experiment.network.nodes.map((_, i) => (
                <tr key={i} className={`border-t border-neutral-200 ${selected === i ? 'bg-neutral-100' : ''}`}>
                  <td>{i + 1}</td><td>{STATE[nodeState(i, step, result.attackers, result)].label}</td><td className="text-right">{fmt(result.estimates[step][i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={chart} className="min-h-0 flex-1">
          <RunChart network={experiment.network} run={result} step={step} selected={selected} onStep={onStep} end={end} />
        </div>
      )}
      <p className="muted flex flex-wrap items-center gap-x-3">
        {(['normal', 'accused', 'attacker'] as const).map((k) => (
          <span key={k} className="flex items-center gap-1">
            <svg width="26" height="6" aria-hidden="true"><line x1="0" y1="3" x2="26" y2="3" stroke={STATE[k].colour} strokeWidth="2.5" strokeDasharray={LINE[k]} /></svg>
            {k === 'accused' ? 'accused' : k}
          </span>
        ))}
        <span>Run {run.id}, states at step {step}.{stale ? ' Its setup differs from the one on screen.' : ''}</span>
        {lost.map((u) => <span key={u.node} className="font-semibold text-neutral-900">Node {u.node + 1} undefined from step {u.step}.</span>)}
      </p>
    </div>
  )
}
