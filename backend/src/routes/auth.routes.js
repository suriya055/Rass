const express = require('express');
const router = express.Router();
const auth = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/login', auth.login);
router.post('/verify-otp', auth.verifyOtp);
router.get('/me', authenticate, auth.getMe);
router.post('/change-password', authenticate, auth.changePassword);

module.exports = router;
