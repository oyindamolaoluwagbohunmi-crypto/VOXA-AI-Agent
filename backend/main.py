import asyncio
import os
import secrets
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from twilio.twiml.voice_response import Connect, VoiceResponse

from backend.session_manager import (
    create_session,
    get_session,
    add_message,
    update_language,
    end_session,
    drop_sessions
)

from backend import accounts, auth, control, ideas, mailer, push, userdata
from backend.admin import router as admin_router
from backend.conversation_engine import process_message
from backend.history import (
    delete_conversations,
    delete_owner,
    list_conversations,
    save_browser_conversation
)
from backend.speech import (
    AUDIO_TYPES,
    ENGLISH_VOICES,
    speak_english,
    speak_yoruba,
    transcribe_yoruba
)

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
app.include_router(admin_router)


# PROTECT PRIVATE ROUTES
#
# Requests made on this computer work as before. Requests from the internet may
# only reach PUBLIC_PATHS and the pages under /app/, plus the app's own API once
# signed in with Google (or /sessions with the key from VOXA_API_KEY).
# /ws checks Twilio's signature itself.
PUBLIC_PATHS = (
    "/", "/health", "/twiml",
    "/auth/google", "/auth/me", "/auth/logout",
    "/auth/signup", "/auth/login",
    "/auth/forgot", "/auth/reset", "/auth/verify",
    "/auth/delete",
    "/push/tick", "/config"
)

# What a signed-in visitor may use, and which of those cost AI credit.
USER_PATHS = ("sessions", "conversations", "transcribe", "speak", "voice", "push", "data", "ideas", "feedback")


def has_api_key(request):

    expected = os.getenv("VOXA_API_KEY") or ""
    given = request.headers.get("x-voxa-key") or ""

    # compare_digest does not reveal the key through response timing.
    return bool(expected) and secrets.compare_digest(
        given.encode("utf-8"),
        expected.encode("utf-8")
    )


FRONTEND = Path(__file__).resolve().parent.parent / "frontend"

PAGE_FILES = {
    "/" + item.relative_to(FRONTEND).as_posix()
    for item in FRONTEND.rglob("*") if item.is_file()
}


@app.middleware("http")
async def protect_private_routes(request: Request, call_next):

    path = request.url.path
    request.state.user = None

    # The pages are also served from the short address, voxas.app/.
    if request.method in ("GET", "HEAD") and path in PAGE_FILES:
        return await call_next(request)

    # OPTIONS is the browser's permission check. It returns no data.
    # /app holds only the pages themselves, never data.
    if (
        path in PUBLIC_PATHS
        or path == "/app"
        or path.startswith("/app/")
        or request.method == "OPTIONS"
        or is_local_test(request)
    ):
        return await call_next(request)

    parts = path.split("/") + ["", ""]
    user = auth.read_user(request)

    # The admin routes check for the owner themselves.
    if parts[1] == "admin":
        return await call_next(request)

    if user and parts[1] in USER_PATHS:

        if parts[1] != "conversations" and await run_in_threadpool(control.is_suspended, user["sub"]):
            return JSONResponse(
                status_code=403,
                content={"detail": "Your account is suspended."}
            )

        # A voice session belongs to the account that started it.
        if parts[1] == "sessions" and parts[2]:
            session = get_session(parts[2])

            if not session or session.get("owner") != user["sub"]:
                return JSONResponse(
                    status_code=404,
                    content={"detail": "Session not found"}
                )

        costs_credit = path.endswith("/chat") or parts[1] in ("transcribe", "speak", "ideas")

        if costs_credit and not auth.is_owner(user):
            maintenance = (await run_in_threadpool(control.settings))["maintenance"]

            if maintenance["on"]:
                return JSONResponse(status_code=503, content={"detail": maintenance["message"]})

        if costs_credit and not auth.within_daily_limit(user):
            return JSONResponse(
                status_code=429,
                content={"detail": "You have reached today's VOXA limit."}
            )

        request.state.user = user

        return await call_next(request)

    if parts[1] == "sessions" and has_api_key(request):
        return await call_next(request)

    return JSONResponse(
        status_code=401,
        content={"detail": "Please sign in with Google."}
    )


# THE APP ITSELF, so one HTTPS link serves the pages and the API. People see it
# at /, and /app/ still works for installed apps and older links.
# The pages are public; the data behind them needs a signed-in account.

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

    # Browsers, search engines and link previews get the website. A caller that
    # asks for JSON gets the status.
    if request and "application/json" not in request.headers.get("accept", ""):
        return FileResponse(FRONTEND / "index.html")

    return {
        "message": "Welcome to VOXA!",
        "status": "running"
    }


# SIGN IN WITH GOOGLE (online app)

class GoogleSignIn(BaseModel):
    credential: str


@app.post("/auth/google")
def sign_in(data: GoogleSignIn):

    if not auth.client_id() or not auth.secret():
        raise HTTPException(status_code=503, detail="Sign-in is not set up yet.")

    try:
        user = auth.verify_google(data.credential)

    except Exception as error:
        print(f"Google sign-in failed: {type(error).__name__}")
        raise HTTPException(status_code=401, detail="Google sign-in failed.")

    return signed_in(user)


def signed_in(user, **extra):
    """Keep the person signed in with a signed, HTTP-only cookie."""

    control.seen(user)

    response = JSONResponse({"email": user["email"], "name": user.get("name"), **extra})
    response.set_cookie(
        auth.COOKIE,
        auth.make_cookie(user),
        max_age=auth.LIFETIME,
        httponly=True,
        secure=True,
        samesite="lax"
    )

    return response


# SIGN UP AND SIGN IN WITH EMAIL AND PASSWORD

class SignUp(BaseModel):
    name: str = Field(max_length=80)
    email: str = Field(max_length=200)
    password: str = Field(max_length=128)


class SignIn(BaseModel):
    email: str = Field(max_length=200)
    password: str = Field(max_length=128)


def with_account(request, key, limit, action, *args, done=None):

    if not accounts.configured() or not auth.secret():
        raise HTTPException(status_code=503, detail="Email sign-in is not set up yet.")

    address = request.client.host if request.client else "unknown"

    if not accounts.allow((key, address), limit):
        raise HTTPException(status_code=429, detail="Too many tries. Wait 15 minutes.")

    try:
        return (done or signed_in)(action(*args))

    except accounts.Refused as refused:
        raise HTTPException(status_code=400, detail=str(refused))

    except Exception as error:
        print(f"Email sign-in failed: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="Sign-in is unavailable right now.")


@app.post("/auth/signup")
def create_account(data: SignUp, request: Request):
    return with_account(
        request, "signup", 5, accounts.sign_up, data.name, data.email, data.password,
        done=signed_in_and_verify
    )


@app.post("/auth/login")
def password_sign_in(data: SignIn, request: Request):
    return with_account(
        request, data.email.strip().lower(), 8, accounts.sign_in, data.email, data.password,
        done=signed_in_and_verify
    )


def signed_in_and_verify(user):
    """Sign in, and email a confirmation link if the address still needs one."""

    try:
        sent = accounts.send_verification(user["email"])
    except Exception as error:
        print(f"Confirmation email failed: {type(error).__name__}")
        sent = False

    return signed_in(user, verify_sent=sent)


# FORGOT PASSWORD AND EMAIL CONFIRMATION

class Forgot(BaseModel):
    email: str = Field(max_length=200)


class Reset(BaseModel):
    token: str = Field(max_length=600)
    password: str = Field(max_length=128)


class Verify(BaseModel):
    token: str = Field(max_length=600)


@app.post("/auth/forgot")
def forgot_password(data: Forgot, request: Request):

    if not mailer.configured():
        raise HTTPException(status_code=503, detail="Password reset is not set up yet.")

    # The same answer whether or not the account exists.
    return with_account(
        request, "forgot", 5, accounts.send_reset, data.email,
        done=lambda _: {"message": "If that email has an account, a reset link is on its way."}
    )


@app.post("/auth/reset")
def reset_password(data: Reset, request: Request):
    return with_account(
        request, "reset", 10, accounts.reset_password, data.token, data.password
    )


@app.post("/auth/verify")
def verify_email(data: Verify, request: Request):
    return with_account(
        request, "verify", 10, accounts.verify_email, data.token,
        done=lambda email: {"verified": email}
    )


# DELETE MY ACCOUNT
# Removes what VOXA stored for the signed-in person. The account row goes last,
# so a failure part of the way can simply be tried again.

class DeleteAccount(BaseModel):
    password: str = Field(default="", max_length=128)


@app.post("/auth/delete")
def delete_account(data: DeleteAccount, request: Request):

    user = auth.read_user(request)

    if not user:
        raise HTTPException(status_code=401, detail="Please sign in again.")

    with_password = user["sub"].startswith("email:")

    if not accounts.allow(("delete", user["sub"]), 8):
        raise HTTPException(status_code=429, detail="Too many tries. Wait 15 minutes.")

    try:
        if with_password:
            accounts.sign_in(user["email"], data.password)

        drop_sessions(user["sub"])
        delete_owner(user["sub"])

        if userdata.configured():
            userdata.delete(user["sub"])

        control.forget(user["sub"])

        if push.configured():
            push.delete_email(user["email"])

        if with_password:
            accounts.delete(user, data.password)

    except accounts.Refused:
        raise HTTPException(status_code=400, detail="Wrong password.")

    except Exception as error:
        print(f"Account deletion failed: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="Could not delete the account. Please try again.")

    return {"deleted": True}


@app.get("/auth/me")
def who_am_i(request: Request):

    user = auth.read_user(request)

    if not user:
        raise HTTPException(status_code=401, detail="Not signed in.")

    return {"email": user["email"]}


@app.post("/auth/logout")
def sign_out():

    response = JSONResponse({"signed_out": True})
    response.delete_cookie(auth.COOKIE)

    return response


# WHAT EVERY PAGE OF THE APP NEEDS TO KNOW (nothing private)

@app.get("/config")
def app_config():
    settings = control.settings()

    return {key: settings[key] for key in ("disabled_languages", "voice", "maintenance")}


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
def start_session(request: Request, user_id: str = None):

    session_id = create_session(user_id)

    if request.state.user:
        get_session(session_id)["owner"] = request.state.user["sub"]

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


# FEEDBACK
# A liked reply, sent to the VOXA team (shown in the admin console).

class FeedbackRequest(BaseModel):
    reply: str = Field(min_length=1, max_length=2000)


@app.post("/feedback")
def send_feedback(data: FeedbackRequest, request: Request):
    user = request.state.user or {"sub": "local", "name": "This computer"}

    if not control.add_feedback(user, data.reply):
        raise HTTPException(status_code=503, detail="Feedback could not be saved.")

    return {"ok": True}


# BUSINESS IDEAS
# Its own route, so brainstorming does not fill up Conversations.

class IdeaRequest(BaseModel):
    topic: str = Field(default="", max_length=80)
    avoid: list[str] = Field(default=[], max_length=100)
    plan_for: str = Field(default="", max_length=120)
    idea: str = Field(default="", max_length=600)


@app.post("/ideas")
def business_ideas(data: IdeaRequest):
    try:
        if data.idea:
            return {"research": ideas.research(data.idea)}

        if data.plan_for:
            return {"plan": ideas.plan(data.plan_for)}

        return {"ideas": ideas.brainstorm(data.topic, data.avoid)}

    except Exception as error:
        print(f"Business ideas failed: {type(error).__name__}")
        raise HTTPException(status_code=502, detail="VOXA could not think of ideas just now.")


# YORUBA SPEECH TO TEXT
# Internet visitors must be signed in.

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
# Internet visitors must be signed in.

class SpeakRequest(BaseModel):
    text: str
    male: bool = False


@app.post("/speak")
async def speak(request: SpeakRequest):

    text = request.text.strip()

    if not text or len(text) > 1500:
        raise HTTPException(status_code=400, detail="Text must be 1 to 1500 characters.")

    try:
        audio = await run_in_threadpool(speak_yoruba, text, request.male)

    except Exception as error:
        print(f"Yoruba voice failed: {type(error).__name__}")
        raise HTTPException(
            status_code=502,
            detail="The Yoruba voice is unavailable right now."
        )

    return Response(content=audio, media_type="audio/wav")


# NATURAL ENGLISH VOICES
# No AI credit is used, so replies here do not count toward the daily limit.

class VoiceRequest(BaseModel):
    text: str
    voice: str


@app.post("/voice")
async def voice(request: VoiceRequest):

    text = request.text.strip()

    if not text or len(text) > 3000 or request.voice not in ENGLISH_VOICES:
        raise HTTPException(status_code=400, detail="This text or voice cannot be used.")

    try:
        audio = await asyncio.wait_for(speak_english(text, request.voice), timeout=20)

    except Exception as error:
        print(f"English voice failed: {type(error).__name__}")
        raise HTTPException(status_code=502, detail="That voice is unavailable right now.")

    return Response(content=audio, media_type="audio/mpeg")


# PAST CONVERSATIONS (read-only)
# A signed-in account sees only its own. This computer sees everything.

def visible_to(request):

    user = request.state.user

    if not user:
        return {}

    return {"owner": user["sub"], "with_calls": auth.is_owner(user)}


@app.get("/conversations")
def past_conversations(request: Request):
    return {"conversations": list_conversations(**visible_to(request))}


# DELETE SAVED CONVERSATIONS
# Only what the account can see can be deleted.

@app.delete("/conversations")
def clear_conversations(request: Request):
    return {"deleted": delete_conversations(**visible_to(request))}


@app.delete("/conversations/{session_id}")
def delete_conversation(session_id: str, request: Request):

    if not delete_conversations(session_id, **visible_to(request)):
        raise HTTPException(status_code=404, detail="Conversation not found")

    return {"deleted": 1}


# PROFILE, SETTINGS, TASKS, REMINDERS AND IDEAS
# Each account reads and writes only its own.

class SavedData(BaseModel):
    data: dict[str, str] = Field(max_length=len(userdata.KEYS))


def data_call(request, action, *args):

    user = request.state.user

    if not user:
        raise HTTPException(status_code=401, detail="Please sign in.")

    if not userdata.configured():
        raise HTTPException(status_code=503, detail="Sync is not set up yet.")

    try:
        # A deleted password account must not be filled again by another device.
        gone = user["sub"].startswith("email:") and not accounts.exists(user["email"])
        result = None if gone else action(user["sub"], *args)
    except Exception as error:
        print(f"Sync failed: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="Sync is unavailable right now.")

    if gone:
        raise HTTPException(status_code=401, detail="This account was deleted.")

    return result


@app.get("/data")
def read_data(request: Request):
    # The app reads this each time it opens, so it also records who is active.
    if request.state.user:
        control.seen(request.state.user)

    return {"data": data_call(request, userdata.read)}


@app.post("/data")
def write_data(body: SavedData, request: Request):
    data_call(request, userdata.write, body.data)
    return {"saved": True}


# REMINDER NOTIFICATIONS
# /push/tick is public: it only sends reminders that are already due.

class Subscription(BaseModel):
    endpoint: str = Field(max_length=1000)
    keys: dict[str, str]


class PushReminder(BaseModel):
    id: str = Field(max_length=40)
    title: str = Field(max_length=200)
    at: int = Field(ge=0, le=4_102_444_800)
    repeat: str = Field(max_length=20)
    tz: str = Field(max_length=64)


class PushSync(BaseModel):
    subscription: Subscription | None = None
    reminders: list[PushReminder] = Field(max_length=100)
    muted: bool = False


class PushForget(BaseModel):
    endpoint: str = Field(max_length=1000)


def push_email(request):
    if not push.configured():
        raise HTTPException(status_code=503, detail="Notifications are not set up yet.")

    return request.state.user["email"] if request.state.user else "local"


def push_call(action, *args):
    try:
        return action(*args)
    except Exception as error:
        print(f"Reminder notifications failed: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="Notifications are unavailable right now.")


@app.get("/push/key")
def push_key(request: Request):
    push_email(request)
    return {"key": push_call(push.keys)["public"]}


@app.post("/push/sync")
def push_sync(data: PushSync, request: Request):
    email = push_email(request)

    if data.subscription and not push.allowed_endpoint(data.subscription.endpoint):
        raise HTTPException(status_code=400, detail="Unknown notification service.")

    scheduled = push_call(
        push.sync,
        email,
        data.subscription and
        {"endpoint": data.subscription.endpoint, "keys": data.subscription.keys},
        [item.model_dump() for item in data.reminders],
        data.muted
    )

    return {"scheduled": scheduled}


@app.post("/push/forget")
def push_forget(data: PushForget, request: Request):
    push_call(push.forget, push_email(request), data.endpoint)
    return {"forgotten": True}


@app.get("/push/tick")
def push_tick():
    if not push.configured():
        return {"ok": False, "detail": "Notifications are not set up yet."}

    return {"ok": True, "sent": push_call(push.tick)}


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


# Last, so every route above is matched first.
app.mount("/", StaticFiles(directory=str(FRONTEND), html=True), name="site")
