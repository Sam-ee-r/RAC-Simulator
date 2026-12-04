import type { Experiment } from '../experiment'
import { out } from '../model'
import type { CheckReply, RunReply, Simulator } from '../types'

export interface Run { id: number; experiment: Experiment; result: RunReply; check: CheckReply | null; ranAt: string; simulator?: Simulator | null }

/** Short description of what was run. */
export function runLabel(e: Experiment): string {
  const attack = e.attackers.map((a) => {
    const all = out(e.network, a.node).every((r) => a.recipients.includes(r))
    return `${a.node + 1} lies to ${all ? 'all' : a.recipients.map((r) => r + 1).join(',')}`
  }).join('; ')
  return `Alg ${e.algorithm}, ${attack || 'no attack'}`
}
