import base64
import os
import secrets
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from twilio.twiml.voice_response import Connect, VoiceResponse

from backend.session_manager import (
    create_session,
    get_session,
    add_message,
    update_language,
    end_session
)

from backend.conversation_engine import process_message
from backend.history import (
    delete_conversations,
    list_conversations,
    save_browser_conversation
)
from backend.speech import AUDIO_TYPES, speak_yoruba, transcribe_yoruba

from voice_agent.twilio_handler import (
    router as twilio_router,
    is_from_twilio,
    is_local_test
)


# LOAD ENVIRONMENT VARIABLES

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


app = FastAPI(
    title="VOXA AI Agent",
    description="A multilingual, voice-first AI assistant.",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# CONNECT TWILIO WEBSOCKET ROUTER

app.include_router(twilio_router)


# PROTECT PRIVATE ROUTES
#
# Requests made on this computer work as before. Requests from the internet
# (through ngrok) may only reach PUBLIC_PATHS, plus /sessions with the key
# from VOXA_API_KEY. /ws checks Twilio's signature itself.
PUBLIC_PATHS = ("/", "/health", "/twiml")


def has_api_key(request):

    expected = os.getenv("VOXA_API_KEY") or ""
    given = request.headers.get("x-voxa-key") or ""

    # compare_digest does not reveal the key through response timing.
    return bool(expected) and secrets.compare_digest(
        given.encode("utf-8"),
        expected.encode("utf-8")
    )


# Testers on phones or other networks sign in with VOXA_ACCESS_CODE (the
# browser asks for it). Without a code of 10+ characters this is switched off.
def access_code():

    code = os.getenv("VOXA_ACCESS_CODE") or ""

    return code if len(code) >= 10 else ""


def has_access_code(request):

    code = access_code()
    scheme, _, value = request.headers.get("authorization", "").partition(" ")

    if not code or scheme.lower() != "basic":
        return False

    try:
        _, _, given = base64.b64decode(value).decode("utf-8").partition(":")
    except ValueError:
        return False

    return secrets.compare_digest(given.encode("utf-8"), code.encode("utf-8"))


@app.middleware("http")
async def protect_private_routes(request: Request, call_next):

    path = request.url.path

    # OPTIONS is the browser's permission check. It returns no data.
    if (
        path in PUBLIC_PATHS
        or request.method == "OPTIONS"
        or is_local_test(request)
        or has_access_code(request)
    ):
        return await call_next(request)

    if path == "/sessions" or path.startswith("/sessions/"):

        if has_api_key(request):
            return await call_next(request)

        reason = (
            "missing or wrong X-VOXA-Key header"
            if os.getenv("VOXA_API_KEY")
            else "VOXA_API_KEY is not set in .env"
        )
        print(f"Blocked internet request to /sessions: {reason}.")

        return JSONResponse(
            status_code=401,
            content={"detail": "A valid X-VOXA-Key header is required."}
        )

    if access_code():
        return JSONResponse(
            status_code=401,
            content={"detail": "Enter the VOXA access code."},
            headers={"WWW-Authenticate": 'Basic realm="VOXA testers"'}
        )

    print("Blocked internet request to a local-only route.")

    return JSONResponse(
        status_code=403,
        content={"detail": "This route is only available locally."}
    )


# THE APP ITSELF, at /app/, so one HTTPS link serves the pages and the API.
# Internet visitors need the access code (see above).

app.mount(
    "/app",
    StaticFiles(directory=str(BASE_DIR / "frontend"), html=True),
    name="app"
)


# REQUEST MODELS

class MessageRequest(BaseModel):
    role: str
    message: str


class LanguageRequest(BaseModel):
    language: str


class ChatRequest(BaseModel):
    message: str


# HOME

@app.get("/")
def home(request: Request = None):

    # A browser opening the link goes to the app. Other callers get the status.
    if request and "text/html" in request.headers.get("accept", ""):
        return RedirectResponse("/app/")

    return {
        "message": "Welcome to VOXA!",
        "status": "running"
    }


# HEALTH CHECK

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "VOXA Backend"
    }


# TWILIO TWIML ENDPOINT

@app.post("/twiml")
async def twiml_endpoint(request: Request):

    # Twilio sends form fields, which are part of the signature.
    body = (await request.body()).decode("utf-8")
    params = dict(parse_qsl(body, keep_blank_values=True))

    if not is_from_twilio(request, "https", params):
        raise HTTPException(
            status_code=403,
            detail="Invalid Twilio signature."
        )

    public_url = os.getenv("VOXA_PUBLIC_URL")

    if not public_url:
        raise HTTPException(
            status_code=503,
            detail="VOXA public URL has not been configured."
        )

    parsed_url = urlparse(public_url)

    if parsed_url.scheme not in ("http", "https") or not parsed_url.netloc:
        raise HTTPException(
            status_code=500,
            detail="Invalid VOXA_PUBLIC_URL configuration."
        )

    websocket_url = f"wss://{parsed_url.netloc}/ws"

    response = VoiceResponse()

    connect = Connect()

    connect.conversation_relay(
        url=websocket_url,
        welcomeGreeting="Hello! I'm VOXA. How can I help you today?",
        # English first. Other languages are tested after this works.
        language="en-US",
        transcriptionProvider="Deepgram",
        ttsProvider="ElevenLabs",
        interruptible="any"
    )

    response.append(connect)

    return Response(
        content=str(response),
        media_type="text/xml"
    )


# CREATE SESSION

@app.post("/sessions")
def start_session(user_id: str = None):

    session_id = create_session(user_id)

    return {
        "message": "VOXA session created successfully",
        "session_id": session_id
    }


# RETRIEVE SESSION

@app.get("/sessions/{session_id}")
def retrieve_session(session_id: str):

    session = get_session(session_id)

    if not session:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    return session


# SAVE MESSAGE

@app.post("/sessions/{session_id}/messages")
def send_message(session_id: str, request: MessageRequest):

    success = add_message(
        session_id,
        request.role,
        request.message
    )

    if not success:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    return {
        "message": "Message saved successfully"
    }


# CHANGE LANGUAGE

@app.put("/sessions/{session_id}/language")
def change_language(session_id: str, request: LanguageRequest):

    success = update_language(
        session_id,
        request.language
    )

    if not success:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    return {
        "message": "Language updated successfully",
        "language": request.language
    }


# CHAT WITH VOXA

@app.post("/sessions/{session_id}/chat")
def chat_with_voxa(session_id: str, request: ChatRequest):

    result = process_message(
        session_id,
        request.message
    )

    if "error" in result:
        raise HTTPException(
            status_code=result["status_code"],
            detail=result["error"]
        )

    save_browser_conversation(get_session(session_id))

    return result


# YORUBA SPEECH TO TEXT
# Not in PUBLIC_PATHS, so internet requests are refused.

MAX_AUDIO_BYTES = 5 * 1024 * 1024


@app.post("/transcribe")
async def transcribe(request: Request):

    content_type = request.headers.get("content-type", "").split(";")[0].strip()
    extension = AUDIO_TYPES.get(content_type)

    if not extension:
        raise HTTPException(status_code=415, detail="This audio type is not supported.")

    audio = await request.body()

    if not audio:
        raise HTTPException(status_code=400, detail="The recording was empty.")

    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="The recording is too long.")

    try:
        text = await run_in_threadpool(transcribe_yoruba, audio, extension)

    except Exception as error:
        print(f"Yoruba transcription failed: {type(error).__name__}")
        raise HTTPException(
            status_code=502,
            detail="Yoruba transcription is unavailable right now. Please try again."
        )

    return {"text": text}


# YORUBA TEXT TO SPEECH
# Not in PUBLIC_PATHS, so internet requests are refused.

class SpeakRequest(BaseModel):
    text: str


@app.post("/speak")
async def speak(request: SpeakRequest):

    text = request.text.strip()

    if not text or len(text) > 1500:
        raise HTTPException(status_code=400, detail="Text must be 1 to 1500 characters.")

    try:
        audio = await run_in_threadpool(speak_yoruba, text)

    except Exception as error:
        print(f"Yoruba voice failed: {type(error).__name__}")
        raise HTTPException(
            status_code=502,
            detail="The Yoruba voice is unavailable right now."
        )

    return Response(content=audio, media_type="audio/wav")


# PAST CONVERSATIONS (read-only)
# Not in PUBLIC_PATHS, so internet requests are refused.

@app.get("/conversations")
def past_conversations():
    return {"conversations": list_conversations()}


# DELETE SAVED CONVERSATIONS
# Not in PUBLIC_PATHS, so internet visitors need the access code.

@app.delete("/conversations")
def clear_conversations():
    return {"deleted": delete_conversations()}


@app.delete("/conversations/{session_id}")
def delete_conversation(session_id: str):

    if not delete_conversations(session_id):
        raise HTTPException(status_code=404, detail="Conversation not found")

    return {"deleted": 1}


# END SESSION

@app.delete("/sessions/{session_id}")
def close_session(session_id: str):

    success = end_session(session_id)

    if not success:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    return {
        "message": "Session ended successfully"
    }