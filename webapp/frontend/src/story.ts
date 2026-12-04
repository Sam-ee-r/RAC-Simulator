// Story mode and the command bar: plain logic, no React.
import type { Happening } from './insights'

export interface Chapter { step: number; lines: { text: string; why: string }[] }

const WHY: Record<Happening['kind'], (h: Happening, partial: boolean, assumed: boolean) => string> = {
  lie: (_, partial) => partial
    ? 'Only these neighbours hear the false value; the others hear the truth, so they will disagree.'
    : 'Every neighbour hears the same false value, the case the paper\'s detection is built for.',
  detect: (_, __, assumed) => assumed ? 'Algorithm 1 assumes detection is perfect, so attackers are found at once.'
    : 'They found what the attacker reported inconsistent with what they know.',
  accuse: () => 'This node is honest, but they now treat it as faulty.',
  undefined: () => 'Its weight fell to zero, so its estimate can no longer be computed.',
  agree: () => 'All honest nodes now hold the correct average.',
}

/** Key moments of a run, one chapter per step, with a plain explanation of each line. */
export function chapters(events: Happening[], assumedDetection = false): Chapter[] {
  const out: Chapter[] = []
  for (const e of events) {
    const line = { text: e.text, why: WHY[e.kind](e, e.kind === 'lie' && !e.text.endsWith('all its neighbours'), assumedDetection) }
    const last = out[out.length - 1]
    if (last && last.step === e.step) last.lines.push(line)
    else out.push({ step: e.step, lines: [line] })
  }
  return out
}

export interface Command { id: string; label: string; group: string; keys?: string; run: () => void }

/** Commands matching what was typed: every word must appear. Typed numbers add jumps. */
export function matchCommands(all: Command[], query: string, extra: (q: string) => Command[] = () => []): Command[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const found = all.filter((c) => words.every((w) => `${c.label} ${c.group}`.toLowerCase().includes(w)))
  return [...extra(query.trim().toLowerCase()), ...found]
}

/** "12", "step 12" or "node 3" as numbers, else null. */
export function parseJump(q: string): { kind: 'step' | 'node'; n: number } | null {
  const m = /^(?:(step|node)\s*)?(\d+)$/.exec(q)
  if (!m) return null
  return { kind: m[1] === 'node' ? 'node' : 'step', n: Number(m[2]) }
}
