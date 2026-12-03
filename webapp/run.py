"""Start the web app on this laptop only:  python webapp/run.py"""
import argparse
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import uvicorn

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--port", type=int, default=8000)
    ap.add_argument("--reload", action="store_true", help="restart when the code changes")
    a = ap.parse_args()
    uvicorn.run("webapp.backend.app:app", host="127.0.0.1", port=a.port, reload=a.reload)
