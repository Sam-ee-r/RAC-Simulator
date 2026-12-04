# Instrument redesign: layout, motion and build plan

Date: 5 December 2026. Status: agreed, not built. Visual system (colours, fonts, shapes) is in
[DESIGN.md](../../DESIGN.md). Builds on the [workbench](2026-12-05-workbench-design.md) and keeps
all of its functions and tests.

## Decisions

| Question | Choice |
|---|---|
| Style | Dark instrument, after the reference the team chose |
| Star of the screen | The living network |
| Default playback | Animated at normal speed; Story mode as a button |
| Accent | Teal |
| Node shapes | All circles |
| Theme | Dark only for now; exports light |

## Layout

```
┌──┬───────────────────────────────────────────────────┬─────────────┐
│  │  Experiment ▾   [ Search or run a command ⌘K ]   Run           │
│▦ ├──────────┬────────────────────────────────────────┼─────────────┤
│◎ │ SETUP    │  tools                  view as: all ▾ │ VERDICT     │
│⇆ │ ▾Network │                                        │ guarantees  │
│? │ ▾Attack  │            LIVING NETWORK              ├─────────────┤
│  │ ▸Settings│      node card floats beside a node    │ WHAT        │
│  │          ├────────────────────────────────────────┤ HAPPENED    │
│  │          │ curves = timeline, drag to scrub       │             │
│  │          ├────────────────────────────────────────┴─────────────┤
│  │          │ ▴ Events · Values · Compare · Conditions (closed)    │
└──┴──────────┴──────────────────────────────────────────────────────┘
```

- **Rail:** Experiment, Runs, Compare, Guide.
- **Command bar (Cmd K):** load presets, run, compare, export, jump to a step.
- **Setup panel:** Network, Attack and Settings as a collapsible tree; collapses to the rail.
- **Node card:** floats beside the clicked node on the emptier side, closes with Esc. Holds
  value, estimate, Make attacker, and why the node was accused. Replaces the right-hand node box.
- **What happened:** lies, detections and accusations in order; clicking one jumps to its step.
- **View as a node:** shows only what that node hears and has detected (data the server already
  returns).
- **Data drawer:** events, values, comparison and conditions; closed by default.
- **Focus mode:** only the network and timeline, for presenting.
- **Narrow screens:** setup and feed become slide-over panels; the network comes first.

## Motion

Every movement shows something the algorithm does. One step plays in three beats: send (dots
along links), the lie (a red diamond with a short trail, only to the chosen neighbours), react
(accusation arrows draw, node states change, the feed adds a line). Values count to new
estimates; a consensus ring settles to one shade as normal nodes agree, with a spread readout.
A wrongly accused node pulses once.

Speeds: slow, normal, fast, instant. Story mode pauses at each key moment with a one-line
caption. Scrubbing jumps without animation. Above 16 nodes only messages from the selected node
and attackers are drawn. Reduced motion means instant changes everywhere.

## Background and finish

Canvas with a faint dot grid that follows zoom and pan. Flat panels, thin borders. Empty canvas
offers three starts: a paper figure, a random graph, a blank drawing. One outline icon set.

## Build stages

1. Look and layout: tokens, bundled fonts, icon set, rail, setup tree, verdict, feed, drawer.
2. Drawing: circular node states, split ring, node card, view as a node, faster canvas.
3. Motion: message beats, counting values, consensus ring, speeds, reduced motion.
4. Command bar and Story mode.

After each stage: page tests, the Python tests, the Impeccable detector, and a look in the
browser at laptop and phone widths. Re-run the critique after stage 4.

## Open

- The ordinary messages show that each node sends on every link; their contents appear only
  on request.
- No claim that the split node, message view or view-as-a-node are new; other tools were not
  searched.
