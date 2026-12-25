import os
from pathlib import Path
from urllib.parse import parse_qsl, urlparse

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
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

from voice_agent.twilio_handler import router as twilio_router, is_from_twilio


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
def home():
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

    return result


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