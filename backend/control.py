"""What the admin console controls and counts, kept in Postgres when
DATABASE_URL is set (in memory otherwise).

People who have signed in, their status, flagged chats, system settings, an
audit log and daily AI reply counts.
"""
import json
import os
import threading
import time
from collections import deque
from datetime import datetime, timezone

STARTED = time.time()

DEFAULTS = {
    "providers": [],            # [{"name", "on"}] in priority order; [] = as set on Render
    "disabled_languages": [],   # language codes hidden from the app
    "voice": None,              # {"pitch", "rate"} for people who have not chosen
    "maintenance": {
        "on": False,
        "message": "VOXA is under scheduled maintenance. We'll be back shortly."
    }
}

TABLES = (
    "CREATE TABLE IF NOT EXISTS people (sub TEXT PRIMARY KEY, email TEXT NOT NULL, "
    "name TEXT NOT NULL, joined TEXT NOT NULL, last_seen TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS marks (kind TEXT NOT NULL, target TEXT NOT NULL, "
    "PRIMARY KEY (kind, target))",
    "CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS audit (at TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS feedback (at TEXT NOT NULL, sub TEXT NOT NULL, email TEXT NOT NULL, "
    "name TEXT NOT NULL, reply TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS ai_usage (day TEXT NOT NULL, provider TEXT NOT NULL, "
    "ok INTEGER NOT NULL, fail INTEGER NOT NULL, ms BIGINT NOT NULL, PRIMARY KEY (day, provider))"
)

events = deque(maxlen=30)       # recent provider events since the server started

_ready = False
_settings = None
_marks = None
_seen = {}
_lock = threading.Lock()


def configured():
    return bool(os.getenv("DATABASE_URL"))


def connect():

    global _ready

    import psycopg

    connection = psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=10)

    if not _ready:
        for statement in TABLES:
            connection.execute(statement)
        connection.commit()
        _ready = True

    return connection


def now():
    return datetime.now(timezone.utc).isoformat()


def _quietly(what, action, fallback=None):
    """A database problem must never stop someone using VOXA."""

    if not configured():
        return fallback

    try:
        return action()
    except Exception as error:
        print(f"{what} failed: {type(error).__name__}")
        return fallback


# PEOPLE

def seen(user):
    """Remember who signed in. Written at most every ten minutes per person."""

    sub = user.get("sub")

    if not sub or time.time() - _seen.get(sub, 0) < 600:
        return

    def save():
        with connect() as db:
            db.execute(
                "INSERT INTO people (sub, email, name, joined, last_seen) "
                "VALUES (%s, %s, %s, %s, %s) ON CONFLICT (sub) DO UPDATE SET "
                "last_seen = excluded.last_seen",
                (sub, user.get("email", ""), user.get("name") or "", now(), now())
            )
        _seen[sub] = time.time()

    _quietly("Recording a sign-in", save)


def forget(sub):

    def remove():
        with connect() as db:
            db.execute("DELETE FROM people WHERE sub = %s", (sub,))
            db.execute("DELETE FROM marks WHERE target = %s", (sub,))
            db.execute("DELETE FROM feedback WHERE sub = %s", (sub,))

    _seen.pop(sub, None)
    _quietly("Forgetting a person", remove)

    if _marks is not None:
        _marks.difference_update({item for item in _marks if item[1] == sub})


# FLAGS AND SUSPENSIONS. kind: "flag_user", "suspended" or "flag_chat".

def marks():

    global _marks

    if _marks is None:

        def load():
            with connect() as db:
                return {tuple(row) for row in db.execute("SELECT kind, target FROM marks").fetchall()}

        loaded = _quietly("Reading flags", load)

        if loaded is None:
            if configured():
                return set()        # try again next time
            loaded = set()

        _marks = loaded

    return _marks


def mark(kind, target, on):

    marks()

    if configured():
        with connect() as db:
            if on:
                db.execute(
                    "INSERT INTO marks (kind, target) VALUES (%s, %s) "
                    "ON CONFLICT (kind, target) DO NOTHING", (kind, target)
                )
            else:
                db.execute("DELETE FROM marks WHERE kind = %s AND target = %s", (kind, target))

    if _marks is not None:
        _marks.add((kind, target)) if on else _marks.discard((kind, target))


def is_suspended(sub):
    return ("suspended", sub) in marks()


# SETTINGS

def settings():

    global _settings

    if _settings is None:

        def load():
            with connect() as db:
                return dict(db.execute("SELECT key, value FROM app_settings").fetchall())

        stored = _quietly("Reading settings", load)

        if stored is None and configured():
            return dict(DEFAULTS)   # try again next time

        _settings = {**DEFAULTS, **{key: json.loads(value) for key, value in (stored or {}).items()
                                    if key in DEFAULTS}}

    return _settings


def save_settings(changes):

    global _settings

    current = dict(settings())

    if configured():
        with connect() as db:
            for key, value in changes.items():
                db.execute(
                    "INSERT INTO app_settings (key, value) VALUES (%s, %s) "
                    "ON CONFLICT (key) DO UPDATE SET value = excluded.value",
                    (key, json.dumps(value))
                )

    _settings = {**current, **changes}


def provider_order(default):
    """The admin's order if one was saved, else the one set on Render."""

    saved = settings()["providers"]

    if not saved:
        return default

    return [item["name"] for item in saved if item["on"]]


# AUDIT LOG

def audit(action, detail=""):

    def save():
        with connect() as db:
            db.execute("INSERT INTO audit (at, action, detail) VALUES (%s, %s, %s)",
                       (now(), action, detail[:200]))

    _quietly("Writing the audit log", save)


def audit_log(limit=50):

    def load():
        with connect() as db:
            rows = db.execute(
                "SELECT at, action, detail FROM audit ORDER BY at DESC LIMIT %s", (limit,)
            ).fetchall()
        return [{"at": at, "action": action, "detail": detail} for at, action, detail in rows]

    return _quietly("Reading the audit log", load, [])


# FEEDBACK: replies people liked.

def add_feedback(user, reply):
    """True only when it was really stored."""

    sub = user.get("sub", "")

    def save():
        with connect() as db:
            db.execute("DELETE FROM feedback WHERE sub = %s AND reply = %s", (sub, reply))
            db.execute("INSERT INTO feedback (at, sub, email, name, reply) VALUES (%s, %s, %s, %s, %s)",
                       (now(), sub, user.get("email", ""), user.get("name") or "", reply))
            # Keep the table small: 50 for each person.
            db.execute("DELETE FROM feedback WHERE sub = %s AND at < (SELECT at FROM feedback "
                       "WHERE sub = %s ORDER BY at DESC LIMIT 1 OFFSET 49)", (sub, sub))
        return True

    return _quietly("Saving feedback", save, False)


def feedback(limit=20):

    def load():
        with connect() as db:
            rows = db.execute(
                "SELECT at, email, name, reply FROM feedback ORDER BY at DESC LIMIT %s", (limit,)
            ).fetchall()
        return [{"at": at, "email": email, "name": name, "reply": reply}
                for at, email, name, reply in rows]

    return _quietly("Reading feedback", load, [])


# AI REPLIES

def _count(provider, ok, ms):

    def save():
        with _lock, connect() as db:
            db.execute(
                "INSERT INTO ai_usage (day, provider, ok, fail, ms) VALUES (%s, %s, %s, %s, %s) "
                "ON CONFLICT (day, provider) DO UPDATE SET ok = ai_usage.ok + excluded.ok, "
                "fail = ai_usage.fail + excluded.fail, ms = ai_usage.ms + excluded.ms",
                (now()[:10], provider, int(ok), int(not ok), ms if ok else 0)
            )

    _quietly("Counting a reply", save)


def record_reply(provider, ok, ms):

    events.appendleft({
        "at": now(), "provider": provider, "ms": ms,
        "event": "Reply delivered" if ok else "Reply failed",
        "status": "Success" if ok else "Warning"
    })

    # In the background, so the reply is not kept waiting.
    threading.Thread(target=_count, args=(provider, ok, ms), daemon=True).start()


def usage():

    def load():
        with connect() as db:
            rows = db.execute(
                "SELECT day, provider, ok, fail, ms FROM ai_usage ORDER BY day DESC LIMIT 200"
            ).fetchall()
        return [{"day": d, "provider": p, "ok": o, "fail": f, "ms": m} for d, p, o, f, m in rows]

    return _quietly("Reading usage", load, [])
