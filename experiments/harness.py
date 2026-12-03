"""Many-seed evaluation of Algorithm 3 on random graphs satisfying Assumption 4 (f = 1).

  python experiments/harness.py                 # 100 graphs per size, writes results + summary
  python experiments/harness.py --graphs 5      # quick check
  python experiments/harness_plot.py            # figures from the saved results

For every graph a few attackers are drawn. Each attacker gets one random start time and lie
size, and the SAME lie is replayed under three scenarios, so they are directly comparable:
  broadcast : the lie goes to ALL out-neighbours (the paper's malicious model)
  partial   : to at least two but not all out-neighbours
  single    : to exactly one out-neighbour
Each graph also gets one run with no attacker (clean).
"""
import argparse, csv, math, os, random, sys, time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, ".."))
import numpy as np
from rac_sim import simulate, Algorithm3, Equivocate
from equiv_lib import classify
from equiv_sweep import random_a4

DENSITY = {8: 0.65, 10: 0.60, 12: 0.60}          # edge probability per size (before rejection)
SCENARIOS = ["clean", "broadcast", "partial", "single"]
OUTCOMES = ["CORRECT", "FALSE_FLAG", "WRONG_AVG", "NO_CONSENSUS"]
FIELDS = ["graph", "n", "attacker", "scenario", "victims", "out_degree", "at", "dy", "outcome",
          "delay_first", "delay_all", "false_flag_pairs", "delay_false_flag", "error"]


def metrics(graph, res, d, attacker, at):
    """Delays are in steps after the first corrupted message was sent (None = never)."""
    false = [(k, i, j) for k, i, j, _ in d.log if i in res.normal and j in res.normal]
    first = everyone = None
    if attacker is not None:
        nbrs = (set(graph.in_nbrs[attacker]) | set(graph.out_nbrs[attacker])) & set(res.normal)
        for k, row in enumerate(res.detected):
            seen = [attacker in row[i] for i in nbrs]
            if first is None and any(seen):
                first = k - at
            if all(seen):
                everyone = k - at
                break
    final = res.r[-1, res.normal]
    return dict(
        outcome=classify(res, d, attacker),
        delay_first=first,
        delay_all=everyone,
        false_flag_pairs=len({(i, j) for _, i, j in false}),
        delay_false_flag=(min(k for k, _, _ in false) - (at or 0)) if false else None,
        error=None if np.isnan(final).any() else float(np.abs(final - res.target).max()),
    )


def evaluate_graph(seed, n, index, attackers=3, steps=250):
    """All runs for one random graph. Deterministic in (seed, n, index)."""
    rng = random.Random(f"{seed}-{n}-{index}")
    g = random_a4(rng, n, DENSITY[n])
    x = [rng.uniform(-10, 10) for _ in range(n)]
    gid = f"n{n}-{index:03d}"
    rows = []

    def one(scenario, attacker=None, victims=(), at=None, dy=None):
        atk = {} if attacker is None else {attacker: Equivocate(at, {v: dy for v in victims})}
        d = Algorithm3(f=1)
        res = simulate(g, x, atk, d, steps=steps)
        rows.append(dict(graph=gid, n=n, attacker=attacker, scenario=scenario,
                         victims=" ".join(map(str, victims)),
                         out_degree=None if attacker is None else len(g.out_nbrs[attacker]),
                         at=at, dy=dy, **metrics(g, res, d, attacker, at)))

    one("clean")
    # at least 3 out-neighbours (so "partial" exists); honest nodes must stay strongly connected
    cands = [m for m in range(n) if len(g.out_nbrs[m]) >= 3
             and g.is_strongly_connected(set(range(n)) - {m})]
    for m in rng.sample(cands, min(attackers, len(cands))):
        outs = list(g.out_nbrs[m])
        at = rng.randint(2, 10)
        dy = rng.choice([-1, 1]) * rng.uniform(1, 8)
        one("broadcast", m, tuple(outs), at, dy)
        one("partial", m, tuple(sorted(rng.sample(outs, rng.randint(2, len(outs) - 1)))), at, dy)
        one("single", m, (rng.choice(outs),), at, dy)
    return rows


def wilson(k, n, z=1.96):
    """95% Wilson score interval for a proportion."""
    if n == 0:
        return (0.0, 1.0)
    p, den = k / n, 1 + z * z / n
    mid = (p + z * z / (2 * n)) / den
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
    return (max(0.0, mid - half), min(1.0, mid + half))


def _median(values):
    return f"{np.median(values):.3g}" if values else "n/a"


def summarize(rows):
    """Markdown tables: overall by scenario, then false-flag rate by graph size."""
    by = defaultdict(list)
    for r in rows:
        by[r["scenario"]].append(r)
    graphs = len({r["graph"] for r in rows})
    out = [f"# Algorithm 3 evaluation: {graphs} random graphs, {len(rows)} runs", "",
           "| scenario | runs | correct | false flag (95% CI) | wrong average | no consensus "
           "| some neighbour detects attacker | median steps | all neighbours detect | median honest pairs flagged "
           "| estimate undefined | median error (defined runs) |",
           "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for s in SCENARIOS:
        rs = by.get(s)
        if not rs:
            continue
        n, c = len(rs), Counter(r["outcome"] for r in rs)
        lo, hi = wilson(c["FALSE_FLAG"], n)
        found = [r["delay_first"] for r in rs if r["delay_first"] is not None]
        attacked = s != "clean"
        everyone = sum(r["delay_all"] is not None for r in rs)
        errors = [r["error"] for r in rs if r["error"] is not None]
        out.append("| {} | {} | {:.1%} | {:.1%} ({:.1%} to {:.1%}) | {:.1%} | {:.1%} | {} | {} | {} | {} | {:.1%} | {} |".format(
            s, n, c["CORRECT"] / n, c["FALSE_FLAG"] / n, lo, hi, c["WRONG_AVG"] / n, c["NO_CONSENSUS"] / n,
            f"{len(found) / n:.1%}" if attacked else "n/a",
            _median(found),
            f"{everyone / n:.1%}" if attacked else "n/a",
            _median([r["false_flag_pairs"] for r in rs]),
            (n - len(errors)) / n,
            _median(errors)))
    out += ["", "Error is the largest gap between a normal node's final estimate and the true average "
            "of the normal nodes. An estimate is undefined when some normal node's z falls to zero; "
            "those runs are left out of the median error.", "",
            "## False-flag rate by graph size", "", "| nodes | " + " | ".join(SCENARIOS) + " |",
            "|---|" + "---|" * len(SCENARIOS)]
    for n in sorted({r["n"] for r in rows}):
        cells = []
        for s in SCENARIOS:
            rs = [r for r in by.get(s, []) if r["n"] == n]
            cells.append(f"{sum(r['outcome'] == 'FALSE_FLAG' for r in rs)}/{len(rs)}" if rs else "n/a")
        out.append(f"| {n} | " + " | ".join(cells) + " |")
    return "\n".join(out) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--graphs", type=int, default=100, help="random graphs per size")
    ap.add_argument("--sizes", type=int, nargs="+", default=sorted(DENSITY), choices=sorted(DENSITY))
    ap.add_argument("--attackers", type=int, default=3, help="attackers per graph")
    ap.add_argument("--seed", type=int, default=2026)
    ap.add_argument("--steps", type=int, default=250)
    ap.add_argument("--jobs", type=int, default=os.cpu_count())
    ap.add_argument("--out", default=HERE, help="output directory")
    a = ap.parse_args(argv)

    tasks = [(a.seed, n, i, a.attackers, a.steps) for n in a.sizes for i in range(a.graphs)]
    rows, t0 = [], time.time()
    with ProcessPoolExecutor(a.jobs) as pool:
        for done, part in enumerate(pool.map(evaluate_graph, *zip(*tasks)), 1):
            rows += part
            if done % 10 == 0 or done == len(tasks):
                print(f"{done}/{len(tasks)} graphs, {len(rows)} runs, {time.time() - t0:.0f}s", flush=True)
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, "harness_results.csv"), "w", newline="") as fh:
        w = csv.DictWriter(fh, FIELDS)
        w.writeheader(); w.writerows(rows)
    text = summarize(rows)
    with open(os.path.join(a.out, "harness_summary.md"), "w") as fh:
        fh.write(text)
    print("\n" + text)


if __name__ == "__main__":
    main()
