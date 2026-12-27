"""Saved conversations for the Conversations page (local demo storage).

Files live in transcripts/, which Git ignores because they hold private speech.
"""
import json
from datetime import datetime, timezone

from voice_agent.twilio_handler import TRANSCRIPTS_DIR


def save_browser_conversation(session):
    """Write (or update) the file for one browser voice session."""

    record = {
        "session_id": session["session_id"],
        "owner": session.get("owner"),
        "source": "browser",
        "language": session.get("language", "auto"),
        "started_at": session["created_at"],
        "ended_at": datetime.now(timezone.utc).isoformat(),
        "messages": session["conversation_history"]
    }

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

    for path in TRANSCRIPTS_DIR.glob("*.json"):

        try:
            record = json.loads(path.read_text(encoding="utf-8"))

            # The id is compared with file contents, never used as a path.
            if session_id and record.get("session_id") != session_id:
                continue

            if not _can_see(record, owner, with_calls):
                continue

            path.unlink()
            removed += 1

        except (OSError, ValueError, AttributeError):
            print("A transcript file could not be deleted.")

    return removed


def list_conversations(limit=100, owner=None, with_calls=False):
    """Return saved conversations, newest first. Reads files only."""

    conversations = []

    for path in TRANSCRIPTS_DIR.glob("*.json"):

        try:
            record = json.loads(path.read_text(encoding="utf-8"))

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

        except (OSError, ValueError, KeyError, TypeError):
            print("Skipped a transcript file that could not be read.")

    conversations.sort(key=lambda item: item["date"], reverse=True)

    return conversations[:limit]
