import { Dot, Modal } from './common'
import { STATE, type NodeState } from '../model'

const H = ({ children }: { children: string }) => <h3 className="mt-4 mb-1 font-medium first:mt-0">{children}</h3>

export default function Guide({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Guide" onClose={onClose}>
      <H>What this studies</H>
      <p>Each node starts with a number. The nodes talk only to their neighbours and try to agree on the average of the starting numbers of the normal nodes, even when some nodes lie. The algorithms are from Yuan and Ishii, arXiv:2405.18752.</p>
      <H>Run an experiment</H>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Network (in Setup, from the left rail): pick a preset or draw your own with the tools above the drawing. A link arrow shows who sends to whom.</li>
        <li>Attack: click a node on the drawing and press Make attacker. In the Attack section set the step it lies at, the size of the lie and who hears it.</li>
        <li>Settings: choose the algorithm, f and the number of steps.</li>
        <li>Press Run, then use the timeline. Click a node to see what it did and what was said about it.</li>
      </ol>
      <H>The three algorithms</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>1: averaging with recovery. It has no detector of its own, so here detection is assumed perfect.</li>
        <li>2: detections are shared with everyone. Meant for two-way links and at most f attackers in the whole network.</li>
        <li>3: each node detects by itself. Meant for any links, with at most f attackers among a node's in-neighbours.</li>
      </ul>
      <H>The paper's conditions</H>
      <p>The badge on the drawing says whether your network and attack meet the conditions under which the paper guarantees a result. You can still run outside them. The paper's detection covers an attacker that sends the same message to all its neighbours. Lying to only some of them is outside that model, and it is where you can see Algorithm 3 accuse honest nodes.</p>
      <H>Colours</H>
      <ul className="space-y-1">
        {(Object.keys(STATE) as NodeState[]).map((k) => <li key={k} className="flex items-center gap-2"><Dot state={k} />{STATE[k].label}</li>)}
      </ul>
      <H>Keys</H>
      <p>Cmd or Ctrl with K opens the command bar: type a preset, an action, a step number or "node 3". V select, N add node, L add link, D delete, A make the selected node an attacker or stop it, Esc cancel, left and right arrows to step through a run, Space to play or pause, Cmd or Ctrl with Z to undo (add Shift to redo), Cmd or Ctrl with Enter to run.</p>
      <H>Reading a run</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>Each step, small dots travel along every link: each node sends its values to all its neighbours. A red diamond is the attacker's false message.</li>
        <li>A two-faced attacker has a ring split in red and blue: the more red, the more of its neighbours it lies to. The neighbours it lies to carry a small red diamond.</li>
        <li>The thin ring around each honest node takes a shade from its estimate. When the shades match, the nodes agree.</li>
        <li>Spread, in the corner of the drawing, is the largest minus the smallest estimate of the honest nodes. It falls to zero when they agree.</li>
      </ul>
      <H>View as a node</H>
      <p>After a run, View as (above the drawing) shows the network as one node knows it: whom it has detected and the values of the nodes it hears from. It cannot tell an attacker from an honest node it wrongly detected, which is why a lie told to only some neighbours works.</p>
      <H>Story mode</H>
      <p>After a run, Story (next to Play) replays it slowly and stops at each key moment, such as the lie, the first detection and the first accusation, with a short explanation. Space continues, Esc leaves.</p>
      <H>Repeating results</H>
      <p>Runs are deterministic. Save keeps the network, attack and settings. Export, under a result, saves the settings together with every value and a fingerprint of the simulator that produced them. Runs are kept in this browser, also after the page is closed, until you remove them from the Runs list.</p>
    </Modal>
  )
}
