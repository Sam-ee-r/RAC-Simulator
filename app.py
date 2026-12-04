"""Entry point for Vercel only. On a laptop use:  python webapp/run.py"""
from webapp.backend.app import create_app

# Online, Vercel decides which host names reach us, so the local-only host check is off.
app = create_app(allowed_hosts=["*"])
