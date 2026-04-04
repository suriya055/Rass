const path = require('path');
const fs = require('fs');
const KnowledgeDocument = require('../models/KnowledgeDocument');
const { embedDocument, deleteDocumentChunks } = require('../services/embed.service');
const { success, error, paginated } = require('../utils/response');

/**
 * Upload and process a document
 * POST /api/kb/upload
 */
exports.upload = async (req, res) => {
  try {
    if (!req.file) return error(res, 'No file uploaded.', 400);

    const ext = path.extname(req.file.originalname).slice(1).toLowerCase();
    if (!['pdf', 'docx', 'txt'].includes(ext)) {
      return error(res, 'Only PDF, DOCX, and TXT files are supported.', 400);
    }

    // Create document record
    const doc = await KnowledgeDocument.create({
      title: req.body.title || path.basename(req.file.originalname, path.extname(req.file.originalname)),
      originalFileName: req.file.originalname,
      fileType: ext,
      filePath: req.file.path,
      status: 'processing',
      uploadedBy: req.staff._id,
    });

    // Respond immediately, then process async
    success(res, { document: doc }, 'File uploaded. Processing started.', 202);

    // Process in background
    setImmediate(async () => {
      try {
        const { ids, preview } = await embedDocument(doc._id.toString(), req.file.path, ext, doc.title);
        doc.chromaIds = ids;
        doc.chunkCount = ids.length;
        doc.contentPreview = preview;
        doc.status = 'ready';
        await doc.save();
        console.log(`✅ KB document processed: ${doc.title} (${ids.length} chunks)`);
      } catch (err) {
        console.error('❌ KB processing failed:', err.message);
        doc.status = 'failed';
        doc.errorMessage = err.message;
        await doc.save();
      }
    });
  } catch (err) {
    console.error('KB upload error:', err);
    return error(res, 'Upload failed.', 500);
  }
};

/**
 * Add manual text content to knowledge base
 * POST /api/kb/manual
 */
exports.addManual = async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) return error(res, 'Title and content are required.', 400);

    const doc = await KnowledgeDocument.create({
      title,
      fileType: 'manual',
      status: 'processing',
      uploadedBy: req.staff._id,
      manualContent: content,
    });

    success(res, { document: doc }, 'Manual content saved. Processing...', 202);

    setImmediate(async () => {
      try {
        const { chunkText } = require('../services/embed.service');
        const { generateEmbedding } = require('../config/gemini');
        const { ChromaClient } = require('chromadb');
        const { getConfig } = require('../services/config.service');

        const cfg = await getConfig();
        const chromaUrl = String(cfg.chromaUrl || '').trim();
        if (!chromaUrl) throw new Error('ChromaDB URL not configured. Set Settings → Chroma URL (or CHROMA_URL).');

        const chunks = chunkText(content);
        const client = new ChromaClient({ path: chromaUrl });
        try {
          await client.heartbeat();
        } catch (err) {
          const msg = err?.message || String(err);
          throw new Error(
            `Failed to connect to ChromaDB at ${chromaUrl}. Start ChromaDB (local default: http://localhost:8000) and ensure CHROMA_URL is reachable. Original error: ${msg}`
          );
        }

        const collection = await client.getOrCreateCollection({ name: cfg.chromaCollection });
        const ids = chunks.map((_, i) => `${doc._id}_chunk_${i}`);
        const embeddings = await Promise.all(chunks.map((chunk) => generateEmbedding(chunk)));

        await collection.upsert({
          ids,
          embeddings,
          documents: chunks,
          metadatas: chunks.map((_, i) => ({ docId: doc._id.toString(), title, chunkIndex: i, source: 'manual' })),
        });

        doc.chromaIds = ids;
        doc.chunkCount = ids.length;
        doc.contentPreview = content.slice(0, 500);
        doc.status = 'ready';
        await doc.save();
      } catch (err) {
        doc.status = 'failed';
        doc.errorMessage = err?.message || String(err);
        await doc.save();
      }
    });
  } catch (err) {
    return error(res, 'Failed to add manual content.', 500);
  }
};

/**
 * Retry processing a failed/outdated document
 * POST /api/kb/:id/retry
 */
exports.retry = async (req, res) => {
  try {
    const doc = await KnowledgeDocument.findById(req.params.id);
    if (!doc) return error(res, 'Document not found.', 404);

    if (!['failed', 'outdated'].includes(doc.status)) {
      return error(res, 'Only failed or outdated documents can be retried.', 400);
    }

    doc.status = 'processing';
    doc.errorMessage = '';
    await doc.save();

    success(res, { document: doc }, 'Retry started.', 202);

    setImmediate(async () => {
      try {
        if (doc.fileType === 'manual') {
          if (!doc.manualContent) throw new Error('Manual content not stored. Please re-add the manual entry.');
          const { generateEmbedding } = require('../config/gemini');
          const { ChromaClient } = require('chromadb');
          const { getConfig } = require('../services/config.service');
          const cfg = await getConfig();
          const chunks = require('../services/embed.service').chunkText(doc.manualContent);
          const client = new ChromaClient({ path: cfg.chromaUrl });
          const collection = await client.getOrCreateCollection({ name: cfg.chromaCollection });
          const ids = chunks.map((_, i) => `${doc._id}_chunk_${i}`);
          const embeddings = await Promise.all(chunks.map((c) => generateEmbedding(c)));
          await collection.upsert({
            ids,
            embeddings,
            documents: chunks,
            metadatas: chunks.map((_, i) => ({ docId: doc._id.toString(), title: doc.title, chunkIndex: i, source: 'manual' })),
          });
          doc.chromaIds = ids;
          doc.chunkCount = ids.length;
          doc.contentPreview = doc.manualContent.slice(0, 500);
          doc.status = 'ready';
          await doc.save();
          return;
        }

        const { embedDocument } = require('../services/embed.service');
        const { ids, preview } = await embedDocument(doc._id.toString(), doc.filePath, doc.fileType, doc.title);
        doc.chromaIds = ids;
        doc.chunkCount = ids.length;
        doc.contentPreview = preview;
        doc.status = 'ready';
        await doc.save();
      } catch (err) {
        doc.status = 'failed';
        doc.errorMessage = err.message;
        await doc.save();
      }
    });
  } catch (err) {
    return error(res, 'Failed to retry document.', 500);
  }
};

/**
 * List all documents
 * GET /api/kb
 */
exports.list = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const total = await KnowledgeDocument.countDocuments(filter);
    const docs = await KnowledgeDocument.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate('uploadedBy', 'name staffId');

    return paginated(res, docs, total, page, limit);
  } catch (err) {
    return error(res, 'Failed to fetch documents.', 500);
  }
};

/**
 * Flag document as outdated
 * PATCH /api/kb/:id/flag
 */
exports.flagOutdated = async (req, res) => {
  try {
    const doc = await KnowledgeDocument.findByIdAndUpdate(
      req.params.id,
      { status: 'outdated' },
      { new: true }
    );
    if (!doc) return error(res, 'Document not found.', 404);
    return success(res, { document: doc }, 'Document flagged as outdated.');
  } catch (err) {
    return error(res, 'Failed to flag document.', 500);
  }
};

/**
 * Delete document
 * DELETE /api/kb/:id
 */
exports.deleteDoc = async (req, res) => {
  try {
    const doc = await KnowledgeDocument.findById(req.params.id);
    if (!doc) return error(res, 'Document not found.', 404);

    // Remove from ChromaDB
    if (doc.chromaIds?.length) {
      await deleteDocumentChunks(doc.chromaIds);
    }

    // Remove physical file
    if (doc.filePath && fs.existsSync(doc.filePath)) {
      fs.unlinkSync(doc.filePath);
    }

    await doc.deleteOne();
    return success(res, {}, 'Document deleted successfully.');
  } catch (err) {
    console.error('KB delete error:', err);
    return error(res, 'Failed to delete document.', 500);
  }
};
