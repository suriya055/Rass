const Staff = require('../models/Staff');
const Settings = require('../models/Settings');

function isTrue(val) {
  return String(val || '').toLowerCase() === 'true';
}

async function ensureDefaultSettings() {
  const existingSettings = await Settings.findOne();
  if (existingSettings) return existingSettings;

  return Settings.create({
    collegeName: process.env.COLLEGE_NAME || 'Your College Name',
    botName: process.env.BOT_NAME || 'CollegeAssist',
    primaryLanguage: process.env.PRIMARY_LANGUAGE || 'English',
    contactNumber: process.env.CONTACT_NUMBER || '+91XXXXXXXXXX',
    brandingTone: process.env.BRANDING_TONE || 'friendly',
    officeHours: process.env.OFFICE_HOURS || 'Mon-Sat, 9:00 AM - 5:00 PM',
    enforceOfficeHours: process.env.ENFORCE_OFFICE_HOURS ? process.env.ENFORCE_OFFICE_HOURS === 'true' : true,
    officeTimezone: process.env.OFFICE_TIMEZONE || 'Asia/Kolkata',
    officeOpenTime: process.env.OFFICE_OPEN_TIME || '09:00',
    officeCloseTime: process.env.OFFICE_CLOSE_TIME || '17:00',
    officeOpenDays: process.env.OFFICE_OPEN_DAYS
      ? process.env.OFFICE_OPEN_DAYS.split(',').map((d) => d.trim().toUpperCase()).filter(Boolean)
      : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    websiteUrl: '',
    admissionsUrl: '',
  });
}

async function ensureBootstrapAdmin() {
  const staffId = String(process.env.BOOTSTRAP_ADMIN_STAFF_ID || 'ADMIN001').trim().toUpperCase();
  const email = String(process.env.BOOTSTRAP_ADMIN_EMAIL || process.env.SMTP_USER || 'admin@college.edu').trim().toLowerCase();
  const password = String(process.env.BOOTSTRAP_ADMIN_PASSWORD || '').trim();

  if (!password) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD is required when BOOTSTRAP_SEED=true.');
  }

  const existingAdmin = await Staff.findOne({ staffId });
  if (existingAdmin) return { created: false, staffId };

  const admin = new Staff({
    staffId,
    name: process.env.BOOTSTRAP_ADMIN_NAME || 'System Administrator',
    email,
    passwordHash: password,
    role: 'ADMIN',
    isActive: true,
  });
  await admin.save();
  return { created: true, staffId };
}

/**
 * On Render free plan you can't use the "Shell" to run `npm run seed`.
 * This optional bootstrap creates Settings + an initial ADMIN user on startup.
 *
 * Enable by setting env:
 * - BOOTSTRAP_SEED=true
 * - BOOTSTRAP_ADMIN_PASSWORD=...
 *
 * Safe behavior:
 * - runs only when explicitly enabled
 * - runs only if Settings.bootstrapCompletedAt is missing
 * - does not overwrite existing admin
 */
async function runBootstrapIfEnabled() {
  if (!isTrue(process.env.BOOTSTRAP_SEED)) return;

  const settings = await ensureDefaultSettings();
  if (settings.bootstrapCompletedAt) {
    return;
  }

  const result = await ensureBootstrapAdmin();

  settings.bootstrapCompletedAt = new Date();
  settings.bootstrapCompletedBy = 'startup';
  await settings.save();

  if (result.created) {
    console.log(`✅ Bootstrap admin created (${result.staffId}).`);
  } else {
    console.log(`ℹ️  Bootstrap admin already exists (${result.staffId}).`);
  }
  console.log('✅ Bootstrap complete. You can now disable BOOTSTRAP_SEED.');
}

module.exports = { runBootstrapIfEnabled };

