const express = require('express');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const TOPICS = require('../config/interests');
const { requireAdmin } = require('../config/auth');
const { uploadsEnabled, createUpload, deleteFiles } = require('../config/storage');

const router = express.Router();

const YOUTUBE = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;

// Short summary used by the post lists
const summary = (post) => {
  const media = post.media || [];
  const text = post.body.replace(/\s+/g, ' ');
  return {
    id: post._id,
    topic: post.topic,
    title: post.title,
    excerpt: text.length > 260 ? `${text.slice(0, 257).trimEnd()}…` : text,
    cover: (media.find((m) => m.kind === 'image') || {}).url || null,
    photos: media.filter((m) => m.kind === 'image').length,
    videos: media.filter((m) => m.kind !== 'image').length,
    createdAt: post.createdAt,
  };
};

// Keep only the fields a post may set, and check the media list
const cleanInput = (body = {}) => {
  const media = Array.isArray(body.media) ? body.media : [];
  const cleaned = media
    .filter((m) => m && typeof m.url === 'string')
    .map((m) => ({ kind: m.kind, url: m.url.trim() }));
  const badYoutube = cleaned.find((m) => m.kind === 'youtube' && !YOUTUBE.test(m.url));
  if (badYoutube) {
    const err = new mongoose.Error.ValidationError();
    err.addError('media', new mongoose.Error.ValidatorError({ message: 'That is not a YouTube link' }));
    throw err;
  }
  return { topic: body.topic, title: body.title, body: body.body, media: cleaned };
};

const sendError = (res, err) => {
  if (err.name === 'ValidationError') {
    const error = Object.values(err.errors).map((e) => e.message).join(', ');
    return res.status(400).json({ success: false, error });
  }
  if (err.status) return res.status(err.status).json({ success: false, error: err.message });
  console.error(err);
  res.status(500).json({ success: false, error: 'Server error. Please try again later.' });
};

const validId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, error: 'Post not found' });
  }
  next();
};

// GET /api/posts?topic=trekking&before=<ISO date>&limit=10 – newest first
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.topic) {
      if (!TOPICS.includes(req.query.topic)) return res.status(404).json({ success: false, error: 'Unknown interest' });
      filter.topic = req.query.topic;
    }
    const before = req.query.before ? new Date(req.query.before) : null;
    if (before && !Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

    const posts = await Post.find(filter).sort({ createdAt: -1 }).limit(limit + 1).lean();
    res.json({ success: true, posts: posts.slice(0, limit).map(summary), hasMore: posts.length > limit });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/posts/counts – number of posts per interest, for the Interests page
router.get('/counts', async (req, res) => {
  try {
    const rows = await Post.aggregate([{ $group: { _id: '$topic', count: { $sum: 1 } } }]);
    res.json({ success: true, counts: Object.fromEntries(rows.map((r) => [r._id, r.count])) });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/posts/check-key – lets the write page confirm the admin key
router.get('/check-key', requireAdmin, (req, res) => {
  res.json({ success: true, uploads: uploadsEnabled });
});

// POST /api/posts/upload-url – signed fields the browser uses to send a photo/video to Cloudinary
router.post('/upload-url', requireAdmin, async (req, res) => {
  try {
    const { contentType, size } = req.body || {};
    res.json({ success: true, ...(await createUpload({ contentType, size: Number(size) })) });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/posts/:id – one full post
router.get('/:id', validId, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).lean();
    if (!post) return res.status(404).json({ success: false, error: 'Post not found' });
    res.json({ success: true, post: { ...post, id: post._id } });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/posts – publish a new post
router.post('/', requireAdmin, async (req, res) => {
  try {
    const post = await Post.create(cleanInput(req.body));
    res.status(201).json({ success: true, id: post._id });
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /api/posts/:id – edit a post (photos/videos taken out of it are deleted from Cloudinary)
router.put('/:id', validId, requireAdmin, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, error: 'Post not found' });
    const before = post.media.map((m) => m.url);
    post.set(cleanInput(req.body));
    await post.save();
    const kept = new Set(post.media.map((m) => m.url));
    deleteFiles(before.filter((u) => !kept.has(u))).catch((e) => console.error(`Cloudinary delete failed: ${e.message}`));
    res.json({ success: true, id: post._id });
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /api/posts/:id – delete a post and its photos/videos
router.delete('/:id', validId, requireAdmin, async (req, res) => {
  try {
    const post = await Post.findByIdAndDelete(req.params.id);
    if (!post) return res.status(404).json({ success: false, error: 'Post not found' });
    deleteFiles(post.media.map((m) => m.url)).catch((e) => console.error(`Cloudinary delete failed: ${e.message}`));
    res.json({ success: true });
  } catch (err) {
    sendError(res, err);
  }
});

module.exports = router;
