const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { getConfig } = require('./config.service');

const OTP_EXPIRY_MINUTES = 10;

/** Generate a 6-digit OTP */
const generateOtp = () => crypto.randomInt(100000, 999999).toString();

/** Get OTP expiry date */
const getOtpExpiry = () => {
  const expiry = new Date();
  expiry.setMinutes(expiry.getMinutes() + OTP_EXPIRY_MINUTES);
  return expiry;
};

/** Validate OTP against stored value and expiry */
const validateOtp = (storedOtp, storedExpiry, inputOtp) => {
  if (!storedOtp || !storedExpiry)
    return { valid: false, reason: 'No OTP found. Please request a new one.' };
  if (new Date() > new Date(storedExpiry))
    return { valid: false, reason: 'OTP has expired. Please request a new one.' };
  if (storedOtp !== inputOtp)
    return { valid: false, reason: 'Invalid OTP. Please try again.' };
  return { valid: true };
};

/**
 * Send OTP via email.
 * Reads SMTP config from DB (via config.service) at send-time,
 * so changing SMTP settings in the admin panel takes effect immediately.
 */
const sendOtp = async (email, otp, staffName) => {
  const cfg = await getConfig();

  const forceConsoleOtp =
    (process.env.FORCE_CONSOLE_OTP || '').toLowerCase() === 'true' ||
    (process.env.NODE_ENV || '').toLowerCase() === 'test';

  const smtpConfigured =
    cfg.smtpHost &&
    cfg.smtpUser &&
    cfg.smtpPass &&
    cfg.smtpUser !== 'your_college_email@gmail.com';

  if (forceConsoleOtp || !smtpConfigured) {
    console.log('\n📧 [DEV MODE — SMTP not configured, OTP not emailed]');
    console.log(`   Staff : ${staffName} (${email})`);
    console.log(`   OTP   : ${otp}`);
    console.log(`   Expiry: ${OTP_EXPIRY_MINUTES} minutes\n`);
    return;
  }

  const transporter = nodemailer.createTransport({
    host:   cfg.smtpHost,
    port:   cfg.smtpPort,
    secure: cfg.smtpSecure,
    auth:   { user: cfg.smtpUser, pass: cfg.smtpPass },
  });

  const mailOptions = {
    from:    cfg.emailFrom || cfg.smtpUser,
    to:      email,
    subject: `${cfg.collegeName} — Admin Login OTP`,
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;background:#0a0a0f;color:#f0f0f0;padding:32px;border-radius:12px;border:1px solid #2a2a3e;">
        <h2 style="color:#7c6aff;margin-bottom:8px;">🔐 ${cfg.collegeName} Admin Login</h2>
        <p style="color:#8888aa;margin-bottom:24px;">Hello, ${staffName}!</p>
        <p>Your One-Time Password (OTP) is:</p>
        <div style="background:#1a1a2e;border:2px solid #7c6aff;border-radius:8px;text-align:center;padding:20px;margin:20px 0;">
          <span style="font-size:36px;font-weight:800;letter-spacing:12px;color:#7c6aff;">${otp}</span>
        </div>
        <p style="color:#8888aa;font-size:13px;">⏰ This OTP expires in <strong>${OTP_EXPIRY_MINUTES} minutes</strong>.</p>
        <p style="color:#555570;font-size:12px;margin-top:24px;">If you did not request this login, please contact your IT administrator immediately.</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ OTP email sent to ${email}`);
  } catch (err) {
    console.error('⚠️  Email send failed:', err.message);
    console.log(`   [OTP fallback] OTP for ${email}: ${otp}`);
    // Do NOT re-throw — login can still proceed using console OTP
  }
};

module.exports = { generateOtp, sendOtp, getOtpExpiry, validateOtp };
