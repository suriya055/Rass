const express = require('express');
const router = express.Router();
const chat = require('../controllers/chat.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);

router.get('/', chat.list);
router.get('/:phone', chat.getChat);
router.post('/:phone/reply', chat.adminReply);
router.post('/:phone/takeover', chat.takeover);
router.post('/:phone/release', chat.release);
router.post('/:phone/flag', chat.flag);
router.post('/:phone/unflag', chat.unflag);

router.post('/test-bot', chat.testBot);

module.exports = router;
