"""Smart Water Monitoring System - localhost server (Python standard library only, no install needed).
Serves the frontend and provides the same REST API + SQLite database as the C++ backend.
Run:  python serve.py   ->  http://localhost:8080   (login: admin / demo123)"""
import hashlib, hmac, json, os, re, secrets, sqlite3, threading, time, webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__)); os.chdir(ROOT)
PORT = 8080
db = sqlite3.connect("smart_water_monitoring.db", check_same_thread=False); lock = threading.Lock()
db.executescript(open("database/schema.sql").read())
H = lambda salt, pw: hashlib.sha256((salt + pw).encode()).hexdigest()
def hpw(salt, pw): return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200000).hex()
KEYF = "secret.key"
if not os.path.exists(KEYF): open(KEYF, "w").write(secrets.token_hex(32))
KEY = bytes.fromhex(open(KEYF).read().strip())
def eh(e): return hmac.new(KEY, e.strip().lower().encode(), "sha256").hexdigest()  # emails are stored as keyed hashes
for _r in db.execute("select id,email from accounts where email like '%@%'").fetchall(): db.execute("update accounts set email=? where id=?", (eh(_r[1]), _r[0]))
db.commit()
def mk(email, name, pw):
    salt = secrets.token_hex(16)
    return db.execute("insert into accounts(email,name,salt,password_hash,created_at) values(?,?,?,?,datetime('now','localtime'))", (eh(email), name, salt, hpw(salt, pw))).lastrowid
if not db.execute("select count(*) from accounts").fetchone()[0]: mk("demo@smartwater.com", "Demo User", "demo123")
FAILS = {}
BASE_IDS = {"TANK-MAIN", "TANK-NORTH", "TANK-SOUTH", "TANK-SURGE", "PIPE-NS", "PIPE-SS", "PIPE-XO", "PIPE-MO", "PIPE-SO"}
for _c in ("from_id", "to_id"):
    try: db.execute(f"alter table assets add column {_c} text")
    except sqlite3.OperationalError: pass
try: db.execute("alter table assets add column location text")
except sqlite3.OperationalError: pass
ASSETS = {"TANK-MAIN": ("Main Tank", "Tank", 0), "TANK-NORTH": ("North Tank", "Tank", 0), "TANK-SOUTH": ("South Tank", "Tank", 0),
          "TANK-SURGE": ("Surge Tank", "Tank", 0), "PIPE-NS": ("North Supply Pipe", "Pipeline", 62), "PIPE-SS": ("South Supply Pipe", "Pipeline", 60),
          "PIPE-XO": ("Crossover Pipe", "Pipeline", 55), "PIPE-MO": ("Main Outlet Pipe", "Pipeline", 58), "PIPE-SO": ("Surge Outlet Pipe", "Pipeline", 52)}
for r in db.execute("select id,name,type,base_psi from assets"): ASSETS.setdefault(r[0], (r[1], r[2], r[3] or 0))
if not db.execute("select count(*) from alerts").fetchone()[0]:
    for aid, rate, drop, sev, h in [("PIPE-NS", 20, 24, "Major", 75), ("TANK-SOUTH", 9.5, 0, "Moderate", 52), ("PIPE-MO", 3.5, 4, "Minor", 20)]:
        n, t, _ = ASSETS[aid]
        db.execute("insert into alerts(asset_id,asset_name,asset_type,location,severity,loss_rate,pressure_drop,status,detected_at,resolved_at) "
                   "values(?,?,?,?,?,?,?,'resolved',datetime('now','localtime',?),datetime('now','localtime',?))",
                   (aid, n, t, "Tank body" if t == "Tank" else "Pipe section", sev, rate, drop, f"-{h} hours", f"-{h-1} hours"))
db.commit()
sev = lambda r: "Major" if r >= 20 else "Moderate" if r >= 9.5 else "Minor"

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory="frontend", **k)
    def log_message(self, *a): pass
    def send_json(self, obj, code=200, cookie=None):
        b = json.dumps(obj).encode(); self.send_response(code)
        self.send_header("Content-Type", "application/json"); self.send_header("Access-Control-Allow-Origin", "*")
        if cookie: self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def token(self):
        m = re.search(r"sid=([0-9a-f]{64})", self.headers.get("Cookie", "")); return m.group(1) if m else None
    def uid(self):
        t = self.token()
        if not t: return None
        with lock: r = db.execute("select account_id from sessions where token=? and expires_at>datetime('now','localtime')", (t,)).fetchone()
        return r[0] if r else None
    def start(self, aid, remember=True):  # call while holding lock
        t = secrets.token_hex(32)
        db.execute("insert into sessions values(?,?,datetime('now','localtime','+7 days'))", (t, aid)); db.commit()
        return f"sid={t}; HttpOnly; SameSite=Strict; Path=/" + ("; Max-Age=604800" if remember else "")
    def do_OPTIONS(self):
        self.send_response(204); self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type"); self.end_headers()
    def do_GET(self):
        if self.path == "/api/me":
            u = self.uid()
            with lock: r = db.execute("select name from accounts where id=?", (u,)).fetchone() if u else None
            return self.send_json({"ok": bool(r), "name": r[0] if r else ""})
        if self.path == "/api/assets":
            if self.uid() is None: return self.send_json({"ok": False, "error": "Please log in"}, 401)
            with lock: rows = db.execute("select id,name,type,location,base_psi,base_flow,base_level,capacity,from_id,to_id from assets order by rowid").fetchall()
            keys = ("id", "name", "type", "location", "psi", "flow", "level", "capacity", "from", "to")
            return self.send_json({"ok": True, "assets": [dict(zip(keys, r)) for r in rows if r[0] not in BASE_IDS]})
        if self.path.startswith("/api/") and self.uid() is None: return self.send_json({"ok": False, "error": "Please log in"}, 401)
        if self.path == "/api/alerts":
            cols = "id,asset_name,asset_type,location,severity,loss_rate,pressure_drop,status,detected_at,resolved_at"
            with lock: rows = db.execute(f"select {cols} from alerts order by id desc").fetchall()
            return self.send_json([dict(zip(cols.split(","), r)) for r in rows])
        if self.path == "/api/stats":
            with lock:
                c = lambda t: db.execute("select count(*) from alerts where status='active' and asset_type=?", (t,)).fetchone()[0]
                loss = db.execute("select coalesce(sum(loss_rate),0) from alerts where status='active'").fetchone()[0]
                act = db.execute("select count(*) from alerts where status='active'").fetchone()[0]
            return self.send_json({"tankLeaks": c("Tank"), "pipelineLeaks": c("Pipeline"), "activeAlerts": act, "lossLpm": round(loss, 2)})
        super().do_GET()
    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}"); p = self.path
        if p not in ("/api/login", "/api/register") and self.uid() is None: return self.send_json({"ok": False, "error": "Please log in"}, 401)
        with lock:
            if p == "/api/register":
                e = d.get("email", "").strip().lower(); pw = d.get("password", ""); nm = d.get("name", "").strip()[:60]
                if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", e) or len(pw) < 8:
                    return self.send_json({"ok": False, "error": "Enter a valid email and a password of at least 8 characters."}, 400)
                if db.execute("select 1 from accounts where email=?", (eh(e),)).fetchone():
                    return self.send_json({"ok": False, "error": "That email is already registered."}, 409)
                aid = mk(e, nm, pw); db.commit()
                return self.send_json({"ok": True, "name": nm}, 200, self.start(aid, d.get("remember", True) is not False))
            if p == "/api/login":
                e = d.get("email", "").strip().lower(); now = time.time()
                FAILS[e] = [t for t in FAILS.get(e, []) if now - t < 60]
                if len(FAILS[e]) >= 5: return self.send_json({"ok": False, "error": "Too many attempts. Wait a minute and try again."}, 429)
                r = db.execute("select id,salt,password_hash,name from accounts where email=?", (eh(e),)).fetchone()
                if not (r and hmac.compare_digest(hpw(r[1], d.get("password", "")), r[2])):
                    FAILS[e].append(now); return self.send_json({"ok": False, "error": "Invalid email or password."}, 401)
                return self.send_json({"ok": True, "name": r[3]}, 200, self.start(r[0], d.get("remember", True) is not False))
            if p == "/api/logout":
                db.execute("delete from sessions where token=?", (self.token(),)); db.commit()
                return self.send_json({"ok": True}, 200, "sid=; Path=/; Max-Age=0")
            if p == "/api/assets":
                a_id = str(d.get("id", "")); nm = str(d.get("name", ""))[:60]; ty = d.get("type")
                if not re.fullmatch(r"[A-Z0-9-]{3,40}", a_id) or not nm or ty not in ("Tank", "Pipeline"): return self.send_json({"ok": False, "error": "Invalid asset"}, 400)
                ASSETS[a_id] = (nm, ty, float(d.get("psi") or 0))
                db.execute("insert into assets(id,name,type,base_psi,base_flow,base_level,capacity,location,from_id,to_id) values(?,?,?,?,?,?,?,?,?,?) on conflict(id) do update set name=excluded.name,type=excluded.type,base_psi=excluded.base_psi,base_flow=excluded.base_flow,base_level=excluded.base_level,capacity=excluded.capacity,location=excluded.location,from_id=excluded.from_id,to_id=excluded.to_id", (a_id, nm, ty, float(d.get("psi") or 0), float(d.get("flow") or 0), float(d.get("level") or 0), float(d.get("capacity") or 0), str(d.get("location", ""))[:80], str(d.get("from") or "")[:40], str(d.get("to") or "")[:40]))
                db.commit(); return self.send_json({"ok": True})
            if p == "/api/assets/delete":
                ASSETS.pop(d.get("id"), None); db.execute("delete from assets where id=?", (d.get("id"),)); db.commit(); return self.send_json({"ok": True})
            if p == "/api/leaks/start":
                a = ASSETS.get(d.get("id")); rate = float(d.get("rate", 0))
                if not a or rate <= 0 or db.execute("select 1 from alerts where asset_id=? and status!='resolved'", (d["id"],)).fetchone():
                    return self.send_json({"ok": False}, 400)
                drop = min(rate * 1.2, a[2] - 10) if a[1] == "Pipeline" else 0
                db.execute("insert into alerts(asset_id,asset_name,asset_type,location,severity,loss_rate,pressure_drop,status,detected_at) values(?,?,?,?,?,?,?,'active',datetime('now','localtime'))",
                           (d["id"], a[0], a[1], "Tank body" if a[1] == "Tank" else "Pipe section", sev(rate), rate, round(drop, 2)))
            elif p == "/api/leaks/stop":
                db.execute("update alerts set status='resolved',resolved_at=datetime('now','localtime') where asset_id=? and status!='resolved'", (d.get("id"),))
            elif p == "/api/alerts/ack":
                db.execute("update alerts set status='acknowledged',acknowledged_at=datetime('now','localtime') where id=? and status='active'", (d.get("id"),))
            elif p == "/api/reset":
                db.execute("update alerts set status='resolved',resolved_at=datetime('now','localtime') where status!='resolved'")
            else: return self.send_json({"ok": False}, 404)
            db.commit()
        self.send_json({"ok": True})

if __name__ == "__main__":
    url = f"http://localhost:{PORT}"; print(f"Smart Water Monitoring System running at {url}  (Ctrl+C to stop)")
    threading.Timer(1, lambda: webbrowser.open(url)).start()
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
