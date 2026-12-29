"""Reminder notifications (Web Push), so a locked phone can still be alerted.

Each browser sends its own upcoming reminders here. A free timer calls
/push/tick every minute and VOXA sends whatever is due. Reminders live in a
Postgres database (DATABASE_URL) because Render's free disk is wiped.

To spare the database's free hours, the time of the next reminder is kept in
memory and the database is only opened when something could be due.
"""
import base64
import calendar
import json
import os
import threading
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

MAX_REMINDERS = 100
RECHECK = 30 * 60          # look in the database at least this often
GIVE_UP = 60 * 60          # drop a notification that is this late

# Only real browser push services, so VOXA cannot be pointed at other sites.
PUSH_HOSTS = (
    "fcm.googleapis.com", ".push.apple.com",
    ".push.services.mozilla.com", ".notify.windows.com"
)

TABLES = (
    "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS devices "
    "(endpoint TEXT PRIMARY KEY, email TEXT NOT NULL, data TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS reminders "
    "(endpoint TEXT NOT NULL, id TEXT NOT NULL, fire_at BIGINT NOT NULL, "
    "title TEXT NOT NULL, repeats TEXT NOT NULL, tz TEXT NOT NULL, "
    "PRIMARY KEY (endpoint, id, fire_at))"
)

_lock = threading.Lock()
_ready = False
_keys = None
_next_due = 0              # 0 means "not known yet"
_checked = 0


def configured():
    return bool(os.getenv("DATABASE_URL"))


def allowed_endpoint(endpoint):

    parsed = urlparse(endpoint)
    host = parsed.hostname or ""

    return parsed.scheme == "https" and any(
        host.endswith(item) if item.startswith(".") else host == item
        for item in PUSH_HOSTS
    )


def _connect():

    global _ready

    import psycopg

    connection = psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=10)

    if not _ready:
        for statement in TABLES:
            connection.execute(statement)
        connection.commit()
        _ready = True

    return connection


def _encode(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _new_keys():

    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import ec

    private = ec.generate_private_key(ec.SECP256R1())
    public = private.public_key().public_bytes(
        serialization.Encoding.X962,
        serialization.PublicFormat.UncompressedPoint
    )

    return {
        "private": _encode(private.private_numbers().private_value.to_bytes(32, "big")),
        "public": _encode(public)
    }


def keys():
    """The push key pair. Made once and kept in the database."""

    global _keys

    if _keys:
        return _keys

    with _connect() as db:
        db.execute(
            "INSERT INTO settings (key, value) VALUES (%s, %s) "
            "ON CONFLICT (key) DO NOTHING",
            ("vapid", json.dumps(_new_keys()))
        )
        row = db.execute(
            "SELECT value FROM settings WHERE key = %s", ("vapid",)
        ).fetchone()

    _keys = json.loads(row[0])

    return _keys


def sync(email, subscription, reminders, muted=False):
    """Give every device of this account the list one of them just sent.

    subscription is None when the sending browser has notifications off, for
    example a computer whose reminders should still ring on the phone.
    muted means reminders are switched off in that browser's settings.
    """

    global _next_due

    endpoint = subscription["endpoint"] if subscription else None
    now = int(time.time())
    upcoming = [item for item in reminders[:MAX_REMINDERS] if item["at"] > now]

    with _lock, _connect() as db:

        if endpoint:
            old = db.execute(
                "SELECT email FROM devices WHERE endpoint = %s", (endpoint,)
            ).fetchone()

            # Someone else now uses this device: remove everything of the last one.
            if old and old[0] != email:
                db.execute("DELETE FROM reminders WHERE endpoint = %s", (endpoint,))

            db.execute(
                "INSERT INTO devices (endpoint, email, data) VALUES (%s, %s, %s) "
                "ON CONFLICT (endpoint) DO UPDATE SET email = excluded.email, "
                "data = excluded.data",
                (endpoint, email, json.dumps({**subscription, "muted": muted}))
            )

        if muted:
            targets = [endpoint] if endpoint else []
            upcoming = []
        else:
            targets = [
                row[0] for row in db.execute(
                    "SELECT endpoint, data FROM devices WHERE email = %s", (email,)
                ).fetchall()
                if not json.loads(row[1]).get("muted")
            ]

        for target in targets:

            # Keep reminders that are due and still waiting to be sent.
            db.execute(
                "DELETE FROM reminders WHERE endpoint = %s AND fire_at > %s",
                (target, now)
            )

            for item in upcoming:
                db.execute(
                    "INSERT INTO reminders (endpoint, id, fire_at, title, repeats, tz) "
                    "VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING",
                    (target, item["id"], item["at"], item["title"],
                     item["repeat"], item["tz"])
                )

    if upcoming and targets and _next_due:
        _next_due = min(_next_due, min(item["at"] for item in upcoming))

    return len(upcoming)


def forget(email, endpoint):
    """Stop notifying a device, for example after sign-out."""

    with _lock, _connect() as db:
        removed = db.execute(
            "DELETE FROM devices WHERE endpoint = %s AND email = %s",
            (endpoint, email)
        ).rowcount

        if removed:
            db.execute("DELETE FROM reminders WHERE endpoint = %s", (endpoint,))


def delete_email(email):
    """Remove every device and reminder stored for one person."""

    with _lock, _connect() as db:
        db.execute(
            "DELETE FROM reminders WHERE endpoint IN "
            "(SELECT endpoint FROM devices WHERE email = %s)", (email,)
        )
        db.execute("DELETE FROM devices WHERE email = %s", (email,))


def next_time(at, repeats, tz):
    """When a repeating reminder comes round again, or None."""

    if repeats not in ("Daily", "Weekdays", "Monthly", "Every year"):
        return None

    try:
        zone = ZoneInfo(tz)
    except Exception:
        zone = timezone.utc

    moment = datetime.fromtimestamp(at, zone)

    if repeats in ("Daily", "Weekdays"):
        moment += timedelta(days=1)

        while repeats == "Weekdays" and moment.weekday() > 4:
            moment += timedelta(days=1)

    else:
        months = moment.month - 1 + (1 if repeats == "Monthly" else 12)
        year, month = moment.year + months // 12, months % 12 + 1
        day = min(moment.day, calendar.monthrange(year, month)[1])
        moment = moment.replace(year=year, month=month, day=day)

    return int(moment.timestamp())


def _send(subscription, message, private_key):
    """Return "sent", "gone" (device unsubscribed) or "failed"."""

    from pywebpush import WebPushException, webpush

    owner = (os.getenv("VOXA_OWNER_EMAIL") or "").strip()

    try:
        webpush(
            subscription_info=subscription,
            data=json.dumps(message),
            vapid_private_key=private_key,
            vapid_claims={"sub": f"mailto:{owner}" if owner else "https://voxas.app"},
            ttl=GIVE_UP,
            timeout=10,
            headers={"Urgency": "high"}
        )
        return "sent"

    except WebPushException as error:
        status = getattr(error.response, "status_code", None)
        print(f"Reminder notification failed: {status}")
        return "gone" if status in (404, 410) else "failed"

    except Exception as error:
        print(f"Reminder notification failed: {type(error).__name__}")
        return "failed"


def tick():
    """Send every reminder that is due. Returns how many were sent."""

    global _next_due, _checked

    now = int(time.time())

    if _next_due and now < _next_due and now - _checked < RECHECK:
        return 0

    private_key = keys()["private"]
    sent = 0

    with _lock, _connect() as db:

        due = db.execute(
            "SELECT r.endpoint, r.id, r.fire_at, r.title, r.repeats, r.tz, d.data "
            "FROM reminders r JOIN devices d ON d.endpoint = r.endpoint "
            "WHERE r.fire_at <= %s ORDER BY r.fire_at LIMIT 50",
            (now,)
        ).fetchall()

        for endpoint, item, fire_at, title, repeats, tz, data in due:

            result = _send(
                json.loads(data),
                {"title": "VOXA reminder", "body": title, "tag": f"voxa-{item}"},
                private_key
            )

            if result == "gone":
                db.execute("DELETE FROM devices WHERE endpoint = %s", (endpoint,))
                db.execute("DELETE FROM reminders WHERE endpoint = %s", (endpoint,))
                continue

            if result == "failed" and now - fire_at < GIVE_UP:
                continue        # try again in a minute

            sent += result == "sent"
            db.execute(
                "DELETE FROM reminders WHERE endpoint = %s AND id = %s AND fire_at = %s",
                (endpoint, item, fire_at)
            )

            following = next_time(fire_at, repeats, tz)

            while following and following <= now:
                following = next_time(following, repeats, tz)

            if following:
                db.execute(
                    "INSERT INTO reminders (endpoint, id, fire_at, title, repeats, tz) "
                    "VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING",
                    (endpoint, item, following, title, repeats, tz)
                )

        row = db.execute("SELECT MIN(fire_at) FROM reminders").fetchone()
        _next_due = row[0] or now + RECHECK
        _checked = now

    return sent
