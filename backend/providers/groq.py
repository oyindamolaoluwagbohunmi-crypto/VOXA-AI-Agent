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
# GROQ AI PROVIDER
# ========================================

def groq_provider(message, history=None, instruction=""):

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
    # CONVERSATION HISTORY
    # ========================================

    messages = [
        {
            "role": "system",
            "content": instruction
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
