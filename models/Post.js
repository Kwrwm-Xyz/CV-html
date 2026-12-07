const mongoose = require('mongoose');
const TOPICS = require('../config/interests');

// A blog post on one of the interest pages.
// media holds photos and videos (stored in Cloudflare R2) and YouTube links, in display order.
const mediaSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['image', 'video', 'youtube'], required: true },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
      match: [/^https:\/\//, 'Media links must start with https://'],
    },
  },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    topic: { type: String, required: [true, 'Pick an interest'], enum: { values: TOPICS, message: 'Unknown interest' } },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 150 },
    body: { type: String, required: [true, 'Write something for the post'], trim: true, maxlength: 20000 },
    media: {
      type: [mediaSchema],
      validate: [(v) => v.length <= 20, 'A post can have at most 20 photos and videos'],
    },
  },
  { timestamps: true }
);

postSchema.index({ topic: 1, createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
