"""Simulated ConversationRelay test against your running VOXA backend.

Makes about 5 real AI requests. No Twilio account is needed.
Reads .env to test the key and signature checks. It never prints a secret.
"""
import asyncio
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import websockets
from dotenv import load_dotenv
from twilio.request_validator import RequestValidator

load_dotenv(Path(__file__).resolve().parent / ".env")

HTTP = "http://127.0.0.1:8000"
URL = "ws://127.0.0.1:8000/ws"

# This header makes a request look like it came from the internet (ngrok).
FROM_INTERNET = {"X-Forwarded-For": "203.0.113.10"}

TURNS = [
    ("en-US", "Hello, what can you help me with?"),
    ("yo-NG", "Ẹ kú àárọ̀. Báwo ni o ṣe wà lónìí?"),
    ("en-US", "Thank you. Now tell me one fun fact."),
]

results = []


def check(name, passed):
    results.append(passed)
    print(f"{'PASS' if passed else 'FAIL'}  {name}")


def prompt(text, lang="en-US"):
    return json.dumps({
        "type": "prompt",
        "voicePrompt": text,
        "lang": lang,
        "last": True
    })


def setup(call_sid):
    return json.dumps({"type": "setup", "callSid": call_sid})


async def next_reply(ws, seconds=120):
    return json.loads(await asyncio.wait_for(ws.recv(), seconds))["token"]


def good_reply(reply):
    return (
        bool(reply.strip())
        and "temporarily unable" not in reply
        and not re.search(r"[*#`|\n]", reply)
    )


def status(path, headers=None, form=None):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    data = urllib.parse.urlencode(form).encode() if form else None
    request = urllib.request.Request(
        HTTP + path, data=data, headers=headers or {}
    )

    try:
        with opener.open(request, timeout=10) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code


async def conversation():
    print("\n--- 3. Three turns: English, Yoruba, English ---")

    async with websockets.connect(URL) as ws:
        await ws.send(setup("CALOCALTEST"))

        for number, (lang, text) in enumerate(TURNS, 1):
            print(f"\nCALLER [{lang}]: {text}")
            await ws.send(prompt(text, lang))
            reply = await next_reply(ws)
            print(f"VOXA: {reply}")
            check(f"turn {number}: real reply, no symbols or lists",
                  good_reply(reply))

        await ws.send(json.dumps({
            "type": "error",
            "description": "Simulated error for testing"
        }))


async def interruption():
    print("\n--- 4. Caller interrupts ---")

    async with websockets.connect(URL) as ws:
        await ws.send(setup("CAINTERRUPTTEST"))
        await ws.send(prompt("Tell me a short story about a tortoise."))
        await asyncio.sleep(0.2)
        await ws.send(json.dumps({
            "type": "interrupt",
            "utteranceUntilInterrupt": "",
            "durationUntilInterruptMs": 200
        }))
        await ws.send(prompt("Reply with only the word banana."))

        reply = await next_reply(ws)
        print(f"VOXA: {reply}")
        check("the reply is for the new question", "banana" in reply.lower())

        print("Waiting 15 seconds to make sure the old reply stays silent...")

        try:
            extra = await next_reply(ws, 15)
            print(f"Unexpected: {extra}")
            check("old reply was not spoken", False)
        except asyncio.TimeoutError:
            check("old reply was not spoken", True)


async def internet_ws(headers):
    """Try to open /ws as if from the internet."""

    for keyword in ("additional_headers", "extra_headers"):
        try:
            async with websockets.connect(URL, **{keyword: headers}):
                return "accepted"
        except TypeError:
            continue  # other websockets version uses the other name
        except Exception as error:
            return "refused" if "403" in str(error) else type(error).__name__

    return "could not send headers"


async def security():
    print("\n--- 1. Private routes ---")

    path = "/sessions/does-not-exist"
    wrong = {**FROM_INTERNET, "X-VOXA-Key": "wrong-key"}

    check("health page works", status("/health") == 200)
    check("/sessions works on this computer without a key",
          status(path) == 404)
    check("internet /sessions without a key is refused",
          status(path, FROM_INTERNET) == 401)
    check("internet /sessions with a wrong key is refused",
          status(path, wrong) == 401)

    key = os.getenv("VOXA_API_KEY")

    if key:
        right = {**FROM_INTERNET, "X-VOXA-Key": key}
        check("internet /sessions with the right key is allowed",
              status(path, right) == 404)
    else:
        check("VOXA_API_KEY is set in .env", False)

    check("internet /docs is refused", status("/docs", FROM_INTERNET) == 403)


async def signatures():
    print("\n--- 2. Twilio signature check ---")

    check("unsigned internet /ws is refused",
          await internet_ws(FROM_INTERNET) == "refused")

    token = os.getenv("TWILIO_AUTH_TOKEN")
    public = urllib.parse.urlparse(os.getenv("VOXA_PUBLIC_URL") or "")

    if not token or public.scheme != "https" or not public.netloc:
        print("SKIP  signed tests (set TWILIO_AUTH_TOKEN and an https "
              "VOXA_PUBLIC_URL in .env, then restart the server)")
        return

    validator = RequestValidator(token)

    signature = validator.compute_signature(f"wss://{public.netloc}/ws", {})
    signed = {**FROM_INTERNET, "X-Twilio-Signature": signature}
    check("signed internet /ws is accepted",
          await internet_ws(signed) == "accepted")

    form = {"CallSid": "CASIGNEDTEST"}
    signature = validator.compute_signature(
        f"https://{public.netloc}/twiml", form
    )
    signed = {**FROM_INTERNET, "X-Twilio-Signature": signature}
    check("signed internet /twiml is accepted",
          status("/twiml", signed, form) == 200)


async def main():
    for part in (security, signatures, conversation, interruption):
        try:
            await part()
        except Exception as error:
            check(f"{part.__name__} stopped: {type(error).__name__}: {error}",
                  False)

    print(f"\nRESULT: {sum(results)}/{len(results)} passed")


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

asyncio.run(main())
