const express = require('express');
const router = express.Router();
const diagnostics = require('../controllers/diagnostics.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');

router.use(authenticate);
router.get('/', requireRole('ADMIN'), diagnostics.get);

module.exports = router;

