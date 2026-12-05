import { GitCompareArrows, X } from 'lucide-react'
import { runKey, type Experiment } from '../experiment'
import { verdict } from '../insights'
import { runLabel, type Run } from './runs'

const TONE = { good: 'bg-accent', warn: 'bg-accused', bad: 'bg-attacker' }

interface Props {
  exp: Experiment; runs: Run[]; activeId: number | null; picked: number[]; removed: Run | null; saveFailed: boolean
  onOpen: (id: number) => void; onPick: (id: number) => void; onCompare: () => void; onRemove: (id: number) => void; onUndoRemove: () => void
}

export default function RunsPanel(p: Props) {
  return (
    <aside aria-label="Runs" className="panel flex min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-line px-3 py-2">
        <h2 className="text-[17px] font-medium">Runs <span className="num text-ink-2">{p.runs.length}</span></h2>
        <button className="btn" disabled={p.picked.length !== 2} onClick={p.onCompare}><GitCompareArrows size={15} aria-hidden="true" />Compare 2</button>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        {p.saveFailed && <p role="alert" className="text-[13px] text-attacker">Runs can't be saved in this browser, so they will be lost on reload. Export the ones you need.</p>}
        {p.removed && <p className="text-[13px]" role="status">Run {p.removed.id} removed. <button className="link" onClick={p.onUndoRemove}>Undo</button></p>}
        {p.runs.length === 0 ? <p className="muted p-1">No runs yet. Runs are kept in this browser until you remove them. Tick two to compare them.</p> : (
          <ul className="space-y-1">
            {[...p.runs].reverse().map((r) => {
              const v = verdict(r.result)
              return (
                <li key={r.id} className={`flex items-start gap-2 rounded-md border p-2 ${p.activeId === r.id ? 'border-accent/60 bg-raised' : 'border-transparent hover:bg-raised'}`}>
                  <input type="checkbox" className="mt-1" aria-label={`Pick run ${r.id} to compare`} checked={p.picked.includes(r.id)} onChange={() => p.onPick(r.id)} />
                  <button className="min-w-0 flex-1 text-left" onClick={() => p.onOpen(r.id)}>
                    <div className="flex items-center gap-2 text-sm"><span className={`h-2 w-2 shrink-0 rounded-full ${TONE[v.tone]}`} aria-hidden="true" />
                      <span className="num text-ink-2">#{r.id}</span><span className="truncate">{runLabel(r.experiment)}</span></div>
                    <div className="muted truncate">{v.title}{runKey(r.experiment) === runKey(p.exp) ? '' : ' · different setup'}</div>
                  </button>
                  <button className="btn-ghost !p-1" aria-label={`Remove run ${r.id}`} onClick={() => p.onRemove(r.id)}><X size={15} aria-hidden="true" /></button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}
