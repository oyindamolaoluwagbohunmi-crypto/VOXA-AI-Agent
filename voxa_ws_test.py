"""Simulated ConversationRelay call against your running VOXA backend.

Makes 3 real AI requests. No Twilio account is needed.
"""
import asyncio
import json
import sys

import websockets

URL = "ws://127.0.0.1:8000/ws"

TURNS = [
    ("en-US", "Hello, what can you help me with?"),
    ("yo-NG", "Ẹ kú àárọ̀. Báwo ni o ṣe wà lónìí?"),
    ("en-US", "Thank you. Now tell me one fun fact."),
]


async def main():
    async with websockets.connect(URL) as ws:
        await ws.send(json.dumps({"type": "setup", "callSid": "CALOCALTEST"}))

        for number, (lang, text) in enumerate(TURNS, 1):
            print(f"\n{number}. CALLER [{lang}]: {text}")
            await ws.send(json.dumps({
                "type": "prompt",
                "voicePrompt": text,
                "lang": lang,
                "last": True
            }))
            reply = json.loads(await asyncio.wait_for(ws.recv(), timeout=120))
            print(f"   VOXA: {reply['token']}")

        await ws.send(json.dumps({
            "type": "interrupt",
            "utteranceUntilInterrupt": "Test",
            "durationUntilInterruptMs": 500
        }))
        await ws.send(json.dumps({
            "type": "error",
            "description": "Simulated error for testing"
        }))

    print("\nCall ended. Now check the server window and the transcripts folder.")


if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

asyncio.run(main())
