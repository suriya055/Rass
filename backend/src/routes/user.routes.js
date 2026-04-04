const express = require('express');
const router = express.Router();
const user = require('../controllers/user.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');

router.use(authenticate);

// WhatsApp users
router.get('/whatsapp', user.listUsers);
router.get('/whatsapp/:phone', user.lookupUser);
router.post('/whatsapp/:phone/block', requireRole('ADMIN'), user.blockUser);
router.post('/whatsapp/:phone/unblock', requireRole('ADMIN'), user.unblockUser);
router.post('/whatsapp/:phone/reset', requireRole('ADMIN'), user.resetSession);
router.post('/whatsapp/:phone/consent', requireRole('ADMIN'), user.setConsent);

// Staff management (ADMIN only)
router.get('/staff', requireRole('ADMIN'), user.listStaff);
router.post('/staff', requireRole('ADMIN'), user.createStaff);
router.patch('/staff/:id', requireRole('ADMIN'), user.updateStaff);

module.exports = router;
