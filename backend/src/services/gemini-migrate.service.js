const Settings = require('../models/Settings');

const NEW_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL || 'gemini-2.5-flash';
const NEW_EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';

const normalize = (v) => String(v || '').trim().replace(/^models\//, '');

const shouldUpdateChatModel = (current) => {
  const v = normalize(current);
  if (!v) return true;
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
  const v = normalize(current);
  if (!v) return true;
  return (
    v === 'embedding-001' ||
    v === 'embedding-2-preview' ||
    v === 'text-embedding-004' ||
    v === 'text-embedding-005' ||
    v === 'text-multilingual-embedding-002'
  );
};

const migrateGeminiModels = async () => {
  const settings = await Settings.findOne();
  if (!settings) return { changed: false };

  const updates = {};
  if (shouldUpdateChatModel(settings.geminiChatModel)) updates.geminiChatModel = NEW_CHAT_MODEL;
  if (shouldUpdateEmbedModel(settings.geminiEmbedModel)) updates.geminiEmbedModel = NEW_EMBED_MODEL;

  if (Object.keys(updates).length === 0) return { changed: false };

  await Settings.updateOne({ _id: settings._id }, { $set: updates });
  return { changed: true, updates };
};

module.exports = { migrateGeminiModels };