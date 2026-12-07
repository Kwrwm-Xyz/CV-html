const crypto = require('crypto');
const { S3Client, PutObjectCommand, DeleteObjectsCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

// Photos and videos for blog posts live in a Cloudflare R2 bucket.
// The server never handles the file itself: it hands the browser a short-lived upload link,
// and the browser sends the file straight to Cloudflare.
const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
const R2_PUBLIC_URL = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');

const enabled = Boolean(R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET && R2_PUBLIC_URL);

const client = enabled
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    })
  : null;

const TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};
const MAX_IMAGE = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO = 300 * 1024 * 1024; // 300 MB

// Returns { uploadUrl, publicUrl, kind } or throws an Error with a user-friendly message
const createUpload = async ({ contentType, size }) => {
  if (!enabled) throw Object.assign(new Error('Photo and video uploads are not set up yet (Cloudflare R2).'), { status: 503 });
  const ext = TYPES[contentType];
  if (!ext) throw Object.assign(new Error('Only JPG, PNG, WebP, GIF, MP4, WebM and MOV files can be uploaded.'), { status: 400 });
  const kind = contentType.startsWith('video/') ? 'video' : 'image';
  const max = kind === 'video' ? MAX_VIDEO : MAX_IMAGE;
  if (!Number.isFinite(size) || size <= 0 || size > max) {
    throw Object.assign(new Error(`That file is too big (max ${max / 1024 / 1024} MB for a ${kind}).`), { status: 400 });
  }

  const month = new Date().toISOString().slice(0, 7); // e.g. 2026-12
  const key = `blog/${month}/${crypto.randomUUID()}.${ext}`;
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
    ContentType: contentType,
    ContentLength: size,
    CacheControl: 'public, max-age=31536000, immutable',
  });
  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 600 });
  return { uploadUrl, publicUrl: `${R2_PUBLIC_URL}/${key}`, kind };
};

// Deletes files we stored in R2 (other links, e.g. YouTube, are ignored)
const deleteFiles = async (urls = []) => {
  if (!enabled) return;
  const keys = urls
    .filter((u) => typeof u === 'string' && u.startsWith(`${R2_PUBLIC_URL}/`))
    .map((u) => ({ Key: u.slice(R2_PUBLIC_URL.length + 1) }));
  if (!keys.length) return;
  await client.send(new DeleteObjectsCommand({ Bucket: R2_BUCKET, Delete: { Objects: keys } }));
};

const isOwnFile = (url) => enabled && typeof url === 'string' && url.startsWith(`${R2_PUBLIC_URL}/`);

module.exports = { uploadsEnabled: enabled, createUpload, deleteFiles, isOwnFile };
