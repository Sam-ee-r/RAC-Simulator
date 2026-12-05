import { ChevronDown, ChevronRight } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { STATE, type NodeState } from '../model'

export const names = (ids: number[]) => ids.map((i) => i + 1).join(', ') || 'none'
/** "node 2", "nodes 3, 4" or "none", so node numbers do not read as counts. */
export const nodeNames = (ids: number[]) => (ids.length === 0 ? 'none' : `${ids.length === 1 ? 'node' : 'nodes'} ${names(ids)}`)

/** A small node symbol, the same circle as in the drawing. */
export function Dot({ state, size = 16 }: { state: NodeState; size?: number }) {
  const s = STATE[state]
  const filled = state === 'attacker' || state === 'caught' || state === 'accused'
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full border-2 font-mono text-[9px] font-medium"
      style={{ width: size, height: size, borderColor: s.colour, borderStyle: state === 'undefined' ? 'dashed' : 'solid',
        background: filled ? s.colour : 'transparent', color: filled ? '#0a0b0d' : s.colour }}>{state === 'undefined' ? '' : s.mark}</span>
  )
}

export function Modal({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const dialog = box.current!
    if (!dialog.open) dialog.showModal()                       // traps focus, closes on Escape
    return () => { dialog.close(); opener?.focus?.() }
  }, [])
  return (
    <dialog ref={box} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      className={`panel m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] p-0 text-ink shadow-[0_8px_24px_rgb(0_0_0/0.45)] backdrop:bg-black/60 ${wide ? 'max-w-6xl' : 'max-w-2xl'}`}>
      <div className="flex max-h-[calc(100vh-2rem)] flex-col">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-lg font-medium">{title}</h2>
          <button className="btn" autoFocus onClick={onClose}>Close</button>
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
      </div>
    </dialog>
  )
}

/** Number box that may be empty while typing (NaN), which the input checks then report. */
export function NumberField({ label, value, onChange, ...rest }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <label className="muted block">{label}
      <input type="number" className="field num mt-0.5" value={Number.isNaN(value) ? '' : value} onChange={(e) => onChange(e.target.valueAsNumber)} {...rest} />
    </label>
  )
}

/** A collapsible part of a panel. */
export function Section({ title, open, onToggle, badge, children }: { title: string; open: boolean; onToggle: () => void; badge?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-line last:border-b-0">
      <h2 className="text-[17px]">
        <button className="flex w-full items-center gap-2 px-3 py-2.5 text-left font-medium hover:bg-raised" aria-expanded={open} onClick={onToggle}>
          {open ? <ChevronDown size={16} aria-hidden="true" className="text-ink-2" /> : <ChevronRight size={16} aria-hidden="true" className="text-ink-2" />}
          <span className="flex-1">{title}</span>{badge}
        </button>
      </h2>
      {open && <div className="space-y-3 px-3 pb-3">{children}</div>}
    </section>
  )
}

export const Fault = ({ text }: { text: string }) => <p className="text-[13px] text-attacker">{text}</p>
