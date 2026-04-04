require('dotenv').config();
const connectDB = require('../config/db');
const Settings = require('../models/Settings');

const NEW_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
const NEW_EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';

const shouldUpdateChatModel = (current) => {
  if (!current) return true;
  const v = String(current).trim();
  return (
    v === 'gemini-1.5-flash' ||
    v === 'gemini-1.5-pro' ||
    v === 'gemini-2.0-flash' ||
    v === 'gemini-2.0-flash-lite' ||
    v === 'gemini-3-flash' ||
    v === 'gemini-3-pro' ||
    v === 'gemini-pro' ||
    v === 'gemini-pro-vision'
  );
};

const shouldUpdateEmbedModel = (current) => {
  if (!current) return true;
  const v = String(current).trim();
  return (
    v === 'embedding-001' ||
    v === 'embedding-2-preview' ||
    v === 'text-embedding-004' ||
    v === 'text-embedding-005' ||
    v === 'text-multilingual-embedding-002'
  );
};

const run = async () => {
  await connectDB();

  const settings = await Settings.findOne();
  if (!settings) {
    console.log('No Settings document found. Nothing to migrate.');
    process.exit(0);
  }

  const updates = {};
  if (shouldUpdateChatModel(settings.geminiChatModel)) updates.geminiChatModel = NEW_CHAT_MODEL;
  if (shouldUpdateEmbedModel(settings.geminiEmbedModel)) updates.geminiEmbedModel = NEW_EMBED_MODEL;

  if (Object.keys(updates).length === 0) {
    console.log('Gemini models already look up to date. No changes made.');
    process.exit(0);
  }

  await Settings.updateOne({ _id: settings._id }, { $set: updates });
  console.log('Updated Gemini models:', updates);
  process.exit(0);
};

run().catch((err) => {
  console.error('Migration failed:', err.message || err);
  process.exit(1);
});
