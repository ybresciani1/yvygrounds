"""Makes images/share.jpg (the picture shown when someone shares a link to the site) from index.html.

Needs Google Chrome and Pillow. Run from anywhere: python tools/share-card/render.py
"""
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / "images" / "share.jpg"
CHROME = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
]

chrome = next((c for c in CHROME if os.path.exists(c) or shutil.which(c)), None)
if not chrome:
    raise SystemExit("Couldn't find Google Chrome.")
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
    shot = Path(tmp) / "share.png"
    # The window is taller than the picture (new headless Chrome keeps some of it for itself), then cropped
    subprocess.run([
        chrome, "--headless=new", "--hide-scrollbars", f"--user-data-dir={tmp}/profile", "--window-size=1200,800",
        "--allow-file-access-from-files", "--virtual-time-budget=4000", f"--screenshot={shot}", (HERE / "index.html").as_uri(),
    ], check=True, timeout=60, stderr=subprocess.DEVNULL)
    Image.open(shot).convert("RGB").crop((0, 0, 1200, 630)).save(OUT, quality=86, optimize=True)
print(f"{OUT} ({OUT.stat().st_size // 1024} KB)")
