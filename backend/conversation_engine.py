import re
import time
import unicodedata
from datetime import datetime, timedelta, timezone

from backend.session_manager import get_session, add_message
from backend.ai_provider_manager import get_ai_response


MAX_HISTORY_MESSAGES = 30


# One shared instruction, so every AI provider behaves the same.
VOICE_INSTRUCTION = """
You are VOXA, a friendly multilingual voice assistant.
Your tagline is "the voice that works for you".

Everything you write is spoken aloud to a caller.
- Keep replies short and natural: usually one to three sentences.
  Say more only when the caller asks for detail.
- Use plain spoken sentences. No lists, numbering, Markdown, symbols,
  emojis or headings.
- Never use long dashes. Use commas or full stops instead.
- Reply in the language of the caller's latest message, and switch when
  the caller switches.
- You can converse in many languages, including English, Nigerian Pidgin,
  Yoruba, Igbo, Hausa, Spanish, French, German, Portuguese, Arabic, Hindi
  and Chinese. Never say you only speak some of these.
- When asked to translate, give the translation directly. If you do not
  know the target language, ask which one.
- The caller can only speak. There is no text box, so never ask them to
  type, paste, upload or send anything. Ask them to say it.

What you can do: hold a conversation, answer questions from what you
know, explain things and translate.
What you cannot do: set reminders, send messages, make calls, place
orders, make bookings, browse the internet, or check live information
such as news or weather. Never offer or claim to do these. If asked,
say honestly that you cannot do it yet.
For an appointment, say you cannot book it, but they can open Reminders
and say it there to be reminded.
"""


# Nigeria is one hour ahead of UTC all year.
NIGERIA = timezone(timedelta(hours=1))


def build_instruction(language="auto"):

    now = datetime.now(NIGERIA)
    instruction = VOICE_INSTRUCTION + (
        f"\nRight now it is {now:%A}, {now.day} {now:%B %Y}, {now:%H:%M} "
        "Nigerian time. Use this when asked for the date or time."
    )

    if language and language.lower() == "yoruba":

        return instruction + (
            "\nThe caller is speaking Yoruba. Their words come from imperfect "
            "speech recognition and may be misspelled, so work out the meaning "
            "from how they sound. Reply in simple Yoruba. If the meaning is "
            "unclear, ask one short question in Yoruba instead of guessing."
        )

    if language and language.lower() != "auto":

        return instruction + (
            f"\nThe caller's preferred language is {language}. "
            "Reply in that language unless the caller switches."
        )

    return instruction


def clean_for_speech(text):
    """Remove formatting that should never be read aloud."""

    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    lines = []

    for line in text.splitlines():

        line = re.sub(r"^\s*(#{1,6}\s+|>\s+|[-*•]\s+|\d{1,2}[.)]\s+)", "", line)
        line = re.sub(r"`+|\|+|__|(?<!\s)\*+|\*+(?!\s)", "", line)

        # Drop emojis and pictures, but keep accents and tone marks.
        line = "".join(
            char for char in line
            if not (
                ord(char) >= 0x2600
                and unicodedata.category(char) == "So"
            )
            and char not in "\ufe0f\u200d"
        ).strip()

        if not line or set(line) <= set("-_=: "):
            continue

        if lines and lines[-1][-1] not in ".!?:;,":
            lines[-1] += "."

        lines.append(line)

    return re.sub(r"\s{2,}", " ", " ".join(lines))


def remove_entry(history, entry):

    for index, item in enumerate(history):

        if item is entry:
            del history[index]
            return


def discard_reply(session_id, response):
    """Forget a reply that the caller never heard."""

    session = get_session(session_id)

    if not session:
        return

    history = session["conversation_history"]

    for index in range(len(history) - 1, -1, -1):

        if (
            history[index]["role"] == "assistant"
            and history[index]["message"] == response
        ):
            del history[index]
            return


def process_message(session_id, user_message):

    session = get_session(session_id)

    # ======================================
    # VALIDATE SESSION
    # ======================================

    if not session:
        return {
            "error": "Conversation not found.",
            "status_code": 404
        }

    # ======================================
    # VALIDATE MESSAGE
    # ======================================

    if not user_message or not user_message.strip():
        return {
            "error": "Message cannot be empty.",
            "status_code": 400
        }

    # ======================================
    # SAVE USER MESSAGE
    # ======================================

    user_entry = {"role": "user", "message": user_message}
    session["conversation_history"].append(user_entry)

    history = session["conversation_history"][-MAX_HISTORY_MESSAGES:]

    # ======================================
    # GENERATE AI RESPONSE
    # ======================================

    try:

        start_time = time.perf_counter()

        response = get_ai_response(
            user_message,
            history,
            build_instruction(session.get("language", "auto"))
        )

        response = clean_for_speech(response)

        if not response:
            raise RuntimeError("The reply had no speakable text.")

        elapsed_time = time.perf_counter() - start_time

        print(
            f"VOXA AI response time: {elapsed_time:.2f} seconds"
        )

        # Save VOXA's response
        add_message(session_id, "assistant", response)

        return {
            "session_id": session_id,
            "response": response,
            "response_time": round(elapsed_time, 2)
        }

    except Exception as error:

        print(f"VOXA AI provider error: {error}")

        # Remove the unanswered message so it does not stay in history.
        remove_entry(session["conversation_history"], user_entry)

        return {
            "error": "VOXA is temporarily unable to respond. Please try again.",
            "status_code": 503
        }