"""Request shapes and input rules. Node IDs are 0-indexed."""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

MAX_NODES = 30
MAX_STEPS = 1000
MAX_F = 5
BIG = 1e6                     # largest starting value or lie size accepted


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


def number(**kw):
    return Field(ge=-BIG, le=BIG, allow_inf_nan=False, **kw)


class Node(Strict):
    value: float = number()
    x: float = number(default=0.0)
    y: float = number(default=0.0)


class Network(Strict):
    nodes: list[Node] = Field(min_length=1, max_length=MAX_NODES)
    links: list[tuple[int, int]] = Field(default_factory=list, max_length=MAX_NODES ** 2)
    f: int = Field(default=1, ge=0, le=MAX_F)

    @model_validator(mode="after")
    def links_are_valid(self):
        for a, b in self.links:
            if not (0 <= a < len(self.nodes) and 0 <= b < len(self.nodes)):
                raise ValueError(f"link {a + 1}->{b + 1} uses a node that does not exist")
            if a == b:
                raise ValueError(f"node {a + 1} cannot link to itself")
        return self


class Attacker(Strict):
    """One lie of size `lie` in the message sent at step `at`, to `recipients` only."""
    node: int
    at: int = Field(ge=0, le=MAX_STEPS)
    lie: float = number()
    recipients: list[int] = Field(min_length=1)


class CheckRequest(Strict):
    network: Network
    algorithm: Literal[1, 2, 3]
    attackers: list[Attacker] = Field(default_factory=list)

    @model_validator(mode="after")
    def attackers_are_valid(self):
        n = len(self.network.nodes)
        links = set(self.network.links)
        seen = set()
        for a in self.attackers:
            if not 0 <= a.node < n:
                raise ValueError(f"attacker node {a.node + 1} does not exist")
            if a.node in seen:
                raise ValueError(f"node {a.node + 1} is listed as an attacker twice")
            seen.add(a.node)
            for r in a.recipients:
                if (a.node, r) not in links:
                    raise ValueError(f"attacker {a.node + 1} has no link to node {r + 1}")
        if len(seen) == n:
            raise ValueError("at least one node must be normal")
        return self


class RunRequest(CheckRequest):
    steps: int = Field(default=200, ge=1, le=MAX_STEPS)
