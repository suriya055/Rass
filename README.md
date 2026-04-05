# RASS — Real College Administration Support System

A production-grade **Digital Front Desk** powered by WhatsApp + AI.

## Architecture

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express + Socket.io |
| Database | MongoDB |
| Vector Store | ChromaDB (local) |
| AI / LLM | Google Gemini (gemini-2.5-flash + gemini-embedding-001) |
| WhatsApp | Meta Cloud API |
| Frontend | React + Vite |
| Auth | JWT + Email OTP |

---

## Quick Start

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Python 3.8+ (for ChromaDB)
- Google Gemini API key
- Meta WhatsApp Business API credentials

### Step 1: Install ChromaDB
```bash
pip install chromadb
chroma run --path ./chroma_data --port 8000
```

### Step 2: Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Fill in your .env values
npm run seed        # Creates admin user + default settings
npm run dev         # Starts backend on port 5009
```

### Step 3: Frontend Setup
```bash
cd frontend
npm install
npm run dev         # Starts on port 5173
```

### Step 4: First Login
- Open http://localhost:5173
- Staff ID: `ADMIN001`
- Password: `Admin@1234`
- OTP will be sent to the email configured in SMTP settings

---

## User Manual

See `USER_MANUAL.md` for day-to-day dashboard usage (KB, Bot Test, Chat Monitor, Leads, Users, Campaigns, Settings, Diagnostics).

## Hosting Guide

See `HOSTING_GUIDE.md` for production hosting (Render Blueprint recommended) and WhatsApp webhook setup.

## Complete Guide

See `COMPLETE_GUIDE.md` for the full end-to-end walkthrough (hosting → setup → daily operations).

## Environment Variables (backend/.env)

| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random secret for JWT |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `CHROMA_URL` | ChromaDB server URL (default: http://localhost:8000) |
| `META_PHONE_NUMBER_ID` | From Meta Developer Console |
| `META_ACCESS_TOKEN` | Permanent token from Meta |
| `META_WEBHOOK_VERIFY_TOKEN` | Your custom webhook verification string |
| `SMTP_HOST/USER/PASS` | Email config for OTP delivery |
| `COLLEGE_NAME` | Your college name |
| `BOT_NAME` | Bot display name |

---

## WhatsApp Webhook Setup

1. Deploy backend to a public server (e.g., Railway, Render, or use ngrok for testing)
2. In Meta Developer Console → Webhooks → Configure:
   - **URL**: `https://yourdomain.com/api/whatsapp/webhook`
   - **Verify Token**: Same as `META_WEBHOOK_VERIFY_TOKEN`
   - **Subscribe to**: `messages`

---

## Deploying for a New College

This is a single-tenant system. To deploy for a new college:

1. Clone the repository
2. Create a new `.env` with the new college's credentials
3. Run `npm run seed` to create the admin account
4. Configure the college name, bot name, etc. via the Settings page
5. Upload the college's knowledge base documents (PDFs, DOCX, TXT)
6. Point the new WhatsApp number's webhook to this deployment

---

## Render Pilot Deployment (Backend + Frontend + Chroma)

This repo includes a Render Blueprint file: `render.yaml`.

1. Create a new Render Blueprint from this repo.
2. Set `MONGODB_URI` to your **MongoDB Atlas** connection string.
3. Keep **ChromaDB private** (`rass-chroma` service) and set backend `CHROMA_URL` to the Chroma private URL.
4. Set frontend build env vars:
   - `VITE_API_BASE_URL` = `https://<backend-domain>/api`
   - `VITE_SOCKET_URL`  = `https://<backend-domain>`
5. Persist data with Render disks:
   - Backend uploads: `UPLOADS_DIR=/var/data/uploads`
   - Chroma data: `/data/chroma` inside the Chroma service

---

## Key Features

### User Mode (WhatsApp)
- Intent detection (admission, fees, courses, general, support)
- Gemini AI answers from ChromaDB knowledge base (RAG)
- Automatic lead collection via conversation state machine
- Human handoff on request or complexity
- Multi-language support (matches user language)

### Admin Mode (Dashboard)
- 🔐 Two-step login (Staff ID + OTP)
- 💬 Live chat monitoring with WhatsApp-style UI
- 👤 Human takeover & admin reply
- 🚩 Chat flagging
- 📚 Knowledge base management (upload PDF/DOCX/TXT)
- 🎯 Lead management + CSV export
- 👥 WhatsApp user block/unblock
- 👔 Staff management (Admin only)
- 📊 Analytics with charts
- ⚙️ College settings & bot configuration

---

## Project Structure

```
RASS/
├── backend/
│   ├── src/
│   │   ├── config/       # DB, Gemini, Socket.io
│   │   ├── controllers/  # Route handlers
│   │   ├── middleware/   # Auth, role guards
│   │   ├── models/       # MongoDB schemas
│   │   ├── routes/       # Express routers
│   │   ├── services/     # AI, WhatsApp, OTP, Embed
│   │   ├── utils/        # Response helpers, intent detector
│   │   └── server.js
│   └── .env.example
└── frontend/
    └── src/
        ├── pages/        # All 8 admin pages
        ├── components/   # Layout, chat, UI components
        ├── store/        # Zustand auth store
        └── api/          # Axios client
```
