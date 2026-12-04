import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { chartRows, fmt, LINE, nodeState, STATE, valueRange } from './model'
import type { Network, RunReply } from './types'

interface Props { network: Network; run: RunReply; step: number; selected: number | null; onStep: (s: number) => void; end?: number }

export default function RunChart({ network, run, step, selected, onStep, end = run.steps }: Props) {
  const rows = useMemo(() => chartRows(run).slice(0, end + 1), [run, end])
  const range = useMemo(() => valueRange(network), [network])
  // colour and line style say what each node is at the current step, as in the drawing
  const states = network.nodes.map((_, i) => nodeState(i, step, run.attackers, run))

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 14, left: 4 }}
        onClick={(e) => { if (e?.activeLabel !== undefined) onStep(Number(e.activeLabel)) }}>
        <CartesianGrid stroke="#2b2f37" vertical={false} />
        <XAxis dataKey="step" type="number" domain={[0, end]} allowDataOverflow tick={{ fill: '#9aa1ab', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }}
          label={{ value: 'step', position: 'insideBottom', offset: -10, fill: '#9aa1ab', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }} />
        <YAxis domain={range} allowDataOverflow tick={{ fill: '#9aa1ab', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }} width={52}
          label={{ value: 'estimate', angle: -90, position: 'insideLeft', fill: '#9aa1ab', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }} />
        <Tooltip isAnimationActive={false} content={({ active, label }) => {
          if (!active || label === undefined) return null
          const s = Number(label)
          return (
            <div className="rounded-md border border-line bg-raised p-2 font-mono text-xs text-ink shadow-[0_8px_24px_rgb(0_0_0/0.45)]">
              <div className="font-medium">Step {s}</div>
              <div>Correct average: {fmt(run.target)}</div>
              <div className="grid grid-cols-3 gap-x-3">
                {run.estimates[s].map((v, i) => <span key={i}>{i + 1}: {fmt(v)} {STATE[states[i]].mark}</span>)}
              </div>
            </div>
          )
        }} />
        {/* attackers first, so normal nodes are drawn on top of them */}
        {network.nodes.map((_, i) => i)
          .sort((a, b) => Number(run.attackers.includes(b)) - Number(run.attackers.includes(a)))
          .map((i) => (
          <Line key={i} dataKey={`n${i}`} dot={false} isAnimationActive={false}
            stroke={STATE[states[i]].colour}
            strokeWidth={selected === i ? 4 : 2.2}
            strokeDasharray={LINE[states[i]]}
            strokeOpacity={selected === null || selected === i ? 0.95 : 0.3} />
        ))}
        <ReferenceLine y={run.target} stroke="#e6e8eb" strokeDasharray="2 3"
          label={{ value: 'correct average', position: 'insideTopRight', fill: '#e6e8eb', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' }} />
        {step <= end && <ReferenceLine x={step} stroke="#2dd4bf" strokeWidth={1.5} />}
      </LineChart>
    </ResponsiveContainer>
  )
}
