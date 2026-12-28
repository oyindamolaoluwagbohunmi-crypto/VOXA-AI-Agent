"""Sends VOXA's emails through Resend's HTTPS API (Render blocks SMTP when free).

Needs RESEND_API_KEY and EMAIL_FROM. The key and the links are never printed.
"""
import json
import os
import threading
import time
import urllib.error
import urllib.request
from collections import deque

API = "https://api.resend.com/emails"

# Resend's free plan stops at 100 a day.
DAILY_CAP = 90

_sent = deque()


def configured():
    return bool(os.getenv("RESEND_API_KEY") and os.getenv("EMAIL_FROM"))


def site():
    # Never taken from the request: a forged Host header must not change links.
    return (os.getenv("VOXA_SITE_URL") or "https://voxas.app").rstrip("/")


def _post(message):
    request = urllib.request.Request(
        API,
        data=json.dumps(message).encode("utf-8"),
        headers={
            "Authorization": "Bearer " + os.environ["RESEND_API_KEY"],
            "Content-Type": "application/json",
            "User-Agent": "voxa/1.0"
        }
    )

    try:
        with urllib.request.urlopen(request, timeout=15):
            pass
    except urllib.error.HTTPError as error:
        print(f"Email was not sent: Resend answered {error.code}")
    except Exception as error:
        print(f"Email was not sent: {type(error).__name__}")


def send_link(to, subject, line, button, fragment):
    """Queue one email with one link. False if today's limit is used up."""

    now = time.time()

    while _sent and now - _sent[0] > 24 * 60 * 60:
        _sent.popleft()

    if len(_sent) >= DAILY_CAP:
        print("Email was not sent: daily limit reached")
        return False

    _sent.append(now)

    # The part after # stays in the browser, so it is not in server logs.
    link = f"{site()}/app/#{fragment}"
    ignore = "If you did not ask for this, you can ignore this email."

    message = {
        "from": os.environ["EMAIL_FROM"],
        "to": [to],
        "subject": subject,
        "text": f"{line}\n\n{link}\n\n{ignore}",
        "html": (
            f'<p>{line}</p><p><a href="{link}" style="background:#6C24CC;color:#FCFCFC;'
            f'padding:12px 20px;border-radius:8px;text-decoration:none">{button}</a></p>'
            f"<p>{ignore}</p>"
        )
    }

    # In the background, so the person is not kept waiting.
    threading.Thread(target=_post, args=(message,), daemon=True).start()

    return True
