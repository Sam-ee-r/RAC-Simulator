"""Write the example requests and replies, using the real server:

  python -m webapp.examples.make

Run it again after any change to a request or reply (webapp/tests/test_examples.py checks).
The attacker is node 6 of paper Fig. 5(b) (ID 5) lying to node 1 (ID 0) only, so honest
nodes get accused. Only 12 steps, to keep the reply readable.
"""
import json
import os

from fastapi.testclient import TestClient

from webapp.backend.app import create_app

HERE = os.path.dirname(os.path.abspath(__file__))


def examples() -> dict:
    """{file name: JSON data}"""
    client = TestClient(create_app(static_dir=os.path.join(HERE, "no-page")))

    def ok(reply, status=200):
        assert reply.status_code == status, reply.text
        return reply.json()

    preset = ok(client.get("/api/presets/paper-fig5b"))
    check = {"network": preset["network"], "algorithm": 3,
             "attackers": [{"node": 5, "at": 3, "lie": 4.0, "recipients": [0]}]}
    run = {**check, "steps": 12}
    late = {**check, "steps": 3}
    return {
        "presets-reply.json": ok(client.get("/api/presets")),
        "preset-paper-fig5b-reply.json": preset,
        "preset-random-8-seed-7-reply.json": ok(client.get("/api/presets/random-8?seed=7")),
        "preset-unknown-reply-404.json": ok(client.get("/api/presets/nope"), 404),
        "check-request.json": check,
        "check-reply.json": ok(client.post("/api/check", json=check)),
        "run-request.json": run,
        "run-reply.json": ok(client.post("/api/run", json=run)),
        "run-bad-request.json": late,
        "run-bad-reply-422.json": ok(client.post("/api/run", json=late), 422),
    }


def text(data) -> str:
    """Indented, but with each innermost list or small object on one line."""
    def fmt(v, pad):
        flat = json.dumps(v, allow_nan=False)
        if len(flat) + len(pad) <= 96 or not isinstance(v, (dict, list)):
            return flat
        inner = pad + "  "
        if isinstance(v, dict):
            rows = [f"{json.dumps(k)}: {fmt(x, inner)}" for k, x in v.items()]
        else:
            rows = [fmt(x, inner) for x in v]
        a, b = "{}" if isinstance(v, dict) else "[]"
        return a + "\n" + ",\n".join(inner + r for r in rows) + "\n" + pad + b
    return fmt(data, "") + "\n"


if __name__ == "__main__":
    for name, data in examples().items():
        with open(os.path.join(HERE, name), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text(data))
        print("wrote", name)
