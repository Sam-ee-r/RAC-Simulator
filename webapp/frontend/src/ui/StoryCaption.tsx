import { BookOpen, X } from 'lucide-react'
import type { Chapter } from '../story'

interface Props { docked?: boolean; chapter: Chapter | null; ending: { title: string; detail: string } | null; part: number; parts: number
  onNext: () => void; onExit: () => void }

/** The caption Story mode shows at each key moment. */
export default function StoryCaption({ docked, chapter, ending, part, parts, onNext, onExit }: Props) {
  return (
    <div role="status" aria-live="polite" className={`panel border-accent/50 p-3 ${docked ? '' : 'absolute inset-x-3 bottom-3 z-30 mx-auto max-w-lg shadow-[0_8px_24px_rgb(0_0_0/0.45)]'}`}>
      <div className="flex items-center gap-2 text-xs text-ink-2">
        <BookOpen size={14} aria-hidden="true" className="text-accent" />
        <span>Story · {ending ? 'end' : <>step <span className="num">{chapter!.step}</span> · {part} of {parts}</>}</span>
        <span className="flex-1" />
        <button className="btn-ghost !p-1" aria-label="Leave story mode (Esc)" title="Leave story mode (Esc)" onClick={onExit}><X size={15} aria-hidden="true" /></button>
      </div>
      {ending ? (
        <div className="mt-1"><p className="text-[15px] font-medium">{ending.title}</p><p className="muted mt-0.5">{ending.detail}</p></div>
      ) : (
        <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto">
          {chapter!.lines.map((l, i, all) => (
            <li key={i}><p className="text-[15px] font-medium">{l.text}</p>{all[i - 1]?.why !== l.why && <p className="muted">{l.why}</p>}</li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex justify-end gap-2">
        {ending ? <button className="btn-on" autoFocus onClick={onExit}>Finish</button>
          : <button className="btn-on" autoFocus onClick={onNext}>Continue <kbd className="num text-xs opacity-80">space</kbd></button>}
      </div>
    </div>
  )
}
