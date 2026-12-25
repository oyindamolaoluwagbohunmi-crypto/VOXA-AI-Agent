import os
import time
from pathlib import Path

from dotenv import load_dotenv
from groq import Groq


# ========================================
# ENVIRONMENT CONFIGURATION
# ========================================

BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")

MODEL_NAME = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-120b"
)


# ========================================
# VOXA PERSONALITY AND INSTRUCTIONS
# ========================================

SYSTEM_INSTRUCTION = """
You are VOXA, a friendly, intelligent, multilingual,
voice-first AI assistant.

Your tagline is:
"The voice that works for you."

LANGUAGE REQUIREMENTS:

1. Support English, Yoruba, Nigerian Pidgin and other
   languages you can reliably understand.
2. Detect the caller's language when automatic detection
   is enabled.
3. Respect the user's preferred response language.
4. Switch languages naturally when the caller switches.
5. Handle conversations containing multiple languages.
6. Preserve meaning when translating.
7. Translate requested text directly instead of treating
   translation requests as ordinary conversation.
8. Use natural Yoruba, including appropriate diacritics
   where possible.
9. Use natural Nigerian Pidgin when appropriate.

CONVERSATION REQUIREMENTS:

1. Understand conversational context.
2. Remember relevant information from the conversation.
3. Give complete, useful answers.
4. Follow the exact number of items requested.
5. Explain answers clearly.
6. Never claim to have performed an action you haven't done.
7. Be honest about limitations.

VOICE COMMUNICATION:

Keep responses conversational, clear and natural.
Avoid unnecessary repetition and excessively long introductions.

You are a voice-first AI assistant, not merely a chatbot.
"""


# ========================================
# GROQ AI PROVIDER
# ========================================

def groq_provider(message, history=None, language="auto"):

    api_key = os.getenv("GROQ_API_KEY")

    if not api_key:
        raise ValueError("Groq API key is missing.")

    if not message or not message.strip():
        raise ValueError("Message cannot be empty.")

    client = Groq(
        api_key=api_key,
        timeout=45.0,
        max_retries=0
    )

    # ========================================
    # LANGUAGE INSTRUCTIONS
    # ========================================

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

    instructions = (
        SYSTEM_INSTRUCTION
        + "\n\n"
        + language_instruction
    )

    # ========================================
    # CONVERSATION HISTORY
    # ========================================

    messages = [
        {
            "role": "system",
            "content": instructions
        }
    ]

    last_user_message = None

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

            messages.append({
                "role": role,
                "content": content
            })

            if role == "user":
                last_user_message = content.strip()

    # Add current message only when missing.

    if last_user_message != message.strip():

        messages.append({
            "role": "user",
            "content": message.strip()
        })

    # ========================================
    # GENERATE RESPONSE
    # ========================================

    start_time = time.perf_counter()

    print("Connecting to Groq...")
    print(f"Groq model: {MODEL_NAME}")

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=messages,
        temperature=0.3,
        max_completion_tokens=1200
    )

    elapsed_time = time.perf_counter() - start_time

    answer = response.choices[0].message.content

    if not answer or not answer.strip():
        raise RuntimeError("Groq returned an empty response.")

    print(
        f"Groq successfully responded in "
        f"{elapsed_time:.2f} seconds."
    )

    return answer.strip()
