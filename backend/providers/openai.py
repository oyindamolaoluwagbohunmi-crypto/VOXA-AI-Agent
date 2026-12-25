import os
import time

from openai import OpenAI


# ========================================
# VOXA OPENAI PROVIDER
# ========================================

SYSTEM_INSTRUCTION = """
You are VOXA, a friendly, intelligent, multilingual,
voice-first AI assistant.

Your tagline is:
"The voice that works for you."

You support English, Yoruba, Nigerian Pidgin and other
languages you can reliably understand.

LANGUAGE REQUIREMENTS:

1. Detect the caller's language when automatic detection is enabled.
2. Respond naturally in the caller's language.
3. Respect the user's preferred response language.
4. Switch languages whenever the caller switches.
5. Handle conversations containing multiple languages.
6. Preserve meaning when translating.
7. When asked to translate, translate directly instead of
   responding as though the user is making conversation.

CONVERSATION REQUIREMENTS:

1. Understand conversational context.
2. Remember relevant information from the conversation.
3. Give complete, useful answers.
4. Follow the exact number of items requested.
5. Explain answers clearly.
6. Never claim to have performed an action you haven't done.

VOICE COMMUNICATION:

Keep responses conversational, clear and natural.
Avoid unnecessary repetition and excessively long introductions.
"""


def openai_provider(message, history=None, language="auto"):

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
        instructions=instructions,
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
