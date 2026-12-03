"""Starting networks: the paper's graphs, the CDC 2024 example, random graphs and a blank."""
from __future__ import annotations

import math
import os
import random
import sys

from rac_sim import Digraph, check_network, paper

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "experiments"))
from equiv_sweep import random_a4                      # noqa: E402
from harness import DENSITY                            # noqa: E402

CENTRE_X, CENTRE_Y, RADIUS = 300.0, 250.0, 200.0


def circle(n, start=0):
    """n points on a circle, first at the top, going clockwise."""
    return [(CENTRE_X + RADIUS * math.sin(2 * math.pi * (i - start) / n),
             CENTRE_Y - RADIUS * math.cos(2 * math.pi * (i - start) / n)) for i in range(n)]


def columns(groups):
    """{node: (x, y)} layout with one column per group, as a list ordered by node (1-indexed)."""
    pos = {node: (80.0 + 110.0 * c, 120.0 + 130.0 * row)
           for c, group in enumerate(groups) for row, node in enumerate(group)}
    return [pos[i] for i in sorted(pos)]


def _network(g: Digraph, x0, positions, f=1) -> dict:
    return {"nodes": [{"value": float(v), "x": round(x, 1), "y": round(y, 1)}
                      for v, (x, y) in zip(x0, positions)],
            "links": [list(e) for e in g.edges], "f": f}


def _from_experiment(experiment, positions, f=1):
    g, x0, _, _ = experiment()
    return _network(g, x0, positions(g.n), f)


def _wheel(n):
    return [(CENTRE_X, CENTRE_Y)] + circle(n - 1)


def _fig4b(n):
    return columns([[1, 2, 3], [4, 5, 6], [7, 8, 9], [12, 13, 14], [10, 11]])


def _fig11(n):
    return columns([[3 * c + 1, 3 * c + 2, 3 * c + 3] for c in range(n // 3)])


def _random(n, seed):
    rng = random.Random(seed)
    while True:
        g = random_a4(rng, n, DENSITY[n])
        if check_network(g, 3).verdict == "guaranteed":
            return _network(g, [rng.randint(-10, 10) for _ in range(n)], circle(n))


# name -> (title, suggested algorithm, build(seed) -> network)
PRESETS = {
    "blank": ("Blank", 3, lambda s: {"nodes": [], "links": [], "f": 1}),
    "paper-fig4b": ("Paper Fig. 4(b): 14 nodes", 3,
                    lambda s: _from_experiment(paper.exp_alg3_fig4b, _fig4b)),
    "paper-fig5a": ("Paper Fig. 5(a): 5-node wheel", 2,
                    lambda s: _from_experiment(paper.exp_alg2_fig5a, _wheel, f=2)),
    "paper-fig5b": ("Paper Fig. 5(b): 6 nodes", 3,
                    lambda s: _from_experiment(paper.exp_alg3_fig5b, circle)),
    "paper-fig6a": ("Paper Fig. 6(a): fewer links", 3,
                    lambda s: _from_experiment(lambda: paper.exp_alg3_fig5b(True), circle)),
    "paper-fig8": ("Paper Fig. 8: 8 nodes", 3,
                   lambda s: _from_experiment(paper.exp_alg3_fig8, circle)),
    "paper-fig11": ("Paper Fig. 11: 30 nodes", 3,
                    lambda s: _from_experiment(paper.exp_alg3_fig11, _fig11)),
    "cdc2024-fig1": ("CDC 2024 Fig. 1: 7 nodes", 3,       # starting values are ours
                     lambda s: _network(paper.cdc2024_fig1(), range(1, 8), circle(7))),
    **{f"random-{n}": (f"Random graph: {n} nodes", 3, lambda s, n=n: _random(n, s))
       for n in sorted(DENSITY)},
}


def list_presets() -> list:
    return [{"name": name, "title": title} for name, (title, _, _) in PRESETS.items()]


def get_preset(name: str, seed: int | None = None) -> dict:
    """Raises KeyError for an unknown name. `seed` only matters for random graphs."""
    title, algorithm, make = PRESETS[name]
    if seed is None:
        seed = random.randrange(1_000_000)
    reply = {"name": name, "title": title, "algorithm": algorithm, "network": make(seed)}
    if name.startswith("random-"):
        reply["seed"] = seed
    return reply
