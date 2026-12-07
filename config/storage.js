const crypto = require('crypto');

// Photos and videos for blog posts are stored on Cloudinary (free plan, no card needed).
// The server never handles the file itself: it signs an upload request, and the browser
// sends the file straight to Cloudinary. From the Cloudinary dashboard (Settings > API Keys), set either
//   CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
// or the three values separately: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
const FOLDER = 'kwrwm-blog';

const parseUrl = (value) => {
  try {
    const u = new URL(value);
    if (u.protocol !== 'cloudinary:') return null;
    return { cloud: u.hostname, key: decodeURIComponent(u.username), secret: decodeURIComponent(u.password) };
  } catch {
    return null;
  }
};
const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
const cfg =
  CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET
    ? { cloud: CLOUDINARY_CLOUD_NAME.trim(), key: CLOUDINARY_API_KEY.trim(), secret: CLOUDINARY_API_SECRET.trim() }
    : parseUrl((process.env.CLOUDINARY_URL || '').trim());
const enabled = Boolean(cfg && cfg.cloud && cfg.key && cfg.secret);
const deliveryBase = enabled ? `https://res.cloudinary.com/${cfg.cloud}/` : null;

// Cloudinary signature: sorted "key=value" pairs joined with &, then the API secret, SHA-1
const sign = (params) =>
  crypto
    .createHash('sha1')
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join('&') + cfg.secret
    )
    .digest('hex');

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGE = 10 * 1024 * 1024; // Cloudinary free plan: 10 MB per photo
const MAX_VIDEO = 100 * 1024 * 1024; // ...and 100 MB per video

const fail = (message, status) => Object.assign(new Error(message), { status });

// Returns { uploadUrl, fields, kind }: the browser POSTs the file with these fields to uploadUrl
const createUpload = async ({ contentType, size }) => {
  if (!enabled) throw fail('Photo and video uploads are not set up yet (Cloudinary).', 503);
  if (!TYPES.includes(contentType)) throw fail('Only JPG, PNG, WebP, GIF, MP4, WebM and MOV files can be uploaded.', 400);
  const kind = contentType.startsWith('video/') ? 'video' : 'image';
  const max = kind === 'video' ? MAX_VIDEO : MAX_IMAGE;
  if (!Number.isFinite(size) || size <= 0 || size > max) {
    throw fail(`That file is too big (max ${max / 1024 / 1024} MB for a ${kind}).`, 400);
  }
  const params = { folder: FOLDER, timestamp: Math.floor(Date.now() / 1000) };
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloud}/${kind}/upload`,
    fields: { ...params, api_key: cfg.key, signature: sign(params) },
    kind,
  };
};

const isOwnFile = (url) => enabled && typeof url === 'string' && url.startsWith(deliveryBase);

// Deletes files we stored on Cloudinary (other links, e.g. YouTube, are ignored)
const deleteFiles = async (urls = []) => {
  const jobs = urls.filter(isOwnFile).map(async (url) => {
    // e.g. https://res.cloudinary.com/<cloud>/image/upload/v1712345678/kwrwm-blog/abc123.jpg
    const m = url.slice(deliveryBase.length).match(/^(image|video)\/upload\/(?:v\d+\/)?(.+)\.\w+$/);
    if (!m) return;
    const [, resourceType, publicId] = m;
    const params = { public_id: publicId, timestamp: Math.floor(Date.now() / 1000) };
    const body = new URLSearchParams({ ...params, api_key: cfg.key, signature: sign(params) });
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloud}/${resourceType}/destroy`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Cloudinary delete ${res.status}: ${await res.text()}`);
  });
  const results = await Promise.allSettled(jobs);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
};

module.exports = { uploadsEnabled: enabled, createUpload, deleteFiles, isOwnFile };
