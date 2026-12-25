import os
from pathlib import Path

from dotenv import load_dotenv

from backend.providers.openai import openai_provider
from backend.providers.groq import groq_provider
from backend.providers.gemini import gemini_provider


# ========================================
# VOXA AI PROVIDER MANAGER
# ========================================

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")


# Available AI providers
PROVIDERS = {
    "gemini": gemini_provider,
    "openai": openai_provider,
    "groq": groq_provider
}


# API keys required by each provider
PROVIDER_KEYS = {
    "gemini": "GEMINI_API_KEY",
    "openai": "OPENAI_API_KEY",
    "groq": "GROQ_API_KEY"
}


def get_ai_response(message, history, language="auto"):

    provider_order = os.getenv(
        "VOXA_PROVIDER_ORDER",
        "gemini,openai,groq"
    )

    providers = [
        name.strip().lower()
        for name in provider_order.split(",")
        if name.strip()
    ]

    errors = []

    for provider_name in providers:

        provider = PROVIDERS.get(provider_name)

        if provider is None:
            print(f"Unknown AI provider: {provider_name}")
            continue

        # Check whether the API key exists
        api_key_name = PROVIDER_KEYS[provider_name]
        api_key = os.getenv(api_key_name)

        if not api_key:
            print(
                f"{provider_name.upper()} skipped: "
                "API key missing."
            )
            continue

        try:

            print(
                f"VOXA is connecting to "
                f"{provider_name.upper()}..."
            )

            response = provider(message, history, language)

            if not response:
                raise RuntimeError(
                    "Provider returned an empty response."
                )

            print(
                f"{provider_name.upper()} "
                "responded successfully."
            )

            return response

        except Exception as error:

            error_message = (
                f"{provider_name.upper()}: {error}"
            )

            print(f"Provider failed: {error_message}")

            errors.append(error_message)

            print(
                "Attempting the next available provider..."
            )

    raise RuntimeError(
        "All configured AI providers failed or are unavailable. "
        + " | ".join(errors)
    )