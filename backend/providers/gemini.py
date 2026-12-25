import os
import time
import random
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

MODEL_NAME = os.getenv(
    "GEMINI_MODEL",
    "gemini-3.8-flash"
)

MAX_RETRIES = 2
INITIAL_RETRY_DELAY = 1


# ==========================================
# ERROR HANDLING
# ==========================================

def is_retryable_error(error):

    status_code = getattr(error, "code", None)

    if callable(status_code):
        status_code = status_code()

    if status_code is None:
        status_code = getattr(error, "status_code", None)

    return status_code in (429, 500, 502, 503, 504)


# ==========================================
# GEMINI AI PROVIDER
# ==========================================

def gemini_provider(message, history=None, instruction=""):

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise ValueError("Gemini API key is missing.")

    if not message or not message.strip():
        raise ValueError("Message cannot be empty.")

    client = genai.Client(api_key=api_key)

    contents = []
    last_user_message = None

    # ======================================
    # ADD CONVERSATION HISTORY
    # ======================================

    if history:

        for item in history:

            if not isinstance(item, dict):
                continue

            role = item.get("role")
            content = item.get("message")

            if role not in ("user", "assistant"):
                continue

            if not content:
                continue

            gemini_role = (
                "model" if role == "assistant" else "user"
            )

            contents.append({
                "role": gemini_role,
                "parts": [{"text": content}]
            })

            if role == "user":
                last_user_message = content.strip()

    # Add current message only when missing from history.

    if last_user_message != message.strip():

        contents.append({
            "role": "user",
            "parts": [{"text": message.strip()}]
        })

    # ======================================
    # GENERATE RESPONSE WITH RETRIES
    # ======================================

    for attempt in range(MAX_RETRIES):

        try:

            start_time = time.perf_counter()

            print(
                f"Gemini request attempt "
                f"{attempt + 1}/{MAX_RETRIES}"
            )

            response = client.models.generate_content(

                model=MODEL_NAME,

                contents=contents,

                config=types.GenerateContentConfig(

                    system_instruction=instruction,

                    temperature=0.7,

                    max_output_tokens=1200
                )
            )

            elapsed_time = time.perf_counter() - start_time

            if response.candidates:

                finish_reason = (
                    response.candidates[0].finish_reason
                )

                print(
                    "Gemini finish reason:",
                    finish_reason
                )

            if not response.text or not response.text.strip():

                raise RuntimeError(
                    "Gemini returned an empty response."
                )

            print(
                f"Gemini successfully responded "
                f"in {elapsed_time:.2f} seconds."
            )

            return response.text.strip()

        except Exception as error:

            if not is_retryable_error(error):
                raise

            if attempt == MAX_RETRIES - 1:

                print(
                    "Gemini failed after all retry attempts."
                )

                raise

            delay = (
                INITIAL_RETRY_DELAY * (2 ** attempt)
                + random.uniform(0, 0.5)
            )

            print(
                f"Gemini temporarily unavailable. "
                f"Retrying in {delay:.2f} seconds..."
            )

            time.sleep(delay)

    raise RuntimeError(
        "Gemini could not generate a response."
    )