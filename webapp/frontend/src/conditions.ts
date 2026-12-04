// The paper-condition check of a run, in one statement.
import type { CheckReply } from './types'

export interface Conditions { inside: boolean | null; title: string; reasons: string[] }

export function conditions(check: CheckReply | null): Conditions {
  if (!check) return { inside: null, title: "Paper's conditions not recorded for this run", reasons: [] }
  const failed = check.checks.filter((c) => c.passed === false)
  if (failed.length) {
    return { inside: false, title: "Outside the paper's guarantees", reasons: failed.map((c) => `${c.name}: ${c.detail}`) }
  }
  if (check.verdict === 'unverified') {
    return { inside: null, title: "Paper's conditions not fully verified",
      reasons: check.checks.filter((c) => c.passed === null).map((c) => `${c.name}: ${c.detail}`) }
  }
  return { inside: true, title: "Inside the paper's guarantees", reasons: [] }
}
