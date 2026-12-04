# RAC network builder (web app)

Design: [../docs/plans/2026-12-03-web-frontend-design.md](../docs/plans/2026-12-03-web-frontend-design.md).
Built so far: the server and a page that loads a preset, edits it (add, move, delete), saves and
opens it as a JSON file, checks it, runs it and plays the run. Still to do: Compare.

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

| Request | Reply |
|---|---|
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
| `estimates[step][node]` | the node's estimate; `null` when undefined |
| `detected[step][node]` | IDs that node has flagged so far |
| `log` | `[{step, by, whom, reason}]`; empty for Algorithm 1 |
| `target` | average of the normal nodes' starting values |
| `normal`, `attackers` | node IDs |
| `summary` | `honest_accused`, `attackers_flagged`, `final_error` (`null` if undefined) |
| `detector` | `oracle` (Algorithm 1, perfect detection), `alg2` or `alg3` |
| `verdict` (check) | `guaranteed`, `outside` or `unverified` |

Bad input gets status 422 with the reason in `detail`.
