const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const { getConfig } = require('../services/config.service');

const MODELS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODEL_CACHE_TTL_MS = 15 * 60 * 1000; // 15 min

const _modelCache = new Map();

const normalizeModelId = (name) => String(name || '').trim().replace(/^models\//, '');

const listModels = async (apiKey) => {
  const url = `${MODELS_ENDPOINT}?key=${encodeURIComponent(apiKey)}`;
  const { data } = await axios.get(url, { timeout: 8000 });
  const models = Array.isArray(data?.models) ? data.models : [];
  return models
    .map((m) => ({
      id: normalizeModelId(m.name),
      rawName: m.name,
      supportedMethods: Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [],
    }))
    .filter((m) => m.id);
};

const pickBestModel = (models, requiredMethod) => {
  const supports = models.filter((m) => m.supportedMethods.includes(requiredMethod));
  if (!supports.length) return null;

  const score = (m) => {
    const id = m.id.toLowerCase();
    let s = 0;
    if (requiredMethod === 'generateContent') {
      if (id.includes('flash')) s += 50;
      if (id.includes('pro')) s += 20;
      if (id.includes('exp') || id.includes('experimental')) s -= 5;
      if (id.includes('embedding')) s -= 100;
    } else if (requiredMethod === 'embedContent') {
      if (id.includes('embedding')) s += 80;
      if (id.includes('preview')) s += 5;
      if (id.includes('flash') || id.includes('pro')) s -= 50;
    }
    // Prefer newer generations when present
    if (id.includes('2.5')) s += 10;
    if (id.includes('2.0')) s += 6;
    if (id.includes('1.5')) s += 3;
    return s;
  };

  return supports.sort((a, b) => score(b) - score(a))[0]?.id || null;
};

const resolveModelId = async ({ apiKey, desiredId, requiredMethod, fallbackId }) => {
  const cacheKey = `${apiKey.slice(0, 8)}:${requiredMethod}:${normalizeModelId(desiredId) || ''}`;
  const cached = _modelCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.at < MODEL_CACHE_TTL_MS) return cached.value;

  let resolved = normalizeModelId(desiredId);
  try {
    const models = await listModels(apiKey);
    const required = String(requiredMethod || '').trim();

    const findExact = (id) =>
      models.find((m) => m.id === id && m.supportedMethods.includes(required))?.id || null;

    if (resolved) {
      // Exact
      const exact = findExact(resolved);
      if (exact) {
        _modelCache.set(cacheKey, { value: exact, at: now });
        return exact;
      }

      // Try common aliases
      const aliasCandidates = [
        `${resolved}-latest`,
        resolved.replace(/-latest$/, ''),
        resolved.replace(/^gemini-/, 'gemini-'),
      ].map(normalizeModelId);

      for (const cand of aliasCandidates) {
        const hit = findExact(cand);
        if (hit) {
          _modelCache.set(cacheKey, { value: hit, at: now });
          return hit;
        }
      }
    }

    const best = pickBestModel(models, required);
    resolved = best || normalizeModelId(fallbackId);
  } catch (_err) {
    // No network / key invalid / endpoint failure — fall back
    resolved = normalizeModelId(desiredId) || normalizeModelId(fallbackId);
  }

  _modelCache.set(cacheKey, { value: resolved, at: now });
  return resolved;
};

const normalizeEmbedModelName = (name) => {
  const v = String(name || '').trim().replace(/^models\//, '');
  if (!v) return 'gemini-embedding-001';

  // Common legacy / UI values → current Gemini API embedding model strings
  if (v === 'embedding-001') return 'gemini-embedding-001';
  if (v === 'embedding-2-preview') return 'gemini-embedding-2-preview';

  // Older Generative Language embeddings (no longer reliable for embedContent in v1beta)
  if (v === 'text-embedding-004' || v === 'text-embedding-005' || v === 'text-multilingual-embedding-002') {
    return 'gemini-embedding-001';
  }

  return v;
};

/**
 * Get a Gemini chat model instance using current DB/env config.
 * Called per-request so admin panel key/model changes apply immediately.
 */
const getChatModel = async (overrideModel) => {
  const cfg = await getConfig();
  if (!cfg.geminiApiKey) throw new Error('Gemini API key not configured. Set it in Settings → AI Engine.');
  const genAI = new GoogleGenerativeAI(cfg.geminiApiKey);
  const modelName = await resolveModelId({
    apiKey: cfg.geminiApiKey,
    desiredId: overrideModel || cfg.geminiChatModel,
    requiredMethod: 'generateContent',
    fallbackId: 'gemini-2.5-flash',
  });
  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig: { temperature: cfg.geminiTemperature, maxOutputTokens: cfg.maxResponseLength * 4 },
  });
};

/**
 * Get a Gemini embedding model instance.
 */
const getEmbedModel = async (overrideModel) => {
  const cfg = await getConfig();
  if (!cfg.geminiApiKey) throw new Error('Gemini API key not configured.');
  const genAI = new GoogleGenerativeAI(cfg.geminiApiKey);
  const desired = normalizeEmbedModelName(overrideModel || cfg.geminiEmbedModel);
  const modelName = await resolveModelId({
    apiKey: cfg.geminiApiKey,
    desiredId: desired,
    requiredMethod: 'embedContent',
    fallbackId: 'gemini-embedding-001',
  });
  return genAI.getGenerativeModel({ model: modelName });
};

/**
 * Generate a vector embedding for a piece of text.
 */
const generateEmbedding = async (text) => {
  const tryOnce = async (override) => {
    const model = await getEmbedModel(override);
    const result = await model.embedContent(text);
    return result.embedding.values;
  };

  try {
    return await tryOnce();
  } catch (err) {
    const msg = err?.message || String(err);
    const lower = msg.toLowerCase();
    const looksLikeModelIssue =
      msg.includes('[404') ||
      lower.includes('not found for api version') ||
      lower.includes('not supported for embedcontent') ||
      (lower.includes('models/') && lower.includes('not found'));

    if (looksLikeModelIssue) {
      try {
        return await tryOnce('gemini-embedding-001');
      } catch (err2) {
        const msg2 = err2?.message || String(err2);
        throw new Error(
          `Embedding model not available. Set Settings → AI Engine → Embedding Model to a supported model (recommended: "gemini-embedding-001"). Original error: ${msg2}`
        );
      }
    }

    throw err;
  }
};

module.exports = { getChatModel, getEmbedModel, generateEmbedding };
