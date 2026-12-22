const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function resolveMediaPath(rawPath, fallback = '/images/hero-academy.jpg') {
  if (!rawPath || typeof rawPath !== 'string') {
    return fallback;
  }
  const normalized = '/' + rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const fullPath = path.join(PUBLIC_DIR, normalized);
  if (fs.existsSync(fullPath)) {
    return normalized;
  }
  return fallback;
}

function normalizeUrlPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') {
    return '';
  }
  return '/' + rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function removePublicFile(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return;
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const fullPath = path.join(PUBLIC_DIR, normalized);
  if (fullPath.startsWith(PUBLIC_DIR) && fs.existsSync(fullPath)) {
    fs.unlink(fullPath, (err) => {
      if (err) console.error('Failed to remove file:', fullPath, err.message);
    });
  }
}

module.exports = {
  resolveMediaPath,
  normalizeUrlPath,
  removePublicFile,
};
