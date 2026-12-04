# Web frontend design: RAC network builder

Date: 3 December 2026. Status: agreed design. Build steps 1 to 3 done (server; run
and view presets; editing, save and open). Compare not started. shadcn/ui is not used yet: plain
Tailwind has been enough.

## Purpose

A web app, run on one laptop, where a user builds a network, checks it against the paper's
conditions, adds an attacker and watches the run. It must make the main finding easy to see:
under equivocation, Algorithm 3 flags honest nodes.

It should stay small enough not to delay the FYP-I report.

## Decisions

| Question | Choice |
|---|---|
| Main job | Network builder |
| Creating a network | Start from a preset, then edit |
| Where it runs | The user's laptop only, for now |
| Page | React, TypeScript, Vite, React Flow, Recharts, Tailwind CSS, shadcn/ui |
| Server | FastAPI, calling `rac_sim` |
| Storage | Save and load a network as a JSON file. No database |
| Tests | pytest, Vitest, Playwright |

Not chosen: Streamlit (editing a drawing by clicking is awkward), Next.js (one screen and an
existing Python server, so little gain), a plain HTML and standard library version (the user
wants a proper web app).

Left out of this version: accounts, hosting, a database, editing algorithms in the browser,
attacks other than the equivocating lie.

## Screen

One page with three areas.

- **Left:** preset picker; add node, add link, delete; attacker settings (node, start step,
  lie size, which out-neighbours receive the lie).
- **Centre:** the network drawing. Under it: step slider, play and pause, and a chart of every
  node's estimate against the correct average.
- **Right:** algorithm (1, 2 or 3), `f`, the pass and fail checks, Run, and a result summary.

Clicking a node sets its starting value or makes it an attacker. Links are directed; a "two-way"
option adds both directions at once. Nodes are numbered from 1 on screen, as in the paper.

During a run the drawing shows, at the current step:

| State | Meaning | Look |
|---|---|---|
| Attacker | Chosen as a liar | Red |
| Attacker caught | Some normal neighbour has flagged it | Red with a cross |
| Honest node accused | A normal node has flagged another normal node | Orange with a warning mark |
| Accusation | Who flagged whom, with the detector's reason on hover | Marked arrow |

Colour is never the only signal; each state also has a mark and a legend entry.

**Compare** runs the same attack twice, once sent to all out-neighbours and once only to the
chosen ones (one by default), and shows the two results side by side.

## Structure

```
webapp/
  backend/     FastAPI app, request and reply models, conversion to and from rac_sim
  frontend/    React app
  tests/       server tests
  run.py       one command for a demo
```

`rac_sim` is not changed. All algorithm and checking logic stays in Python; the page only
draws and edits.

## Requests

Node IDs are 0-indexed in requests and replies. Text from `check_network` is already 1-indexed.

A network is `{nodes: [{value, x, y}], links: [[from, to]], f}`. The saved JSON file uses the
same shape.

1. **Presets** (`GET /api/presets`, `GET /api/presets/{name}`). Blank; paper Fig. 4(b), 5(a),
   5(b), 6(a), 8, 11; CDC 2024 Fig. 1; random graph of 8, 10 or 12 nodes. Each returns a
   network with node positions. Random graphs come from `random_a4` in
   `experiments/equiv_sweep.py` with the harness densities, and are redrawn until
   `check_network` passes.
2. **Check** (`POST /api/check`). Takes a network, algorithm and attackers. Returns the verdict
   and each check's name, result and reason. Sent shortly after the last edit.
3. **Run** (`POST /api/run`). Takes the same plus the number of steps. Returns every step at
   once: estimates, each node's detected set, the detector log `(step, who, whom, reason)`,
   and the correct average (that of the normal nodes' starting values).

The whole run comes back in one reply because the networks are small. Playback then happens in
the page and the server keeps nothing between requests.

Algorithm 1 has no detector of its own, so it runs with `OracleDetector` (perfect detection)
and the page says so. Algorithms 2 and 3 use their default settings. An attacker is an
`Equivocate` attack: one lie at the start step, sent to the ticked out-neighbours. Ticking all
of them gives the paper's malicious model.

## Errors

| Case | What the user sees |
|---|---|
| Network fails the paper's conditions | Reasons in the check panel. Run allowed, labelled "outside the paper's guarantees" |
| Input that cannot run (no nodes, self-link, bad attacker, attacker with no recipients, no normal node) | A message beside Run, with Run disabled |
| Estimate undefined | A gap in the chart and an "undefined" label. Sent as `null`, never zero |
| Check cannot be completed (strong connectivity above 20 nodes) | "Unverified", never "pass" |
| Server not running | A banner saying how to start it |

Limits for this version: 30 nodes and 1000 steps.

## Running it

- Needs Python with `numpy`, `fastapi` and `uvicorn`, and Node.js to build the page.
- While building: the FastAPI server and the Vite dev server run side by side.
- For a demo: build the page once, then `python webapp/run.py` starts FastAPI, which serves
  both and listens on `127.0.0.1` only.

## Testing

- **pytest:** each request works; bad input is rejected; a run through the server gives the
  same numbers as calling `simulate` directly.
- **Vitest:** editing a network and turning it into a request.
- **Playwright:** load a preset, add an attacker, run, and see an honest node accused.
- Existing tests stay as they are.

## Build order

1. Server and its tests.
2. Load a preset, run it and view the run. This is the first thing worth showing.
3. Editing, live checks, save and load.
4. Compare.

## Checked while building the server

- Algorithm 2 with no attacker on the one-way paper graphs Fig. 4(b), 5(b) and 8 flagged nobody
  and reached the average. Run stays allowed, labelled outside the guarantees.
- The exhaustive connectivity check took 0.74 s on one dense 20-node graph (0.04 s at 16). The
  page should still show "checking" and drop replies for outdated edits.
- FastAPI was not installed. On Sameer's Mac it is in a `.venv` in the project, made from
  Python 3.12 with `--system-site-packages`.
