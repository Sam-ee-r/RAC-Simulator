import { CircleHelp, Search, FilePlus2, FolderOpen, GitCompareArrows, History as HistoryIcon, Maximize2, Minimize2, Play, Redo2, Save, SlidersHorizontal, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getPreset, getPresets, getVersion, postCheck, postRun, ServerDown } from './api'
import { addLink, addNode, MAX_NODES, moveNode, removeLink, removeNode, type Draft, type Tool } from './edit'
import { EMPTY, experimentText, parseExperiment, runKey, type Experiment } from './experiment'
import { conditions } from './conditions'
import { accusationsCsv, download, estimatesCsv, figure, fileStem, resultJson, svgText } from './export'
import { change, redo, start, undo, type History } from './history'
import { arrows, happenings, landmarks, verdict } from './insights'
import { findProblem, inputProblem, MAX_STEPS, nodeState, out, twoFaced } from './model'
import { loadRuns, saveRuns } from './store'
import { prefersLessMotion, SPEEDS, TIMING, type Speed } from './motion'
import type { CheckReply, PresetName, RunReply } from './types'
import Canvas, { TOOLS } from './ui/Canvas'
import Compare from './ui/Compare'
import Drawer, { type DrawerTab } from './ui/Drawer'
import Guide from './ui/Guide'
import Inspector from './ui/Inspector'
import LeftPanel, { type Tab } from './ui/LeftPanel'
import { runLabel, type Run } from './ui/runs'
import RunsPanel from './ui/RunsPanel'
import NodeCard from './ui/NodeCard'
import CommandBar from './ui/CommandBar'
import StoryCaption from './ui/StoryCaption'
import { chapters, type Chapter, type Command } from './story'
import Timeline from './ui/Timeline'

/** view changes when a different network is loaded, so the drawing refits (also on undo). */
interface Doc { exp: Experiment; view: number }
const SAVED = 'rac-experiment'

function restored(): Experiment | null {
  try { const text = localStorage.getItem(SAVED); return text ? parseExperiment(text) : null } catch { return null }
}

/** The step worth looking at first. */
function opening(result: RunReply): number {
  const marks = landmarks(result, [])
  return (marks.find((m) => m.label === 'First honest accused') ?? marks.find((m) => m.label === 'Attacker detected'))?.step ?? result.steps
}

export default function App() {
  const [history, setHistory] = useState<History<Doc>>(() => start({ exp: restored() ?? EMPTY, view: 0 }))
  const { exp, view } = history.present
  const { network, attackers } = exp
  const [presets, setPresets] = useState<PresetName[]>([])
  const [sections, setSections] = useState<Record<Tab, boolean>>({ Network: true, Attack: true, Settings: false })
  // from 1240 px there is room for a side panel beside the network; below it the panel floats over
  const [roomy, setRoomy] = useState(() => window.matchMedia('(min-width: 1240px)').matches)
  const [side, setSide] = useState<'setup' | 'runs' | null>(() => (window.matchMedia('(min-width: 1240px)').matches ? 'setup' : null))
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1240px)')
    const listen = () => { setRoomy(m.matches); setSide(m.matches ? 'setup' : null) }
    m.addEventListener('change', listen)
    return () => m.removeEventListener('change', listen)
  }, [])
  const [focus, setFocus] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('Events')
  const [tool, setToolState] = useState<Tool>('select')
  const [twoWay, setTwoWay] = useState(true)
  const [from, setFrom] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [check, setCheck] = useState<CheckReply | null>(null)
  const [runs, setRuns] = useState<Run[]>([])
  const [activeId, setActiveId] = useState<number | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [removed, setRemoved] = useState<Run | null>(null)
  const [stored, setStored] = useState(false)                 // saved runs have been read
  const [saveFailed, setSaveFailed] = useState(false)
  const [comparing, setComparing] = useState<[number, number] | null>(null)
  const [guide, setGuide] = useState(false)
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [allArrows, setAllArrows] = useState(false)
  const [viewAs, setViewAs] = useState<number | null>(null)
  const [speed, setSpeedState] = useState<Speed>(() => {
    if (prefersLessMotion()) return 'instant'
    try { const s = localStorage.getItem('rac-speed') as Speed | null; return s && SPEEDS.includes(s) ? s : 'normal' } catch { return 'normal' }
  })
  const [cmdOpen, setCmdOpen] = useState(false)
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 1023px)').matches)
  useEffect(() => {
    const m = window.matchMedia('(max-width: 1023px)')
    const listen = () => setNarrow(m.matches)
    m.addEventListener('change', listen)
    return () => m.removeEventListener('change', listen)
  }, [])
  const [story, setStory] = useState<number | null>(null)            // index of the next chapter
  const [caption, setCaption] = useState<Chapter | 'end' | null>(null)
  const setSpeed = (s: Speed) => { setSpeedState(s); try { localStorage.setItem('rac-speed', s) } catch { /* not kept */ } }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [down, setDown] = useState(false)
  const views = useRef(0)
  const runIds = useRef(0)
  const stopAt = useRef<number | null>(null)       // where a replay started by Run pauses
  const drags = useRef(0)
  const filePicker = useRef<HTMLInputElement>(null)

  const active = runs.find((r) => r.id === activeId) ?? null
  const stale = active !== null && runKey(active.experiment) !== runKey(exp)
  const shown = active && !stale ? active.result : null
  const node = selected !== null && selected < network.nodes.length ? selected : null
  const shownStep = active ? Math.min(step, active.result.steps) : 0
  const problem = inputProblem(network, attackers, exp.steps)
  const attackerIds = attackers.map((a) => a.node)
  const canCompare = !problem && attackers.length > 0 && attackers.some((a) => out(network, a.node).length > 1)

  const plot = active && !stale ? chapters(happenings(active.result, active.experiment.attackers, (n) => out(active.experiment.network, n)), active.result.detector === 'oracle') : []
  const exitStory = () => { setStory(null); setCaption(null); setPlaying(false) }
  const startStory = () => {
    if (!active || stale) return
    if (story !== null) { exitStory(); return }
    stopAt.current = null; setStep(0); setStory(0); setCaption(plot.length ? null : 'end'); setPlaying(plot.length > 0)
  }
  const nextChapter = () => {
    if (story === null) return
    const n = story + 1
    setStory(n)
    if (n >= plot.length) { setCaption('end'); setPlaying(false) } else { setCaption(null); setPlaying(true) }
  }
  useEffect(() => {
    if (story === null || caption !== null) return
    const chapter = plot[story]
    if (chapter && shownStep >= chapter.step) { setPlaying(false); setCaption(chapter) }
    else if (active && shownStep >= active.result.steps) { setPlaying(false); setCaption('end') }
  })
  useEffect(() => { if (story !== null) exitStory() }, [activeId, stale])   // a different run ends the story

  const report = useCallback((e: unknown) => {
    if (e instanceof ServerDown) setDown(true)
    else setError(e instanceof Error ? e.message : String(e))
  }, [])

  const edit = (next: Experiment, tag?: string) => {
    setHistory((h) => (next === h.present.exp ? h : change(h, { ...h.present, exp: next }, tag ?? null)))
    setError(''); setPlaying(false)
  }
  const replace = (next: Experiment, keepResult = false) => {
    const id = ++views.current
    setHistory((h) => change(h, { exp: next, view: id }))
    setSelected(null); setFrom(null); setError(''); setPlaying(false)
    if (!keepResult) setActiveId(null)
  }

  const loadPreset = useCallback(async (name: string) => {
    try {
      const p = await getPreset(name)
      const id = ++views.current
      const next: Experiment = { name: p.title + (p.seed === undefined ? '' : `, seed ${p.seed}`), algorithm: p.algorithm, steps: 120, network: p.network, attackers: [] }
      setHistory((h) => (h.present.exp === EMPTY ? start({ exp: next, view: id }) : change(h, { exp: next, view: id })))
      setSelected(null); setFrom(null); setError(''); setPlaying(false); setDown(false); setActiveId(null)
    } catch (e) { report(e) }
  }, [report])

  const connect = useCallback(() => {
    getPresets().then((p) => { setPresets(p); setDown(false) }).catch(report)
  }, [report])

  const first = useRef(true)
  useEffect(() => {
    connect()
    if (first.current && history.present.exp === EMPTY) loadPreset('paper-fig5b')
    first.current = false
  }, [connect, loadPreset])   // only on opening the page

  useEffect(() => {
    if (exp === EMPTY) return
    try { localStorage.setItem(SAVED, experimentText(exp)) } catch { /* private window: nothing to keep */ }
  }, [exp])

  // live check shortly after the last change; positions do not count
  const checkKey = runKey({ ...exp, steps: 0 })
  const why = inputProblem(network, attackers, MAX_STEPS)
  const unchecked = why && /no nodes|starting value|lie|normal|valid/.test(why) ? why : null
  useEffect(() => {
    setCheck(null)
    if (unchecked) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      postCheck(network, exp.algorithm, attackers, abort.signal)
        .then((r) => { setCheck(r); setDown(false) })
        .catch((e) => { if (!abort.signal.aborted) report(e) })
    }, 300)
    return () => { clearTimeout(timer); abort.abort() }
  }, [checkKey, report])

  useEffect(() => {
    if (!playing || !active) return
    if (step >= active.result.steps || (stopAt.current !== null && step >= stopAt.current)) { setPlaying(false); stopAt.current = null; return }
    // in a story, play slowly near key moments and skip quickly through quiet stretches
    const gap = story !== null && plot[story] ? plot[story].step - step : 0
    const pace = story === null || prefersLessMotion() ? speed : gap > 3 ? 'instant' : 'slow'
    const timer = setTimeout(() => setStep(step + 1), TIMING[pace].step)
    return () => clearTimeout(timer)
  }, [playing, step, active, speed, story])   // plot follows active

  useEffect(() => {
    loadRuns<Run>()
      .then((saved) => {
        runIds.current = Math.max(runIds.current, ...saved.map((r) => r.id))
        setRuns((now) => [...saved.filter((r) => !now.some((n) => n.id === r.id)), ...now])
        setStored(true)
        let last: number | null = null
        try { last = Number(localStorage.getItem('rac-active')) || null } catch { /* not kept */ }
        const again = saved.find((r) => r.id === last)
        if (again) setActiveId((now) => { if (now === null) { setStep(opening(again.result)); return again.id } return now })
      })
      .catch(() => setSaveFailed(true))
  }, [])
  useEffect(() => {
    if (!stored) return
    try { if (activeId === null) localStorage.removeItem('rac-active'); else localStorage.setItem('rac-active', String(activeId)) } catch { /* not kept */ }
  }, [activeId, stored])
  useEffect(() => {
    if (!stored) return
    saveRuns(runs).then(() => setSaveFailed(false)).catch(() => setSaveFailed(true))
  }, [runs, stored])

  async function execute(e: Experiment): Promise<Run> {
    const [result, paper, simulator] = await Promise.all([
      postRun(e.network, e.algorithm, e.attackers, e.steps),
      postCheck(e.network, e.algorithm, e.attackers, new AbortController().signal),
      getVersion().catch(() => null),                  // an older server: leave it unrecorded
    ])
    return { id: ++runIds.current, experiment: e, result, check: paper, simulator, ranAt: new Date().toISOString() }
  }
  const show = (r: Run) => { setActiveId(r.id); setStep(opening(r.result)); setPlaying(false); setViewAs(null); stopAt.current = null }
  /** Play a fresh run from just before its first lie up to the first key moment, unless motion is off. */
  const replay = (r: Run) => {
    const lies = r.experiment.attackers.map((a) => a.at)
    const end = opening(r.result)
    if (!lies.length || speed === 'instant' || prefersLessMotion() || end >= r.result.steps) return
    const from = Math.max(0, Math.min(...lies) - 1)
    if (from >= end) return
    setStep(from); stopAt.current = end; setPlaying(true)
  }

  async function run(what: Experiment = exp) {
    if (inputProblem(what.network, what.attackers, what.steps) || busy) return
    setBusy(true); setError('')
    try { const r = await execute(what); setRuns((all) => [...all, r]); show(r); replay(r); setDown(false) }
    catch (e) { report(e) }
    finally { setBusy(false) }
  }
  const moreSteps = () => {
    const longer = { ...exp, steps: Math.min(exp.steps * 2, MAX_STEPS) }
    edit(longer); run(longer)
  }
  const removeRun = (id: number) => {
    setRemoved(runs.find((r) => r.id === id) ?? null)
    setRuns((all) => all.filter((r) => r.id !== id)); setPicked((x) => x.filter((n) => n !== id))
    if (id === activeId) setActiveId(null)
  }
  const undoRemove = () => {
    if (!removed) return
    setRuns((all) => [...all, removed].sort((a, b) => a.id - b.id)); setRemoved(null)
  }
  /** A new node for people who are not using the pointer: placed in a row under the others. */
  const addNodeByButton = () => {
    if (network.nodes.length >= MAX_NODES) return
    const n = network.nodes.length
    const x = n ? Math.min(...network.nodes.map((m) => m.x)) + (n % 6) * 90 : 0
    const y = n ? Math.max(...network.nodes.map((m) => m.y)) + (n % 6 === 0 ? 90 : 0) + (n < 6 ? 90 : 0) : 0
    apply(addNode(draft, x, y)); setSelected(n)
  }

  async function compareRecipients() {
    if (!canCompare || busy) return
    setBusy(true); setError('')
    try {
      const everyone = { ...exp, attackers: attackers.map((a) => ({ ...a, recipients: out(network, a.node) })) }
      const single = { ...exp, attackers: attackers.map((a) => ({ ...a, recipients: a.recipients.length === 1 ? a.recipients : out(network, a.node).slice(-1) })) }
      const a = await execute(everyone), b = await execute(single)
      setRuns((all) => [...all, a, b]); setPicked([a.id, b.id]); setComparing([a.id, b.id])
      const matching = [a, b].find((r) => runKey(r.experiment) === runKey(exp))
      if (matching) show(matching)          // otherwise leave the screen as it was
    } catch (e) { report(e) }
    finally { setBusy(false) }
  }

  const draft: Draft = { network, attackers }
  const apply = (d: Draft, tag?: string) => { if (d !== draft) edit({ ...exp, network: d.network, attackers: d.attackers }, tag) }
  const setTool = (t: Tool) => { setToolState(t); setFrom(null) }
  const deleteNode = (i: number) => { apply(removeNode(draft, i)); setSelected(null); setFrom(null) }
  /** Show a setup section, opening the panel if needed. */
  const setTab = (t: Tab) => { setSide('setup'); setFocus(false); setSections((s) => ({ ...s, [t]: true })) }
  const addAttacker = (i: number) => {
    edit({ ...exp, attackers: [...attackers, { node: i, at: 3, lie: 4, recipients: out(network, i) }] })
    setSelected(i); setSections((s) => ({ ...s, Attack: true }))
  }
  const toggleAttacker = (i: number) => {
    if (attackerIds.includes(i)) edit({ ...exp, attackers: attackers.filter((a) => a.node !== i) })
    else if (out(network, i).length > 0) addAttacker(i)
  }
  const onNode = (i: number) => {
    if (tool === 'delete') deleteNode(i)
    else if (tool === 'link') {
      if (from === null) setFrom(i)
      else { apply(addLink(draft, from, i, twoWay)); setFrom(null) }
    } else {
      setSelected(i)
      if (narrow) setTimeout(() => document.querySelector(`[role=dialog][aria-label="Node ${i + 1}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: prefersLessMotion() ? 'auto' : 'smooth' }), 80)
    }
  }
  const onPane = (x: number, y: number) => {
    if (tool !== 'node') { setSelected(null); setFrom(null) }
    else if (network.nodes.length < MAX_NODES) { apply(addNode(draft, x, y)); setSelected(network.nodes.length) }
  }
  const step_ = (s: number) => { setPlaying(false); stopAt.current = null; setStep(s) }
  const togglePlay = () => { stopAt.current = null; if (!playing && active && step >= active.result.steps) setStep(0); setPlaying(!playing) }
  const goBack = () => { setHistory(undo); setFrom(null); setPlaying(false) }
  const goForward = () => { setHistory(redo); setFrom(null); setPlaying(false) }

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdOpen(!cmdOpen); return }
    if (guide || comparing || cmdOpen) return
    if (story !== null && e.key === 'Escape') { exitStory(); return }
    if (story !== null && caption !== null && (e.key === ' ' || e.key === 'Enter') && !(e.target instanceof Element && e.target.closest('button, input, select, textarea'))) {
      e.preventDefault(); if (caption === 'end') exitStory(); else nextChapter(); return
    }
    if (mod && e.key === 'Enter') { e.preventDefault(); run(); return }
    if (e.key === 'Escape') { setTool('select'); setSelected(null); setViewAs(null); if (!roomy && !narrow) setSide(null); return }
    if (e.target instanceof Element && e.target.closest('input, select, textarea')) return
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) goForward(); else goBack(); return }
    if (mod || e.altKey) return
    // timeline keys, unless the focused thing has its own use for them
    if (active && !(e.target instanceof Element && e.target.closest('button, a, [role=tab], .react-flow__node'))) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); step_(Math.max(0, Math.min(active.result.steps, shownStep + (e.key === 'ArrowLeft' ? -1 : 1)))); return
      }
      if (e.key === ' ') { e.preventDefault(); togglePlay(); return }
    }
    if (e.key.toLowerCase() === 'a' && node !== null) { toggleAttacker(node); return }
    const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
    if (t) setTool(t.tool)
  }
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const save = () => download(`${fileStem(exp.name)}.json`, experimentText(exp), 'application/json')
  async function open(file: File) {
    try { replace(parseExperiment(await file.text(), file.name)) } catch (e) { report(e) }
  }
  function exportRun(kind: 'json' | 'values' | 'accusations' | 'chart') {
    if (!active) return
    if (kind === 'chart') {
      const svg = document.querySelector<SVGSVGElement>('#run-chart svg.recharts-surface')
      if (!svg) return
      const e = active.experiment
      const picture = figure(svgText(svg), svg.getBoundingClientRect(), `${e.name}, run ${active.id}`,
        `${runLabel(e)}, f = ${e.network.f}. Line styles show each node's state at step ${shownStep}.`,
        e.network.nodes.some((_, i) => nodeState(i, shownStep, active.result.attackers, active.result) === 'undefined'))
      download(`${fileStem(e.name)}-run${active.id}-chart.svg`, picture, 'image/svg+xml')
      return
    }
    const stem = `${fileStem(active.experiment.name)}-run${active.id}`
    if (kind === 'json') download(`${stem}.json`, resultJson(active.experiment, active.result, active.ranAt, active.check, active.simulator ?? null), 'application/json')
    else if (kind === 'values') download(`${stem}-values.csv`, estimatesCsv(active.result), 'text/csv')
    else download(`${stem}-accusations.csv`, accusationsCsv(active.result), 'text/csv')
  }

  const commands: Command[] = [
    { id: 'run', label: 'Run', group: 'Run', keys: '⌘↵', run: () => run() },
    ...(canCompare ? [{ id: 'compare', label: 'Compare: all neighbours vs only one', group: 'Run', run: compareRecipients }] : []),
    ...(active && !stale ? [
      { id: 'story', label: story === null ? 'Story mode' : 'Leave story mode', group: 'Timeline', run: startStory },
      { id: 'play', label: playing ? 'Pause' : 'Play', group: 'Timeline', keys: 'space', run: togglePlay },
      ...plot.flatMap((c) => c.lines.map((l, i) => ({ id: `event-${c.step}-${i}`, label: `${l.text}, step ${c.step}`, group: 'Event', run: () => step_(c.step) }))),
    ] : []),
    ...SPEEDS.map((s) => ({ id: `speed-${s}`, label: `Speed: ${s}`, group: 'Timeline', run: () => setSpeed(s) })),
    ...presets.map((p) => ({ id: `preset-${p.name}`, label: p.title, group: 'Load', run: () => loadPreset(p.name) })),
    { id: 'new', label: 'New experiment', group: 'File', run: () => replace({ ...EMPTY, network: { nodes: [], links: [], f: 1 } }) },
    { id: 'open', label: 'Open experiment file', group: 'File', run: () => filePicker.current?.click() },
    { id: 'save', label: 'Save experiment file', group: 'File', run: save },
    ...(active ? (['json', 'values', 'accusations', 'chart'] as const).map((k) => ({ id: `export-${k}`, label: `Export run ${active.id}: ${{ json: 'everything (JSON)', values: 'values (CSV)', accusations: 'accusations (CSV)', chart: 'chart (SVG)' }[k]}`, group: 'File', run: () => exportRun(k) })) : []),
    { id: 'undo', label: 'Undo', group: 'Edit', keys: '⌘Z', run: goBack },
    { id: 'redo', label: 'Redo', group: 'Edit', keys: '⇧⌘Z', run: goForward },
    ...TOOLS.map((t) => ({ id: `tool-${t.tool}`, label: `Tool: ${t.label}`, group: 'Edit', keys: t.key, run: () => setTool(t.tool) })),
    ...([1, 2, 3] as const).map((a) => ({ id: `alg-${a}`, label: `Algorithm ${a}`, group: 'Settings', run: () => edit({ ...exp, algorithm: a }) })),
    { id: 'setup', label: 'Show setup', group: 'View', run: () => { setFocus(false); setSide('setup') } },
    { id: 'runs', label: 'Show runs', group: 'View', run: () => { setFocus(false); setSide('runs') } },
    { id: 'focus', label: focus ? 'Leave focus mode' : 'Focus mode', group: 'View', run: () => setFocus(!focus) },
    ...(['Events', 'Values', 'Conditions'] as const).map((t) => ({ id: `data-${t}`, label: `Data: ${t.toLowerCase()}`, group: 'View', run: () => { setDrawerTab(t); setDrawer(true) } })),
    ...(viewAs !== null ? [{ id: 'view-all', label: 'View as everyone', group: 'View', run: () => setViewAs(null) }] : []),
    { id: 'guide', label: 'Guide', group: 'Help', run: () => setGuide(true) },
  ]
  const storyCaption = story !== null && caption !== null ? (
    <StoryCaption chapter={caption === 'end' ? null : caption} part={Math.min(story + 1, plot.length)} parts={plot.length}
      ending={caption === 'end' && active ? { title: verdict(active.result).title, detail: verdict(active.result).detail } : null}
      onNext={nextChapter} onExit={exitStory} />
  ) : null
  const nodeCard = node === null ? null : (
    <NodeCard docked={narrow} exp={exp} node={node} run={shown} step={shownStep} onChange={edit} onToggleAttacker={toggleAttacker}
      onDelete={deleteNode} onRemoveLink={(a, b) => apply(removeLink(draft, a, b))} onClose={() => setSelected(null)} />
  )
  const pair = comparing && comparing.map((id) => runs.find((r) => r.id === id))
  const message = down ? '' : problem ?? error
  const where = findProblem(network, attackers, exp.steps)

  const railItem = (label: string, Icon: typeof Play, on: boolean, click: () => void, key?: string) => (
    <button key={label} title={label} aria-label={label} aria-pressed={on} onClick={click}
      className={`flex h-10 w-10 items-center justify-center rounded-md ${on ? 'bg-accent/10 text-accent' : 'text-ink-2 hover:bg-raised hover:text-ink'}`}>
      <Icon size={19} aria-hidden="true" />{key && <span className="sr-only">{key}</span>}
    </button>
  )
  const left = focus ? null : side
  const cols = left ? 'lg:grid-cols-[minmax(0,1fr)_288px] roomy:grid-cols-[256px_minmax(0,1fr)_288px] wide:grid-cols-[272px_minmax(0,1fr)_312px]'
    : 'lg:grid-cols-[minmax(0,1fr)_288px] wide:grid-cols-[minmax(0,1fr)_312px]'

  return (
    <div className="flex h-full">
      <nav aria-label="Panels" className="flex w-12 shrink-0 flex-col items-center gap-1 border-r border-line bg-base py-2">
        <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-md border border-accent/50 font-mono text-xs font-medium text-accent" aria-hidden="true">RAC</div>
        {railItem('Setup', SlidersHorizontal, left === 'setup', () => { setFocus(false); setSide(side === 'setup' ? null : 'setup') })}
        {railItem('Runs', HistoryIcon, left === 'runs', () => { setFocus(false); setSide(side === 'runs' ? null : 'runs') })}
        {railItem('Compare two runs', GitCompareArrows, comparing !== null, () => {
          if (picked.length === 2) setComparing([Math.min(...picked), Math.max(...picked)]); else { setFocus(false); setSide('runs') }
        })}
        {railItem(focus ? 'Leave focus mode' : 'Focus mode', focus ? Minimize2 : Maximize2, focus, () => setFocus(!focus))}
        <span className="flex-1" />
        {railItem('Guide', CircleHelp, guide, () => setGuide(true))}
      </nav>

      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2">
        <header className="flex flex-wrap items-center gap-1.5">
          <h1 className="sr-only">RAC workbench</h1>
          <span className="hidden text-sm text-ink-2 md:inline">RAC workbench /</span>
          <input aria-label="Experiment name" className="field !w-56 !border-transparent !bg-transparent font-medium hover:!border-line focus:!border-line" value={exp.name} maxLength={80}
            onChange={(e) => edit({ ...exp, name: e.target.value }, 'name')} />
          <div className="flex gap-0.5">
            <button className="btn-ghost" title="Undo (Cmd or Ctrl Z)" aria-label="Undo" disabled={history.past.length === 0} onClick={goBack}><Undo2 size={16} aria-hidden="true" /></button>
            <button className="btn-ghost" title="Redo (Shift Cmd or Ctrl Z)" aria-label="Redo" disabled={history.future.length === 0} onClick={goForward}><Redo2 size={16} aria-hidden="true" /></button>
            <span className="mx-1 w-px self-stretch bg-line" />
            <button className="btn-ghost" title="New experiment" onClick={() => replace({ ...EMPTY, network: { nodes: [], links: [], f: 1 } })}><FilePlus2 size={16} aria-hidden="true" /><span className="hidden xl:inline">New</span></button>
            <button className="btn-ghost" title="Open an experiment file" onClick={() => filePicker.current?.click()}><FolderOpen size={16} aria-hidden="true" /><span className="hidden xl:inline">Open</span></button>
            <button className="btn-ghost" title="Save this experiment as a file" onClick={save}><Save size={16} aria-hidden="true" /><span className="hidden xl:inline">Save</span></button>
          </div>
          <input ref={filePicker} type="file" accept=".json,application/json" className="hidden" aria-label="Experiment file"
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) open(file) }} />
          <button className="btn-ghost border-line md:min-w-56 md:!justify-start md:border" title="Command bar (Cmd or Ctrl K)" aria-label="Search or run a command" onClick={() => setCmdOpen(true)}>
            <Search size={16} aria-hidden="true" /><span className="hidden flex-1 text-left md:inline">Search or run a command</span><kbd className="num hidden text-xs md:inline">⌘K</kbd>
          </button>
          <span className="min-w-0 flex-1" />
          {message && (where
            ? <button role="alert" title={message} className="whitespace-nowrap text-[13px] text-attacker underline underline-offset-2" onClick={() => setTab(where.tab)}>Can't run yet: see {where.tab}</button>
            : <span role="alert" title={message} className="min-w-0 max-w-sm truncate text-[13px] text-attacker">{message}</span>)}
          <button className="btn num !text-[13px]" title="Open settings" onClick={() => setTab('Settings')}>
            Alg {exp.algorithm} · f {network.f} · {Number.isNaN(exp.steps) ? '?' : exp.steps} steps · {attackers.length} {attackers.length === 1 ? 'attacker' : 'attackers'}
          </button>
          <button className="btn-primary" title="Run (Cmd or Ctrl Enter)" disabled={busy || problem !== null} onClick={() => run()}>
            <Play size={15} aria-hidden="true" />{busy ? 'Running…' : 'Run'}
          </button>
        </header>
        {down && (
          <div role="alert" className="rounded-md border border-attacker/50 bg-attacker/10 px-3 py-2 text-sm">
            The server is not reachable. Start it with <code className="num">python webapp/run.py</code>, then <button className="link" onClick={() => { connect(); if (exp === EMPTY) loadPreset('paper-fig5b') }}>try again</button>.
          </div>
        )}

        {active && (
          <button className="panel px-3 py-2 text-left lg:hidden" onClick={() => document.getElementById('result')?.scrollIntoView({ block: 'start' })}>
            <span className="block font-medium">{verdict(active.result).title}</span>
            <span className="muted block">Run {active.id}{stale ? ', different setup' : ''}. {conditions(active.check).title}. Show details</span>
          </button>
        )}

        {/* wide: panels beside the network; narrow: the network first, panels under it */}
        <div className={`relative grid min-h-0 flex-1 auto-rows-max grid-cols-1 content-start gap-2 overflow-y-auto lg:auto-rows-auto lg:content-stretch ${focus ? 'lg:grid-cols-1' : cols}`}>
          {left && (
          <div className="flex min-h-0 flex-col gap-1 [&>aside]:flex-1 lg:max-roomy:absolute lg:max-roomy:inset-y-0 lg:max-roomy:left-0 lg:max-roomy:z-40 lg:max-roomy:w-72 lg:max-roomy:rounded-lg lg:max-roomy:bg-base lg:max-roomy:p-1 lg:max-roomy:shadow-[0_8px_24px_rgb(0_0_0/0.6)]">
          {!roomy && !narrow && <button className="btn self-end" onClick={() => setSide(null)}>Close panel (Esc)</button>}
          {left === 'setup' && (
            <LeftPanel open={sections} onToggle={(t) => setSections((s) => ({ ...s, [t]: !s[t] }))} exp={exp} presets={presets} busy={busy} canCompare={canCompare}
              onPreset={loadPreset} onChange={edit} onSelect={(i) => { setTool('select'); setSelected(i) }} onCompare={compareRecipients}
              problem={where} onAddNode={addNodeByButton} onAddLink={(a, b, both) => apply(addLink(draft, a, b, both))} />
          )}
          {left === 'runs' && (
            <RunsPanel exp={exp} runs={runs} activeId={activeId} picked={picked} removed={removed} saveFailed={saveFailed}
              onOpen={(id) => { const r = runs.find((x) => x.id === id); if (r) show(r) }}
              onPick={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)))}
              onCompare={() => picked.length === 2 && setComparing([Math.min(...picked), Math.max(...picked)])}
              onRemove={removeRun} onUndoRemove={undoRemove} />
          )}
          </div>
          )}
          <main className="order-first flex flex-col gap-2 lg:order-none lg:min-h-0">
            <div className={`h-[460px] shrink-0 lg:h-auto lg:flex-[1.4] lg:shrink ${story !== null ? 'lg:min-h-[270px]' : drawer && !focus ? 'lg:min-h-[360px]' : 'lg:min-h-[300px]'}`}>
              <Canvas view={view} network={network} attackers={attackerIds} run={shown} step={shownStep} selected={node}
                tool={tool} twoWay={twoWay} from={from} check={check} accusations={shown ? arrows(shown, shownStep, node, allArrows) : []}
                setTool={setTool} setTwoWay={setTwoWay} onNode={onNode} onPane={onPane} onGuide={() => setGuide(true)}
                onStart={loadPreset} unchecked={unchecked} viewAs={shown ? viewAs : null} setViewAs={setViewAs}
                liars={attackers} travel={prefersLessMotion() ? 0 : story !== null ? (plot[story] && plot[story].step - shownStep > 3 ? 0 : TIMING.slow.travel) : TIMING[speed].travel}
                splits={Object.fromEntries(attackers.flatMap((a) => {
                  const two = twoFaced(network, a)
                  return two ? [[a.node, two.lied.length / (two.lied.length + two.told.length)]] : []
                }))}
                card={narrow ? null : nodeCard}
                deceived={Object.fromEntries(attackers.flatMap((a) => (twoFaced(network, a)?.lied ?? []).map((r) => [r, a.node])))}
                onLink={(a, b) => { if (tool === 'delete') apply(removeLink(draft, a, b)) }}
                onMoveStart={() => { drags.current++ }}
                onMove={(i, x, y) => apply({ network: moveNode(network, i, x, y), attackers }, `drag-${drags.current}`)} />
            </div>
            {/* Story keeps one slot of fixed height, so the network does not jump between key moments */}
            {story !== null && (
              <div className="shrink-0 lg:h-[148px]">
                {storyCaption ?? <p className="panel muted flex h-full items-center justify-center p-3">Playing to the next key moment. Esc leaves.</p>}
              </div>
            )}
            {narrow && tool === 'select' && nodeCard}
            <div className={`h-[320px] shrink-0 lg:h-auto lg:flex-1 lg:shrink ${story !== null ? 'lg:min-h-[230px]' : drawer && !focus ? 'lg:min-h-[180px]' : 'lg:min-h-[250px]'}`}>
              <Timeline run={active} stale={stale} step={shownStep} playing={playing} selected={node} allArrows={allArrows} speed={speed} onSpeed={setSpeed} story={story !== null} onStory={startStory} onRestore={() => active && replace(active.experiment, true)}
                onStep={step_} onAllArrows={setAllArrows} onPlay={togglePlay} />
            </div>
            {!focus && story === null && (
              <Drawer open={drawer} tab={drawerTab} run={active} step={shownStep} selected={node} check={check}
                onTab={setDrawerTab} onToggle={() => setDrawer(!drawer)} onSelect={(i) => { setTool('select'); setSelected(i) }} onStep={step_} />
            )}
          </main>
          {!focus && (
            <Inspector active={active} stale={stale} step={shownStep} onStep={step_}
              onRestore={() => active && replace(active.experiment, true)} onMoreSteps={moreSteps} onExport={exportRun} />
          )}
        </div>
      </div>

      {guide && <Guide onClose={() => setGuide(false)} />}
      {cmdOpen && <CommandBar commands={commands} maxStep={active && !stale ? active.result.steps : null} nodes={network.nodes.length}
        onStep={step_} onNode={(i) => { setTool('select'); setSelected(i) }} onClose={() => setCmdOpen(false)} />}
      {pair && pair[0] && pair[1] && <Compare runs={[pair[0], pair[1]]} onClose={() => setComparing(null)} />}
    </div>
  )
}
