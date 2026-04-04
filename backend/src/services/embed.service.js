const fs = require('fs');
const { ChromaClient } = require('chromadb');
const { generateEmbedding } = require('../config/gemini');
const { getConfig } = require('./config.service');

/**
 * Get ChromaDB collection using current config (DB or .env).
 * Adds a heartbeat check so failures are actionable.
 */
const getCollection = async () => {
  const cfg = await getConfig();
  const chromaUrl = String(cfg.chromaUrl || '').trim();
  if (!chromaUrl) throw new Error('ChromaDB URL not configured. Set Settings → Chroma URL (or CHROMA_URL).');

  const client = new ChromaClient({ path: chromaUrl });
  try {
    await client.heartbeat();
  } catch (err) {
    const msg = err?.message || String(err);
    throw new Error(
      `Failed to connect to ChromaDB at ${chromaUrl}. Start ChromaDB (local default: http://localhost:8000) and ensure CHROMA_URL is reachable. Original error: ${msg}`
    );
  }

  return client.getOrCreateCollection({ name: cfg.chromaCollection });
};

/**
 * Split text into ~500-char chunks with 50-char overlap
 */
const chunkText = (text, chunkSize = 500, overlap = 50) => {
  const chunks = [];
  let start = 0;
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  while (start < clean.length) {
    const end = Math.min(start + chunkSize, clean.length);
    chunks.push(clean.slice(start, end).trim());
    start += chunkSize - overlap;
  }
  return chunks.filter((c) => c.length > 50);
};

/**
 * Extract text from a file
 */
const extractText = async (filePath, fileType) => {
  if (fileType === 'txt') return fs.readFileSync(filePath, 'utf-8');
  if (fileType === 'pdf') {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(fs.readFileSync(filePath));
    return data.text;
  }
  if (fileType === 'docx') {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }
  throw new Error(`Unsupported file type: ${fileType}`);
};

/**
 * Process and embed a document into ChromaDB
 */
const embedDocument = async (docId, filePath, fileType, title) => {
  const text = await extractText(filePath, fileType);
  const chunks = chunkText(text);
  if (chunks.length === 0) throw new Error('No content extracted from document');

  const collection = await getCollection();
  const ids = chunks.map((_, i) => `${docId}_chunk_${i}`);
  const embeddings = await Promise.all(chunks.map((c) => generateEmbedding(c)));
  const metadatas = chunks.map((_, i) => ({ docId, title, chunkIndex: i, source: fileType }));

  await collection.upsert({ ids, embeddings, documents: chunks, metadatas });
  return { ids, preview: text.slice(0, 500) };
};

/**
 * Query ChromaDB with a user question, returns top-K relevant chunks joined
 */
const queryKnowledgeBase = async (query, nResults = 5) => {
  try {
    const collection = await getCollection();
    const queryEmbedding = await generateEmbedding(query);
    const results = await collection.query({ queryEmbeddings: [queryEmbedding], nResults });
    if (!results.documents?.[0]?.length) return null;
    return results.documents[0].join('\n\n---\n\n');
  } catch (err) {
    console.error('ChromaDB query error:', err?.message || err);
    return null;
  }
};

/**
 * Delete specific chunk IDs from ChromaDB
 */
const deleteDocumentChunks = async (chunkIds) => {
  if (!chunkIds?.length) return;
  const collection = await getCollection();
  await collection.delete({ ids: chunkIds });
};

module.exports = { embedDocument, queryKnowledgeBase, deleteDocumentChunks, chunkText, extractText };