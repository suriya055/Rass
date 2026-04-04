const express = require('express');
const multer = require('multer');
const path = require('path');
const router = express.Router();
const kb = require('../controllers/knowledgeBase.controller');
const { authenticate } = require('../middleware/auth.middleware');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(__dirname, '../../uploads');
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE_MB || '10') * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.docx', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});

router.use(authenticate);

router.get('/', kb.list);
router.post('/upload', upload.single('file'), kb.upload);
router.post('/manual', kb.addManual);
router.post('/:id/retry', kb.retry);
router.patch('/:id/flag', kb.flagOutdated);
router.delete('/:id', kb.deleteDoc);

module.exports = router;
