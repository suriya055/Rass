# RASS Complete Guide (Hosting → Setup → Daily Use)

This is the end-to-end guide to get RASS live and operating as a WhatsApp “smart business system”:

- Host the dashboard + backend
- Connect WhatsApp Cloud API webhooks
- Enable Knowledge Base (RAG) via ChromaDB
- Run campaigns safely (template-only + strict opt-in)
- Operate chats with human takeover

If you prefer shorter docs:
- Hosting only: `HOSTING_GUIDE.md`
- Dashboard usage only: `USER_MANUAL.md`

---

## 0) What you will deploy (3 parts)

1) **Frontend (Admin Dashboard)** — React/Vite (Render Static Site)
2) **Backend (API + Socket.IO)** — Node/Express (Render Web Service)
3) **ChromaDB (Vector Store)** — for KB/RAG
   - Preferred: Render Private Service + disk (paid)
   - Free alternative: run on your PC + Cloudflare tunnel (works, but you must keep PC on)

Database is **MongoDB Atlas** (recommended).

---

## 1) Required accounts & keys

### 1.1 MongoDB Atlas (DB)
- Create a cluster and get `MONGODB_URI`

### 1.2 Google Gemini (AI)
- Create an API key from AI Studio
- You need `GEMINI_API_KEY`

### 1.3 Meta WhatsApp Cloud API (Messaging)
You need:
- `META_PHONE_NUMBER_ID`
- `META_ACCESS_TOKEN` (**permanent/system user token recommended**)
- `META_APP_SECRET` (for webhook signature verification)
- `META_WEBHOOK_VERIFY_TOKEN` (a string you choose)

---

## 2) Deploy on Render (recommended)

You have two approaches:

### Option A (Recommended): Blueprint (`render.yaml`)
1) Push repo to GitHub.
2) Render → **New + → Blueprint** → select repo → Apply.
3) Set missing env vars (Render will prompt).

### Option B: Manual (Frontend + Backend services)

#### Frontend: Static Site
- Root Directory: `frontend`
- Build Command: `npm ci && npm run build`
- Publish Directory: `dist`
- Env:
  - `VITE_API_BASE_URL=https://<backend-public>/api`
  - `VITE_SOCKET_URL=https://<backend-public>`

#### Backend: Web Service (Node)
- Root Directory: `backend`
- Build Command: `npm ci --legacy-peer-deps` (or `npm ci` because `backend/.npmrc` sets legacy peer deps)
- Start Command: `npm start`
- Health Check: `/api/health`
- Add Disk (recommended):
  - Mount path: `/var/data/uploads`
- Env (minimum):
  - `MONGODB_URI` (Atlas)
  - `JWT_SECRET` (long random string)
  - `FRONTEND_URL=https://<frontend-public>`
  - `UPLOADS_DIR=/var/data/uploads`
  - `GEMINI_API_KEY`
  - `CHROMA_URL` (see section 3)
  - WhatsApp:
    - `META_PHONE_NUMBER_ID`
    - `META_ACCESS_TOKEN`
    - `META_WEBHOOK_VERIFY_TOKEN`
    - `META_APP_SECRET`
    - `META_API_VERSION=v19.0`
    - `META_WEBHOOK_PUBLIC_URL=https://<backend-public>`

---

## 3) ChromaDB (Knowledge Base / RAG)

### Option 3A (Best / Production): Render Private Service + Disk (paid)
This is the most stable setup: no tunnels, no “PC must stay on”, and the backend can reach Chroma over Render private networking.

#### 3A.0 Before you start (important)
- Your **backend** and **chroma** services must be in the **same Render region**.
- A Render **Private Service** + **Persistent Disk** requires a paid plan/instance.

#### 3A.1 Create the Chroma private service (Render UI)
1) Render Dashboard → **New +** → **Private Service**
2) **Source**: choose your GitHub repo (`Rass`)
3) Fill these fields:
   - **Name**: `rass-chroma`
   - **Language**: `Docker`
   - **Branch**: `main`
   - **Region**: pick the *same region as your backend*
   - **Root Directory**: `deploy/chroma`
   - **Dockerfile Path**: `Dockerfile` (or leave default if it already points to `deploy/chroma/Dockerfile`)
4) Click **Deploy Private Service**
5) Wait until the deploy turns **Live**

#### 3A.2 Add a persistent disk (Render UI)
1) Open service `rass-chroma`
2) Go to **Disks** → **Add Disk**
3) Set:
   - **Mount path**: `/data/chroma`
   - **Size**: 1–2 GB for pilot (increase later)
4) Save (Render redeploys the service)

#### 3A.3 Set Chroma environment variables (Render UI)
1) `rass-chroma` → **Environment**
2) Add:
   - `CHROMA_PATH=/data/chroma`
   - `CHROMA_SERVER_CORS_ALLOW_ORIGINS=["*"]`
3) Save (service will redeploy)

Notes:
- Do **not** set `PORT` manually on Render; Render provides it and the Chroma container uses it.

#### 3A.4 Get the internal/private URL (Render UI)
1) Open `rass-chroma`
2) Find the service **Internal URL / Private Address / Hostname** on the service page
3) Use the one that looks like:
   - `http://rass-chroma:8000` (most common)
   - or the Render-provided private hostname + `:8000`

#### 3A.5 Set backend `CHROMA_URL` (Render UI)
1) Open backend service (`rass-backend`)
2) **Environment** → set:
   - `CHROMA_URL=http://rass-chroma:8000` (or your internal hostname)
3) Save → Redeploy backend

#### 3A.6 Verify (fast checklist)
1) Dashboard → Settings → **System Status** → Refresh → Chroma should be **OK**
2) Knowledge Base → upload a small `.txt` → status becomes `ready`
3) Bot Test → ask something from the doc → response should use KB

---

### Option 3B (Free / Works for pilot): Run Chroma on your PC + Cloudflare Tunnel
This is free, but you must keep your PC ON and connected to the internet. The tunnel URL can change after restart.

#### 3B.0 One-time setup (Windows)
1) Install **Docker Desktop**
2) Open Docker Desktop and wait until it shows **Engine running**
3) Install cloudflared:

```powershell
winget install Cloudflare.cloudflared
```

#### 3B.1 Start Chroma locally (recommended: our script)
Run this once (it starts Chroma in Docker and keeps data in `chroma_data/`):

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\start-chroma-docker.ps1 -Detach
```

Confirm it’s alive:

```powershell
irm http://127.0.0.1:8000/api/v2/heartbeat
docker ps --format "table {{.Names}}\t{{.Ports}}\t{{.Status}}"
```

Expected:
- You see a `nanosecond heartbeat`
- `docker ps` shows container `rass-chroma` bound to `8000`

#### 3B.2 Start the tunnel and save the URL (recommended: our script)
This starts a **quick tunnel** in the background and writes the URL into `chroma_data/cloudflared-url.txt`:

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\start-cloudflared-tunnel.ps1 -Restart
Get-Content .\chroma_data\cloudflared-url.txt
```

Note: cloudflared may print warnings/errors about missing `cert.pem` or Windows certificate pools. For **quick tunnels**, those messages are usually **non-blocking** as long as the tunnel URL is created and the remote heartbeat works.

If the URL file is missing, open these logs and copy the `https://xxxx.trycloudflare.com` URL:
- `chroma_data/cloudflared.out.log`
- `chroma_data/cloudflared.err.log`

#### 3B.3 Test the tunnel URL (important)
Replace `xxxx` with your tunnel host:

```powershell
irm https://xxxx.trycloudflare.com/api/v2/heartbeat
```

If you get `502 Bad Gateway`:
- Chroma is not running (`irm http://127.0.0.1:8000/api/v2/heartbeat` must work)
- or the tunnel isn’t pointing to `http://127.0.0.1:8000`

#### 3B.4 Set backend `CHROMA_URL` (Render)
1) Render → backend service (`rass-backend`) → **Environment**
2) Set:
   - `CHROMA_URL=https://xxxx.trycloudflare.com`
3) Save → Redeploy backend

#### 3B.5 Verify from the dashboard
Dashboard → Settings → **System Status** → Refresh → Chroma should be **OK**

#### 3B.6 Make it “auto” (recommended)
This creates a Windows Task Scheduler job to auto-start Chroma + tunnel at logon/startup:

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\install-startup-task.ps1 -Trigger AtLogOn
```

How to check it’s working:
1) Windows → **Task Scheduler**
2) Find task: `RASS - Chroma + Tunnel`
3) Right click → **Run**
4) Then run:

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\check-local-stack.ps1
```

#### 3B.7 When the tunnel URL changes (you must update Render)
Quick tunnels often change URL when cloudflared restarts. When that happens:
1) Get the current URL (fast):

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\check-local-stack.ps1
```

2) Update Render backend env var `CHROMA_URL` to the new URL
3) Redeploy backend

Tip: If you want a URL that doesn’t change, you need a **named Cloudflare tunnel + domain** (usually not free / requires Cloudflare account + domain).

---

## 4) First-time backend seed (admin user)

If your MongoDB is empty, run seed once:

Local:
```powershell
cd backend
npm run seed
```

Render:
- Backend service → Shell → run `npm run seed`

---

## 5) WhatsApp setup (Meta)

### 5.1 Configure webhook callback
In Meta Developer Console → WhatsApp → Configuration → Webhooks:
- **Callback URL**: `https://<backend-public>/api/whatsapp/webhook`
- **Verify Token**: must match `META_WEBHOOK_VERIFY_TOKEN` (or Settings → WhatsApp → Webhook Verify Token)

### 5.2 Signature verification (required)
RASS verifies webhook signatures using:
- `X-Hub-Signature-256` + your `META_APP_SECRET`

If `META_APP_SECRET` is missing in production, webhook POSTs will be rejected.

### 5.3 Test WhatsApp token
Dashboard → Settings → WhatsApp API → **Test WhatsApp**
- If it says “Session has expired”, generate a new permanent token and save again.

---

## 6) Configure the system from the dashboard

### 6.1 Settings → System Status
Use Settings → **System Status** to confirm:
- Mongo: OK
- Uploads: Writable
- Chroma: OK
- Gemini: OK (best-effort, can show “Check” if rate-limited)
- WhatsApp: OK (token valid)

### 6.2 Upload Knowledge Base
Knowledge Base → Upload PDF/DOCX/TXT or Add Manual
- Wait until status = `ready`
- If failed: click **Retry**

### 6.3 Bot Test
Bot Test → ask questions to verify:
- Gemini works
- KB/RAG returns correct info

---

## 7) Daily operations (how you use it)

### 7.1 Chat Monitor
- Watch live chats, open a conversation, reply manually
- Use **Human Takeover** to stop bot replies and let staff handle the chat

### 7.2 Leads
- Leads are auto-created via WhatsApp lead flow (or CSV import/manual)
- Update statuses and notes

### 7.3 Consent (important for compliance)
Consent is enforced for campaigns:
- User can opt out by messaging: `STOP`, `UNSUBSCRIBE`, `CANCEL`
- User can opt in by messaging: `START`, `SUBSCRIBE`
- Admin can set consent in Users/Leads UI (ADMIN only)

### 7.4 Campaigns (template-only)
Campaigns send **Meta-approved templates** only:
- Create campaign → set template name + language code
- Map variables from lead fields or custom text
- Use **Test Send** first
- Launch to eligible opted-in recipients only

---

## 8) Troubleshooting (quick fixes)

### Chroma down
- If using PC + tunnel: ensure both are running:
  - `docker ps` shows `rass-chroma`
  - `cloudflared` is running
  - Update `CHROMA_URL` in Render if tunnel URL changed

### WhatsApp “Session has expired”
- Token is not permanent → regenerate a permanent token and update Settings/Render env.

### Meta webhook verify fails
- Callback URL must be: `/api/whatsapp/webhook`
- Verify token must match exactly (case-sensitive)
- Backend must be public HTTPS

### Gemini 503 “high demand”
- Retry later; RASS uses fallback flash models

---

## 9) Security checklist (must-do)

- Never commit `.env` files.
- Rotate secrets immediately if exposed:
  - Gemini API key
  - Gmail SMTP app password
  - Meta access token + app secret
- Keep `JWT_SECRET` long and random.
