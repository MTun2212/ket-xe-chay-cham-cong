"""Captures crisp 1920x1080 Microsoft Store screenshots of live gameplay scenes."""
import functools
import http.server
import os
import shutil
import socketserver
import subprocess
import tempfile
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_DIR = os.path.join(ROOT, "web")
SHOT_DIR = os.path.join(ROOT, "store_msix", "Listing", "screenshots")
os.makedirs(SHOT_DIR, exist_ok=True)

BROWSERS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]
browser = next((b for b in BROWSERS if os.path.exists(b)), None)
if not browser:
    raise RuntimeError("Neither Chrome nor Edge found for screenshot capture.")

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=WEB_DIR)
httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = httpd.server_address[1]
t = threading.Thread(target=httpd.serve_forever, daemon=True)
t.start()

scenes = [
    ("01_menu_vi.png", "?lang=vi&demo=menu"),
    ("02_rush_gameplay_vi.png", "?lang=vi&demo=story"),
    ("03_rain_camera_dog_vi.png", "?lang=vi&demo=rain"),
    ("04_anh_xam_tro_vi.png", "?lang=vi&demo=tattoo"),
    ("05_noel_mode_vi.png", "?lang=vi&demo=noel"),
    ("06_checkin_ticket_vi.png", "?lang=vi&demo=win"),
    ("07_gameplay_en.png", "?lang=en&demo=story"),
]

tmp_profile = tempfile.mkdtemp(prefix="ketxe_shot_")
try:
    for fname, query in scenes:
        out = os.path.join(SHOT_DIR, fname)
        url = f"http://127.0.0.1:{port}/index.html{query}"
        cmd = [
            browser,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu-sandbox",
            "--hide-scrollbars",
            f"--user-data-dir={tmp_profile}",
            "--window-size=1920,1080",
            "--virtual-time-budget=1200",
            f"--screenshot={out}",
            url,
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if os.path.exists(out):
            print(f"CAPTURED: {fname} ({os.path.getsize(out):,} bytes)")
        else:
            print(f"FAILED: {fname} rc={res.returncode} stderr={res.stderr[:240]}")
finally:
    httpd.shutdown()
    shutil.rmtree(tmp_profile, ignore_errors=True)
