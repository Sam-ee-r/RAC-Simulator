import { conditions } from '../conditions'
import { download, fileStem } from '../export'
import { focusEnd, landmarks, verdict } from '../insights'
import { fmt } from '../model'
import RunChart from '../RunChart'
import { Modal, names } from './common'
import { runLabel, type Run } from './runs'

export default function Compare({ runs, onClose }: { runs: [Run, Run]; onClose: () => void }) {
  const end = Math.max(...runs.map((r) => focusEnd(r.result, r.experiment.attackers.map((a) => a.at))))
  const first = (r: Run) => landmarks(r.result, []).find((m) => m.label === 'First honest accused')?.step
  const rows: [string, (r: Run) => string][] = [
    ['Setup', (r) => runLabel(r.experiment)],
    ["Paper's conditions", (r) => conditions(r.check).title],
    ['Network', (r) => `${r.experiment.network.nodes.length} nodes, ${r.experiment.network.links.length} links, f = ${r.experiment.network.f}`],
    ['Starting values', (r) => r.experiment.network.nodes.map((n) => n.value).join(', ')],
    ['Lie', (r) => r.experiment.attackers.map((a) => `${a.lie} at step ${a.at}`).join('; ') || 'none'],
    ['Attackers detected', (r) => names(r.result.summary.attackers_flagged)],
    ['Honest accused', (r) => names(r.result.summary.honest_accused)],
    ['First honest accused at step', (r) => String(first(r) ?? 'never')],
    ['Correct average', (r) => fmt(r.result.target)],
    ['Final error', (r) => fmt(r.result.summary.final_error)],
  ]
  return (
    <Modal wide title={`Compare run ${runs[0].id} and run ${runs[1].id}`} onClose={onClose}>
      <div className="grid gap-3 md:grid-cols-2">
        {runs.map((r) => {
          const v = verdict(r.result)
          return (
            <div key={r.id} className="rounded-lg border border-neutral-200 p-3">
              <div className="muted">Run {r.id}: {runLabel(r.experiment)}</div>
              <div className="font-semibold">{v.tone === 'bad' ? '⚠ ' : v.tone === 'good' ? '✓ ' : ''}{v.title}</div>
              <div className="h-56"><RunChart network={r.experiment.network} run={r.result} step={end} end={Math.min(end, r.result.steps)} selected={null} onStep={() => {}} /></div>
            </div>
          )
        })}
      </div>
      <table className="mt-3 w-full table-fixed text-sm">
        <thead><tr className="text-left text-neutral-500"><th className="w-1/4 py-1 font-normal" /><th className="font-normal">Run {runs[0].id}</th><th className="font-normal">Run {runs[1].id}</th></tr></thead>
        <tbody>
          {rows.map(([label, value]) => {
            const [a, b] = runs.map(value)
            return (
              <tr key={label} className="border-t border-neutral-200 align-top">
                <th className="py-1 pr-2 text-left font-normal text-neutral-500">{label}</th>
                <td className={`break-words pr-2 ${a !== b ? 'font-semibold' : ''}`}>{a}</td>
                <td className={`break-words ${a !== b ? 'font-semibold' : ''}`}>{b}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="muted mt-2">Differences are in bold. This compares two single runs; it is not evidence about other networks.</p>
      <button className="btn mt-2" onClick={() => download(`${fileStem(runs[0].experiment.name)}-compare-${runs[0].id}-${runs[1].id}.csv`,
        [['', `run ${runs[0].id}`, `run ${runs[1].id}`], ...rows.map(([label, value]) => [label, ...runs.map(value)])]
          .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n') + '\n', 'text/csv')}>Export comparison (CSV)</button>
    </Modal>
  )
}
