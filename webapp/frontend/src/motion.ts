// Playback speeds and what moves during one step. No React here.
import type { Attacker, Network, RunReply } from './types'

export type Speed = 'slow' | 'normal' | 'fast' | 'instant'
export const SPEEDS: Speed[] = ['slow', 'normal', 'fast', 'instant']

/** Time per step while playing, and how long messages take to travel (0 = no animation). */
export const TIMING: Record<Speed, { step: number; travel: number }> = {
  slow: { step: 1600, travel: 900 },
  normal: { step: 900, travel: 500 },
  fast: { step: 400, travel: 220 },
  instant: { step: 150, travel: 0 },
}

export interface Flow { from: number; to: number; lie: boolean }

/**
 * Messages read at step `to` (sent after step to-1). Every node sends on each of its links.
 * A lie is the message an attacker sends at its chosen step to the neighbours it lies to.
 * With many nodes only the messages of `focus` nodes are drawn, to avoid a blur of dots.
 */
export function flows(net: Network, attackers: Attacker[], to: number, focus: number[] | null): Flow[] {
  const sent = to - 1
  return net.links
    .filter(([a]) => focus === null || focus.includes(a))
    .map(([from, dest]) => ({
      from, to: dest,
      lie: attackers.some((x) => x.node === from && x.at === sent && x.recipients.includes(dest)),
    }))
}

/** Largest minus smallest estimate of the normal nodes; null if any is undefined. */
export function spread(run: RunReply, step: number): number | null {
  const v = run.normal.map((i) => run.estimates[step][i])
  if (v.some((x) => x === null)) return null
  return Math.max(...(v as number[])) - Math.min(...(v as number[]))
}

/** A blue whose lightness says where a value sits between lo and hi; agreeing nodes match. */
export function shade(value: number | null, lo: number, hi: number): string | null {
  if (value === null || !Number.isFinite(value)) return null
  const t = hi > lo ? Math.min(1, Math.max(0, (value - lo) / (hi - lo))) : 0.5
  return `hsl(212 90% ${Math.round(30 + t * 50)}%)`
}

export const prefersLessMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
