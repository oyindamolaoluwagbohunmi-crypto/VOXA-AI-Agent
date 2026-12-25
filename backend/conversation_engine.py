import time

from backend.session_manager import get_session, add_message
from backend.ai_provider_manager import get_ai_response


MAX_HISTORY_MESSAGES = 30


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

    add_message(session_id, "user", user_message)
    user_entry = session["conversation_history"][-1]

    history = session["conversation_history"][-MAX_HISTORY_MESSAGES:]

    # ======================================
    # GENERATE AI RESPONSE
    # ======================================

    try:

        start_time = time.perf_counter()

        response = get_ai_response(
            user_message,
            history,
            session.get("language", "auto")
        )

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
        session["conversation_history"][:] = [
            entry for entry in session["conversation_history"]
            if entry is not user_entry
        ]

        return {
            "error": "VOXA is temporarily unable to respond. Please try again.",
            "status_code": 503
        }