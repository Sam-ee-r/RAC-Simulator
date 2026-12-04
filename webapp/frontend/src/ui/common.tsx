import { useEffect, useRef, type ReactNode } from 'react'
import { STATE, type NodeState } from '../model'

export const names = (ids: number[]) => ids.map((i) => i + 1).join(', ') || 'none'

export function Dot({ state }: { state: NodeState }) {
  const s = STATE[state]
  return (
    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 text-[9px] font-bold"
      style={{ borderColor: s.colour, background: state === 'normal' ? '#fff' : s.colour, color: state === 'accused' ? '#1c1c1a' : '#fff' }}>{s.mark}</span>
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
      className={`panel m-auto max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] p-0 text-inherit backdrop:bg-black/40 ${wide ? 'max-w-6xl' : 'max-w-2xl'}`}>
      <div className="flex max-h-[calc(100vh-2rem)] flex-col">
        <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
          <h2 className="text-xl font-semibold">{title}</h2>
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
      <input type="number" className="field" value={Number.isNaN(value) ? '' : value} onChange={(e) => onChange(e.target.valueAsNumber)} {...rest} />
    </label>
  )
}
