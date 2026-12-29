"""Voices made by the backend: Yoruba, and natural English voices."""
import io
import os
import time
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

    started = time.perf_counter()

    result = client.audio.transcriptions.create(
        file=(f"speech.{extension}", audio),
        model="whisper-large-v3",
        language="yo",
        prompt=YORUBA_PROMPT,
        temperature=0
    )

    print(f"Yoruba transcription time: {time.perf_counter() - started:.2f} seconds")

    return result.text.strip()


# The four English voices. Edge TTS is Microsoft's read-aloud service, used
# without a key. It is unofficial and can stop working, so the browser falls
# back to its own voice.
ENGLISH_VOICES = {
    "en-female": "en-US-AriaNeural",
    "en-male": "en-US-GuyNeural",
    "ng-female": "en-NG-EzinneNeural",
    "ng-male": "en-NG-AbeoNeural"
}


async def speak_english(text, voice):
    """Return an .mp3 recording of one of the four voices."""

    # Imported here so VOXA still starts if the package is not installed.
    import edge_tts

    audio = bytearray()

    async for chunk in edge_tts.Communicate(text, ENGLISH_VOICES[voice]).stream():
        if chunk["type"] == "audio":
            audio.extend(chunk["data"])

    if not audio:
        raise RuntimeError("No audio was returned.")

    return bytes(audio)


# The lite model answers sooner. The full model is the backup if it fails.
YORUBA_MODELS = ("gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts")


def speak_yoruba(text, male=False):
    """Return a .wav recording of Gemini reading the text aloud."""

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("Gemini API key is missing.")

    client = genai.Client(
        api_key=api_key,
        http_options={"api_version": "v1beta", "timeout": 45000}
    )

    for model in YORUBA_MODELS:

        started = time.perf_counter()

        try:
            response = client.models.generate_content(
                model=model,
                contents=text,
                config={
                    "response_modalities": ["AUDIO"],
                    "speech_config": {"voice_config": {"voice": "Puck" if male else "Kore"}}
                }
            )
            audio = response.candidates[0].content.parts[0].inline_data.data

        except Exception as error:
            if model == YORUBA_MODELS[-1]:
                raise
            print(f"Yoruba voice: {model} failed ({type(error).__name__})")

        else:
            print(f"Yoruba voice time: {time.perf_counter() - started:.2f} seconds ({model})")
            break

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
