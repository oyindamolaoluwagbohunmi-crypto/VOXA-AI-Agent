"""Saved conversations for the Conversations page .

With DATABASE_URL set, browser conversations are kept in Postgres, so they
survive restarts. Otherwise, and for phone calls, files in transcripts/ are used,
which Git ignores because they hold private speech.
"""
import json
import os
from datetime import datetime, timezone

from voice_agent.twilio_handler import TRANSCRIPTS_DIR


TABLE = (
    "CREATE TABLE IF NOT EXISTS conversations "
    "(session_id TEXT PRIMARY KEY, owner TEXT, started_at TEXT NOT NULL, data TEXT NOT NULL)"
)

_ready = False


def _connect():

    global _ready

    import psycopg

    connection = psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=5)

    if not _ready:
        connection.execute(TABLE)
        connection.commit()
        _ready = True

    return connection


def _save_to_database(record):
    """True when saved. A database problem never stops the conversation."""

    if not os.getenv("DATABASE_URL"):
        return False

    try:
        with _connect() as db:
            db.execute(
                "INSERT INTO conversations (session_id, owner, started_at, data) "
                "VALUES (%s, %s, %s, %s) "
                "ON CONFLICT (session_id) DO UPDATE SET data = excluded.data",
                (record["session_id"], record["owner"], record["started_at"],
                 json.dumps(record, ensure_ascii=False))
            )
        return True

    except Exception as error:
        print(f"Could not save to the database: {type(error).__name__}")
        return False


def _records(owner):
    """Every saved record as (file path or None, record): database, then files."""

    if os.getenv("DATABASE_URL"):
        query = "SELECT data FROM conversations "
        values = ()

        if owner is not None:
            query += "WHERE owner = %s "
            values = (owner,)

        try:
            with _connect() as db:
                rows = db.execute(
                    query + "ORDER BY started_at DESC LIMIT 500", values
                ).fetchall()

            for row in rows:
                yield None, json.loads(row[0])

        except Exception as error:
            print(f"Could not read the database: {type(error).__name__}")

    for path in TRANSCRIPTS_DIR.glob("*.json"):

        try:
            yield path, json.loads(path.read_text(encoding="utf-8"))

        except (OSError, ValueError):
            print("Skipped a transcript file that could not be read.")


def save_browser_conversation(session):
    """Save (or update) one browser voice session."""

    record = {
        "session_id": session["session_id"],
        "owner": session.get("owner"),
        "source": "browser",
        "language": session.get("language", "auto"),
        "started_at": session["created_at"],
        "ended_at": datetime.now(timezone.utc).isoformat(),
        "messages": session["conversation_history"]
    }

    if _save_to_database(record):
        return

    try:
        TRANSCRIPTS_DIR.mkdir(exist_ok=True)

        path = TRANSCRIPTS_DIR / f"web_{session['session_id']}.json"
        path.write_text(
            json.dumps(record, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )

    except OSError as error:
        print(f"Could not save the conversation: {type(error).__name__}")


def call_length(record):
    """Seconds a phone call lasted. Browser sessions have no real duration."""

    if not record.get("call_sid"):
        return None

    try:
        start = datetime.fromisoformat(record["started_at"].replace("Z", "+00:00"))
        end = datetime.fromisoformat(record["ended_at"].replace("Z", "+00:00"))
        return max(0, int((end - start).total_seconds()))

    except (KeyError, ValueError, TypeError, AttributeError):
        return None


def _can_see(record, owner, with_calls):
    """No owner given means this computer: everything. Else own ones only."""

    return (
        owner is None
        or record.get("owner") == owner
        or bool(with_calls and record.get("call_sid"))
    )


def delete_conversations(session_id=None, owner=None, with_calls=False):
    """Delete one saved conversation, or all visible ones. Returns how many."""

    removed = 0

    for path, record in list(_records(owner if not with_calls else None)):

        try:
            # The id is compared with file contents, never used as a path.
            if session_id and record.get("session_id") != session_id:
                continue

            if not _can_see(record, owner, with_calls):
                continue

            if path:
                path.unlink()
            else:
                with _connect() as db:
                    db.execute(
                        "DELETE FROM conversations WHERE session_id = %s",
                        (record["session_id"],)
                    )

            removed += 1

        except Exception:
            print("A transcript could not be deleted.")

    return removed


def list_conversations(limit=100, owner=None, with_calls=False):
    """Return saved conversations, newest first."""

    conversations = []

    for _, record in _records(owner if not with_calls else None):

        try:
            messages = [
                {"role": item["role"], "message": item["message"]}
                for item in record["messages"]
            ]

            if not messages or not _can_see(record, owner, with_calls):
                continue

            conversations.append({
                "session_id": record["session_id"],
                "date": record["started_at"],
                "language": record.get("language") or "unknown",
                "source": "phone" if record.get("call_sid") else "browser",
                "duration_seconds": call_length(record),
                "turn_count": sum(m["role"] == "user" for m in messages),
                "transcript": messages
            })

        except (ValueError, KeyError, TypeError):
            print("Skipped a transcript that could not be read.")

    conversations.sort(key=lambda item: item["date"], reverse=True)

    return conversations[:limit]


def delete_owner(owner):
    """Delete everything one account saved. A database error is raised."""

    if os.getenv("DATABASE_URL"):
        with _connect() as db:
            db.execute("DELETE FROM conversations WHERE owner = %s", (owner,))

    # Older conversations may still be in files.
    delete_conversations(owner=owner)
