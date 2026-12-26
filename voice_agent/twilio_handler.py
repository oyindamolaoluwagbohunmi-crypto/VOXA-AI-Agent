import asyncio
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from twilio.request_validator import RequestValidator

from backend.session_manager import (
    create_session,
    get_session,
    update_language,
    end_session
)
from backend.conversation_engine import process_message, discard_reply


router = APIRouter()

# Keep track of active phone-call sessions
call_sessions = {}

LOCAL_NAMES = ("127.0.0.1", "localhost", "::1")

APOLOGY = (
    "I'm sorry, I'm temporarily unable to respond. Please try again."
)


def is_local_test(connection):
    """True only for a request made directly from this computer.

    ngrok also connects from this computer, but it adds X-Forwarded
    headers, so requests from the internet do not pass this check.
    """

    headers = connection.headers

    if headers.get("x-forwarded-for") or headers.get("x-forwarded-host"):
        return False

    host = urlparse(f"//{headers.get('host', '')}").hostname
    client = connection.client.host if connection.client else None

    return client in LOCAL_NAMES and host in LOCAL_NAMES


def is_from_twilio(connection, scheme, params):
    """Check the X-Twilio-Signature header and log why it fails."""

    path = connection.url.path

    if is_local_test(connection):
        print(f"Local test request to {path}: signature check skipped.")
        return True

    auth_token = os.getenv("TWILIO_AUTH_TOKEN")
    public_url = os.getenv("VOXA_PUBLIC_URL") or ""
    public_host = urlparse(public_url).netloc
    signature = connection.headers.get("x-twilio-signature")

    # Twilio signs the public address, not the local one.
    url = f"{scheme}://{public_host}{path}" if public_host else ""

    if url and connection.url.query:
        url += f"?{connection.url.query}"

    def reject(reason):
        received_host = (
            connection.headers.get("x-forwarded-host")
            or connection.headers.get("host", "")
        )
        print(f"Rejected request to {path}: {reason}")
        print(f"  Expected public URL: {url or '(VOXA_PUBLIC_URL not usable)'}")
        print(f"  Received URL:        {scheme}://{received_host}{path}")
        return False

    if not auth_token:
        return reject("TWILIO_AUTH_TOKEN is not set in .env.")

    if not public_host:
        return reject(
            "VOXA_PUBLIC_URL is missing from .env or does not start "
            "with https://."
        )

    if not signature:
        return reject("there is no X-Twilio-Signature header.")

    if not RequestValidator(auth_token).validate(url, params, signature):
        return reject(
            "the signature does not match. Check that "
            "VOXA_PUBLIC_URL matches the Twilio webhook address and that "
            "TWILIO_AUTH_TOKEN belongs to the same account."
        )

    return True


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
        "language": session.get("language", "auto"),
        "started_at": session["created_at"],
        "ended_at": ended_at.isoformat(),
        "messages": session["conversation_history"]
    }

    path.write_text(
        json.dumps(record, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )

    return path


async def answer(websocket, session_id, user_message, turn, number):
    """Get one reply and speak it, unless the caller has moved on."""

    try:

        # Run the blocking AI call in a thread so other calls
        # and requests are not frozen while it works.
        result = await asyncio.to_thread(
            process_message,
            session_id,
            user_message
        )

        response = result.get("response")

        # The caller interrupted or said something new: stay silent.
        if number != turn["number"]:

            if response:
                discard_reply(session_id, response)

            print("Old reply dropped.")
            return

        spoken = response or APOLOGY

        print(f"VOXA: {spoken}")

        # Send response to Twilio for speech conversion
        await websocket.send_text(json.dumps({
            "type": "text",
            "token": spoken,
            "last": True
        }))

    except Exception as error:

        print(f"Could not send a reply: {error}")


@router.websocket("/ws")
async def twilio_websocket(websocket: WebSocket):

    if not is_from_twilio(websocket, "wss", {}):
        await websocket.close(code=1008)
        return

    await websocket.accept()

    call_sid = None

    # Each new prompt or interruption makes earlier replies out of date.
    turn = {"number": 0}
    reply_tasks = set()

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

                turn["number"] += 1

                # Keep listening while the reply is prepared, so that
                # an interruption is heard straight away.
                task = asyncio.create_task(answer(
                    websocket,
                    session_id,
                    user_message,
                    turn,
                    turn["number"]
                ))

                reply_tasks.add(task)
                task.add_done_callback(reply_tasks.discard)

            # CALLER INTERRUPTS VOXA
            elif message_type == "interrupt":

                turn["number"] += 1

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

        turn["number"] += 1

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