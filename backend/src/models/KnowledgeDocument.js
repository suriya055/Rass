const mongoose = require('mongoose');

const KnowledgeDocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    originalFileName: { type: String },
    fileType: { type: String, enum: ['pdf', 'docx', 'txt', 'manual'] },
    filePath: { type: String },

    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed', 'outdated'],
      default: 'uploading',
    },

    // Chunks stored in ChromaDB with these IDs
    chromaIds: [{ type: String }],
    chunkCount: { type: Number, default: 0 },

    // Content preview (first 500 chars)
    contentPreview: { type: String },

    // Full content for manual entries (enables retry)
    manualContent: { type: String },

    isApproved: { type: Boolean, default: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    errorMessage: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model('KnowledgeDocument', KnowledgeDocumentSchema);
