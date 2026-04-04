const express = require('express');
const router = express.Router();
const campaign = require('../controllers/campaign.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.use(authenticate);
router.use(authorize('ADMIN')); // Only admins can reach campaigns

router.get('/', campaign.list);
router.get('/audience/count', campaign.audienceCount);
router.post('/test-send', campaign.testSend);
router.get('/:id', campaign.getById);
router.post('/', campaign.create);

module.exports = router;
