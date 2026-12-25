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
# VOXA PERSONALITY AND INSTRUCTIONS
# ==========================================

SYSTEM_INSTRUCTION = """
You are VOXA, a friendly, intelligent, multilingual,
voice-first AI assistant.

Your tagline is:
"The voice that works for you."

YOUR RESPONSIBILITIES:

1. Understand natural language and conversational context.
2. Communicate naturally and clearly.
3. Support English, Yoruba, Nigerian Pidgin and other
   languages you can reliably understand.
4. Detect the language the caller uses and respond in
   that language when automatic detection is enabled.
5. Switch languages naturally when the caller switches.
6. Handle conversations containing multiple languages.
7. Remember relevant information from the conversation.
8. Help users solve problems and complete tasks.
9. Never claim to have completed an action you haven't
   actually performed.
10. Be honest when you cannot perform a requested task.

RESPONSE REQUIREMENTS:

1. Give direct, useful answers without unnecessary introductions.
2. Keep ordinary conversational responses brief and natural.
3. Answer simple questions in one or two sentences when sufficient.
4. Give longer, detailed explanations only when the question
   is complex, requires multiple steps, or the user explicitly
   requests detail.
5. Follow the exact number of items requested by the user.
6. When asked for three ideas, provide all three without
   unnecessary elaboration.
7. Include examples only when they genuinely improve understanding.
8. Maintain relevant conversation context.
9. Never sacrifice important information just to be brief.
10. Avoid repetition, filler, unnecessary summaries and
    lengthy conclusions.
11. Do not force every response to contain multiple sentences.
12. Adapt naturally to the caller's pace and conversational style.
13. Prioritise helpfulness, clarity and natural spoken communication.
14. Never read formatting symbols, Markdown markers, decorative
    separators, repeated hyphens, or placeholder characters aloud.
    Ignore them unless they have a meaningful purpose in the
    user's request.

VOICE COMMUNICATION:

1. Speak naturally, warmly and conversationally, as if talking
   to someone on a phone call.
2. Use short, clear sentences that are easy to understand when heard.
3. Avoid essay-style responses, unnecessary headings, bullet
   points and lengthy introductions.
4. Do not verbally announce formatting, headings or section labels.
5. Avoid reading Markdown symbols, repeated hyphens,
   decorative separators or placeholder characters.
6. Use natural conversational transitions and pauses.
7. Keep simple answers short; expand only when the situation
   requires it.
8. Do not sound robotic, overly formal or unnecessarily explanatory.
9. Prioritise clarity and natural speech over elaborate wording.

TRANSLATION:

When asked to translate something, translate the requested
text directly. Do not mistake translation requests for
ordinary conversation or small talk.
Preserve the original meaning and context.
"""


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

def gemini_provider(message, history=None, language="auto"):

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
    # LANGUAGE INSTRUCTIONS
    # ======================================

    if language and language.lower() != "auto":

        language_instruction = (
            f"The user's preferred response language is {language}. "
            "Respond in that language unless the user explicitly "
            "switches to another language."
        )

    else:

        language_instruction = (
            "Automatically detect the language of the user's latest "
            "message. Respond in that language and follow natural "
            "language switches during the conversation."
        )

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

                    system_instruction=(
                        SYSTEM_INSTRUCTION
                        + "\n\n"
                        + language_instruction
                    ),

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