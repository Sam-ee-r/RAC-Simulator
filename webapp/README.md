# RAC network builder (web app)

Design: [../docs/plans/2026-12-03-web-frontend-design.md](../docs/plans/2026-12-03-web-frontend-design.md).
The page is a workbench: build or load a network, add an attack, run it, watch or step through the result,
compare two runs, and export the data. Design: [visual system](../DESIGN.md) and [plan](../docs/plans/2026-12-05-instrument-design.md).

## Run

A virtual environment keeps these packages apart from your main Python
(`python -m venv .venv`, then use `.venv/bin/python`, or `.venv\\Scripts\\python` on Windows).

    python -m pip install -r webapp/requirements.txt
    python webapp/run.py            # http://127.0.0.1:8000, interactive API docs at /docs
    python -m pytest webapp/tests

## The page

Needs Node.js. Build it once, then `python webapp/run.py` serves it at http://127.0.0.1:8000.

    cd webapp/frontend
    npm install
    npm run build                   # restart the server after the first build
    npm test

While changing the page, keep the server running and use `npm run dev` (http://localhost:5173).

## Requests

Node IDs are 0-indexed here and shown 1-indexed on screen. Check texts are already 1-indexed.
Full examples made by the server are in [examples/](examples/); after changing a request or
reply, remake them with `python -m webapp.examples.make`.

| Request | Reply |
|---|---|
| `GET /api/version` | `{rac_sim, python, numpy}`: a fingerprint of the simulator's source and versions |
| `GET /api/presets` | `[{name, title}]` |
| `GET /api/presets/{name}?seed=7` | `{name, title, algorithm, network, seed?}` |
| `POST /api/check` | `{verdict, checks: [{name, passed, detail}]}` |
| `POST /api/run` | estimates, detected sets, detector log and a summary |

Body of `/api/check` (`/api/run` also takes `steps`, 1 to 1000, default 200):

```json
{
  "network": {
    "nodes": [{"value": 9, "x": 300, "y": 50}, {"value": 7, "x": 470, "y": 150},
              {"value": 1, "x": 470, "y": 350}],
    "links": [[0, 1], [1, 2], [2, 0], [0, 2]],
    "f": 1
  },
  "algorithm": 3,
  "attackers": [{"node": 0, "at": 3, "lie": 4.0, "recipients": [1]}]
}
```

Reply of `/api/run`:

| Field | Meaning |
|---|---|
| `estimates[step][node]` | the node's estimate; `null` when undefined. `steps + 1` rows; row 0 is the start |
| `detected[step][node]` | IDs that node has flagged so far (same rows) |
| `log` | `[{step, by, whom, reason}]`; see the notes below |
| `target` | average of the normal nodes' starting values |
| `normal`, `attackers` | node IDs |
| `summary` | `honest_accused`, `attackers_flagged`, `final_error` (`null` if undefined) |
| `detector` | `oracle` (Algorithm 1, perfect detection), `alg2` or `alg3` |
| `verdict` (check) | `guaranteed`, `outside` or `unverified` |

Notes on `log`:

- `by` can be an attacker (in Algorithm 3 attackers run the detector too). Check it against `normal`.
- A node in `detected` may have no log entry: always in Algorithm 1, and in Algorithm 2 when the
  detection was shared by another node.

An attacker's `lie` cannot be 0, and in `/api/run` its start step `at` must be below `steps`.

Bad input gets status 422; `detail` is a list of `{loc, msg}`. An unknown preset gets 404 and
`detail` is text. `/api/check` rejects a `steps` field.

## Heaviest requests

`python -m webapp.tests.measure --full`, on an Apple M4 (4 December 2026):

| Request | Time | Reply size |
|---|---|---|
| run, 30 nodes all linked, 1000 steps, Algorithm 3 | about 25 s | under 1 MB |
| run, same, Algorithm 2 | about 20 s | under 1 MB |
| run, paper Fig. 11 (30 nodes), 1000 steps, Algorithm 3 | about 2 s | under 1 MB |
| check, 30 nodes all linked, Algorithm 2, `f = 5` | about 4.4 s | small |
| check, 20 nodes, Algorithm 3, `f = 5` | under 1 s | small |

A reply cannot be much more than 3 MB (every node flagging every other from the first step).
