const express = require('express');
const router = express.Router();
const settings = require('../controllers/settings.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');

router.use(authenticate);

router.get('/',   settings.get);
router.put('/',   requireRole('ADMIN'), settings.update);

// Test connection endpoints
router.post('/test/smtp',      requireRole('ADMIN'), settings.testSmtp);
router.post('/test/whatsapp',  requireRole('ADMIN'), settings.testWhatsapp);
router.post('/test/gemini',    requireRole('ADMIN'), settings.testGemini);
router.post('/test/chromadb',  requireRole('ADMIN'), settings.testChromadb);
router.post('/disconnect-bot', requireRole('ADMIN'), settings.disconnectBot);

module.exports = router;
