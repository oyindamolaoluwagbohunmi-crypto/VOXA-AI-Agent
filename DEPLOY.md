# Put VOXA online (Render + Cloudflare)

1. Push this code to GitHub. `.env` must not be in the commit.
2. At https://render.com sign in with GitHub. New, Blueprint, choose the VOXA
   repository. Enter the values it asks for, from your local `.env`.
   - `VOXA_OWNER_EMAIL`: your Google email (it can also see phone calls)
   - `VOXA_SESSION_SECRET` is created by Render; leave it alone.
3. In the service: Settings, Custom Domains, add your domain.
4. In Cloudflare DNS add CNAME records `@` and `www` pointing to the
   `onrender.com` address, set to DNS only. SSL/TLS mode: Full.
   Remove AAAA records for those names. Then Verify in Render.
5. In Google Cloud Console add `https://your-domain` to Authorized JavaScript
   origins.

Sign-in is with Google. Each account sees only its own conversations and has
a daily limit (`VOXA_DAILY_LIMIT`, default 100 AI requests).

For Twilio later: add `TWILIO_AUTH_TOKEN` and `VOXA_PUBLIC_URL`.

Free plan: the service sleeps when idle. Saved conversations are lost when it
sleeps, restarts or redeploys.

Local development is unchanged.

## Reminder notifications

- Set `DATABASE_URL` in Render to a Postgres connection string (Neon free plan).
- At cron-job.org, call `https://YOUR-DOMAIN/push/tick` every minute.
- The push keys are created automatically and stored in the database.
- iPhone: add VOXA to the Home Screen before turning notifications on.
