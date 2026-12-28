"""Email and password accounts, kept in Postgres (DATABASE_URL).

Passwords are never stored: only a salted scrypt hash. A link sent by email
confirms an address and resets a forgotten password. These accounts never get
owner rights (see auth.is_owner).
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time

from backend import auth, mailer

VERIFY_LIFETIME = 24 * 60 * 60
RESET_LIFETIME = 30 * 60

EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

TABLE = (
    "CREATE TABLE IF NOT EXISTS accounts "
    "(email TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, "
    "password TEXT NOT NULL)"
)

VERIFIED = "CREATE TABLE IF NOT EXISTS verified_emails (email TEXT PRIMARY KEY)"

_ready = False
_attempts = {}


class Refused(Exception):
    """A message that is safe to show the person."""


def configured():
    return bool(os.getenv("DATABASE_URL"))


def _connect():

    global _ready

    import psycopg

    connection = psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=10)

    if not _ready:
        connection.execute(TABLE)
        connection.execute(VERIFIED)
        connection.commit()
        _ready = True

    return connection


def _hash(password, salt):
    return hashlib.scrypt(
        password.encode("utf-8"), salt=bytes.fromhex(salt), n=2 ** 14, r=8, p=1
    ).hex()


def allow(key, limit, window=15 * 60):
    """False after `limit` tries in the window. Resets when the server restarts."""

    now = time.time()
    recent = [moment for moment in _attempts.get(key, []) if now - moment < window]

    if len(recent) >= limit:
        _attempts[key] = recent
        return False

    _attempts[key] = recent + [now]

    return True


def _user(email, name):
    return {"sub": f"email:{email}", "email": email, "name": name}


def sign_up(name, email, password):

    name, email = name.strip(), email.strip().lower()
    owner = (os.getenv("VOXA_OWNER_EMAIL") or "").strip().lower()

    if not name or not EMAIL.match(email):
        raise Refused("Enter your name and a valid email address.")

    if not 8 <= len(password) <= 128:
        raise Refused("Use a password of 8 to 128 characters.")

    # The owner's address can only be proved through Google.
    if email == owner:
        raise Refused("Use Continue with Google for this email address.")

    salt = secrets.token_hex(16)

    with _connect() as db:
        added = db.execute(
            "INSERT INTO accounts (email, name, salt, password) "
            "VALUES (%s, %s, %s, %s) ON CONFLICT (email) DO NOTHING",
            (email, name, salt, _hash(password, salt))
        ).rowcount

    if not added:
        raise Refused("An account with this email already exists. Sign in instead.")

    return _user(email, name)


def sign_in(email, password):

    email = email.strip().lower()

    with _connect() as db:
        row = db.execute(
            "SELECT name, salt, password FROM accounts WHERE email = %s", (email,)
        ).fetchone()

    # Hash even for an unknown email, so both answers take as long.
    given = _hash(password[:128], row[1] if row else "00" * 16)

    if not row or not hmac.compare_digest(given, row[2]):
        raise Refused("Wrong email or password.")

    return _user(email, row[0])


# EMAIL LINKS
# A link carries a signed note saying who it is for and when it stops working.
# The signature also covers the current password hash, so a reset link dies as
# soon as the password changes: it works only once.

def _row(email):
    with _connect() as db:
        return db.execute(
            "SELECT name, password FROM accounts WHERE email = %s", (email,)
        ).fetchone()


def _signature(payload, password_hash):
    return hmac.new(
        auth.secret(), f"mail.{payload}.{password_hash}".encode(), hashlib.sha256
    ).hexdigest()


def _token(purpose, email, password_hash, lifetime):
    data = {"p": purpose, "e": email, "x": int(time.time()) + lifetime}
    payload = base64.urlsafe_b64encode(json.dumps(data).encode()).decode()

    return f"{payload}.{_signature(payload, password_hash)}"


def _read_token(token, purpose):
    """Return (email, name) for a genuine, unexpired link."""

    payload, _, signature = token.partition(".")

    try:
        data = json.loads(base64.urlsafe_b64decode(payload))
        email = data["e"]
        row = _row(email) if data["p"] == purpose and data["x"] > time.time() else None
        good = row and hmac.compare_digest(signature, _signature(payload, row[1]))
    except (ValueError, KeyError, TypeError):
        good = False

    if not good:
        raise Refused("This link has expired or was already used. Ask for a new one.")

    return email, row[0]


def exists(email):
    return bool(_row(email))


def is_verified(email):
    with _connect() as db:
        return bool(db.execute(
            "SELECT 1 FROM verified_emails WHERE email = %s", (email,)
        ).fetchone())


def _mark_verified(db, email):
    db.execute(
        "INSERT INTO verified_emails (email) VALUES (%s) ON CONFLICT (email) DO NOTHING",
        (email,)
    )


def send_verification(email):
    """Email a confirmation link if the address still needs one. True if queued."""

    if not mailer.configured() or is_verified(email):
        return False

    row = _row(email)

    if not row or not allow(("verify", email), 3):
        return False

    return mailer.send_link(
        email,
        "Confirm your VOXA email",
        "Confirm that this email address is yours. The link works for 24 hours.",
        "Confirm email",
        "verify=" + _token("verify", email, row[1], VERIFY_LIFETIME)
    )


def send_reset(email):
    """Email a reset link if the account exists. The caller is not told which."""

    email = email.strip().lower()
    row = _row(email)

    if row and allow(("reset", email), 3):
        mailer.send_link(
            email,
            "Reset your VOXA password",
            "Choose a new password. The link works for 30 minutes, once.",
            "Reset password",
            "reset=" + _token("reset", email, row[1], RESET_LIFETIME)
        )


def verify_email(token):
    email, _ = _read_token(token, "verify")

    with _connect() as db:
        _mark_verified(db, email)

    return email


def reset_password(token, password):

    if not 8 <= len(password) <= 128:
        raise Refused("Use a password of 8 to 128 characters.")

    email, name = _read_token(token, "reset")
    salt = secrets.token_hex(16)

    with _connect() as db:
        db.execute(
            "UPDATE accounts SET salt = %s, password = %s WHERE email = %s",
            (salt, _hash(password, salt), email)
        )
        # Opening the link proves the address is theirs.
        _mark_verified(db, email)

    return _user(email, name)


def delete(user, password):
    """Remove a password account. The password is asked for again."""

    sign_in(user["email"], password)

    with _connect() as db:
        db.execute("DELETE FROM accounts WHERE email = %s", (user["email"],))
        db.execute("DELETE FROM verified_emails WHERE email = %s", (user["email"],))
