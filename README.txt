VOXA FRONTEND REBUILD

Files
- frontend/index.html
- frontend/style.css
- frontend/script.js
- frontend/assets/voxa-logo.svg (exact original uploaded SVG; copied without editing)
- frontend/serve.py (local SPA fallback server)

Run locally
1. Keep the VOXA backend running at http://127.0.0.1:8000.
2. Open a terminal in the frontend folder.
3. Run: python serve.py
4. Open: http://127.0.0.1:5500

The fallback server serves index.html for client-side routes, including after refresh.

Routes
/  /auth  /onboarding  /forgot-password  /reset-password  /verify-email
/app  /app/call  /app/conversations  /app/conversations/:id
/app/voice-library  /app/transcripts  /app/analytics  /app/billing
/app/notifications  /app/help  /app/settings  /privacy  /terms
/logged-out  /session-expired  (unknown paths show the 404 page)

Existing backend API paths retained from the current VOXA frontend integration:
- POST /sessions
- GET /sessions/{session_id}
- PUT /sessions/{session_id}/language
- POST /sessions/{session_id}/chat

No backend files, Twilio files, or API route definitions are included or modified.

Integration limitations
- Authentication is a local frontend demonstration; Google OAuth and real account authentication are not connected.
- Password reset and email verification are UI states only; no email delivery service is connected.
- The Call page is a UI placeholder. No configured Twilio phone number or call endpoint was present in the frontend source package, so no call is placed and no Twilio logic was changed.
- Billing plans, payments, invoices, subscriptions, connected accounts and account deletion are frontend demonstration states until their services are connected.
- Analytics values are demonstration data; no analytics API was available in the frontend integration.
- Browser speech recognition and speech synthesis depend on browser/device support. Microphone access requires localhost or HTTPS.
- Transcript text is stored locally in this browser. Audio recordings are not stored, so recording playback is not available.
- Privacy and Terms pages contain starter copy and require approved legal text before production.
- The app shell includes a loading spinner and page empty states. Voice requests show processing state, disable the start control while busy, and offer Retry on backend failure. Other service-specific retry and loading states require the corresponding services to be connected.
