import { Background, BackgroundVariant, Controls, Handle, NodeToolbar, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps, type ReactFlowInstance } from '@xyflow/react'
import { useEffect, useRef, useState } from 'react'
import type { Tool } from './edit'
import { plainReason } from './insights'
import { drawnLinks, fmt, nodeState, STATE, type NodeState } from './model'
import type { LogEntry, Network, RunReply } from './types'

const R = 24                                            // node radius

type CircleData = { label: number; text: string; state: NodeState; selected: boolean; brief: boolean
  menu: null | { attacker: boolean; canAttack: boolean; below: boolean; toggle: () => void } }
type Point = { x: number; y: number }
type LinkData = { a: Point; b: Point; both: boolean; reason?: string; faded?: number }

function Circle({ data }: NodeProps<Node<CircleData>>) {
  const s = STATE[data.state]
  const filled = data.state !== 'normal'
  return (
    <div title={`Node ${data.label}: ${s.label}. ${data.text}`}
      className="relative flex flex-col items-center justify-center rounded-full border-[3px] leading-tight"
      style={{ width: 2 * R, height: 2 * R, borderColor: s.colour, cursor: 'pointer',
        background: filled ? s.colour : '#08090b', color: filled ? '#0a0b0d' : '#e6e8eb',
        boxShadow: data.selected ? '0 0 0 3px #08090b, 0 0 0 5px #2dd4bf' : undefined }}>
      {data.menu && (
        <NodeToolbar isVisible position={data.menu.below ? Position.Bottom : Position.Top} offset={10}>
          <button className="btn-on whitespace-nowrap bg-[#0e2a27] shadow-[0_8px_24px_rgb(0_0_0/0.45)]" disabled={!data.menu.attacker && !data.menu.canAttack}
            title={!data.menu.attacker && !data.menu.canAttack ? 'This node sends to nobody, so it cannot lie' : 'Key: A'}
            onClick={(e) => { e.stopPropagation(); data.menu!.toggle() }}>
            {data.menu.attacker ? 'Remove attacker' : data.menu.canAttack ? 'Make attacker' : 'No outgoing links'}
          </button>
        </NodeToolbar>
      )}
      <Handle type="target" position={Position.Top} />
      <span className="font-mono text-sm font-medium">{data.label}</span>
      {!data.brief && <span className="font-mono text-[11px] opacity-80">{data.text}</span>}
      {s.mark && (
        <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border-2 bg-[#08090b] font-mono text-xs font-medium"
          style={{ borderColor: s.colour, color: s.colour }}>{s.mark}</span>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}

/** Straight (or, for accusations, curved) arrow between two node centres. */
function Arrow({ data }: EdgeProps<Edge<LinkData>>) {
  const { a, b, both, reason, faded = 1 } = data!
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
  const colour = accusation ? '#ffbf47' : '#4a5260'
  return (
    <g opacity={faded}>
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

const FIT = { padding: 0.12, maxZoom: 1.3 }
const LABELS = { 'node.a11yDescription.default': 'Press Enter or Space to use the current tool on this node.',
  'node.a11yDescription.keyboardDisabled': 'Press Enter or Space to use the current tool on this node.' }
const nodeTypes = { circle: Circle }
const edgeTypes = { arrow: Arrow }

interface Props {
  network: Network
  attackers: number[]
  run: RunReply | null
  step: number
  selected: number | null
  tool: Tool
  accusations: LogEntry[]
  onMoveStart: () => void
  onToggleAttacker: (node: number) => void
  onNode: (node: number) => void
  onPane: (x: number, y: number) => void
  onLink: (a: number, b: number) => void
  onMove: (node: number, x: number, y: number) => void
}

export default function NetworkView({ network, attackers, run, step, selected, tool, accusations: shown, onToggleAttacker, onMoveStart, onNode, onPane, onLink, onMove }: Props) {
  const flow = useRef<ReactFlowInstance<Node<CircleData>, Edge<LinkData>> | null>(null)
  // fit once for a loaded network; a blank canvas must not jump when its first node appears
  const [fit] = useState(() => network.nodes.length > 0)
  // keep the whole network in view when the window or panels change size
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let timer = 0
    const watch = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { if (fit) flow.current?.fitView(FIT) }, 120)
    })
    if (box.current) watch.observe(box.current)
    return () => { watch.disconnect(); window.clearTimeout(timer) }
  }, [fit])
  const at = (i: number) => ({ x: network.nodes[i].x, y: network.nodes[i].y })
  const dense = network.nodes.length > 16
  // the button opens towards the middle of the network, so it is not cut off at an edge
  const ys = network.nodes.map((n) => n.y)
  const middle = (Math.min(...ys) + Math.max(...ys)) / 2
  const text = (i: number) => run && run.estimates[step][i] === null ? 'undef.' : fmt(run ? run.estimates[step][i] : network.nodes[i].value)
  const nodes: Node<CircleData>[] = network.nodes.map((n, i) => ({
    id: String(i), type: 'circle', position: { x: n.x, y: n.y },
    ariaLabel: `Node ${i + 1}, ${STATE[nodeState(i, step, attackers, run)].label}, value ${text(i)}`,
    width: 2 * R, height: 2 * R,
    data: { label: i + 1, state: nodeState(i, step, attackers, run), selected: selected === i,
      brief: dense && selected !== i, text: text(i),
      menu: tool === 'select' && selected === i ? {
        attacker: attackers.includes(i), canAttack: network.links.some(([from]) => from === i),
        below: n.y <= middle, toggle: () => onToggleAttacker(i),
      } : null },
  }))
  const links: Edge<LinkData>[] = drawnLinks(network.links).map((l) => ({
    id: `l${l.from}-${l.to}`, type: 'arrow', source: String(l.from), target: String(l.to),
    data: { a: at(l.from), b: at(l.to), both: l.both,
      faded: selected !== null ? (l.from === selected || l.to === selected ? 1 : 0.15) : dense ? 0.45 : 1 },
  }))
  const accusations: Edge<LinkData>[] = (run ? shown : []).map((e) => ({
    id: `f${e.by}-${e.whom}`, type: 'arrow', source: String(e.by), target: String(e.whom), zIndex: 1,
    data: { a: at(e.by), b: at(e.whom), both: false,
      reason: `Step ${e.step}: node ${e.by + 1} accused node ${e.whom + 1} because ${plainReason(e.reason)}` },
  }))
  return (
    <div ref={box} className="h-full w-full" onKeyDown={(e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      const id = (e.target as Element).closest('.react-flow__node')?.getAttribute('data-id')
      if (id != null) { e.preventDefault(); onNode(Number(id)) }
    }}>
    <ReactFlow nodes={nodes} edges={[...links, ...accusations]} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      nodeOrigin={[0.5, 0.5]} fitView={fit} fitViewOptions={FIT} minZoom={0.2}
      nodesDraggable={tool === 'select'} nodesConnectable={false} deleteKeyCode={null} zoomOnDoubleClick={false}
      edgesFocusable={false} ariaLabelConfig={LABELS}
      className={tool === 'node' ? 'adding' : undefined}
      onInit={(instance) => { flow.current = instance }}
      onNodeDragStart={onMoveStart}
      onNodeDrag={(_, n) => onMove(Number(n.id), n.position.x, n.position.y)}
      onNodeClick={(_, n) => onNode(Number(n.id))}
      onEdgeClick={(_, e) => { if (e.id.startsWith('l')) onLink(Number(e.source), Number(e.target)) }}
      onPaneClick={(event) => {
        const p = flow.current?.screenToFlowPosition({ x: event.clientX, y: event.clientY })
        if (p) onPane(p.x, p.y)
      }}>
      <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#262a31" />
      <Controls showInteractive={false} />
    </ReactFlow>
    </div>
  )
}
