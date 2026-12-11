"""Windows/macOS/Linux: python tools/preview.py. Edit content/, never publishes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1]
WATCH = [SITE / "content", SITE / "design", SITE / "static/docs", SITE / "tools"]
LEGACY = {"Projects", "TokTok", "styles.css"}
RELOAD = b"""<script>(()=>{let previous;async function poll(){try{
const v=await (await fetch('/__preview_revision',{cache:'no-store'})).text();
if(previous&&v!==previous)location.reload();previous=v;
}catch{}setTimeout(poll,750)}poll()})();</script>"""

def stamps():
    return {p: (s.st_mtime_ns, s.st_size) for d in WATCH
            for p in d.rglob("*") if p.is_file() and "__pycache__" not in p.parts
            for s in [p.stat()]}

def main():
    with tempfile.TemporaryDirectory(prefix="henry-preview-") as tmp:
        state = {"root": None, "revision": 0}
        done = threading.Event()
        attempts = 0
        def build():
            nonlocal attempts
            attempts += 1
            out = Path(tmp) / str(attempts)
            env = {**os.environ, "HENRY_BUILD_OUTPUT": str(out)}
            rc = subprocess.run([sys.executable, str(SITE / "tools/build.py")],
                                cwd=SITE, env=env).returncode
            if rc:
                print("Build failed; keeping the previous preview.", flush=True)
            else:
                state.update(root=out, revision=attempts)
                for previous in Path(tmp).iterdir():
                    if previous.name.isdigit() and int(previous.name) < attempts-1:
                        shutil.rmtree(previous, ignore_errors=True)
            return rc == 0

        baseline = stamps()
        if not build():
            return 1

        class Handler(SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(state["root"]), **kwargs)
            def translate_path(self, path):
                generated = Path(super().translate_path(path))
                relative = generated.relative_to(self.directory)
                if not generated.exists() and relative.parts and relative.parts[0] in LEGACY:
                    return str(SITE / relative)
                return str(generated)
            def do_GET(self):
                path = urlsplit(self.path).path
                if path == "/__preview_revision":
                    data = str(state["revision"]).encode()
                    kind = "text/plain"
                else:
                    f = Path(self.translate_path(path))
                    if f.is_dir() and path.endswith("/"):
                        f /= "index.html"
                    if f.suffix != ".html" or not f.is_file():
                        return super().do_GET()
                    data = f.read_bytes().replace(b"</body>", RELOAD + b"</body>", 1)
                    kind = "text/html; charset=utf-8"
                self.send_response(200)
                self.send_header("Content-Type", kind)
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
            def log_message(self, fmt, *args):
                if not args or "__preview_revision" not in str(args[0]):
                    super().log_message(fmt, *args)

        def watch():
            old = baseline
            while not done.wait(.65):
                try:
                    new = stamps()
                except OSError:  # Editor can rename its temporary file during the scan.
                    continue
                if new != old:
                    old = new
                    build()

        port = int(os.getenv("HENRY_PREVIEW_PORT", "8000"))
        with ThreadingHTTPServer(("127.0.0.1", port), Handler) as server:
            worker = threading.Thread(target=watch)
            worker.start()
            print(f"Local preview: http://127.0.0.1:{port}/ — Ctrl+C to stop.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
            finally:
                done.set()
                worker.join()
        return 0

if __name__ == "__main__":
    raise SystemExit(main())
