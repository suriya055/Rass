require('dotenv').config();
const axios = require('axios');
const { spawn } = require('child_process');

const connectDB = require('../config/db');
const Staff = require('../models/Staff');
const Settings = require('../models/Settings');
const mongoose = require('mongoose');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const http = axios.create({ timeout: 8000, validateStatus: () => true });

const ensureSeed = async () => {
  const existingSettings = await Settings.findOne();
  if (!existingSettings) await Settings.create({});

  const existingAdmin = await Staff.findOne({ staffId: 'ADMIN001' });
  if (!existingAdmin) {
    const admin = new Staff({
      staffId: 'ADMIN001',
      name: 'System Administrator',
      email: process.env.SMTP_USER || 'admin@college.edu',
      passwordHash: 'Admin@1234',
      role: 'ADMIN',
    });
    await admin.save();
  }
};

const waitForHealth = async (baseUrl, attempts = 30) => {
  for (let i = 0; i < attempts; i += 1) {
    const res = await http.get(`${baseUrl}/api/health`).catch(() => null);
    if (res?.status === 200 && res.data?.status === 'ok') return true;
    await sleep(400);
  }
  return false;
};

const requireOk = (name, res, expectStatus) => {
  const ok =
    !!res &&
    (Array.isArray(expectStatus) ? expectStatus.includes(res.status) : res.status === expectStatus);
  return { name, ok, status: res?.status, message: res?.data?.message };
};

const run = async () => {
  const results = [];
  const port = Number(process.env.SMOKE_PORT || 5099);
  const baseUrl = `http://localhost:${port}`;

  if (!process.env.MONGODB_URI) {
    console.error('❌ MONGODB_URI is missing. Set it in backend/.env first.');
    process.exit(1);
  }

  await connectDB();
  await ensureSeed();

  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: __dirname + '/../..',
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: 'test',
      FORCE_CONSOLE_OTP: 'true',
      FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});

  const healthy = await waitForHealth(baseUrl);
  if (!healthy) {
    console.error(`❌ Backend did not become healthy on ${baseUrl}`);
    child.kill();
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
  results.push({ name: 'GET /api/health', ok: true, status: 200 });

  // Auth: login -> read OTP from DB -> verify
  const loginRes = await http.post(`${baseUrl}/api/auth/login`, { staffId: 'ADMIN001', password: 'Admin@1234' });
  results.push(requireOk('POST /api/auth/login', loginRes, 200));

  const staff = await Staff.findOne({ staffId: 'ADMIN001' }).lean();
  const otp = staff?.otp;
  if (!otp) {
    results.push({ name: 'OTP created', ok: false, message: 'OTP not found in DB after login.' });
  } else {
    results.push({ name: 'OTP created', ok: true });
  }

  const verifyRes = otp
    ? await http.post(`${baseUrl}/api/auth/verify-otp`, { staffId: 'ADMIN001', otp })
    : null;
  results.push(requireOk('POST /api/auth/verify-otp', verifyRes, 200));
  const token = verifyRes?.data?.data?.token;

  const authed = token
    ? axios.create({
        timeout: 10000,
        validateStatus: () => true,
        headers: { Authorization: `Bearer ${token}` },
      })
    : null;

  const authedGet = async (path, name) => {
    if (!authed) return results.push({ name, ok: false, message: 'No JWT token obtained.' });
    const res = await authed.get(`${baseUrl}${path}`);
    results.push(requireOk(name, res, 200));
    return res;
  };

  const diagRes = await authedGet('/api/diagnostics', 'GET /api/diagnostics');
  const diag = diagRes?.data?.data;
  if (diag) {
    results.push({
      name: 'Diagnostics: Mongo connected',
      ok: Number(diag.mongo?.readyState) === 1,
      message: `readyState=${diag.mongo?.readyState}`,
    });
    results.push({
      name: 'Diagnostics: Uploads writable',
      ok: !!diag.uploads?.writable,
      message: diag.uploads?.dir,
    });
    results.push({
      name: 'Diagnostics: Gemini configured',
      ok: !!diag.gemini?.configured,
      message: `chat=${diag.gemini?.chatModel}, embed=${diag.gemini?.embedModel}`,
    });
    results.push({
      name: 'Diagnostics: Chroma reachable',
      ok: !!diag.chroma?.ok,
      message: diag.chroma?.error || diag.chroma?.url,
    });

    const requireWhatsApp = (process.env.SMOKE_REQUIRE_WHATSAPP || '').toLowerCase() === 'true';
    results.push({
      name: 'Diagnostics: WhatsApp configured',
      ok: requireWhatsApp ? !!diag.whatsapp?.configured : true,
      message: diag.whatsapp?.configured ? 'configured' : 'not configured',
    });
  }
  await authedGet('/api/settings', 'GET /api/settings');
  await authedGet('/api/kb', 'GET /api/kb');
  await authedGet('/api/leads', 'GET /api/leads');
  await authedGet('/api/users/whatsapp', 'GET /api/users/whatsapp');
  await authedGet('/api/chats', 'GET /api/chats');
  await authedGet('/api/campaigns', 'GET /api/campaigns');

  // WhatsApp verification endpoint should return 403 for bad token (no auth required)
  const waVerifyBad = await http.get(
    `${baseUrl}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=bad&hub.challenge=123`
  );
  results.push(requireOk('GET /api/whatsapp/webhook (bad token)', waVerifyBad, 403));

  // Cleanup
  child.kill();
  await mongoose.disconnect().catch(() => {});

  const failed = results.filter((r) => !r.ok);
  console.log('\n=== RASS Smoke Check ===');
  for (const r of results) {
    const s = r.ok ? '✅' : '❌';
    const extra = r.status ? ` (${r.status})` : '';
    const msg = r.message ? ` — ${r.message}` : '';
    console.log(`${s} ${r.name}${extra}${msg}`);
  }

  if (failed.length) {
    console.log(`\n❌ Smoke check failed: ${failed.length} item(s)`);
    process.exit(2);
  }
  console.log('\n✅ Smoke check passed');
  process.exit(0);
};

run().catch((err) => {
  console.error('❌ Smoke check crashed:', err?.message || err);
  process.exit(1);
});
