const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const axios = require('axios');
const { success, error } = require('../utils/response');
const { getConfig } = require('../services/config.service');

const GEMINI_MODELS_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

const mask = (val, keepStart = 6, keepEnd = 4) => {
  if (!val) return '';
  const s = String(val);
  if (s.length <= keepStart + keepEnd) return '••••';
  return `${s.slice(0, keepStart)}••••••••${s.slice(-keepEnd)}`;
};

const normalizeModelId = (name) => String(name || '').trim().replace(/^models\//, '');

exports.get = async (_req, res) => {
  try {
    const cfg = await getConfig();

    const uploadsDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.join(__dirname, '../../uploads');
    let uploadsWritable = false;
    try {
      fs.mkdirSync(uploadsDir, { recursive: true });
      const testFile = path.join(uploadsDir, '.write_test');
      fs.writeFileSync(testFile, 'ok');
      fs.unlinkSync(testFile);
      uploadsWritable = true;
    } catch {
      uploadsWritable = false;
    }

    // Chroma heartbeat
    let chromaOk = false;
    let chromaError = '';
    try {
      const { status } = await axios.get(`${cfg.chromaUrl}/api/v2/heartbeat`, { timeout: 3000 });
      chromaOk = status >= 200 && status < 300;
    } catch (e) {
      chromaOk = false;
      chromaError = e.message;
    }

    // WhatsApp token validation (optional but very helpful in pilot)
    const waConfigured = !!(cfg.metaPhoneNumberId && cfg.metaAccessToken);
    let whatsappOk = false;
    let whatsappError = '';
    if (waConfigured) {
      try {
        const url = `https://graph.facebook.com/${cfg.metaApiVersion}/${cfg.metaPhoneNumberId}`;
        const { status } = await axios.get(url, {
          timeout: 4000,
          headers: { Authorization: `Bearer ${cfg.metaAccessToken}` },
        });
        whatsappOk = status >= 200 && status < 300;
      } catch (e) {
        whatsappOk = false;
        whatsappError = e.response?.data?.error?.message || e.message;
      }
    }

    // Gemini key + model availability (best-effort)
    const geminiConfigured = !!cfg.geminiApiKey;
    let geminiOk = false;
    let geminiError = '';
    let geminiModelsCount = 0;
    let geminiChatModelOk = null;
    let geminiEmbedModelOk = null;
    if (geminiConfigured) {
      try {
        const { data } = await axios.get(`${GEMINI_MODELS_ENDPOINT}?key=${encodeURIComponent(cfg.geminiApiKey)}`, { timeout: 6000 });
        const models = Array.isArray(data?.models) ? data.models : [];
        geminiModelsCount = models.length;
        geminiOk = geminiModelsCount > 0;

        const toRow = (m) => ({
          id: normalizeModelId(m?.name),
          methods: Array.isArray(m?.supportedGenerationMethods) ? m.supportedGenerationMethods : [],
        });
        const rows = models.map(toRow).filter((m) => m.id);

        const chatId = normalizeModelId(cfg.geminiChatModel);
        const embedId = normalizeModelId(cfg.geminiEmbedModel);

        if (chatId) geminiChatModelOk = !!rows.find((m) => m.id === chatId && m.methods.includes('generateContent'));
        if (embedId) geminiEmbedModelOk = !!rows.find((m) => m.id === embedId && m.methods.includes('embedContent'));
      } catch (e) {
        geminiOk = false;
        geminiError = e.response?.data?.error?.message || e.message;
      }
    }

    return success(res, {
      mongo: {
        readyState: mongoose.connection.readyState, // 1=connected
      },
      chroma: {
        url: cfg.chromaUrl,
        ok: chromaOk,
        error: chromaError,
      },
      gemini: {
        configured: geminiConfigured,
        ok: geminiOk,
        error: geminiError,
        modelsCount: geminiModelsCount,
        chatModel: cfg.geminiChatModel,
        chatModelOk: geminiChatModelOk,
        embedModel: cfg.geminiEmbedModel,
        embedModelOk: geminiEmbedModelOk,
      },
      whatsapp: {
        configured: waConfigured,
        ok: whatsappOk,
        error: whatsappError,
        phoneNumberId: cfg.metaPhoneNumberId,
        token: mask(cfg.metaAccessToken),
        apiVersion: cfg.metaApiVersion,
      },
      uploads: {
        dir: uploadsDir,
        writable: uploadsWritable,
      },
      officeHours: {
        enforceOfficeHours: cfg.enforceOfficeHours,
        timezone: cfg.officeTimezone,
        openTime: cfg.officeOpenTime,
        closeTime: cfg.officeCloseTime,
        openDays: cfg.officeOpenDays,
      },
      campaigns: {
        sendDelayMs: cfg.campaignSendDelayMs,
        failFastThreshold: cfg.campaignFailFastThreshold,
      },
    });
  } catch (err) {
    return error(res, 'Failed to fetch diagnostics.', 500);
  }
};
