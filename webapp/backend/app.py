"""FastAPI routes. All the work is in core.py."""
from __future__ import annotations

import os

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles

from . import core
from .models import CheckRequest, RunRequest

DIST = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")


LOCAL_HOSTS = ("127.0.0.1", "localhost", "testserver")


def create_app(static_dir: str = DIST, allowed_hosts=LOCAL_HOSTS) -> FastAPI:
    app = FastAPI(title="RAC network builder")
    # on a laptop: refuse requests addressed to any other host name
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(allowed_hosts))

    @app.exception_handler(RequestValidationError)
    def bad_input(request, exc):
        # leave out the rejected value: echoing a NaN back would itself fail to serialise
        return JSONResponse({"detail": [{"loc": list(e["loc"]), "msg": e["msg"]}
                                        for e in exc.errors()]}, status_code=422)

    @app.get("/api/version")
    def version():
        return core.version()

    @app.get("/api/presets")
    def presets():
        return core.list_presets()

    @app.get("/api/presets/{name}")
    def preset(name: str, seed: int | None = None):
        try:
            return core.get_preset(name, seed)
        except KeyError:
            raise HTTPException(404, f"no preset called {name!r}")

    @app.post("/api/check")
    def check(req: CheckRequest):
        return core.check(req)

    @app.post("/api/run")
    def run(req: RunRequest):
        return core.run(req)

    if os.path.isdir(static_dir):                 # the built page, once the frontend exists
        app.mount("/", StaticFiles(directory=static_dir, html=True), name="page")
    return app


app = create_app()
