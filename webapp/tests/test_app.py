"""The web routes. Skipped until FastAPI is installed (see webapp/requirements.txt)."""
import pytest

pytest.importorskip("fastapi")
from fastapi.testclient import TestClient

from webapp.backend import core
from webapp.backend.app import create_app
from webapp.backend.models import RunRequest

client = TestClient(create_app(static_dir="/nonexistent"))


def body():
    p = client.get("/api/presets/paper-fig5b").json()
    return {"network": p["network"], "algorithm": 3, "steps": 60,
            "attackers": [{"node": 5, "at": 3, "lie": 4.0, "recipients": [0]}]}


def test_presets():
    assert any(p["name"] == "paper-fig5b" for p in client.get("/api/presets").json())
    assert len(client.get("/api/presets/paper-fig5b").json()["network"]["nodes"]) == 6
    assert client.get("/api/presets/nope").status_code == 404


def test_check_and_run():
    request = body()
    assert client.post("/api/run", json=request).json() == core.run(RunRequest(**request))
    del request["steps"]
    assert client.post("/api/check", json=request).json()["verdict"] == "outside"


def test_bad_input_gets_422_with_a_reason():
    request = body()
    request["attackers"][0]["recipients"] = [5]
    reply = client.post("/api/run", json=request)
    assert reply.status_code == 422 and "no link" in reply.text


def test_non_finite_number_is_rejected():
    reply = client.post("/api/run", content='{"network":{"nodes":[{"value":NaN}]},"algorithm":3}',
                        headers={"content-type": "application/json"})
    assert reply.status_code == 422


def test_other_host_names_are_refused():
    assert client.get("/api/presets", headers={"host": "example.com"}).status_code == 400


@pytest.mark.parametrize("change,words", [({"lie": 0}, "lie of 0"), ({"at": 60}, "too late")])
def test_new_attacker_rules_give_422_with_a_reason(change, words):
    request = body()                                    # 60 steps
    request["attackers"][0].update(change)
    reply = client.post("/api/run", json=request)
    assert reply.status_code == 422 and words in reply.json()["detail"][0]["msg"]


def test_422_detail_is_a_list_of_loc_and_msg():
    for reply in (client.post("/api/check", json=body()),          # check takes no "steps"
                  client.get("/api/presets/random-8?seed=x"),
                  client.post("/api/run", content="{", headers={"content-type": "application/json"})):
        assert reply.status_code == 422
        assert all(set(d) == {"loc", "msg"} for d in reply.json()["detail"])


def test_the_built_page_is_served_next_to_the_api(tmp_path):
    (tmp_path / "index.html").write_text("<h1>page</h1>")
    both = TestClient(create_app(static_dir=str(tmp_path)))
    assert "page" in both.get("/").text
    assert both.get("/api/presets").status_code == 200
    assert both.get("/api/nope").status_code == 404


def test_version_identifies_the_simulator():
    reply = client.get("/api/version").json()
    assert set(reply) == {"rac_sim", "python", "numpy"}
    assert len(reply["rac_sim"]) == 12 and int(reply["rac_sim"], 16) >= 0
