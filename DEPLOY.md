# Put VOXA online (Render)

1. Commit and push this code to GitHub. Check that `.env` is not in the commit.
2. At https://render.com sign in with GitHub. Choose New, then Blueprint, and pick the VOXA repository. Render reads `render.yaml`.
3. Type the values it asks for (copy them from your local `.env`):
   - `VOXA_ACCESS_CODE` (required, 10+ characters you choose)
   - `GEMINI_API_KEY` (replies and the Yoruba voice)
   - `GROQ_API_KEY` (backup replies and Yoruba listening)
   - `OPENAI_API_KEY`, `OPENAI_MODEL` (optional backup)
4. Deploy, wait for "Live", then open the `https://....onrender.com` link.
   Any username, and the access code as the password.
5. Google sign-in: in Google Cloud Console add that link (no trailing slash)
   to Authorized JavaScript origins.

Later, for Twilio calls, add `TWILIO_AUTH_TOKEN` and `VOXA_PUBLIC_URL`
(the Render link) in the service's Environment tab.

Free plan: the service sleeps when idle and takes about a minute to wake.
Saved conversations are lost when it sleeps, restarts or redeploys.

Local development is unchanged: `python -m uvicorn backend.main:app --reload`
and `python -m http.server 5500 --bind 127.0.0.1 --directory frontend`.
