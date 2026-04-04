const express = require('express');
const router = express.Router();
const wa = require('../controllers/whatsapp.controller');
const { verifyMetaWebhookSignature } = require('../middleware/metaWebhook.middleware');

// Meta webhook
router.get('/webhook', wa.verifyWebhook);
router.post('/webhook', verifyMetaWebhookSignature, wa.handleWebhook);

module.exports = router;
