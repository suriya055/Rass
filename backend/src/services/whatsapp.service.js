const axios = require('axios');
const { getConfig } = require('./config.service');

/**
 * Build API URL dynamically from config (supports DB config changes)
 */
const getApiUrl = async () => {
  const cfg = await getConfig();
  return `https://graph.facebook.com/${cfg.metaApiVersion}/${cfg.metaPhoneNumberId}/messages`;
};

const getHeaders = async () => {
  const cfg = await getConfig();
  return {
    Authorization: `Bearer ${cfg.metaAccessToken}`,
    'Content-Type': 'application/json',
  };
};

/**
 * Send a plain text message via Meta WhatsApp Cloud API
 */
const sendTextMessage = async (phone, message) => {
  const url     = await getApiUrl();
  const headers = await getHeaders();

  try {
    const response = await axios.post(
      url,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'text',
        text: { body: message, preview_url: false },
      },
      { headers }
    );
    return response.data;
  } catch (err) {
    console.error('❌ WhatsApp send error:', err.response?.data || err.message);
    throw err;
  }
};

/**
 * Send an approved WhatsApp template message.
 * Parameters are used for BODY variables only in v1.
 */
const sendTemplateMessage = async (phone, templateName, languageCode = 'en', bodyParameters = []) => {
  const url = await getApiUrl();
  const headers = await getHeaders();

  const components = [];
  if (bodyParameters?.length) {
    components.push({
      type: 'body',
      parameters: bodyParameters.map((t) => ({ type: 'text', text: String(t ?? '') })),
    });
  }

  try {
    const response = await axios.post(
      url,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: phone,
        type: 'template',
        template: {
          name: templateName,
          language: { code: languageCode },
          ...(components.length ? { components } : {}),
        },
      },
      { headers }
    );
    return response.data;
  } catch (err) {
    console.error('❌ WhatsApp template send error:', err.response?.data || err.message);
    throw err;
  }
};

/**
 * Mark message as read
 */
const markAsRead = async (messageId) => {
  try {
    const url     = await getApiUrl();
    const headers = await getHeaders();
    await axios.post(
      url,
      { messaging_product: 'whatsapp', status: 'read', message_id: messageId },
      { headers }
    );
  } catch (_) {
    // Non-critical
  }
};

module.exports = { sendTextMessage, sendTemplateMessage, markAsRead };
