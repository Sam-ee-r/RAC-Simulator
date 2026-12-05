import { BookOpen, ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { focusEnd } from '../insights'
import { LINE, STATE, undefinedFrom } from '../model'
import { SPEEDS, type Speed } from '../motion'
import RunChart from '../RunChart'
import { type Run } from './runs'

interface Props { run: Run | null; stale: boolean; step: number; playing: boolean; selected: number | null; allArrows: boolean
  speed: Speed; onSpeed: (s: Speed) => void; story: boolean; onStory: () => void; onRestore: () => void
  onStep: (s: number) => void; onPlay: () => void; onAllArrows: (v: boolean) => void }

export default function Timeline({ run, stale, step, playing, selected, allArrows, speed, onSpeed, story, onStory, onRestore, onStep, onPlay, onAllArrows }: Props) {
  const [whole, setWhole] = useState(false)
  const [asked, setAsked] = useState(false)              // Story was pressed on an out-of-date run
  useEffect(() => { setAsked(false) }, [run?.id, stale])
  if (!run) return <div className="panel flex h-full items-center justify-center p-3"><p className="muted">Press Run to see every node's estimate over time.</p></div>
  const { result, experiment } = run
  const zoom = focusEnd(result, experiment.attackers.map((a) => a.at))
  const end = whole || step > zoom ? result.steps : zoom
  const lost = undefinedFrom(result).filter((u) => result.normal.includes(u.node))

  return (
    <div className="panel @container flex h-full min-h-0 flex-col gap-1 p-2">
      <div className="flex items-center gap-1.5">
        <button className="btn-on w-9 shrink-0 !px-0" title="Play or pause (Space)" aria-label={playing ? 'Pause' : 'Play'} onClick={onPlay}>
          {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        </button>
        <button className={`shrink-0 ${story ? 'btn-on !px-2' : 'btn-ghost'}`} aria-label="Story" aria-pressed={story} onClick={stale ? () => setAsked(true) : onStory}
          title={stale ? "Story needs this run's setup on screen" : 'Story mode: plays slowly and stops at each key moment'}>
          <BookOpen size={15} aria-hidden="true" /><span className="hidden @[460px]:inline">Story</span>
        </button>
        <button className="btn-ghost shrink-0 !px-1.5" title="Left arrow" aria-label="Back one step" disabled={step === 0} onClick={() => onStep(step - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
        <button className="btn-ghost shrink-0 !px-1.5" title="Right arrow" aria-label="Forward one step" disabled={step === result.steps} onClick={() => onStep(step + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
        <input aria-label="Step" type="range" className="min-w-[96px] flex-1" min={0} max={end} value={Math.min(step, end)} onChange={(e) => onStep(Number(e.target.value))} />
        <span className="num shrink-0 whitespace-nowrap text-right text-[13px]"><span className="text-ink">{step}</span><span className="text-ink-2"> / {result.steps}</span></span>
        <button className="btn-ghost shrink-0 !px-1.5 text-xs" title={end < result.steps ? `The slider and chart show steps 0 to ${end}. Show all ${result.steps}` : 'Zoom in on the steps where things happen'}
          aria-label={end < result.steps ? `Showing steps 0 to ${end}. Show all ${result.steps} steps` : `Showing all ${result.steps} steps. Zoom in on steps 0 to ${zoom}`} onClick={() => setWhole(!whole)}>
          {end < result.steps ? <Maximize2 size={14} aria-hidden="true" /> : <Minimize2 size={14} aria-hidden="true" />}
          <span className="num whitespace-nowrap">{end < result.steps ? `0 to ${end}` : 'all'}</span>
        </button>
      </div>
      {asked && stale && (
        <p role="status" className="rounded-md border border-accused/50 bg-accused/5 px-2 py-1 text-[13px]">
          Story replays run {run.id} on the drawing, so it needs that run's setup. <button className="link" onClick={onRestore}>Restore it</button>
        </p>
      )}
      <div id="run-chart" className="min-h-0 flex-1">
        <RunChart network={experiment.network} run={result} step={step} selected={selected} onStep={onStep} end={end} />
      </div>
      <div className="muted flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
        {(['normal', 'accused', 'attacker'] as const).map((k) => (
          <span key={k} className="flex items-center gap-1">
            <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke={STATE[k].colour} strokeWidth="2.5" strokeDasharray={LINE[k]} /></svg>{k}
          </span>
        ))}
        <span>run <span className="num">{run.id}</span>{stale ? ', different setup' : ''}</span>
        {lost.map((u) => <span key={u.node} className="text-ink">node {u.node + 1} undefined from step <span className="num">{u.step}</span></span>)}
        <span className="flex-1" />
        <div role="radiogroup" aria-label="Playback speed" className="flex rounded-md border border-line p-0.5">
          {SPEEDS.map((s) => (
            <button key={s} role="radio" aria-checked={speed === s} onClick={() => onSpeed(s)}
              className={`rounded px-1.5 py-0.5 text-xs ${speed === s ? 'bg-accent/15 text-accent' : 'text-ink-2 hover:text-ink'}`}>{s}</button>
          ))}
        </div>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={allArrows} onChange={(e) => onAllArrows(e.target.checked)} />Keep earlier accusations</label>
      </div>
    </div>
  )
}
