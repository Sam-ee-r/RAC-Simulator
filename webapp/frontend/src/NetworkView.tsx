import { Background, BackgroundVariant, Controls, Handle, NodeToolbar, Position, ReactFlow, ViewportPortal, type Edge, type EdgeProps, type Node, type NodeProps, type ReactFlowInstance } from '@xyflow/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Tool } from './edit'
import { plainReason } from './insights'
import { drawnLinks, fmt, nodeState, seenBy, STATE, type NodeState } from './model'
import { flows, shade, spread } from './motion'
import type { Attacker, LogEntry, Network, RunReply } from './types'

const R = 24                                            // node radius
const CANVAS = '#08090b'

type CircleData = { label: number; text: string; value: number | null; state: NodeState; selected: boolean; brief: boolean; dim: boolean
  viewer: boolean; split: number | null; liar: number | null; card: ReactNode; cardLeft: boolean; cardUp: boolean; halo: string | null; tween: number }
type Point = { x: number; y: number }
type LinkData = { a: Point; b: Point; both: boolean; reason?: string; faded?: number; lie?: boolean }

/** A number that counts smoothly to its new value (instantly when ms is 0). */
function CountUp({ value, ms, fallback }: { value: number | null; ms: number; fallback: string }) {
  const [shown, setShown] = useState(value)
  const now = useRef(value)
  useEffect(() => {
    const from = now.current
    if (ms === 0 || value === null || from === null || from === value) { now.current = value; setShown(value); return }
    let frame = 0
    const start = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), eased = 1 - (1 - k) ** 3
      now.current = from + (value - from) * eased
      setShown(now.current)
      if (k < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, ms])
  return <>{shown === null ? fallback : fmt(shown)}</>
}

/** Outer ring of a two-faced attacker: red for the share of neighbours lied to, blue for the rest. */
function SplitRing({ lied }: { lied: number }) {
  const r = R + 6, c = 2 * Math.PI * r, gap = 3
  lied = Math.min(0.85, Math.max(lied, 0.2))           // keep a lone deceived neighbour visible
  const red = Math.max(lied * c - gap, 2), blue = Math.max((1 - lied) * c - gap, 2)
  return (
    <svg className="pointer-events-none absolute" width={2 * r + 6} height={2 * r + 6} style={{ left: -9, top: -9 }} aria-hidden="true">
      <g transform={`rotate(-90 ${r + 3} ${r + 3})`} fill="none" strokeWidth={3} strokeLinecap="round">
        <circle cx={r + 3} cy={r + 3} r={r} stroke={STATE.attacker.colour} strokeDasharray={`${red} ${c - red}`} />
        <circle cx={r + 3} cy={r + 3} r={r} stroke={STATE.normal.colour} strokeDasharray={`${blue} ${c - blue}`} strokeDashoffset={-(lied * c)} />
      </g>
    </svg>
  )
}

function Circle({ data }: NodeProps<Node<CircleData>>) {
  const s = STATE[data.state]
  const filled = data.state === 'attacker' || data.state === 'caught' || data.state === 'accused'
  const ring = data.selected ? `0 0 0 ${data.split !== null ? 12 : 3}px ${CANVAS}, 0 0 0 ${data.split !== null ? 14 : 5}px #2dd4bf` : undefined
  return (
    <div title={`Node ${data.label}: ${s.label}. ${data.text}`}
      className="relative flex flex-col items-center justify-center rounded-full leading-tight transition-[opacity,background-color,border-color] duration-200"
      style={{ width: 2 * R, height: 2 * R, cursor: 'pointer', opacity: data.dim ? 0.3 : 1,
        border: `3px ${data.state === 'undefined' ? 'dashed' : 'solid'} ${s.colour}`,
        background: filled ? s.colour : CANVAS, color: filled ? '#0a0b0d' : data.state === 'undefined' ? '#9aa1ab' : '#e6e8eb',
        outline: data.viewer ? '2px dashed #2dd4bf' : undefined, outlineOffset: data.viewer ? 5 : undefined, boxShadow: ring }}>
      {data.split !== null && <SplitRing lied={data.split} />}
      {data.halo && !data.selected && <span aria-hidden="true" className="pointer-events-none absolute -inset-[8px] rounded-full border-2 transition-[border-color] duration-500" style={{ borderColor: data.halo }} />}
      {data.liar !== null && (
        <span title={`Hears the lie from node ${data.liar + 1}`} className="absolute -bottom-1.5 -left-1.5 flex h-4 w-4 items-center justify-center" aria-hidden="true">
          <span className="h-2.5 w-2.5 rotate-45 rounded-[2px] border border-[#08090b] bg-attacker" />
        </span>
      )}
      {data.state === 'accused' && data.tween > 0 && <span key={data.state} aria-hidden="true" className="pulse-once pointer-events-none absolute -inset-[3px] rounded-full" />}
      {data.card && (
        <NodeToolbar isVisible position={data.cardLeft ? Position.Left : Position.Right} align={data.cardUp ? 'end' : 'start'} offset={data.split !== null ? 22 : 14}>
          {data.card}
        </NodeToolbar>
      )}
      <Handle type="target" position={Position.Top} />
      <span className="font-mono text-sm font-medium">{data.label}</span>
      {!data.brief && <span className="font-mono text-[11px] opacity-80"><CountUp value={data.value} ms={data.tween} fallback={data.text} /></span>}
      {s.mark && (
        <span className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full border-2 font-mono text-xs font-medium"
          style={{ borderColor: s.colour, color: s.colour, background: CANVAS }}>{s.mark}</span>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  )
}

/** Straight (or, for accusations, curved) arrow between two node centres. */
function Arrow({ id, data }: EdgeProps<Edge<LinkData>>) {
  const { a, b, both, reason, faded = 1, lie = false } = data!
  const accusation = reason !== undefined
  const dx = b.x - a.x, dy = b.y - a.y
  const bend = accusation ? 0.18 : 0
  const c = { x: (a.x + b.x) / 2 - dy * bend, y: (a.y + b.y) / 2 + dx * bend }
  const toward = (p: Point, q: Point, d: number) => {
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1
    return { x: p.x + ((q.x - p.x) / len) * d, y: p.y + ((q.y - p.y) / len) * d }
  }
  const start = toward(a, c, R + 2), end = toward(b, c, R + 2)
  const head = (tip: Point, from: Point) => {
    const base = toward(tip, from, 10)
    const len = Math.hypot(tip.x - from.x, tip.y - from.y) || 1
    const nx = (-(tip.y - from.y) / len) * 4.5, ny = ((tip.x - from.x) / len) * 4.5
    return `${tip.x},${tip.y} ${base.x + nx},${base.y + ny} ${base.x - nx},${base.y - ny}`
  }
  const path = `M${start.x},${start.y} Q${c.x},${c.y} ${end.x},${end.y}`
  const colour = accusation ? '#ffbf47' : lie ? '#ff6b5e' : '#4a5260'
  return (
    <g opacity={faded} style={{ transition: 'opacity 200ms' }} mask={accusation ? `url(#m-${id})` : undefined}>
      {/* an accusation draws itself from accuser to accused */}
      {accusation && (
        <mask id={`m-${id}`} maskUnits="userSpaceOnUse" x={-1e5} y={-1e5} width={2e5} height={2e5}>
          <path d={path} pathLength={1} fill="none" stroke="white" strokeWidth={16} className="draw-in" />
        </mask>
      )}
      {accusation && <title>{reason}</title>}
      <path d={path} fill="none" stroke={colour} strokeWidth={accusation ? 2.5 : lie ? 2.2 : 1.3} strokeDasharray={accusation ? '6 4' : undefined} style={{ transition: 'stroke 200ms' }} />
      {accusation && <path d={path} fill="none" stroke="transparent" strokeWidth={12} style={{ pointerEvents: 'stroke' }} />}
      {/* wide invisible strip, so a thin link is easy to click */}
      {!accusation && <path d={path} fill="none" stroke="transparent" strokeWidth={14} />}
      <polygon points={head(end, c)} fill={colour} />
      {both && <polygon points={head(start, c)} fill={colour} />}
    </g>
  )
}

const FIT = { padding: 0.14, maxZoom: 1.3 }
const LABELS = { 'node.a11yDescription.default': 'Press Enter or Space to use the current tool on this node.',
  'node.a11yDescription.keyboardDisabled': 'Press Enter or Space to use the current tool on this node.' }
const nodeTypes = { circle: Circle }
const edgeTypes = { arrow: Arrow }

interface Props {
  network: Network
  attackers: number[]
  /** share of out-neighbours lied to, for attackers that lie to only some of them */
  splits: Record<number, number>
  /** neighbours an attacker lies to while telling others the truth: recipient -> attacker */
  deceived: Record<number, number>
  liars: Attacker[]
  /** how long messages take to travel, in ms; 0 means no animation */
  travel: number
  run: RunReply | null
  step: number
  selected: number | null
  viewAs: number | null
  tool: Tool
  accusations: LogEntry[]
  card: ReactNode
  onMoveStart: () => void
  onNode: (node: number) => void
  onPane: (x: number, y: number) => void
  onLink: (a: number, b: number) => void
  onMove: (node: number, x: number, y: number) => void
}

export default function NetworkView({ network, attackers, splits, deceived, liars, travel, run, step: target, selected, viewAs, tool, accusations: shown, card, onMoveStart, onNode, onPane, onLink, onMove }: Props) {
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
  // One step forward plays in beats: messages travel, then nodes react. Other moves are instant.
  const [display, setDisplay] = useState(target)
  const [beat, setBeat] = useState<{ to: number; id: number } | null>(null)
  const last = useRef(target)
  useEffect(() => {
    const from = last.current
    last.current = target
    if (run && travel > 0 && target === from + 1) {
      setBeat({ to: target, id: performance.now() })
      const done = window.setTimeout(() => { setDisplay(target); setBeat(null) }, travel)
      return () => window.clearTimeout(done)
    }
    setDisplay(target); setBeat(null)
  }, [target, run, travel])
  const step = run ? Math.min(display, run.steps) : display

  const at = (i: number) => ({ x: network.nodes[i].x, y: network.nodes[i].y })
  const dense = network.nodes.length > 16
  // the card opens towards the middle of the network, so it covers fewer nodes
  const xs = network.nodes.map((n) => n.x)
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2
  const ys = network.nodes.map((n) => n.y)
  const middleY = (Math.min(...ys) + Math.max(...ys)) / 2
  const viewing = viewAs !== null && run !== null
  const hears = new Set(viewing ? network.links.filter(([, b]) => b === viewAs).map(([a]) => a) : [])
  const state = (i: number) => (viewing ? seenBy(viewAs, i, step, attackers, run) : nodeState(i, step, attackers, run))
  const honest = run ? run.normal : []
  const starts = honest.map((i) => network.nodes[i]?.value ?? 0)
  const lo = Math.min(...starts), hi = Math.max(...starts)
  const lying = new Set(beat ? flows(network, liars, beat.to, null).filter((f) => f.lie).map((f) => `${f.from}>${f.to}`) : [])
  const moving = beat ? flows(network, liars, beat.to, viewing ? null : dense ? [...(selected === null ? [] : [selected]), ...attackers] : null)
    .filter((f) => !viewing || f.to === viewAs) : []
  const text = (i: number) => run && run.estimates[step][i] === null ? 'undef.' : fmt(run ? run.estimates[step][i] : network.nodes[i].value)
  const nodes: Node<CircleData>[] = network.nodes.map((n, i) => ({
    id: String(i), type: 'circle', position: { x: n.x, y: n.y },
    ariaLabel: `Node ${i + 1}, ${STATE[state(i)].label}${viewing && i !== viewAs ? ` as seen by node ${viewAs + 1}` : ''}${!viewing && deceived[i] !== undefined ? `, hears the lie from node ${deceived[i] + 1}` : ''}, value ${text(i)}`,
    width: 2 * R, height: 2 * R,
    data: { label: i + 1, state: state(i), selected: selected === i, brief: dense && selected !== i, text: text(i),
      value: run ? run.estimates[step][i] : n.value, tween: run ? Math.round(travel * 0.8) : 0,
      halo: run && !viewing && honest.includes(i) ? shade(run.estimates[step][i], lo, hi) : null,
      dim: viewing && i !== viewAs && !hears.has(i), viewer: viewing && i === viewAs,
      split: viewing ? null : splits[i] ?? null, liar: viewing ? null : deceived[i] ?? null, card: selected === i ? card : null, cardLeft: n.x > middle, cardUp: n.y > middleY },
  }))
  const links: Edge<LinkData>[] = drawnLinks(network.links).map((l) => ({
    id: `l${l.from}-${l.to}`, type: 'arrow', source: String(l.from), target: String(l.to),
    data: { a: at(l.from), b: at(l.to), both: l.both, lie: lying.has(`${l.from}>${l.to}`) || (l.both && lying.has(`${l.to}>${l.from}`)),
      faded: viewing ? (l.to === viewAs || (l.both && l.from === viewAs) ? 1 : 0.1)
        : selected !== null ? (l.from === selected || l.to === selected ? 1 : 0.15) : dense ? 0.45 : 1 },
  }))
  const accusations: Edge<LinkData>[] = (run ? shown : []).filter((e) => e.step <= step && (!viewing || e.by === viewAs)).map((e) => ({
    id: `f${e.by}-${e.whom}`, type: 'arrow', source: String(e.by), target: String(e.whom), zIndex: 1,
    data: { a: at(e.by), b: at(e.whom), both: false,
      reason: `Step ${e.step}: node ${e.by + 1} accused node ${e.whom + 1} because ${plainReason(e.reason)}` },
  }))
  return (
    <div ref={box} className="relative h-full w-full" onKeyDown={(e) => {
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
      {beat && (
        <ViewportPortal>
          <div key={beat.id} aria-hidden="true" className="pointer-events-none absolute left-0 top-0">
            {moving.map((f) => {
              const a = at(f.from), b = at(f.to)
              const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
              const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, side = 3      // keep the two directions apart
              const p = (q: Point, d: number) => `${q.x + ux * d - uy * side} ${q.y + uy * d + ux * side}`
              return <span key={`${f.from}>${f.to}`} className={f.lie ? 'msg msg-lie' : 'msg'}
                style={{ offsetPath: `path('M ${p(a, R + 2)} L ${p(b, -(R + 2))}')`, animationDuration: `${travel}ms` }} />
            })}
          </div>
        </ViewportPortal>
      )}
      <Controls showInteractive={false} position="top-right" />
    </ReactFlow>
    {run && !viewing && (() => {
      const s = spread(run, step)
      return (
        <p title="Largest minus smallest estimate of the honest nodes; zero means they agree" className="absolute left-2 top-2 rounded-md border border-line bg-panel/90 px-2 py-1 font-mono text-xs">
          <span className="text-ink-2">spread </span>{s === null ? 'undefined' : fmt(s)}<span className="text-ink-2"> · step </span>{step}
        </p>
      )
    })()}
    </div>
  )
}
