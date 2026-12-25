import asyncio
import json
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from backend.session_manager import (
    create_session,
    get_session,
    update_language,
    end_session
)
from backend.conversation_engine import process_message


router = APIRouter()

# Keep track of active phone-call sessions
call_sessions = {}

# Finished calls are saved here, one JSON file per call.
# TODO: Move transcripts to a database and add read-only API routes for the
# Conversations page. Until then, these files are the only call history.
TRANSCRIPTS_DIR = Path(__file__).resolve().parent.parent / "transcripts"


def save_transcript(call_sid, session):

    ended_at = datetime.now(timezone.utc)

    safe_sid = "".join(
        char for char in str(call_sid) if char.isalnum()
    )[:64]

    TRANSCRIPTS_DIR.mkdir(exist_ok=True)

    path = TRANSCRIPTS_DIR / (
        f"{ended_at:%Y%m%dT%H%M%S%fZ}_{safe_sid}.json"
    )

    record = {
        "call_sid": call_sid,
        "session_id": session["session_id"],
        "started_at": session["created_at"],
        "ended_at": ended_at.isoformat(),
        "messages": session["conversation_history"]
    }

    path.write_text(
        json.dumps(record, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    return path


@router.websocket("/ws")
async def twilio_websocket(websocket: WebSocket):

    await websocket.accept()

    call_sid = None

    try:
        while True:

            raw_message = await websocket.receive_text()
            data = json.loads(raw_message)

            message_type = data.get("type")

            # NEW CALL CONNECTION
            if message_type == "setup":

                call_sid = data.get("callSid")

                session_id = create_session(user_id=call_sid)

                call_sessions[call_sid] = session_id

                print(f"VOXA connected to call: {call_sid}")

            # CALLER SPEAKS
            elif message_type == "prompt":

                if not data.get("last"):
                    continue

                user_message = data.get("voicePrompt", "")

                if not call_sid or call_sid not in call_sessions:
                    continue

                session_id = call_sessions[call_sid]

                print(f"Caller: {user_message}")

                # Twilio tags each prompt with a language. An English tag
                # stays on "auto" so the AI can follow Pidgin from the words.
                lang = data.get("lang") or "auto"

                if lang.split("-")[0].lower() == "en":
                    lang = "auto"

                update_language(session_id, lang)

                # Run the blocking AI call in a thread so other calls
                # and requests are not frozen while it works.
                result = await asyncio.to_thread(
                    process_message,
                    session_id,
                    user_message
                )

                response = result.get(
                    "response",
                    "I'm sorry, I'm temporarily unable to respond. Please try again."
                )

                print(f"VOXA: {response}")

                # Send response to Twilio for speech conversion
                await websocket.send_text(json.dumps({
                    "type": "text",
                    "token": response,
                    "last": True
                }))

            # CALLER INTERRUPTS VOXA
            elif message_type == "interrupt":

                print(
                    f"Caller interrupted call {call_sid} after "
                    f"{data.get('durationUntilInterruptMs')} ms"
                )

            # TWILIO REPORTS A PROBLEM
            elif message_type == "error":

                print(
                    f"ConversationRelay error on call {call_sid}: "
                    f"{data.get('description')}"
                )

    except WebSocketDisconnect:

        print(f"Call disconnected: {call_sid}")

    finally:

        session_id = call_sessions.pop(call_sid, None)

        session = get_session(session_id) if session_id else None

        if session:

            try:

                if session["conversation_history"]:
                    path = save_transcript(call_sid, session)
                    print(f"Transcript saved: {path}")

                end_session(session_id)

            except OSError as error:

                # Keep the session in memory so the history is not lost.
                print(
                    f"Could not save transcript for call {call_sid}. "
                    f"Session {session_id} kept in memory: {error}"
                )