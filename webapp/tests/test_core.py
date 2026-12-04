"""Server logic, without the web layer."""
import json

import numpy as np
import pytest

pytest.importorskip("pydantic")                      # see webapp/requirements.txt
from pydantic import ValidationError                  # noqa: E402

from rac_sim import Algorithm3, Equivocate, paper, simulate    # noqa: E402
from webapp.backend import core                       # noqa: E402
from webapp.backend.models import CheckRequest, RunRequest    # noqa: E402


def fig5b(recipients=None, algorithm=3, steps=120):
    net = core.get_preset("paper-fig5b")["network"]
    attackers = []
    if recipients is not None:
        attackers = [{"node": 5, "at": 3, "lie": 4.0, "recipients": recipients}]
    return {"network": net, "algorithm": algorithm, "attackers": attackers, "steps": steps}


OUTS = paper.fig5b().out_nbrs[5]


@pytest.mark.parametrize("name", [p["name"] for p in core.list_presets() if p["name"] != "blank"])
def test_every_preset_can_be_checked_and_run(name):
    p = core.get_preset(name, seed=1)
    req = RunRequest(network=p["network"], algorithm=p["algorithm"], steps=20)
    assert core.check(req)["checks"]
    json.dumps(core.run(req), allow_nan=False)


def test_blank_preset_is_empty():
    assert core.get_preset("blank")["network"]["nodes"] == []


def test_random_preset_repeats_with_a_seed_and_passes_the_checks():
    a, b = core.get_preset("random-8", 7), core.get_preset("random-8", 7)
    assert a == b and a["seed"] == 7
    assert core.check(CheckRequest(network=a["network"], algorithm=3))["verdict"] == "guaranteed"


def test_run_gives_the_same_numbers_as_simulate():
    out = core.run(RunRequest(**fig5b(OUTS[-1:])))
    res = simulate(paper.fig5b(), [9, 7, 1, 3, 4, 6], {5: Equivocate(3, {OUTS[-1]: 4.0})},
                   Algorithm3(f=1), steps=120)
    got = np.array(out["estimates"], dtype=float)         # None becomes NaN
    assert np.array_equal(got, np.where(np.isfinite(res.r), res.r, np.nan), equal_nan=True)
    assert out["detected"][-1] == [sorted(s) for s in res.detected[-1]]
    assert out["target"] == res.target


def test_lie_to_all_is_handled_but_lie_to_one_accuses_honest_nodes():
    everyone = core.run(RunRequest(**fig5b(OUTS)))["summary"]
    assert everyone["honest_accused"] == [] and everyone["attackers_flagged"] == [5]
    assert everyone["final_error"] < 1e-6
    one = core.run(RunRequest(**fig5b(OUTS[-1:])))
    assert one["summary"]["honest_accused"]
    assert any(e["whom"] in one["summary"]["honest_accused"] and e["reason"] for e in one["log"])


def test_check_warns_about_a_two_faced_attacker():
    out = core.check(CheckRequest(**{k: v for k, v in fig5b(OUTS[-1:]).items() if k != "steps"}))
    assert out["verdict"] == "outside"
    assert any(c["name"].startswith("Same message") and c["passed"] is False for c in out["checks"])


@pytest.mark.parametrize("algorithm,detector", [(1, "oracle"), (2, "alg2"), (3, "alg3")])
def test_each_algorithm_runs_with_an_attacker(algorithm, detector):
    out = core.run(RunRequest(**fig5b(OUTS, algorithm=algorithm)))
    assert out["detector"] == detector and 5 in out["summary"]["attackers_flagged"]


def test_undefined_estimates_become_null():
    net = core.get_preset("paper-fig5b")["network"]
    out = core.run(RunRequest(network=net, algorithm=3, steps=120,
                              attackers=[{"node": 0, "at": 3, "lie": 4.0, "recipients": [1]}]))
    assert None in out["estimates"][-1] and out["summary"]["final_error"] is None
    json.dumps(out, allow_nan=False)


def bad(**change):
    body = fig5b(OUTS)
    body.update(change)
    return body


@pytest.mark.parametrize("body", [
    bad(network={"nodes": []}),
    bad(network={"nodes": [{"value": 1}] * 31}, attackers=[]),
    bad(network={"nodes": [{"value": 1}], "links": [[0, 0]]}, attackers=[]),
    bad(network={"nodes": [{"value": 1}], "links": [[0, 3]]}, attackers=[]),
    bad(network={"nodes": [{"value": float("nan")}]}, attackers=[]),
    bad(attackers=[{"node": 9, "at": 3, "lie": 1, "recipients": [0]}]),
    bad(attackers=[{"node": 5, "at": 3, "lie": 1, "recipients": []}]),
    bad(attackers=[{"node": 5, "at": 3, "lie": 1, "recipients": [5]}]),
    bad(attackers=[{"node": 5, "at": 3, "lie": 1, "recipients": OUTS}] * 2),
    bad(network={"nodes": [{"value": 1}, {"value": 2}], "links": [[0, 1]]},
        attackers=[{"node": 0, "at": 1, "lie": 1, "recipients": [1]},
                   {"node": 1, "at": 1, "lie": 1, "recipients": [0]}]),
    bad(steps=1001),
    bad(steps=0),
    bad(algorithm=4),
    bad(attackers=[{"node": 5, "at": 3, "lie": 0, "recipients": OUTS}]),
    bad(attackers=[{"node": 5, "at": 120, "lie": 1, "recipients": OUTS}]),     # steps is 120
    bad(attackers=[{"node": 5, "at": -1, "lie": 1, "recipients": OUTS}]),
    bad(attackers=[{"node": 5, "at": 3, "lie": 1.1e6, "recipients": OUTS}]),
    bad(network={"nodes": [{"value": -1.1e6}]}, attackers=[]),
    bad(network={"nodes": [{"value": 1}], "f": 6}, attackers=[]),
    bad(network={"nodes": [{"value": 1}], "f": -1}, attackers=[]),
    bad(network={"nodes": [{"value": 1, "colour": "red"}]}, attackers=[]),
])
def test_bad_input_is_rejected(body):
    with pytest.raises(ValidationError):
        RunRequest(**body)


@pytest.mark.parametrize("at", [0, 119])
def test_first_and_last_allowed_start_step_reach_the_neighbours(at):
    body = fig5b(OUTS)
    body["attackers"][0]["at"] = at
    assert core.run(RunRequest(**body))["summary"]["attackers_flagged"] == [5]


def test_check_has_no_steps_so_any_start_step_is_accepted():
    attacker = {"node": 5, "at": 1000, "lie": 1.0, "recipients": OUTS}
    assert CheckRequest(network=core.get_preset("paper-fig5b")["network"], algorithm=3,
                        attackers=[attacker])


def test_reply_field_names():
    """The page depends on these. Change them only together with the frontend."""
    out = core.run(RunRequest(**fig5b(OUTS[-1:])))
    assert set(out) == {"detector", "steps", "normal", "attackers", "target", "estimates",
                        "detected", "log", "summary"}
    assert set(out["summary"]) == {"honest_accused", "attackers_flagged", "final_error"}
    assert set(out["log"][0]) == {"step", "by", "whom", "reason"}
    body = fig5b(OUTS)
    del body["steps"]
    checked = core.check(CheckRequest(**body))
    assert set(checked) == {"verdict", "checks"}
    assert set(checked["checks"][0]) == {"name", "passed", "detail"}


def test_rows_are_steps_plus_one():
    out = core.run(RunRequest(**fig5b(OUTS, steps=7)))
    assert out["steps"] == 7 and len(out["estimates"]) == len(out["detected"]) == 8
    assert out["estimates"][0] == [9, 7, 1, 3, 4, 6] and out["detected"][0] == [[]] * 6


def test_steps_default_to_200():
    assert RunRequest(network={"nodes": [{"value": 1}]}, algorithm=1).steps == 200


def flagged_pairs(out):
    return {(i, j) for i, row in enumerate(out["detected"][-1]) for j in row}


def test_log_can_hold_accusations_made_by_an_attacker():
    out = core.run(RunRequest(**fig5b([0])))
    assert any(e["by"] in out["attackers"] for e in out["log"])
    by_normals = {j for i, j in flagged_pairs(out) if i in out["normal"]}
    assert out["summary"]["honest_accused"] == sorted(by_normals & set(out["normal"]))


def test_oracle_detections_have_no_log_entry():
    out = core.run(RunRequest(**fig5b(OUTS, algorithm=1)))
    assert flagged_pairs(out) and out["log"] == []


def test_alg2_shared_detections_are_logged_only_by_the_node_that_found_them():
    out = core.run(RunRequest(**fig5b(OUTS[-1:], algorithm=2)))
    logged = {(e["by"], e["whom"]) for e in out["log"]}
    assert logged and flagged_pairs(out) - logged


def test_check_says_unverified_above_20_nodes():
    p = core.get_preset("paper-fig11")
    out = core.check(CheckRequest(network=p["network"], algorithm=3))
    assert out["verdict"] == "unverified"
    assert any(c["passed"] is None for c in out["checks"])


def test_simulator_fingerprint_follows_the_source(tmp_path):
    (tmp_path / "a.py").write_bytes(b"x = 1\n")
    first = core._fingerprint(str(tmp_path))
    (tmp_path / "a.py").write_bytes(b"x = 1\r\n")                  # a Windows checkout
    assert core._fingerprint(str(tmp_path)) == first
    (tmp_path / "a.py").write_bytes(b"x = 2\n")
    assert core._fingerprint(str(tmp_path)) != first
