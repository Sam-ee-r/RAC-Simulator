import type { Algorithm, Attacker, CheckReply, Network, Preset, PresetName, RunReply, Simulator } from './types'

export class ServerDown extends Error {}

async function call<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let reply: Response
  try {
    reply = await fetch(path, body === undefined ? { signal }
      : { signal, method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ServerDown()
  }
  const data = await reply.json().catch(() => null)
  if (reply.ok && data !== null) return data as T
  if (data === null) throw new ServerDown()
  const detail = data.detail
  throw new Error(Array.isArray(detail) ? detail.map((d: { msg: string }) => d.msg.replace(/^Value error, /, '')).join('; ') : String(detail))
}

export const getVersion = () => call<Simulator>('/api/version')
export const getPresets = () => call<PresetName[]>('/api/presets')
export const getPreset = (name: string) => call<Preset>(`/api/presets/${name}`)
export const postCheck = (network: Network, algorithm: Algorithm, attackers: Attacker[], signal: AbortSignal) =>
  call<CheckReply>('/api/check', { network, algorithm, attackers }, signal)
export const postRun = (network: Network, algorithm: Algorithm, attackers: Attacker[], steps: number) =>
  call<RunReply>('/api/run', { network, algorithm, attackers, steps })
