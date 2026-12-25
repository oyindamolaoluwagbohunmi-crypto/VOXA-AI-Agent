import os
import time

from openai import OpenAI


# ========================================
# VOXA OPENAI PROVIDER
# ========================================

def openai_provider(message, history=None, instruction=""):

    api_key = os.getenv("OPENAI_API_KEY")

    if not api_key:
        raise ValueError("OpenAI API key is missing.")

    model = os.getenv("OPENAI_MODEL")

    if not model:
        raise ValueError("OPENAI_MODEL is not configured.")

    if not message or not message.strip():
        raise ValueError("Message cannot be empty.")

    client = OpenAI(
        api_key=api_key,
        timeout=45.0,
        max_retries=0
    )

    # ========================================
    # CONVERSATION HISTORY
    # ========================================

    conversation = []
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

            conversation.append({
                "role": role,
                "content": content
            })

            if role == "user":
                last_user_message = content.strip()

    # Add current message only when missing.

    if last_user_message != message.strip():

        conversation.append({
            "role": "user",
            "content": message.strip()
        })

    # ========================================
    # GENERATE RESPONSE
    # ========================================

    start_time = time.perf_counter()

    print("Connecting to OpenAI...")
    print(f"OpenAI model: {model}")

    response = client.responses.create(
        model=model,
        instructions=instruction,
        input=conversation
    )

    elapsed_time = time.perf_counter() - start_time

    answer = response.output_text

    if not answer or not answer.strip():
        raise RuntimeError("OpenAI returned an empty response.")

    print(
        f"OpenAI successfully responded in "
        f"{elapsed_time:.2f} seconds."
    )

    return answer.strip()
