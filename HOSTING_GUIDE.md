# RASS Hosting Guide (Production)

This guide shows two supported ways to host RASS in production:

1) **Render (recommended)**: Backend + Frontend + ChromaDB, persistent disks, MongoDB Atlas.
2) **Self-host (Ubuntu)**: Nginx + SSL + PM2/Docker, MongoDB Atlas, local ChromaDB.

RASS is a WhatsApp bot + admin dashboard. WhatsApp webhooks require **public HTTPS**.

---

## Option A — Render (recommended)

### A1) Prerequisites

- A GitHub repo containing this project
- A MongoDB Atlas cluster (connection string)
- A Gemini API key (AI Studio)
- Meta WhatsApp Cloud API credentials:
  - Phone Number ID
  - Permanent Access Token (System User token recommended)
  - App Secret (for webhook signature verification)
  - Your own Webhook Verify Token string

### A2) Deploy using the Render Blueprint

This repo includes `render.yaml` (Blueprint) which creates:

- **Backend** (public web service) from `backend/`
- **Frontend** (static site) from `frontend/`
- **ChromaDB** (private service) from `deploy/chroma/` with a persistent disk

Steps:

1) Push the repo to GitHub.
2) In Render: **New + → Blueprint → Connect repo → Apply**.
3) Wait for the 3 services to build and deploy.

Note (Render build / npm):
- Render uses strict dependency resolution. The backend is configured to install with `npm ci --legacy-peer-deps` to avoid a known peer-dependency conflict between `chromadb` and `@google/generative-ai`.

### A3) Configure MongoDB Atlas

1) Create a cluster in Atlas.
2) Create a DB user + allowlist Render outbound IPs (or allow `0.0.0.0/0` for quick pilot).
3) Copy the Atlas connection string and set it on Render:
   - Backend env var: `MONGODB_URI`

### A4) Configure backend environment variables (Render → Backend service → Environment)

Required:

- `MONGODB_URI` (Atlas)
- `JWT_SECRET` (long random string)
- `FRONTEND_URL` (your frontend Render URL)
- `UPLOADS_DIR=/var/data/uploads` (already set by blueprint)

ChromaDB:

- `CHROMA_URL` = the **internal/private URL** of the Chroma service (Render private network URL)

Gemini:

- `GEMINI_API_KEY`

WhatsApp (Meta Cloud API):

- `META_PHONE_NUMBER_ID`
- `META_ACCESS_TOKEN` (permanent)
- `META_WEBHOOK_VERIFY_TOKEN` (your chosen verify token)
- `META_APP_SECRET`
- `META_API_VERSION` (default: `v19.0`)
- `META_WEBHOOK_PUBLIC_URL` = your backend public base URL (example: `https://rass-backend.onrender.com`)

Notes:

- ChromaDB is **private** in Render; only backend should access it.
- Uploads are stored on a Render disk (persistent across deploys/restarts).

### A5) Configure frontend environment variables (Render → Frontend service → Environment)

Set:

- `VITE_API_BASE_URL=https://<backend-public-domain>/api`
- `VITE_SOCKET_URL=https://<backend-public-domain>`

Example:

- `VITE_API_BASE_URL=https://rass-backend.onrender.com/api`
- `VITE_SOCKET_URL=https://rass-backend.onrender.com`

### A6) First-time seed (admin user)

If your Atlas DB is empty, run the seed once:

1) Render → Backend service → **Shell**
2) Run:
   - `npm run seed`

Then login with the seeded credentials (see `USER_MANUAL.md`).

### A7) WhatsApp webhook setup (Meta)

In Meta Developer Console → WhatsApp → Configuration → Webhooks:

- **Callback URL**:
  - `https://<backend-public-domain>/api/whatsapp/webhook`
- **Verify Token**:
  - must match `META_WEBHOOK_VERIFY_TOKEN` (or Settings → WhatsApp API → Webhook Verify Token)

Important:

- In production, RASS verifies `X-Hub-Signature-256` using `META_APP_SECRET`.
- If App Secret is missing in production, webhook POSTs are rejected.

### A8) Post-deploy verification checklist

Backend:

- `GET https://<backend>/api/health` returns `{ status: "ok" }`

Dashboard:

- Login
- Settings → **System Status** shows:
  - Mongo: OK
  - Uploads: Writable
  - Chroma: OK
  - Gemini: OK (or “Check” if rate-limited)
  - WhatsApp: OK (token valid)

KB/RAG:

- Upload a small `.txt` file into Knowledge Base → status becomes `ready`
- Bot Test: ask a question that exists in the uploaded doc

---

## Option B — Self-host (Ubuntu 22.04)

This is useful if you want your own VPS. You still need MongoDB Atlas (recommended) or your own MongoDB.

### B1) Server prerequisites

- Ubuntu 22.04 LTS
- A domain name pointed to your server IP

Install packages:

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git nginx python3-pip
sudo npm i -g pm2
```

### B2) Deploy the repo

```bash
cd /var/www
sudo git clone <your-repo-url> rass
sudo chown -R $USER:$USER /var/www/rass
```

Backend:

```bash
cd /var/www/rass/backend
npm ci
cp .env.example .env
```

Frontend:

```bash
cd /var/www/rass/frontend
npm ci
npm run build
```

### B3) Start ChromaDB

Option 1 (pip):

```bash
pip install chromadb
cd /var/www/rass
mkdir -p chroma_data
chroma run --host 0.0.0.0 --port 8000 --path ./chroma_data
```

Option 2 (Docker, recommended):

```bash
cd /var/www/rass/deploy/chroma
docker build -t rass-chroma .
docker run -d --name rass-chroma -p 8000:8000 -v /var/www/rass/chroma_data:/data/chroma rass-chroma
```

### B4) Run the backend with PM2

```bash
cd /var/www/rass/backend
pm2 start src/server.js --name rass-backend
pm2 save
pm2 startup
```

### B5) Nginx reverse proxy + WebSocket + SSL

Create `/etc/nginx/sites-available/rass`:

```nginx
server {
  listen 80;
  server_name your-domain.com;

  root /var/www/rass/frontend/dist;
  index index.html;

  location / {
    try_files $uri /index.html;
  }

  location /api/ {
    proxy_pass http://127.0.0.1:5009/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location /socket.io/ {
    proxy_pass http://127.0.0.1:5009;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
  }
}
```

Enable the site:

```bash
sudo ln -s /etc/nginx/sites-available/rass /etc/nginx/sites-enabled/rass
sudo nginx -t
sudo systemctl reload nginx
```

Add SSL:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

### B6) Configure WhatsApp webhook

Use:

- Callback URL: `https://your-domain.com/api/whatsapp/webhook`
- Verify Token: must match your configured verify token

---

## Troubleshooting (common)

### Render build fails with `npm ERR! ERESOLVE` (chromadb / generative-ai)

Fix:
- Ensure backend build command is `npm ci --legacy-peer-deps` (Blueprint already sets this), or set Render env var `NPM_CONFIG_LEGACY_PEER_DEPS=true` on the backend service.

### “Session has expired” (WhatsApp)

Your Meta access token is not permanent.

- Generate a **permanent/system-user** token in Meta
- Update Settings → WhatsApp API → Access Token
- Settings → System Status → Refresh

### Meta error: “callback URL or verify token couldn’t be validated”

- Confirm backend is reachable publicly with HTTPS
- Confirm callback path is exactly `/api/whatsapp/webhook`
- Confirm verify token is exact (case-sensitive)

### KB processing fails (Chroma down)

- Ensure ChromaDB is running and `CHROMA_URL` is correct
- Retry the document in Knowledge Base

### Gemini 503 “high demand”

- Retry later (spikes are usually temporary)
- RASS will try fallback flash models automatically

---

## Option C — Free Chroma (PC + Cloudflare Tunnel)

If you can’t pay for a Render Private Service, you can still keep KB/RAG working by running ChromaDB on your Windows PC and exposing it to the Render backend via a Cloudflare tunnel.

Tradeoffs:
- Your PC must stay ON and connected to internet.
- “Quick tunnels” generate a new URL when restarted; you’ll need to update `CHROMA_URL` on Render after restarts.

### C1) Start Chroma locally (Docker Desktop)

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\start-chroma-docker.ps1 -Detach
irm http://127.0.0.1:8000/api/v2/heartbeat
```

### C2) Start Cloudflare quick tunnel

```powershell
cloudflared tunnel --url http://127.0.0.1:8000 --edge-ip-version 4
```

Copy the printed `https://xxxx.trycloudflare.com` URL and set on Render backend:
- `CHROMA_URL=https://xxxx.trycloudflare.com`

### C3) Auto-start on boot (recommended)

This repo includes an automation script that:
- waits for internet
- starts Chroma (detached)
- starts cloudflared in the background
- writes the tunnel URL to `chroma_data/cloudflared-url.txt`

Run once to test:

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\auto-start-chroma-tunnel.ps1
```

To run automatically at startup (Task Scheduler):
- Create Task → Trigger: “At startup” (or “At log on”)
- Action:
  - Program: `powershell.exe`
  - Args: `-ExecutionPolicy Bypass -File "C:\Users\udhay\Documents\RASS\scripts\auto-start-chroma-tunnel.ps1"`
- Run whether user is logged on or not (optional)
- Start in: `C:\Users\udhay\Documents\RASS`

Even easier (one command install):

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\install-startup-task.ps1 -Trigger AtLogOn
```

Check status anytime:

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\check-local-stack.ps1
```

If you started cloudflared manually and want the URL saved to a file:

```powershell
cd C:\Users\udhay\Documents\RASS
.\scripts\start-cloudflared-tunnel.ps1 -Restart
Get-Content .\chroma_data\cloudflared-url.txt
```

---

## Security checklist (must-do)

- Never commit `.env` files.
- Rotate secrets immediately if exposed:
  - Gemini API key
  - Gmail SMTP app password
  - Meta access token + app secret
- Keep `JWT_SECRET` long and random.
