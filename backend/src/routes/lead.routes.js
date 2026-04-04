const express = require('express');
const router = express.Router();
const lead = require('../controllers/lead.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, ext === '.csv');
  },
});

router.use(authenticate);

router.get('/', lead.list);
router.get('/export/csv', lead.exportCsv);
router.post('/import', upload.single('file'), lead.importLeads);
router.post('/', lead.create);
router.patch('/:id', lead.update);
router.patch('/:id/consent', requireRole('ADMIN'), lead.setConsent);
router.delete('/:id', lead.deleteLead);

module.exports = router;
