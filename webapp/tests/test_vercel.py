"""The files Vercel reads (app.py, requirements.txt, vercel.json at the project root)."""
import importlib.util
import json
import os

import pytest

pytest.importorskip("fastapi")
from fastapi.testclient import TestClient                # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def hosted():
    spec = importlib.util.spec_from_file_location("vercel_entry", os.path.join(ROOT, "app.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return TestClient(module.app, base_url="https://rac-example.vercel.app")


def test_hosted_app_answers_on_a_vercel_address():
    client = hosted()
    preset = client.get("/api/presets/random-8?seed=1").json()
    body = {"network": preset["network"], "algorithm": 3}
    assert client.post("/api/check", json=body).status_code == 200
    assert client.post("/api/run", json={**body, "steps": 5}).status_code == 200


def test_settings_files_are_consistent():
    settings = json.loads(read("vercel.json"))
    # without "framework" the build rejects the app.py entry in "functions"
    assert settings["framework"] == "fastapi" and "app.py" in settings["functions"]
    packages = {line.split("==")[0] for line in read("requirements.txt").splitlines()
                if line and not line.startswith("#")}
    assert packages == {"numpy", "fastapi", "pydantic"}
