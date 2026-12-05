# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Researchers: graduate students and academics who already know consensus and want to test
networks and attacks. They sit down with a question about their own network and want an answer
they can check. The project team, supervisor and FYP examiners also use it, but are not who the
design is for.

## Product Purpose

A research tool for resilient average consensus. In one sitting a user builds or loads a network,
attacks it, and finds out whether detection fails and why. Success is that someone who has never
met the authors can set up an experiment, trust the result, repeat it and take the data away.

## Positioning

The page runs the same Python simulator (`rac_sim`) as the project's tests and experiments, so
what is shown on screen is the code that produced the reported results. It checks a
user-built network against the paper's conditions, lets a liar deceive only some of its
neighbours, and shows which honest nodes then get accused and for what reason.

No claim of being the first or only such tool has been checked.

## Operating Context

- Runs on the user's own laptop: a local FastAPI server and a React page. A public hosted
  version is wanted later; Vercel files exist but nothing is public.
- A session goes: pick or draw a network, set attackers and settings, check the paper's
  conditions, run, step through the result, compare runs, export.
- Base paper: Yuan and Ishii, arXiv:2405.18752, IEEE TAC 70(1), 2025. Users refer to its
  algorithms (1, 2, 3), figures, steps and assumptions.

## Capabilities and Constraints

- Built: preset and random networks, editing, undo and redo, saving and opening experiments,
  live condition checks, runs with a timeline, a plain-language verdict, reasons for each
  accusation, comparing two runs, export as JSON, CSV and SVG, and a guide.
- Not built: batch runs, attacks other than the one-time lie in the page, pasting a list of
  links, public-use limits.
- Limits: 30 nodes, 1000 steps, f up to 5. The strong-connectivity condition is not checked
  above 20 nodes and must then read as unverified, never as passed.
- Algorithm 1 has no detector of its own and runs with perfect detection; the page says so.
- Algorithms and checks stay in Python. The page only draws and edits.
- Must work offline on a laptop, also after a hosted version exists.
- Terms: node, link, attacker, normal or honest node, detected, accused, f, step.

## Brand Commitments

- Name: RAC workbench.
- Voice: short, plain language. The paper's terms are available but not required to follow.
  Avoid double hyphens.

## Evidence on Hand

- The paper's Section VI experiments reproduce (close, not identical).
- Harness results: 300 random graphs, 3000 runs (`experiments/`). Lying to all neighbours gave
  correct results; lying to one gave false flags in 900 of 900.
- Preset networks from the paper's figures and from the CDC 2024 paper by Yuan, Ishii and Wang
  (starting values for the latter are the project's own).
- Absent, so never to be shown or implied: users, testimonials, benchmarks against other tools,
  a published paper by the project.

## Product Principles

1. Never overstate. Say "Algorithm 3 misfires under equivocation", credit the paper's own
   results to its authors, and note that the authors say their detection covers only the
   malicious model. One run is an example, not evidence.
2. Say what is not known: unverified, undefined and out of date are shown as such.
3. Every result can be traced to its settings and reproduced.
4. The answer comes first, the reason is one step away, the raw data is always available.
5. Running outside the paper's guarantees is allowed and clearly labelled.

## Accessibility & Inclusion

Readable contrast, full keyboard use, and never colour alone to show a state.
