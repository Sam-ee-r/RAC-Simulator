import { Controls, Handle, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps, type ReactFlowInstance } from '@xyflow/react'
import { useRef, useState } from 'react'
import type { Tool } from './edit'
import { drawnLinks, fmt, honestAccusations, nodeState, STATE, type NodeState } from './model'
import type { Network, RunReply } from './types'

const R = 24                                            // node radius

type CircleData = { label: number; text: string; state: NodeState; selected: boolean }
type Point = { x: number; y: number }
type LinkData = { a: Point; b: Point; both: boolean; reason?: string }

function Circle({ data }: NodeProps<Node<CircleData>>) {
  const s = STATE[data.state]
  const filled = data.state !== 'normal'
  return (
    <div title={`Node ${data.label}: ${s.label}. ${data.text}`}
      className="relative flex flex-col items-center justify-center rounded-full border-[3px] leading-tight"
      style={{ width: 2 * R, height: 2 * R, borderColor: s.colour, cursor: 'pointer',
        background: filled ? s.colour : '#fff', color: data.state === 'accused' || !filled ? '#191919' : '#fff',
        boxShadow: data.selected ? '0 0 0 3px #19191955' : undefined }}>
      <Handle type="target" position={Position.Top} />
      <span className="text-sm font-bold">{data.label}</span>
      <span className="text-[10px]">{data.text}</span>
      {s.mark && (
        <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border-2 bg-white text-xs font-bold text-neutral-900"
          style={{ borderColor: s.colour }}>{s.mark}</span>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}

/** Straight (or, for accusations, curved) arrow between two node centres. */
function Arrow({ data }: EdgeProps<Edge<LinkData>>) {
  const { a, b, both, reason } = data!
  const accusation = reason !== undefined
  const dx = b.x - a.x, dy = b.y - a.y
  const bend = accusation ? 0.18 : 0
  const c = { x: (a.x + b.x) / 2 - dy * bend, y: (a.y + b.y) / 2 + dx * bend }
  const toward = (p: Point, q: Point, d: number) => {
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
    return { x: p.x + ((q.x - p.x) / len) * d, y: p.y + ((q.y - p.y) / len) * d }
  }
  const start = toward(a, c, R), end = toward(b, c, R)
  const head = (tip: Point, from: Point) => {
    const base = toward(tip, from, 10)
    const len = Math.hypot(tip.x - from.x, tip.y - from.y) || 1
    const nx = (-(tip.y - from.y) / len) * 4.5, ny = ((tip.x - from.x) / len) * 4.5
    return `${tip.x},${tip.y} ${base.x + nx},${base.y + ny} ${base.x - nx},${base.y - ny}`
  }
  const path = `M${start.x},${start.y} Q${c.x},${c.y} ${end.x},${end.y}`
  const colour = accusation ? '#8a5a00' : '#a3a3a3'
  return (
    <g>
      {accusation && <title>{reason}</title>}
      <path d={path} fill="none" stroke={colour} strokeWidth={accusation ? 2.5 : 1.3} strokeDasharray={accusation ? '6 4' : undefined} />
      {accusation && <path d={path} fill="none" stroke="transparent" strokeWidth={12} style={{ pointerEvents: 'stroke' }} />}
      {/* wide invisible strip, so a thin link is easy to click */}
      {!accusation && <path d={path} fill="none" stroke="transparent" strokeWidth={14} />}
      <polygon points={head(end, c)} fill={colour} />
      {both && <polygon points={head(start, c)} fill={colour} />}
    </g>
  )
}

const nodeTypes = { circle: Circle }
const edgeTypes = { arrow: Arrow }

interface Props {
  network: Network
  attackers: number[]
  run: RunReply | null
  step: number
  selected: number | null
  tool: Tool
  onNode: (node: number) => void
  onPane: (x: number, y: number) => void
  onLink: (a: number, b: number) => void
  onMove: (node: number, x: number, y: number) => void
}

export default function NetworkView({ network, attackers, run, step, selected, tool, onNode, onPane, onLink, onMove }: Props) {
  const flow = useRef<ReactFlowInstance<Node<CircleData>, Edge<LinkData>> | null>(null)
  // fit once for a loaded network; a blank canvas must not jump when its first node appears
  const [fit] = useState(() => network.nodes.length > 0)
  const at = (i: number) => ({ x: network.nodes[i].x, y: network.nodes[i].y })
  const nodes: Node<CircleData>[] = network.nodes.map((n, i) => ({
    id: String(i), type: 'circle', position: { x: n.x, y: n.y },
    width: 2 * R, height: 2 * R,
    data: { label: i + 1, state: nodeState(i, step, attackers, run), selected: selected === i,
      text: run && run.estimates[step][i] === null ? 'undef.' : fmt(run ? run.estimates[step][i] : n.value) },
  }))
  const links: Edge<LinkData>[] = drawnLinks(network.links).map((l) => ({
    id: `l${l.from}-${l.to}`, type: 'arrow', source: String(l.from), target: String(l.to),
    data: { a: at(l.from), b: at(l.to), both: l.both },
  }))
  const accusations: Edge<LinkData>[] = (run ? honestAccusations(run, step) : []).map((e) => ({
    id: `f${e.by}-${e.whom}`, type: 'arrow', source: String(e.by), target: String(e.whom), zIndex: 1,
    data: { a: at(e.by), b: at(e.whom), both: false,
      reason: `Step ${e.step}: node ${e.by + 1} accused node ${e.whom + 1} (${e.reason})` },
  }))
  return (
    <ReactFlow nodes={nodes} edges={[...links, ...accusations]} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      nodeOrigin={[0.5, 0.5]} fitView={fit} fitViewOptions={{ padding: 0.15, maxZoom: 1.3 }} minZoom={0.2}
      nodesDraggable={tool === 'select'} nodesConnectable={false} deleteKeyCode={null} zoomOnDoubleClick={false}
      className={tool === 'node' ? 'adding' : undefined}
      onInit={(instance) => { flow.current = instance }}
      onNodeDrag={(_, n) => onMove(Number(n.id), n.position.x, n.position.y)}
      onNodeClick={(_, n) => onNode(Number(n.id))}
      onEdgeClick={(_, e) => { if (e.id.startsWith('l')) onLink(Number(e.source), Number(e.target)) }}
      onPaneClick={(event) => {
        const p = flow.current?.screenToFlowPosition({ x: event.clientX, y: event.clientY })
        if (p) onPane(p.x, p.y)
      }}>
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}
