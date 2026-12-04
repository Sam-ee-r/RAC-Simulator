import { useMemo } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { chartRows, fmt, nodeState, STATE, valueRange } from './model'
import type { Network, RunReply } from './types'

interface Props { network: Network; run: RunReply; step: number; selected: number | null; onStep: (s: number) => void }

export default function RunChart({ network, run, step, selected, onStep }: Props) {
  const rows = useMemo(() => chartRows(run), [run])
  const range = useMemo(() => valueRange(network), [network])
  // colour says what each node is at the END of the run
  const states = network.nodes.map((_, i) => nodeState(i, run.steps, run.attackers, run))

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}
        onClick={(e) => { if (e?.activeLabel !== undefined) onStep(Number(e.activeLabel)) }}>
        <CartesianGrid stroke="#e6e6e6" vertical={false} />
        <XAxis dataKey="step" type="number" domain={[0, run.steps]} tick={{ fill: '#666', fontSize: 11 }} />
        <YAxis domain={range} allowDataOverflow tick={{ fill: '#666', fontSize: 11 }} />
        <Tooltip isAnimationActive={false} content={({ active, label }) => {
          if (!active || label === undefined) return null
          const s = Number(label)
          return (
            <div className="rounded-md border border-neutral-300 bg-white p-2 text-xs shadow">
              <div className="font-semibold">Step {s}</div>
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
            strokeDasharray={run.attackers.includes(i) ? '5 3' : undefined}
            strokeOpacity={selected === null || selected === i ? 0.9 : 0.25} />
        ))}
        <ReferenceLine y={run.target} stroke="#191919" strokeDasharray="2 3"
          label={{ value: 'correct average', position: 'insideTopRight', fill: '#191919', fontSize: 11 }} />
        <ReferenceLine x={step} stroke="#666" />
      </LineChart>
    </ResponsiveContainer>
  )
}
