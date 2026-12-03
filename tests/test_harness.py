"""Evaluation harness: metric definitions and reproducibility."""
import os, sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "experiments"))
from rac_sim import paper, simulate, Algorithm3, Equivocate
from harness import evaluate_graph, metrics, summarize, wilson

G, X, ATT = paper.fig5b(), [9, 7, 1, 3, 4, 6], 5


def _run(victims):
    d = Algorithm3(f=1)
    res = simulate(G, X, {ATT: Equivocate(3, {v: 4.0 for v in victims})}, d, steps=120)
    return metrics(G, res, d, ATT, 3)


def test_metrics_broadcast_lie_is_detected_next_step():
    m = _run(G.out_nbrs[ATT])
    assert m["outcome"] == "CORRECT"
    assert m["delay_first"] == 1 and m["delay_all"] is not None
    assert m["false_flag_pairs"] == 0 and m["delay_false_flag"] is None
    assert m["error"] < 1e-6


def test_metrics_single_victim_gives_false_flags():
    m = _run(G.out_nbrs[ATT][-1:])
    assert m["outcome"] == "FALSE_FLAG"
    assert m["false_flag_pairs"] > 0 and m["delay_false_flag"] >= 1


def test_evaluate_graph_is_reproducible_and_paired():
    a, b = evaluate_graph(1, 8, 0, attackers=2, steps=80), evaluate_graph(1, 8, 0, attackers=2, steps=80)
    assert a == b
    assert [r["scenario"] for r in a][:4] == ["clean", "broadcast", "partial", "single"]
    bc, part, single = a[1:4]
    assert (bc["at"], bc["dy"]) == (part["at"], part["dy"]) == (single["at"], single["dy"])
    assert 2 <= len(part["victims"].split()) < part["out_degree"] == len(bc["victims"].split())
    assert len(single["victims"].split()) == 1
    assert "| clean |" in summarize(a)


def test_wilson_interval():
    lo, hi = wilson(0, 100)
    assert lo == 0.0 and 0.03 < hi < 0.04
