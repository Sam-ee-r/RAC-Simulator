"""Network checker: paper graphs, hand-made failures and attacker rules."""
import itertools

import pytest

from rac_sim import (Digraph, paper, undirected, bidirectional_ring, check_network, Offset,
                     Equivocate)
from rac_sim.validate import breaking_local_set, disconnecting_set, is_f_local


def failed(report):
    return {c.name.split(" (")[0] for c in report.failed}


def test_paper_wheel_meets_alg2_with_two_attackers():
    g, _, atk, _ = paper.exp_alg2_fig5a()
    assert check_network(g, 2, f=2, attackers=atk).verdict == "guaranteed"


def test_paper_fig8_five_attackers_uses_full_access_exception():
    g, _, atk, _ = paper.exp_alg3_fig8()
    r = check_network(g, 3, f=1, attackers=atk)
    assert r.verdict == "guaranteed"
    assert "full-access node(s) 1, 8" in r.summary()


def test_alg2_rejects_directed_graph():
    assert failed(check_network(paper.fig5b(), 2, f=1)) == {"Two-way links"}


def test_alg2_colluders_without_common_neighbour():
    base = [(0, 1), (1, 2), (2, 3), (3, 0), (0, 2), (4, 0), (4, 1), (5, 2), (5, 3), (4, 5)]
    r = check_network(undirected(6, base), 2, f=2)          # demo panel 3
    assert "Common neighbours" in failed(r)
    assert "5-6" in r.summary()


def test_alg2_connectivity():
    ring = bidirectional_ring(6)
    assert check_network(ring, 2, f=1).verdict == "guaranteed"
    assert "3-connected" in failed(check_network(ring, 2, f=2))
    assert disconnecting_set(ring, 1) is None and len(disconnecting_set(ring, 2)) == 2


@pytest.mark.parametrize("make", [paper.fig5b, paper.fig4b])
def test_paper_graphs_meet_alg3(make):
    assert check_network(make(), 3, f=1).verdict == "guaranteed"


def test_alg3_reports_why_fig6a_graph_fails():
    r = check_network(paper.fig5b(((1, 4), (2, 5), (3, 6))), 3, f=1)
    assert r.verdict == "outside" and "Assumption 4" in failed(r)
    assert "cannot verify node" in r.summary()


def test_alg3_two_separate_cliques_fail_connectivity_only():
    edges = [(u, v) for block in (range(4), range(4, 8)) for u in block for v in block if u != v]
    assert failed(check_network(Digraph(8, edges), 3, f=1)) == {"2-strongly connected"}


def test_large_graph_is_unverified_not_passed():
    r = check_network(paper.fig11(), 3, f=1)
    assert r.verdict == "unverified"


def test_attacker_limits_and_two_faced_liar():
    g = paper.fig5b()
    assert check_network(g, 3, 1, {5: Offset(3)}).verdict == "guaranteed"
    assert "Attacker limit" in failed(check_network(g, 3, 1, [0, 2, 5]))
    to_all = {5: Equivocate(3, {v: 4.0 for v in g.out_nbrs[5]})}
    assert check_network(g, 3, 1, to_all).verdict == "guaranteed"
    to_one = {5: Equivocate(3, {g.out_nbrs[5][0]: 4.0})}
    assert failed(check_network(g, 3, 1, to_one)) == {"Same message to all"}


def test_breaking_local_set_matches_brute_force():
    graphs = [paper.fig5b(), paper.cdc2024_fig1(), bidirectional_ring(6),
              Digraph(5, [(0, 1), (1, 2), (2, 3), (3, 4), (4, 0), (0, 2)])]
    for g, f in itertools.product(graphs, (0, 1, 2)):
        brute = any(is_f_local(g, s, f) and not g.is_strongly_connected(set(range(g.n)) - set(s))
                    for r in range(g.n) for s in itertools.combinations(range(g.n), r))
        found = breaking_local_set(g, f)
        assert (found is not None) == brute
        if found is not None:
            assert is_f_local(g, found, f)


def test_bad_input():
    with pytest.raises(ValueError):
        check_network(paper.fig5b(), 4)
    with pytest.raises(ValueError):
        check_network(paper.fig5b(), 3, attackers=[9])
