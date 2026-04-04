const crypto = require('crypto');
const { getConfig } = require('../services/config.service');

const timingSafeEqualHex = (aHex, bHex) => {
  try {
    const a = Buffer.from(aHex, 'hex');
    const b = Buffer.from(bHex, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
};

/**
 * Verify Meta webhook signature header (X-Hub-Signature-256).
 * Uses metaAppSecret from Settings/ENV (DB-first via getConfig()).
 *
 * - In production: requires metaAppSecret to be configured.
 * - In non-production: skips verification if metaAppSecret is missing (local dev convenience).
 */
const verifyMetaWebhookSignature = async (req, res, next) => {
  try {
    const cfg = await getConfig();
    const appSecret = cfg.metaAppSecret;

    if (!appSecret) {
      if ((process.env.NODE_ENV || 'development') === 'production') {
        return res.status(500).json({ status: 'error', message: 'META_APP_SECRET not configured.' });
      }
      return next();
    }

    const header = req.get('x-hub-signature-256') || '';
    const [scheme, theirSig] = header.split('=');
    if (scheme !== 'sha256' || !theirSig) {
      return res.status(403).json({ status: 'error', message: 'Missing or invalid webhook signature.' });
    }

    const raw = Buffer.isBuffer(req.rawBody) ? req.rawBody : Buffer.from('', 'utf8');
    const ourSig = crypto.createHmac('sha256', appSecret).update(raw).digest('hex');
    if (!timingSafeEqualHex(ourSig, theirSig)) {
      return res.status(403).json({ status: 'error', message: 'Invalid webhook signature.' });
    }

    return next();
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message || 'Signature verification failed.' });
  }
};

module.exports = { verifyMetaWebhookSignature };

