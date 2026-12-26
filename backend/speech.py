"""Speech for languages the browser cannot handle (currently Yoruba)."""
import io
import os
import wave
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from groq import Groq

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

# A short Yoruba style hint for the transcription model.
YORUBA_PROMPT = "Ẹ káàárọ̀. Èyí jẹ́ ìbánisọ̀rọ̀ ní èdè Yorùbá nípa iṣẹ́, ilé àti ìrìnàjò."

# Browser recording type -> file extension Groq understands.
AUDIO_TYPES = {
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/ogg": "ogg",
    "audio/wav": "wav"
}


def transcribe_yoruba(audio, extension):
    """Return the words Groq heard. The audio is not saved anywhere."""

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise ValueError("Groq API key is missing.")

    client = Groq(api_key=api_key, timeout=30.0, max_retries=0)

    result = client.audio.transcriptions.create(
        file=(f"speech.{extension}", audio),
        model="whisper-large-v3",
        language="yo",
        prompt=YORUBA_PROMPT,
        temperature=0
    )

    return result.text.strip()


def speak_yoruba(text):
    """Return a .wav recording of Gemini reading the text aloud."""

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("Gemini API key is missing.")

    client = genai.Client(
        api_key=api_key,
        http_options={"api_version": "v1beta", "timeout": 45000}
    )

    response = client.models.generate_content(
        model="gemini-3.8-flash-tts",
        contents=text,
        config={
            "response_modalities": ["AUDIO"],
            "speech_config": {"voice_config": {"voice": "Kore"}}
        }
    )

    audio = response.candidates[0].content.parts[0].inline_data.data

    if audio[:4] == b"RIFF":
        return audio

    # Raw sound samples: add the .wav header.
    output = io.BytesIO()

    with wave.open(output, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(24000)
        wav.writeframes(audio)

    return output.getvalue()
