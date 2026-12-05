import { BookOpen, X } from 'lucide-react'
import type { Chapter } from '../story'

interface Props { chapter: Chapter | null; ending: { title: string; detail: string } | null; part: number; parts: number
  onNext: () => void; onExit: () => void }

/** The caption Story mode shows at each key moment. */
export default function StoryCaption({ chapter, ending, part, parts, onNext, onExit }: Props) {
  return (
    <div role="status" aria-live="polite" className="panel flex h-full flex-col border-accent/50 px-3 py-2">
      <div className="flex items-center gap-2 text-xs text-ink-2">
        <BookOpen size={14} aria-hidden="true" className="text-accent" />
        <span>Story · {ending ? 'end' : <>step <span className="num">{chapter!.step}</span> · {part} of {parts}</>}</span>
        <span className="flex-1" />
        {ending ? <button className="btn-on !py-0.5" autoFocus onClick={onExit}>Finish</button>
          : <button className="btn-on !py-0.5" autoFocus onClick={onNext}>Continue <kbd className="num text-xs opacity-80">space</kbd></button>}
        <button className="btn-ghost !p-1" aria-label="Leave story mode (Esc)" title="Leave story mode (Esc)" onClick={onExit}><X size={15} aria-hidden="true" /></button>
      </div>
      {ending ? (
        <div className="mt-1 min-h-0 flex-1 overflow-y-auto"><p className="text-[15px] font-medium">{ending.title}</p><p className="muted mt-0.5">{ending.detail}</p></div>
      ) : (
        <ul className="mt-1 max-h-48 min-h-0 flex-1 overflow-y-auto">
          {chapter!.lines.map((l, i, all) => (
            <li key={i} className="leading-snug"><p className={`font-medium ${all.length > 2 ? 'text-[13px]' : 'text-[15px]'}`}>{l.text}</p>{all[i + 1]?.why !== l.why && <p className="muted">{l.why}</p>}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
