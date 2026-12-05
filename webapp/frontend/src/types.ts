// Shapes of the server's requests and replies (see webapp/README.md). Node IDs are 0-indexed.
export type Algorithm = 1 | 2 | 3

export interface NetworkNode { value: number; x: number; y: number }
export interface Network { nodes: NetworkNode[]; links: [number, number][]; f: number }
export interface Attacker { node: number; at: number; lie: number; recipients: number[] }

export interface PresetName { name: string; title: string }
export interface Preset { name: string; title: string; algorithm: Algorithm; network: Network; seed?: number }

export interface CheckReply {
  verdict: 'guaranteed' | 'outside' | 'unverified'
  checks: { name: string; passed: boolean | null; detail: string }[]
}

export interface LogEntry { step: number; by: number; whom: number; reason: string }
export interface RunReply {
  detector: 'oracle' | 'alg2' | 'alg3'
  steps: number
  normal: number[]
  attackers: number[]
  target: number
  estimates: (number | null)[][]   // [step][node]
  detected: number[][][]           // [step][node]
  log: LogEntry[]
  summary: { honest_accused: number[]; attackers_flagged: number[]; final_error: number | null }
}

/** What produced a result: a fingerprint of the simulator's source and the main versions. */
export interface Simulator { rac_sim: string; python: string; numpy: string }
