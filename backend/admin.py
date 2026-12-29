"""The admin console's API. Only the owner, signed in with Google, may use it
(or a request made on this computer). No secret value is ever returned."""
import json
import os
import re
import shutil
import time

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from backend import accounts, auth, control, mailer, userdata
from backend.ai_provider_manager import PROVIDER_KEYS, PROVIDERS
from backend.history import delete_conversations, list_conversations
from voice_agent.twilio_handler import is_local_test

router = APIRouter()


def owner(request):

    user = auth.read_user(request)

    if user and auth.is_owner(user):
        return user

    if is_local_test(request):
        return {"sub": "local", "email": "This computer", "name": "Admin"}

    raise HTTPException(status_code=403, detail="This page is only for the VOXA owner.")


def _rows(query, values=()):

    if not control.configured():
        return []

    with control.connect() as db:
        return db.execute(query, values).fetchall()


def _saved_data():
    """Profile and minutes each account synced: {owner: {name: value}}."""

    found = {}

    if userdata.configured():
        userdata.read("")           # makes the table on first use

        for sub, name, value in _rows(
            "SELECT owner, name, value FROM user_data WHERE name IN (%s, %s)",
            ("voxa-profile", "voxa-minutes")
        ):
            try:
                found.setdefault(sub, {})[name] = json.loads(value)
            except ValueError:
                pass

    return found


def _people(chats):

    people = {
        sub: {"sub": sub, "email": email, "name": name, "joined": joined, "last_seen": last}
        for sub, email, name, joined, last in _rows(
            "SELECT sub, email, name, joined, last_seen FROM people")
    }

    # Password accounts made before sign-ins were recorded.
    if accounts.configured():
        accounts.exists("")

        for email, name in _rows("SELECT email, name FROM accounts"):
            sub = f"email:{email}"
            people.setdefault(sub, {"sub": sub, "email": email, "name": name,
                                    "joined": None, "last_seen": None})

    saved = _saved_data()
    month = control.now()[:7]
    marks = control.marks()
    me = (os.getenv("VOXA_OWNER_EMAIL") or "").strip().lower()

    for sub, person in people.items():
        profile = saved.get(sub, {}).get("voxa-profile") or {}
        minutes = saved.get(sub, {}).get("voxa-minutes") or {}
        mine = [chat for chat in chats if chat["owner"] == sub]
        picture = str(profile.get("picture") or "")

        person.update(
            name=str(profile.get("name") or person["name"] or person["email"].split("@")[0]),
            phone=str(profile.get("phone") or ""),
            picture=picture if picture.startswith("data:image/") else "",
            method="password" if sub.startswith("email:") else "google",
            owner=person["email"].lower() == me and not sub.startswith("email:"),
            minutes=int(minutes.get("seconds", 0)) // 60 if minutes.get("month") == month else 0,
            chats=len(mine),
            language=mine[0]["language"] if mine else "auto",
            flagged=("flag_user", sub) in marks,
            suspended=("suspended", sub) in marks
        )

    return sorted(people.values(), key=lambda p: p["joined"] or "", reverse=True)


def _chats():

    chats = list_conversations(limit=500)

    # list_conversations does not say who owns each one.
    owners = dict(_rows("SELECT session_id, owner FROM conversations")) if control.configured() else {}
    marks = control.marks()

    for chat in chats:
        chat["owner"] = owners.get(chat["session_id"])
        chat["flagged"] = ("flag_chat", chat["session_id"]) in marks

    return chats


def _providers():

    order = control.provider_order([
        name.strip().lower()
        for name in os.getenv("VOXA_PROVIDER_ORDER", "gemini,openai,groq").split(",") if name.strip()
    ])
    saved = control.settings()["providers"]
    names = [item["name"] for item in saved] or order
    names += [name for name in PROVIDERS if name not in names]
    models = {"gemini": _gemini_model(), "groq": os.getenv("GROQ_MODEL") or "Default model",
              "openai": os.getenv("OPENAI_MODEL") or "No model set"}

    return [{"name": name, "model": models[name], "on": name in order,
             "key": bool(os.getenv(PROVIDER_KEYS[name]))} for name in names if name in PROVIDERS]


def _gemini_model():

    from backend.providers import gemini

    return str(getattr(gemini, "MODEL_NAME", "Gemini"))


def _database_size():

    try:
        return _rows("SELECT pg_database_size(current_database())")[0][0]
    except Exception:
        return None


@router.get("/admin/data")
def admin_data(request: Request):

    me = owner(request)

    try:
        chats = _chats()
        people = _people(chats)
        disk = shutil.disk_usage("/")

        return {
            "me": {"email": me["email"]},
            "now": control.now(),
            "database": control.configured(),
            "users": people,
            "conversations": chats,
            "providers": _providers(),
            "usage": control.usage(),
            "events": list(control.events),
            "settings": control.settings(),
            "audit": control.audit_log(),
            "health": {
                "uptime": int(time.time() - control.STARTED),
                "database_bytes": _database_size(),
                "disk_used": round(100 * disk.used / disk.total)
            },
            # Whether each is set. The values themselves never leave the server.
            "keys": {
                "twilio_sid": bool(os.getenv("TWILIO_ACCOUNT_SID")),
                "twilio_token": bool(os.getenv("TWILIO_AUTH_TOKEN")),
                "twilio_number": os.getenv("TWILIO_PHONE_NUMBER") or "",
                "api_key": bool(os.getenv("VOXA_API_KEY")),
                "email": mailer.configured()
            }
        }

    except Exception as error:
        print(f"Admin data failed: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="The admin data is unavailable right now.")


class Action(BaseModel):
    action: str = Field(max_length=30)
    target: str = Field(default="", max_length=300)
    value: dict = Field(default_factory=dict)


MARKS = {
    "flag_user": ("flag_user", True), "unflag_user": ("flag_user", False),
    "suspend": ("suspended", True), "activate": ("suspended", False),
    "flag_chat": ("flag_chat", True), "unflag_chat": ("flag_chat", False)
}


def _clean_settings(value):
    """Keep only well-formed settings."""

    changes = {}

    if isinstance(value.get("providers"), list):
        items = [{"name": item["name"], "on": bool(item.get("on"))}
                 for item in value["providers"]
                 if isinstance(item, dict) and item.get("name") in PROVIDERS]

        if not any(item["on"] and os.getenv(PROVIDER_KEYS[item["name"]]) for item in items):
            raise HTTPException(status_code=400, detail="Keep at least one AI provider with a key switched on.")

        changes["providers"] = items

    if isinstance(value.get("disabled_languages"), list):
        changes["disabled_languages"] = [
            code for code in value["disabled_languages"][:200]
            if isinstance(code, str) and re.fullmatch(r"[a-z]{2,3}-[A-Z]{2}", code) and code != "en-NG"
        ]

    voice = value.get("voice")

    if isinstance(voice, dict):
        try:
            changes["voice"] = {"pitch": min(2.0, max(0.5, float(voice["pitch"]))),
                                "rate": min(2.0, max(0.5, float(voice["rate"])))}
        except (KeyError, TypeError, ValueError):
            pass

    maintenance = value.get("maintenance")

    if isinstance(maintenance, dict):
        changes["maintenance"] = {
            "on": bool(maintenance.get("on")),
            "message": str(maintenance.get("message") or "").strip()[:300]
            or control.DEFAULTS["maintenance"]["message"]
        }

    return changes


def _test_provider(name):

    if name not in PROVIDERS or not os.getenv(PROVIDER_KEYS[name]):
        raise HTTPException(status_code=400, detail="This provider has no API key.")

    started = time.time()

    try:
        ok = bool(PROVIDERS[name]("Reply with the word OK.", [], "Reply with one word."))
    except Exception as error:
        print(f"Provider test failed: {type(error).__name__}")
        ok = False

    ms = int((time.time() - started) * 1000)
    control.events.appendleft({
        "at": control.now(), "provider": name, "ms": ms,
        "event": "Connection tested successfully" if ok else "Connection test failed",
        "status": "Success" if ok else "Warning"
    })

    return {"ok": ok, "ms": ms}


@router.post("/admin/action")
def admin_action(data: Action, request: Request):

    me = owner(request)
    action, target = data.action, data.target
    result = {"ok": True}

    try:
        if action in MARKS:
            kind, on = MARKS[action]
            own = (os.getenv("VOXA_OWNER_EMAIL") or "").strip().lower()

            if action == "suspend" and (target == me["sub"] or _rows(
                "SELECT 1 FROM people WHERE sub = %s AND lower(email) = %s", (target, own)
            ) and not target.startswith("email:")):
                raise HTTPException(status_code=400, detail="You cannot suspend the owner.")

            control.mark(kind, target, on)

        elif action == "delete_chat":
            if not target or not delete_conversations(target):
                raise HTTPException(status_code=404, detail="Conversation not found.")

        elif action == "reset_password":
            if not target.startswith("email:") or not mailer.configured():
                raise HTTPException(status_code=400, detail="Only password accounts can be sent a reset link.")

            accounts.send_reset(target[len("email:"):])

        elif action == "test_provider":
            result = _test_provider(target)

        elif action == "save_settings":
            control.save_settings(_clean_settings(data.value))

        elif action == "reset_settings":
            control.save_settings(dict(control.DEFAULTS))

        else:
            raise HTTPException(status_code=400, detail="Unknown action.")

    except HTTPException:
        raise

    except Exception as error:
        print(f"Admin action failed: {type(error).__name__}")
        raise HTTPException(status_code=503, detail="That did not work. Please try again.")

    control.audit(action.replace("_", " ").capitalize(), target)

    return result
