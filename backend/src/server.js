require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const connectDB = require('./config/db');
const { setIo } = require('./config/socket');
const { error } = require('./utils/response');
const { getUploadsDir } = require('./utils/uploads');

// Routes
const authRoutes = require('./routes/auth.routes');
const whatsappRoutes = require('./routes/whatsapp.routes');
const kbRoutes = require('./routes/kb.routes');
const chatRoutes = require('./routes/chat.routes');
const leadRoutes = require('./routes/lead.routes');
const userRoutes = require('./routes/user.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const settingsRoutes = require('./routes/settings.routes');
const campaignRoutes = require('./routes/campaign.routes');
const diagnosticsRoutes = require('./routes/diagnostics.routes');
const { recoverStuckCampaigns } = require('./services/campaign.service');
const { migrateGeminiModels } = require('./services/gemini-migrate.service');
const { runBootstrapIfEnabled } = require('./services/bootstrap.service');

const app = express();
const httpServer = http.createServer(app);

// ─── Socket.io ────────────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
setIo(io);

io.on('connection', (socket) => {
  console.log(`🔌 Admin connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`🔌 Admin disconnected: ${socket.id}`);
  });
});

// ─── Middleware ───────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// WhatsApp webhook needs raw body for signature verification
app.use('/api/whatsapp/webhook', express.raw({ type: 'application/json' }), (req, _res, next) => {
  if (Buffer.isBuffer(req.body)) {
    req.rawBody = req.body;
    if (req.body.length === 0) return next();
    try {
      req.body = JSON.parse(req.body.toString('utf8'));
    } catch (_err) {
      return _res.status(400).json({ status: 'error', message: 'Invalid JSON payload.' });
    }
  }
  next();
});

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 200,
  message: { status: 'error', message: 'Too many requests. Please slow down.' },
});
app.use('/api/', limiter);

// Static uploads
const uploadsDir = getUploadsDir();
app.use('/uploads', express.static(uploadsDir));

// ─── Routes ───────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/kb', kbRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/diagnostics', diagnosticsRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'RASS Backend',
    env: process.env.NODE_ENV || 'development',
    commit: process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT || '',
    auth: {
      requireOtp: String(process.env.AUTH_REQUIRE_OTP || 'true').toLowerCase() !== 'false',
    },
    bootstrap: {
      seedEnabled: String(process.env.BOOTSTRAP_SEED || 'false').toLowerCase() === 'true',
    },
  });
});

// 404 handler
app.use((_req, res) => {
  error(res, 'Route not found.', 404);
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  error(res, err.message || 'Internal server error.', err.status || 500);
});

// ─── Start ─────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5009;

connectDB().then(() => {
  runBootstrapIfEnabled().catch((e) => {
    console.error('❌ Bootstrap failed:', e.message || e);
  });
  recoverStuckCampaigns().catch(() => {});

  migrateGeminiModels()
    .then((r) => { if (r?.changed) console.log('✅ Updated Gemini model settings:', r.updates); })
    .catch(() => {});

  httpServer.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use.`);
      console.error(`   - Stop the process using port ${PORT}, or set PORT in backend/.env to a free port (e.g. 5001).`);
      process.exit(1);
    }
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, () => {
    console.log(`\n🚀 RASS Backend running on port ${PORT}`);
    console.log(`📡 WhatsApp Webhook: POST /api/whatsapp/webhook`);
    console.log(`🔑 Admin Login:      POST /api/auth/login`);
    console.log(`❤️  Health Check:    GET  /api/health\n`);
  });
});
