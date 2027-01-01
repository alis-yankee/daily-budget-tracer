"""Local In-Ex Tractor server. Only the web directory is public."""
import argparse
import json
import os
import sqlite3
import subprocess
import threading
import webbrowser
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from uuid import UUID, uuid4

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
DATA = ROOT / "data"
TYPES = {".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript",
         ".svg": "image/svg+xml", ".ttf": "font/ttf", ".txt": "text/plain"}
CATEGORIES = json.loads((WEB / "categories.json").read_text(encoding="utf-8"))


def open_tracker(url):
    if os.name != "nt":
        webbrowser.open(url)
        return
    for variable in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
        if variable not in os.environ:
            continue
        for relative in ("Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"):
            browser = Path(os.environ[variable]) / relative
            if browser.is_file():
                subprocess.Popen([str(browser), f"--user-data-dir={DATA / 'browser'}",
                                  f"--disk-cache-dir={DATA / 'cache'}", "--no-first-run",
                                  "--no-default-browser-check", f"--app={url}"])
                return
    print("Open the address above in a browser with its profile on the same drive.")


def validate(entry):
    if not isinstance(entry, dict) or any(not isinstance(entry.get(key), str) for key in
            ("id", "date", "type", "category", "detail", "method", "description")):
        raise ValueError("Incomplete entry.")
    if str(UUID(entry["id"])) != entry["id"]:
        raise ValueError("Invalid entry ID.")
    if date.fromisoformat(entry["date"]).isoformat() != entry["date"]:
        raise ValueError("Invalid date.")
    kind = entry["type"]
    amount = entry["amount"]
    if type(amount) is not int or not 0 < abs(amount) <= 999999999999:
        raise ValueError("Check the amount.")
    if len(entry["description"]) > 100:
        raise ValueError("Limit the description to 100 characters.")
    if kind == "Adjustment":
        if entry["category"] != "Opening balance" or entry["method"] or entry["detail"]:
            raise ValueError("Invalid opening balance adjustment.")
        return
    if amount < 0:
        raise ValueError("Check the amount.")
    if kind == "Investment":
        if entry.get("funding", "initial") not in ("initial", "balance"):
            raise ValueError("Invalid investment source.")
    elif "funding" in entry:
        raise ValueError("Only investments have a funding source.")
    choices = CATEGORIES[kind][entry["category"]]
    if entry["detail"] not in (choices or [""]):
        raise ValueError("Choose a valid subcategory.")
    methods = ["Cash", "Bank", "Credit card", "Mobile banking"] if kind == "Expense" else [""]
    if entry["method"] not in methods:
        raise ValueError("Invalid payment method.")


def change(db, request):
    # Reject stale updates from another tab before modifying the ledger.
    db.execute("BEGIN IMMEDIATE")
    current = db.execute("SELECT revision FROM ledger").fetchone()[0]
    if current != request["revision"]:
        return False
    if request["action"] == "delete":
        db.execute("DELETE FROM entries WHERE id = ?", (request["id"],))
    elif request["action"] in ("create", "update"):
        entry = request["entry"]
        creating = request["action"] == "create"
        if creating:
            entry["id"] = str(uuid4())
        validate(entry)
        if entry["type"] == "Adjustment":
            existing = db.execute("""SELECT id FROM entries
                WHERE json_extract(body, '$.type') = 'Adjustment'
                AND json_extract(body, '$.date') = ? AND id != ?""",
                (entry["date"], entry["id"])).fetchone()
            if existing:
                raise ValueError("Only one adjustment is allowed per date.")
        if creating:
            db.execute("INSERT INTO entries (id, body) VALUES (?, ?)",
                       (entry["id"], json.dumps(entry)))
        else:
            updated = db.execute("UPDATE entries SET body = ? WHERE id = ?",
                                 (json.dumps(entry), entry["id"]))
            if not updated.rowcount:
                return False
    else:
        raise ValueError("Unknown action.")
    db.execute("UPDATE ledger SET revision = revision + 1")
    db.commit()
    return True


class Tracker(BaseHTTPRequestHandler):
    def send(self, content, mime, status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def reply(self, data, status=200):
        self.send(json.dumps(data).encode(), "application/json", status)

    def allowed(self):
        if not self.server.preview and self.headers.get("Host") not in (
                f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}"):
            self.send_error(403)
            return False
        return True

    def ledger(self, request=None):
        try:
            with sqlite3.connect(self.server.database) as db:
                if request is not None and not change(db, request):
                    self.reply({"error": "The ledger changed. Reload before trying again."}, 409)
                    return
                db.execute("BEGIN")
                revision = db.execute("SELECT revision FROM ledger").fetchone()[0]
                entries = [json.loads(row[0]) for row in db.execute(
                    "SELECT body FROM entries ORDER BY rowid DESC")]
            self.reply(dict(entries=entries, revision=revision, preview=self.server.preview,
                            categories=CATEGORIES))
        except (KeyError, ValueError, TypeError, AttributeError):
            self.reply({"error": "Check the entry fields and try again."}, 400)
        except sqlite3.Error:
            self.reply({"error": "Could not access the database. Check the drive and reload."}, 503)

    def do_GET(self):
        if not self.allowed():
            return
        path = urlsplit(self.path).path
        if path == "/api/ledger":
            return self.ledger()
        name = "index.html" if path == "/" else path[1:]
        file = WEB / name
        if file.name != name or file.suffix not in TYPES or not file.is_file():
            return self.send_error(404)
        self.send(file.read_bytes(), TYPES[file.suffix])

    def do_POST(self):
        if not self.allowed():
            return
        if self.path != "/api/ledger" or self.headers.get("Content-Type") != "application/json":
            return self.send_error(400)
        try:
            length = int(self.headers["Content-Length"])
            if not 0 < length <= 8192:
                raise ValueError()
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                raise ValueError()
        except (TypeError, ValueError):
            return self.reply({"error": "Invalid request."}, 400)
        self.ledger(payload)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--preview", action="store_true", help="Use isolated data on the cloud preview host")
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--open", action="store_true", help="Launch your default browser")
    args = parser.parse_args()
    if os.name == "nt" and any(path.resolve().drive.upper() == "C:" for path in
                               (ROOT, DATA, WEB, ROOT / "runtime", DATA / "browser", DATA / "cache",
                                DATA / "ledger.sqlite3", DATA / "preview.sqlite3")):
        raise SystemExit("Move the full application to a drive other than C before starting it.")
    DATA.mkdir(exist_ok=True)
    database = DATA / ("preview.sqlite3" if args.preview else "ledger.sqlite3")
    with sqlite3.connect(database) as connection:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, body TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS ledger (revision INTEGER NOT NULL);
            INSERT INTO ledger SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM ledger);
        """)
    connection.close()
    host = "0.0.0.0" if args.preview else "127.0.0.1"
    httpd = ThreadingHTTPServer((host, args.port), Tracker)
    httpd.preview = args.preview
    httpd.database = database
    url = f"http://127.0.0.1:{args.port}/"
    print(f"In-Ex Tractor is running at {url}\nSaving to {database}", flush=True)
    if args.open:
        threading.Timer(0.4, open_tracker, [url]).start()
    httpd.serve_forever()
