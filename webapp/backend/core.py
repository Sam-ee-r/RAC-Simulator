"""Turns requests into rac_sim calls and results into plain JSON data. No web code here."""
from __future__ import annotations

import hashlib
import math
import os
import platform

import numpy as np

import rac_sim
from rac_sim import (Algorithm2, Algorithm3, Digraph, Equivocate, OracleDetector, check_network,
                     simulate)

from .models import CheckRequest, RunRequest
from .presets import get_preset, list_presets          # noqa: F401  (part of this interface)


def _fingerprint(folder: str) -> str:
    """Short hash of the Python files in a folder; the same on every system."""
    digest = hashlib.sha256()
    for name in sorted(f for f in os.listdir(folder) if f.endswith(".py")):
        with open(os.path.join(folder, name), "rb") as fh:
            digest.update(name.encode() + b"\0" + fh.read().replace(b"\r\n", b"\n"))
    return digest.hexdigest()[:12]


# taken at start-up, like the code it describes
VERSION = {"rac_sim": _fingerprint(os.path.dirname(rac_sim.__file__)),
           "python": platform.python_version(), "numpy": np.__version__}


def version() -> dict:
    """What produces the results, so an exported run can be matched to the code."""
    return dict(VERSION)


def build(req: CheckRequest):
    """(graph, starting values, {node: Attack})."""
    g = Digraph(len(req.network.nodes), req.network.links)
    x0 = [node.value for node in req.network.nodes]
    attacks = {a.node: Equivocate(a.at, {r: a.lie for r in a.recipients}) for a in req.attackers}
    return g, x0, attacks


def check(req: CheckRequest) -> dict:
    g, _, attacks = build(req)
    report = check_network(g, req.algorithm, f=req.network.f, attackers=attacks)
    return {"verdict": report.verdict,
            "checks": [{"name": c.name, "passed": c.passed, "detail": c.detail}
                       for c in report.checks]}


def _finite(v):
    v = float(v)
    return v if math.isfinite(v) else None


def run(req: RunRequest) -> dict:
    g, x0, attacks = build(req)
    if req.algorithm == 1:
        name, detector = "oracle", OracleDetector(attacks)
    elif req.algorithm == 2:
        name, detector = "alg2", Algorithm2()
    else:
        name, detector = "alg3", Algorithm3(f=req.network.f)
    res = simulate(g, x0, attacks, detector, steps=req.steps)

    normal = set(res.normal)
    flagged = res.flagged_by_normals()
    final = [_finite(v) for v in res.r[-1, res.normal]]
    error = None if None in final else max(abs(v - res.target) for v in final)
    return {
        "detector": name,
        "steps": req.steps,
        "normal": res.normal,
        "attackers": sorted(attacks),
        "target": res.target,
        "estimates": [[_finite(v) for v in row] for row in res.r],        # [step][node]
        "detected": [[sorted(s) for s in row] for row in res.detected],   # [step][node]
        "log": [{"step": k, "by": i, "whom": j, "reason": why}
                for k, i, j, why in getattr(detector, "log", [])],
        "summary": {
            "honest_accused": sorted(flagged & normal),
            "attackers_flagged": sorted(flagged & set(attacks)),
            "final_error": error,                  # None if a normal estimate is undefined
        },
    }
