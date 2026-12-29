"""What each account saved in the app (profile, settings, tasks, reminders,
ideas), kept in Postgres so every browser and device shows the same thing."""
import json
import os

KEYS = (
    "voxa-profile", "voxa-preferences", "voxa-tasks",
    "voxa-reminders", "voxa-ideas", "voxa-joined", "voxa-minutes"
)
MAX_CHARS = 200_000

TABLE = (
    "CREATE TABLE IF NOT EXISTS user_data "
    "(owner TEXT NOT NULL, name TEXT NOT NULL, value TEXT NOT NULL, "
    "PRIMARY KEY (owner, name))"
)

_ready = False


def configured():
    return bool(os.getenv("DATABASE_URL"))


def _connect():

    global _ready

    import psycopg

    connection = psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=10)

    if not _ready:
        connection.execute(TABLE)
        connection.commit()
        _ready = True

    return connection


def read(owner):
    with _connect() as db:
        rows = db.execute(
            "SELECT name, value FROM user_data WHERE owner = %s", (owner,)
        ).fetchall()

    return dict(rows)


def write(owner, data):
    """Save the given items. Unknown names and very large values are ignored."""

    with _connect() as db:
        for name, value in data.items():
            if name in KEYS and len(value) <= MAX_CHARS:
                db.execute(
                    "INSERT INTO user_data (owner, name, value) VALUES (%s, %s, %s) "
                    "ON CONFLICT (owner, name) DO UPDATE SET value = excluded.value",
                    (owner, name, value)
                )


def delete(owner):
    with _connect() as db:
        db.execute("DELETE FROM user_data WHERE owner = %s", (owner,))
