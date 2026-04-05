# RASS User Manual (Admin Dashboard + WhatsApp Bot)

Last updated: 2026-04-05

RASS (Real College Administration Support System) is a WhatsApp + AI “Digital Front Desk” for a college, with an internal Admin Dashboard for staff.

Hosting (Render / VPS): see `HOSTING_GUIDE.md`.

---

## 1) Who this manual is for

- **Admin (ADMIN role):** full access (Settings, Campaigns, Staff/User management).
- **Staff (STAFF role):** operational access (Chat Monitor, Knowledge Base, Leads, Bot Test, Analytics).

---

## 2) Getting started (local)

### Start required services

1) **MongoDB** must be running and reachable from `backend/.env` (`MONGODB_URI`).

2) **ChromaDB** must be running (used for Knowledge Base / RAG):

```powershell
cd C:\Users\udhay\Documents\RASS
chroma run --path .\chroma_data --port 8000
```

Recommended (Windows + Docker Desktop):

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\start-chroma-docker.ps1
```

### Start the backend

```powershell
cd backend
npm run dev
```

Backend should print the running port (example: `5009`).

### Start the frontend

```powershell
cd frontend
npm run dev
```

Open the dashboard:
- `http://localhost:5173`

---

## 3) Login (Staff ID + OTP)

1) Go to `/login`
2) Enter **Staff ID** and **Password**
3) You receive a **one-time OTP** on the configured email (SMTP settings).
4) Enter OTP to get access.

Default seeded admin (only if you ran the seed script on a fresh DB):
- Staff ID: `ADMIN001`
- Password: `Admin@1234`

If you haven’t configured SMTP yet (so OTP emails can’t be delivered), you can temporarily disable OTP by setting:
- Backend env: `AUTH_REQUIRE_OTP=false`

Then login will succeed with only Staff ID + Password (recommended only for pilot/testing).

If you can’t run the seed script on Render (free plan has no Shell), you can bootstrap an admin once on startup:
- Backend env: `BOOTSTRAP_SEED=true`
- Backend env: `BOOTSTRAP_ADMIN_PASSWORD=<strong-password>`
- (optional) `BOOTSTRAP_ADMIN_EMAIL=<your-email>`

---

## 4) Knowledge Base (KB) — Upload docs for AI answers

Path: **Knowledge Base**

### Supported formats
- PDF (`.pdf`)
- Word (`.docx`)
- Text (`.txt`)
- Manual entries (paste text)

### Upload a document
1) Click **Upload File**
2) Choose a PDF/DOCX/TXT
3) RASS stores the file and converts it to text → chunks → embeddings → saves to ChromaDB

### Add manual knowledge
1) Click **Add Manual**
2) Enter title + paste content
3) Save and wait for status `ready`

### Status meanings
- `processing`: document is being chunked/embedded
- `ready`: usable by AI for RAG answers
- `failed`: embedding or Chroma is down / parsing failed
- `outdated`: flagged as outdated

### Retry a failed/outdated document
- Click the **↻ retry** button on the document row.
- This reprocesses the content and attempts to re-upsert into ChromaDB.

### Common errors
- **“Failed to connect to chromadb…”** → ChromaDB isn’t running or `CHROMA_URL` is wrong.
  - Start ChromaDB and retry.

---

## 5) Bot Test Panel — Validate AI answers before going live

Path: **Bot Test**

Use this to:
- Confirm Gemini API key + model works
- Confirm RAG retrieval uses the KB documents
- Test how answers look in WhatsApp style

If you see Gemini “high demand / 503”, RASS automatically retries and falls back to other supported flash models.

---

## 6) Chat Monitor — Live WhatsApp conversation monitoring

Path: **Chat Monitor**

You can:
- See recent chats and unread activity
- Open a chat to view full message history
- Reply manually (admin replies)
- Enable/disable **Human Takeover**

### Human Takeover
- When takeover is ON, the bot stops responding automatically to that chat.
- Staff replies are sent via the WhatsApp Cloud API.

---

## 7) Leads Tracker — Admission pipeline

Path: **Leads**

Leads can be created from:
- WhatsApp lead-collection flow (automatic)
- Manual creation (dashboard)
- CSV import

You can:
- Search/filter leads
- Update pipeline status (`new/contacted/interested/enrolled/dropped`)
- Add notes and view timeline in the drawer
- Export leads CSV

### Consent (important for campaigns)
- Consent status is shown in the table and in the lead drawer.
- Only **ADMIN** can change consent from the dashboard.

---

## 8) User Management — WhatsApp users + Staff accounts

Path: **Users**

### WhatsApp Users tab
- View users who have interacted with the bot
- Block/unblock users (ADMIN)
- Reset session state (ADMIN)
- Set **Consent status** (ADMIN):
  - `opted_in` → eligible for campaigns
  - `opted_out` → excluded from campaigns
  - `unknown` → treated as not eligible for strict opt-in campaigns

### Staff tab (ADMIN only)
- Create staff accounts
- Change role and activation status

---

## 9) WhatsApp Campaigns — Template broadcasts (ADMIN)

Path: **Campaigns**

Important:
- Campaigns are **template-based** (Meta-approved templates).
- Recipients must be **opted-in** and **not blocked**.
- For campaigns, you **don’t type a free-text message**. You send an approved *template* + variables.

### Create a campaign
1) Click **New Campaign** (opens a right-side drawer)
2) Enter:
   - Campaign name
   - WhatsApp template name (exact, approved in Meta)
   - Language code (example: `en`, `en_US`)
3) Configure **Template Variables (Body)**:
   - Each variable maps to a Lead field (e.g., `name`, `courseInterest`) or custom text
4) Select target audience filters
5) Confirm recipient count (eligible opted-in recipients only)
6) Click **Review & Launch** → confirm → send

### Test before launch (recommended)
- In the create drawer, use **Test Send** to send the same template to one number first.
- This helps catch template name / variable mapping mistakes before broadcasting.

### View campaign details
- Click the **👁️** icon in campaign history to see per-recipient results:
  - sent / failed
  - error message (if failed)

### Opt-out keywords
If a user messages:
- `STOP`, `UNSUBSCRIBE`, `CANCEL` → they become **opted_out** and won’t receive campaigns.
- `START`, `SUBSCRIBE` → they become **opted_in**.

---

## 10) Settings (ADMIN)

Path: **Settings**

### System Status (quick health)
At the top of Settings you’ll see **System Status**:
- Mongo (DB)
- Uploads (writable disk)
- Chroma (vector store)
- Gemini (AI key/model availability)
- WhatsApp (token validity)

If WhatsApp shows an error like **“Session has expired”**, regenerate a permanent token in Meta and save it again.

### WhatsApp Setup Checklist (Meta Cloud API)
Save these in **Settings → WhatsApp API**:
- **Phone Number ID**
- **Access Token** (permanent/system user token recommended)
- **App Secret** (required for webhook signature verification)
- **Webhook Verify Token** (any random string you choose)
- **Webhook Public URL** (your public backend base URL, without `/api`)

Then in Meta Developer Console → WhatsApp → Configuration → Webhook:
- **Callback URL**: `<Webhook Public URL>/api/whatsapp/webhook`
- **Verify Token**: must match **Webhook Verify Token** in Settings (case-sensitive)

If Meta shows “The callback URL or verify token couldn’t be validated”:
- Confirm your backend is running and reachable publicly
- Confirm the Callback URL path is exactly `/api/whatsapp/webhook`
- Confirm the Verify Token matches what you saved in Settings

### Where to type and send messages (manual)
- **Human/manual replies** are sent from **Chat Monitor** (open a chat → type in the reply box → Send).
- **Campaign broadcasts** are sent from **Campaigns** using approved templates only.

### Common setup items
- College name, bot name, contact number
- Office hours enforcement (timezone, open/close times, open days)
- SMTP (OTP email delivery)
- WhatsApp credentials (Meta Cloud API)
- Gemini API key + model configuration
- Chroma URL + collection name

### Campaign throttling
- `campaignSendDelayMs`: delay between messages to reduce rate-limit risk
- `campaignFailFastThreshold`: stop campaign after N failures

---

## 11) Diagnostics (ADMIN)

API endpoint:
- `GET /api/diagnostics`

Use it to confirm:
- Mongo connection state
- Chroma connectivity + heartbeat
- Gemini key works + models are available (best-effort)
- WhatsApp credentials configured + token validity (best-effort)
- Uploads directory exists and is writable
- Campaign throttling values

---

## 12) Troubleshooting

### Knowledge Base fails to process
- Ensure ChromaDB is running and reachable from `CHROMA_URL`
- Check backend logs for the exact error
- Use KB **↻ retry** after fixing the cause

If ChromaDB is not running locally, start it via Docker (recommended on Windows):
- Run `scripts/start-chroma-docker.ps1`
- Keep it running while you upload / retry KB documents

### Campaigns not sending to anyone
- Ensure recipients are **opted-in** (Users/Leads consent)
- Ensure WhatsApp users are **not blocked**
- Ensure template name + language code are correct and approved in Meta

### WhatsApp messages not sending
- Verify `metaPhoneNumberId` and `metaAccessToken`
- Settings → Test WhatsApp connection
- Ensure the number is correctly set up in Meta

Tip:
- The **Send Test Message** action may fail if the recipient has not messaged your business in the last 24 hours (WhatsApp policy). For a reliable test, send a WhatsApp message *to your bot number first*, then run the test.

### Gemini errors
- Verify API key in Settings
- Use Settings → Test Gemini
- If “high demand / 503”, retry later (RASS will also fallback automatically)

### Security / secrets
- Never share `.env` values (Gemini key, SMTP app password, Meta access token).
- If any secret was exposed, rotate it immediately (new Gemini key / new Gmail App Password / new Meta token) and update Settings.

---

## 13) Operational best practices (pilot)

- Upload only official PDFs/docs (single source of truth).
- Keep consent strict: only message opted-in users.
- Use template campaigns for outbound messaging.
- Review logs daily during pilot.
