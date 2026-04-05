const fs = require('fs');
const os = require('os');
const path = require('path');

let cachedUploadsDir = null;
let warnedAboutUploadsDir = false;

function isWritableDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.accessSync(dir, fs.constants.W_OK);
  return true;
}

function uniq(arr) {
  return Array.from(new Set(arr.filter(Boolean)));
}

function getUploadsDir() {
  if (cachedUploadsDir) return cachedUploadsDir;

  const candidates = uniq([
    process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : null,
    // Typical local dev + Render repo paths
    path.join(process.cwd(), 'uploads'),
    path.join(__dirname, '../../uploads'),
    // Always-writeable fallback (ephemeral)
    path.join(os.tmpdir(), 'rass-uploads'),
  ]);

  const errors = [];
  for (const candidate of candidates) {
    try {
      isWritableDir(candidate);
      cachedUploadsDir = candidate;

      const envDir = process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : null;
      if (!warnedAboutUploadsDir && envDir && envDir !== candidate) {
        warnedAboutUploadsDir = true;
        console.warn(`⚠️ UPLOADS_DIR is not writable (${envDir}). Falling back to: ${candidate}`);
      }

      return cachedUploadsDir;
    } catch (e) {
      errors.push(`${candidate}: ${e?.code || e?.message || e}`);
    }
  }

  // Shouldn't happen because os.tmpdir() is usually writable, but keep a clear error.
  const msg = `No writable uploads directory found. Tried:\n- ${errors.join('\n- ')}`;
  throw new Error(msg);
}

module.exports = { getUploadsDir };

