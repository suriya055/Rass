# RASS Hosting Guide (Step-by-step)

RASS has 3 parts:
1) **Backend API + Socket.IO** (Node/Express) — must be public HTTPS for WhatsApp webhooks
2) **Frontend Admin Dashboard** (React/Vite) — static site
3) **ChromaDB** (Knowledge Base / RAG vector store) — either Render private service (paid) or your PC (free)

If you want a single “everything” doc, see `COMPLETE_GUIDE.md`.

---

## Option A — Render (recommended)

### A0) What you need (before starting)
- GitHub repo containing this project
- MongoDB Atlas connection string (`MONGODB_URI`)
- Gemini API key (`GEMINI_API_KEY`)
- Meta WhatsApp Cloud API credentials:
  - `META_PHONE_NUMBER_ID`
  - `META_ACCESS_TOKEN` (permanent/system-user token recommended)
  - `META_APP_SECRET`
  - your own `META_WEBHOOK_VERIFY_TOKEN` (any random string you choose)

---

### A1) MongoDB Atlas (required)
1) Atlas → create a **Cluster**
2) Atlas → **Database Access** → create a DB user (username + password)
3) Atlas → **Network Access** → **Add IP Address**
   - Fast pilot option: add `0.0.0.0/0` (allow from anywhere)
4) Copy your connection string and make sure it includes:
   - the DB user + password

If Render logs show “Could not connect… IP not whitelisted”, it is always step **A1.3**.

---

### A2) Deploy the backend (Render Web Service)
You have two ways:

#### A2.1 (Easiest) Blueprint (`render.yaml`)
1) Render → **New +** → **Blueprint**
2) Select your repo → **Apply**
3) Wait for services to build
4) Go to backend service → **Environment** → fill missing values (next section)

#### A2.2 Manual (if you don’t use Blueprint)
1) Render → **New +** → **Web Service**
2) Connect the repo
3) Set:
   - **Name**: `rass-backend` (or any unique name)
   - **Language**: `Node`
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Build Command**: `npm ci --legacy-peer-deps`
   - **Start Command**: `npm start`
4) Deploy

---

### A3) Backend environment variables (Render → `rass-backend` → Environment)
Set these (minimum):
- `MONGODB_URI` = your Atlas URI
- `JWT_SECRET` = long random string
- `FRONTEND_URL` = your frontend Render URL (set this after deploying frontend)
- `GEMINI_API_KEY` = your Gemini key

Uploads (important on free plan):
- If you have a paid disk: set `UPLOADS_DIR=/var/data/uploads` and mount a disk there
- If you do **not** have a disk (free plan): set `UPLOADS_DIR=/tmp/rass-uploads`
  - uploads will not be persistent on free

ChromaDB:
- `CHROMA_URL` =
  - paid Render private service: internal URL like `http://rass-chroma:8000`
  - free PC+tunnel: `https://xxxx.trycloudflare.com`

WhatsApp (Meta Cloud API):
- `META_PHONE_NUMBER_ID`
- `META_ACCESS_TOKEN`
- `META_WEBHOOK_VERIFY_TOKEN`
- `META_APP_SECRET`
- `META_API_VERSION=v19.0`
- `META_WEBHOOK_PUBLIC_URL=https://<your-backend>.onrender.com`

---

### A4) Deploy the frontend (Render Static Site)
1) Render → **New +** → **Static Site**
2) Connect the same repo
3) Set:
   - **Name**: `rass-frontend` (or any unique name)
   - **Branch**: `main`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm ci && npm run build`
   - **Publish Directory**: `dist`
4) Add env vars:
   - `VITE_API_BASE_URL=https://<your-backend>.onrender.com/api`
   - `VITE_SOCKET_URL=https://<your-backend>.onrender.com`
5) Deploy

After the frontend deploys, copy its URL and set:
- backend env `FRONTEND_URL=<frontend-url>`

If you see `404 Not Found` for `https://<frontend>/login` (or any other route):
- Render Static Site must have an SPA rewrite rule:
  - Render → your static site → **Redirects/Rewrites** → add **Rewrite**
    - Source: `/*`
    - Destination: `/index.html`
    - Status: `200`

---

### A5) ChromaDB (Knowledge Base / RAG)
You have 2 choices:

#### A5.1 Best (paid): Render Private Service + Disk
1) Render → **New +** → **Private Service**
2) Set:
   - **Name**: `rass-chroma`
   - **Language**: `Docker`
   - **Root Directory**: `deploy/chroma`
3) Add disk to `rass-chroma`:
   - **Mount path**: `/data/chroma`
4) Set env vars on `rass-chroma`:
   - `CHROMA_PATH=/data/chroma`
   - `CHROMA_SERVER_CORS_ALLOW_ORIGINS=["*"]`
5) Set backend `CHROMA_URL=http://rass-chroma:8000`

#### A5.2 Free (works): Your PC + Cloudflare tunnel
1) On your PC:
   - start Chroma: `.\scripts\start-chroma-docker.ps1 -Detach`
   - start tunnel: `.\scripts\start-cloudflared-tunnel.ps1 -Restart`
2) Read URL:
   - `Get-Content .\chroma_data\cloudflared-url.txt`
3) Set backend `CHROMA_URL=https://xxxx.trycloudflare.com`

Important:
- Your PC must stay ON for KB/RAG to work.
- Quick tunnel URL can change after restart → update `CHROMA_URL` on Render.

---

### A6) WhatsApp webhook setup (Meta)
Meta Developer Console → WhatsApp → Configuration → Webhooks:
- **Callback URL**: `https://<your-backend>.onrender.com/api/whatsapp/webhook`
- **Verify Token**: must match `META_WEBHOOK_VERIFY_TOKEN` exactly

Production safety:
- RASS verifies `X-Hub-Signature-256` using `META_APP_SECRET`.

---

### A7) First-time admin seed (optional)
If your database is empty:

**If you have Render Shell (paid):**
1) Render → backend service → **Shell**
2) Run: `npm run seed`

**If you are on Render Free (no Shell):**
Use the startup bootstrap once:
1) Render → backend service → **Environment**
2) Set:
   - `BOOTSTRAP_SEED=true`
   - `BOOTSTRAP_ADMIN_PASSWORD=<choose-a-strong-password>`
   - (optional) `BOOTSTRAP_ADMIN_EMAIL=<your-email>`
3) Redeploy backend
4) Login using:
   - Staff ID: `ADMIN001` (or `BOOTSTRAP_ADMIN_STAFF_ID` if you set it)
   - Password: the password you set in `BOOTSTRAP_ADMIN_PASSWORD`
5) After first successful login, set `BOOTSTRAP_SEED=false` and redeploy (recommended)

---

### A8) Final verification checklist (must-do)
Backend:
- `GET https://<your-backend>.onrender.com/api/health` returns `ok`

Dashboard:
- Login
- Settings → **System Status** shows:
  - Mongo: OK
  - Chroma: OK
  - Gemini: OK (or “Check” if rate-limited)
  - WhatsApp: OK (token valid)

KB/RAG:
- Upload a `.txt` document → status becomes `ready`
- Bot Test: ask a question from that doc

---

## Option B — Self-host (Ubuntu 22.04)
This is for a VPS + your own domain. WhatsApp still requires public HTTPS.

### B1) Install dependencies
```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git nginx python3-pip
sudo npm i -g pm2
```

### B2) Clone and build
```bash
cd /var/www
sudo git clone <your-repo-url> rass
sudo chown -R $USER:$USER /var/www/rass

cd /var/www/rass/backend
npm ci
cp .env.example .env

cd /var/www/rass/frontend
npm ci
npm run build
```

### B3) Start ChromaDB (Docker recommended)
```bash
cd /var/www/rass/deploy/chroma
docker build -t rass-chroma .
docker run -d --name rass-chroma -p 8000:8000 -v /var/www/rass/chroma_data:/data/chroma rass-chroma
```

### B4) Start backend with PM2
```bash
cd /var/www/rass/backend
pm2 start src/server.js --name rass-backend
pm2 save
pm2 startup
```

### B5) Nginx + WebSocket + SSL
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

Enable + reload:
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

---

## Troubleshooting (fast fixes)

### Render backend says “Could not connect… IP not whitelisted”
- Atlas → Network Access → add `0.0.0.0/0` (pilot) and redeploy.

### Render backend says `EACCES mkdir /var/data/uploads`
- You don’t have a paid disk mounted.
- Set backend env: `UPLOADS_DIR=/tmp/rass-uploads` and redeploy.

### Render build fails with `npm ERR! ERESOLVE`
- Set build command to `npm ci --legacy-peer-deps` (backend service).

### Meta webhook verify fails
- Callback URL must be exactly: `/api/whatsapp/webhook`
- Verify token must match exactly (case-sensitive)
- Backend must be public HTTPS and healthy (`/api/health`)

---

## Security checklist (must-do)
- Never commit `.env` files.
- Rotate secrets immediately if exposed:
  - Gemini API key
  - Meta access token + app secret
- Keep `JWT_SECRET` long and random.
