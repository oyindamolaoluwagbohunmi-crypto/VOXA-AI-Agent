import uuid
from datetime import datetime, timezone

active_sessions = {}


def create_session(user_id=None):
    session_id = str(uuid.uuid4())

    active_sessions[session_id] = {
        "session_id": session_id,
        "user_id": user_id,
       "language": "auto", 
        "conversation_history": [],
        "created_at": datetime.now(timezone.utc).isoformat()
    }

    return session_id


def get_session(session_id):
    return active_sessions.get(session_id)


def add_message(session_id, role, message):
    session = get_session(session_id)

    if not session:
        return False

    session["conversation_history"].append({
        "role": role,
        "message": message
    })

    return True


def update_language(session_id, language):
    session = get_session(session_id)

    if not session:
        return False

    session["language"] = language
    return True


def end_session(session_id):
    if session_id in active_sessions:
        del active_sessions[session_id]
        return True

    return False


def drop_sessions(owner):
    """Forget open sessions, so a deleted account's words are not saved again."""

    for session_id, session in list(active_sessions.items()):
        if session.get("owner") == owner:
            active_sessions.pop(session_id, None)
