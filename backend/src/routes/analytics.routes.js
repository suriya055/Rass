const express = require('express');
const router = express.Router();
const analytics = require('../controllers/analytics.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.use(authenticate);
router.get('/dashboard', analytics.getDashboardStats);

module.exports = router;
