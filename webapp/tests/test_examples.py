"""The files in webapp/examples/ must match what the server says now."""
import json
import os

import pytest

pytest.importorskip("fastapi")
from webapp.examples.make import HERE, examples       # noqa: E402

FRESH = examples()
REMAKE = "run: python -m webapp.examples.make"


def same(a, b) -> bool:
    """Equal, allowing for tiny float differences between machines."""
    if isinstance(a, float) or isinstance(b, float):
        return a == pytest.approx(b, rel=1e-9, abs=1e-9)
    if isinstance(a, dict):
        return isinstance(b, dict) and a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    if isinstance(a, list):
        return isinstance(b, list) and len(a) == len(b) and all(map(same, a, b))
    return a == b


def test_no_example_file_is_missing_or_left_over():
    assert sorted(f for f in os.listdir(HERE) if f.endswith(".json")) == sorted(FRESH), REMAKE


@pytest.mark.parametrize("name", sorted(FRESH))
def test_example_is_up_to_date(name):
    with open(os.path.join(HERE, name), encoding="utf-8") as fh:
        assert same(json.load(fh), FRESH[name]), REMAKE


def test_the_run_example_shows_the_main_finding():
    reply = FRESH["run-reply.json"]
    assert reply["summary"]["honest_accused"]
