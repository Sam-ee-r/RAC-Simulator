import { CornerDownLeft, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { matchCommands, parseJump, type Command } from '../story'

interface Props { commands: Command[]; maxStep: number | null; nodes: number; onStep: (s: number) => void; onNode: (n: number) => void; onClose: () => void }

/** Search box for every action: presets, running, files, exports, panels, jumps. Cmd or Ctrl K. */
export default function CommandBar({ commands, maxStep, nodes, onStep, onNode, onClose }: Props) {
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const box = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const dialog = box.current!
    if (!dialog.open) dialog.showModal()
    return () => { dialog.close(); opener?.focus?.() }
  }, [])
  const found = useMemo(() => matchCommands(commands, query, (q) => {
    const jump = parseJump(q)
    if (!jump) return []
    if (jump.kind === 'step' && maxStep !== null && jump.n <= maxStep) return [{ id: 'jump', label: `Go to step ${jump.n}`, group: 'Timeline', run: () => onStep(jump.n) }]
    if (jump.kind === 'node' && jump.n >= 1 && jump.n <= nodes) return [{ id: 'node', label: `Select node ${jump.n}`, group: 'Network', run: () => onNode(jump.n - 1) }]
    return []
  }).slice(0, 40), [commands, query, maxStep, nodes, onStep, onNode])
  const pick = Math.min(at, Math.max(0, found.length - 1))
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }) }, [pick])
  const choose = (c?: Command) => { if (!c) return; onClose(); c.run() }

  return (
    <dialog ref={box} aria-label="Commands" onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      className="panel mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl p-0 text-ink shadow-[0_8px_24px_rgb(0_0_0/0.45)] backdrop:bg-black/60">
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search size={16} aria-hidden="true" className="text-ink-2" />
        <input autoFocus role="combobox" aria-expanded="true" aria-controls="commands" aria-activedescendant={found[pick] ? `cmd-${pick}` : undefined}
          aria-label="Search commands" placeholder="Type a command, a preset, or a step number" value={query}
          className="min-w-0 flex-1 bg-transparent py-3 text-[15px] outline-none placeholder:text-ink-2 focus-visible:outline-none"
          onChange={(e) => { setQuery(e.target.value); setAt(0) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(pick + 1, found.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(pick - 1, 0)) }
            else if (e.key === 'Enter') { e.preventDefault(); choose(found[pick]) }
          }} />
        <kbd className="num rounded border border-line px-1.5 text-xs text-ink-2">esc</kbd>
      </div>
      <ul id="commands" role="listbox" ref={list} className="max-h-[50vh] overflow-y-auto p-1.5">
        {found.length === 0 && <li className="muted p-2">No command matches. Try a preset name, "run", "save" or a step number.</li>}
        {found.map((c, i) => (
          <li key={c.id} id={`cmd-${i}`} role="option" aria-selected={i === pick} onMouseEnter={() => setAt(i)} onClick={() => choose(c)}
            className={`flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm ${i === pick ? 'bg-raised text-ink' : 'text-ink'}`}>
            <span className="w-20 shrink-0 text-xs text-ink-2">{c.group}</span>
            <span className="flex-1">{c.label}</span>
            {c.keys && <kbd className="num text-xs text-ink-2">{c.keys}</kbd>}
            {i === pick && <CornerDownLeft size={14} aria-hidden="true" className="text-ink-2" />}
          </li>
        ))}
      </ul>
    </dialog>
  )
}
