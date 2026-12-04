"""Time and reply size of the heaviest requests:  python -m webapp.tests.measure [--full]

Not a test. Without --full, runs are timed over 20 steps and scaled to 1000.
"""
import argparse
import json
import random
import time

from webapp.backend import core
from webapp.backend.models import CheckRequest, RunRequest


def network(n, p=1.0, f=1, seed=0):
    """Random two-way graph; p=1 is the complete graph."""
    rng = random.Random(seed)
    pairs = [(u, v) for u in range(n) for v in range(u + 1, n) if rng.random() < p]
    return {"nodes": [{"value": rng.uniform(-1e6, 1e6)} for _ in range(n)],
            "links": [list(e) for u, v in pairs for e in ((u, v), (v, u))], "f": f}


def liars(net, count):
    """The first `count` nodes each lie to one neighbour."""
    return [{"node": i, "at": 3, "lie": 4.0,
             "recipients": [next(b for a, b in net["links"] if a == i)]} for i in range(count)]


def timed(call, request):
    start = time.perf_counter()
    reply = call(request)
    seconds = time.perf_counter() - start
    return reply, seconds, len(json.dumps(reply, separators=(",", ":")).encode())


def runs(full):
    steps = 1000 if full else 20
    complete = network(30)
    fig11 = core.get_preset("paper-fig11")["network"]
    cases = [(f"{name}, alg {alg}, {count} liars", net, alg, count)
             for name, net in (("complete 30", complete), ("paper fig11", fig11))
             for alg in (1, 2, 3) for count in (0, 5)]
    print(f"\n/api/run, timed over {steps} steps")
    for name, net, alg, count in cases:
        req = RunRequest(network=net, algorithm=alg, attackers=liars(net, count), steps=steps)
        reply, seconds, size = timed(core.run, req)
        scale = 1000 / steps
        print(f"  {name:32s} {seconds * scale:8.1f} s  {size * scale / 1e6:6.2f} MB"
              f"{'' if full else '  (scaled)'}", flush=True)


def checks():
    print("\n/api/check")
    cases = [(f"complete 20, alg 3, f={f}", network(20, f=f), 3) for f in (1, 5)]
    cases += [(f"dense random 20, alg 3, f={f}", network(20, 0.7, f), 3) for f in (1, 5)]
    cases += [(f"complete 16, alg 3, f=5", network(16, f=5), 3)]
    cases += [(f"complete {n}, alg 2, f=5", network(n, f=5), 2) for n in (20, 30)]
    for name, net, alg in cases:
        reply, seconds, _ = timed(core.check, CheckRequest(network=net, algorithm=alg))
        print(f"  {name:32s} {seconds:8.2f} s  {reply['verdict']}", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--full", action="store_true", help="really run 1000 steps (slow)")
    a = ap.parse_args()
    checks()
    runs(a.full)
