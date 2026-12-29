"""Google sign-in for the online app, and a daily limit for each account.

The browser sends Google's ID token once. VOXA checks it with Google's library
and then keeps the person signed in with its own signed, HTTP-only cookie.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import time
from datetime import datetime, timezone
from pathlib import Path

COOKIE = "voxa_user"
LIFETIME = 7 * 24 * 60 * 60

_used = {}


def client_id():
    """The public Google Client ID: from the environment or frontend/config.js."""

    value = os.getenv("GOOGLE_CLIENT_ID")

    if value:
        return value.strip()

    try:
        config = (
            Path(__file__).resolve().parent.parent / "frontend" / "config.js"
        ).read_text(encoding="utf-8")
    except OSError:
        return ""

    found = re.search(r"googleClientId\s*:\s*[\"']([^\"']+)", config)

    return found.group(1).strip() if found else ""


def secret():

    value = os.getenv("VOXA_SESSION_SECRET") or ""

    return value.encode("utf-8") if len(value) >= 16 else b""


def verify_google(credential):
    """Return the Google account behind an ID token, or raise ValueError."""

    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token

    info = id_token.verify_oauth2_token(
        credential,
        google_requests.Request(),
        client_id(),
        clock_skew_in_seconds=10
    )

    if not info.get("email_verified"):
        raise ValueError("This Google email is not verified.")

    return {"sub": info["sub"], "email": info["email"], "name": info.get("name")}


def _sign(payload):
    return hmac.new(secret(), payload.encode("ascii"), hashlib.sha256).hexdigest()


def make_cookie(user):

    data = {**user, "exp": int(time.time()) + LIFETIME}
    payload = base64.urlsafe_b64encode(
        json.dumps(data).encode("utf-8")
    ).decode("ascii")

    return f"{payload}.{_sign(payload)}"


def read_user(request):
    """The signed-in account, or None if the cookie is missing, old or changed."""

    payload, _, signature = (request.cookies.get(COOKIE) or "").partition(".")

    if not secret() or not payload or not signature:
        return None

    try:
        if not hmac.compare_digest(signature, _sign(payload)):
            return None

        data = json.loads(base64.urlsafe_b64decode(payload))

        return data if data["exp"] > time.time() else None

    except (ValueError, KeyError, TypeError):
        return None


def is_owner(user):

    owner = (os.getenv("VOXA_OWNER_EMAIL") or "").strip().lower()

    # Only a Google-verified address counts; password sign-ups are not verified.
    if user.get("sub", "").startswith("email:"):
        return False

    return bool(owner) and user["email"].lower() == owner


def within_daily_limit(user):
    """Count one AI request. Counts reset daily and when the server restarts."""

    try:
        limit = int(os.getenv("VOXA_DAILY_LIMIT") or 100)
    except ValueError:
        limit = 100

    key = (user["sub"], datetime.now(timezone.utc).date())
    _used[key] = _used.get(key, 0) + 1

    return _used[key] <= limit
