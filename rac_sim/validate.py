"""Check a user-built network (and chosen attackers) against the paper's conditions.

  report = check_network(graph, algorithm=3, f=1, attackers={5: Offset(3)})
  print(report.summary())

Conditions (Yuan and Ishii, arXiv:2405.18752):
  Alg 1  Proposition 1: normal nodes stay strongly connected (detection assumed correct).
  Alg 2  Proposition 2 (undirected, f-total): (a) every pair of neighbours has >= f-1 common
         neighbours [necessary and sufficient for detection]; (b) graph is (f+1)-connected.
  Alg 3  Theorem 1 (directed, f-local): (a) Assumption 4 [necessary and sufficient for
         detection]; (b) graph is (f+1)-strongly connected.
Sec. V-D exception: a "full access" node (hears every other node) can check everyone itself,
so the paper lets it hear more than f attackers (this is how Fig. 8 has five of them).

The (b) conditions are sufficient for resilient average consensus: failing one means "no
guarantee", not "the run will certainly fail".

Node numbers in messages are 1-indexed, as in the paper's figures.
"""
from __future__ import annotations

from dataclasses import dataclass
from itertools import combinations

from .graph import Digraph, assumption4_violations

EXACT_LIMIT = 20          # largest n for the exhaustive (f+1)-strong-connectivity check
SHOWN = 4                 # examples listed per failed check


@dataclass(frozen=True)
class Check:
    name: str
    passed: bool | None   # None = could not be decided
    detail: str


@dataclass(frozen=True)
class Report:
    algorithm: int
    f: int
    checks: tuple

    @property
    def verdict(self) -> str:
        """'guaranteed' (all pass), 'outside' (something fails) or 'unverified'."""
        if any(c.passed is False for c in self.checks):
            return "outside"
        return "unverified" if any(c.passed is None for c in self.checks) else "guaranteed"

    @property
    def failed(self) -> list:
        return [c for c in self.checks if c.passed is False]

    def summary(self) -> str:
        head = {"guaranteed": "Inside the paper's guarantees.",
                "outside": "Outside the paper's guarantees (you can still run it).",
                "unverified": "No condition failed, but not everything could be verified."}
        mark = {True: "PASS", False: "FAIL", None: "????"}
        return "\n".join([f"Algorithm {self.algorithm}, f = {self.f}: {head[self.verdict]}"]
                         + [f"  [{mark[c.passed]}] {c.name}: {c.detail}" for c in self.checks])


def _names(nodes) -> str:
    return ", ".join(str(i + 1) for i in sorted(nodes)) or "none"


def _more(items) -> str:
    return f" (and {len(items) - SHOWN} more)" if len(items) > SHOWN else ""


def is_undirected(g: Digraph) -> bool:
    edges = set(g.edges)
    return all((v, u) in edges for u, v in edges)


def is_f_local(g: Digraph, nodes, f: int) -> bool:
    """Def. 1: every node OUTSIDE the set has at most f in-neighbours inside it."""
    s = set(nodes)
    return all(len(s & set(g.in_nbrs[i])) <= f for i in range(g.n) if i not in s)


def is_full_access(g: Digraph, i: int) -> bool:
    """Sec. V-D: i is an out-neighbour of every other node."""
    return len(g.in_nbrs[i]) == g.n - 1


def common_neighbour_violations(g: Digraph, f: int) -> list:
    """Prop. 2(a): neighbouring pairs with fewer than f-1 common neighbours."""
    return [(u, v) for u, v in g.edges
            if u < v and len(set(g.in_nbrs[u]) & set(g.in_nbrs[v])) < f - 1]


def disconnecting_set(g: Digraph, f: int):
    """For (f+1)-connectivity: a set of <= f nodes whose removal disconnects g, or None."""
    for size in range(0, f + 1):
        for cut in combinations(range(g.n), size):
            if not g.is_strongly_connected(set(range(g.n)) - set(cut)):
                return set(cut)
    return None


def breaking_local_set(g: Digraph, f: int):
    """For (f+1)-strong connectivity: an f-local set whose removal leaves the rest not strongly
    connected, or None. Exhaustive, so only for g.n <= EXACT_LIMIT."""
    if g.n > EXACT_LIMIT:
        raise ValueError(f"exhaustive check limited to {EXACT_LIMIT} nodes")
    inn = [sum(1 << j for j in g.in_nbrs[i]) for i in range(g.n)]
    out = [sum(1 << j for j in g.out_nbrs[i]) for i in range(g.n)]
    full = (1 << g.n) - 1

    def covers(rest, adj):
        seen = front = rest & -rest
        while front:
            low = front & -front
            front ^= low
            new = adj[low.bit_length() - 1] & rest & ~seen
            seen |= new
            front |= new
        return seen == rest

    for s in sorted(range(full), key=lambda m: bin(m).count("1")):     # smallest example first
        rest = full & ~s
        if any(rest >> i & 1 and bin(inn[i] & s).count("1") > f for i in range(g.n)):
            continue
        if not (covers(rest, out) and covers(rest, inn)):
            return {i for i in range(g.n) if s >> i & 1}
    return None


def _graph_checks(g: Digraph, algorithm: int, f: int) -> list:
    checks = []
    if algorithm == 1:
        ok = g.is_strongly_connected()
        checks.append(Check("Strongly connected", ok,
                            "every node can reach every other" if ok else "some node cannot reach another"))
    elif algorithm == 2:
        und = is_undirected(g)
        one_way = [(u, v) for u, v in g.edges if (v, u) not in set(g.edges)]
        checks.append(Check("Two-way links", und, "all links are two-way" if und else
                            "one-way links: " + ", ".join(f"{u + 1}->{v + 1}" for u, v in one_way[:SHOWN])
                            + _more(one_way)))
        if not und:
            return checks
        bad = common_neighbour_violations(g, f)
        checks.append(Check("Common neighbours (Prop. 2a)", not bad,
                            f"every neighbouring pair has at least {f - 1}" if not bad else
                            f"need {f - 1}; too few for pairs "
                            + ", ".join(f"{u + 1}-{v + 1}" for u, v in bad[:SHOWN]) + _more(bad)))
        if g.n < f + 2:
            checks.append(Check(f"{f + 1}-connected (Prop. 2b)", False, f"needs at least {f + 2} nodes"))
        else:
            cut = disconnecting_set(g, f)
            checks.append(Check(f"{f + 1}-connected (Prop. 2b)", cut is None,
                                f"removing any {f} nodes leaves it connected" if cut is None else
                                "disconnected " + (f"by removing {_names(cut)}" if cut else "already")))
    else:
        bad = assumption4_violations(g, f)
        why = [f"node {i + 1} cannot verify node {h + 1} (its {w.split(' of in-neighbor')[0]}"
               + (f" of in-neighbor {int(w.rsplit(' ', 1)[1]) + 1}" if " of in-neighbor " in w else "") + ")"
               for i, h, w in bad[:SHOWN]]
        checks.append(Check("Assumption 4 (Thm. 1a)", not bad,
                            "every node can verify the nodes it must judge" if not bad else
                            "; ".join(why) + _more(bad) + f". Add a direct link, or {2 * f + 1} two-step paths"))
        name = f"{f + 1}-strongly connected (Thm. 1b)"
        if not g.is_strongly_connected():
            checks.append(Check(name, False, "the graph is not even strongly connected"))
        elif g.n > EXACT_LIMIT:
            checks.append(Check(name, None, f"not checked above {EXACT_LIMIT} nodes (too many cases)"))
        else:
            s = breaking_local_set(g, f)
            checks.append(Check(name, s is None,
                                f"stays strongly connected after removing any {f}-local set" if s is None else
                                f"removing nodes {_names(s)} breaks strong connectivity"))
    return checks


def _attacker_checks(g: Digraph, algorithm: int, f: int, attackers) -> list:
    a = set(attackers)
    normal = set(range(g.n)) - a
    checks = []
    if algorithm == 2:
        checks.append(Check("Attacker limit (f-total)", len(a) <= f, f"{len(a)} attackers, limit {f}"))
    elif algorithm == 3:
        over = [i for i in sorted(normal) if len(a & set(g.in_nbrs[i])) > f]
        exempt = [i for i in over if is_full_access(g, i)]
        bad = [i for i in over if i not in exempt]
        ok_text = f"no normal node hears more than {f} attackers"
        if exempt:
            ok_text += f", except full-access node(s) {_names(exempt)} (paper's exception, Sec. V-D)"
        checks.append(Check("Attacker limit (f-local)", not bad,
                            ok_text if not bad else f"node(s) {_names(bad)} hear more than {f} attackers"))
    ok = bool(normal) and g.is_strongly_connected(normal)
    checks.append(Check("Normal nodes stay connected", ok,
                        "yes, once attackers are removed" if ok else
                        "removing the attackers splits the normal nodes"))
    if isinstance(attackers, dict):
        two_faced = [i for i, atk in attackers.items() if getattr(atk, "equivocates", False)
                     and not _same_to_all(g, i, atk)]
        checks.append(Check("Same message to all (malicious model)", not two_faced,
                            "no attacker sends different messages" if not two_faced else
                            f"node(s) {_names(two_faced)} send different messages to different neighbours "
                            "(Byzantine; the paper does not cover this)"))
    return checks


def _same_to_all(g, i, atk) -> bool:
    offsets = getattr(atk, "offsets", None)
    if offsets is None:
        return False
    return len({offsets.get(r) for r in g.out_nbrs[i]}) <= 1


def check_network(graph: Digraph, algorithm: int, f: int = 1, attackers=None) -> Report:
    """`attackers`: node IDs (0-indexed), or the {node: Attack} dict passed to simulate()."""
    if algorithm not in (1, 2, 3):
        raise ValueError("algorithm must be 1, 2 or 3")
    if f < 0:
        raise ValueError("f must be >= 0")
    attackers = {} if attackers is None else attackers
    unknown = [i for i in attackers if not 0 <= i < graph.n]
    if unknown:
        raise ValueError(f"attacker IDs outside 0..{graph.n - 1}: {unknown}")
    checks = _graph_checks(graph, algorithm, f)
    if attackers:
        checks += _attacker_checks(graph, algorithm, f, attackers)
    return Report(algorithm, f, tuple(checks))
