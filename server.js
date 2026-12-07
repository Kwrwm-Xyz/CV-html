require('dotenv').config();
const path = require('path');
const express = require('express');
const connectDB = require('./config/db');
const contactRoutes = require('./routes/contact');
const postRoutes = require('./routes/posts');
const { verifyMailer } = require('./config/mailer');
const { uploadsEnabled } = require('./config/storage');

const app = express();
const PORT = process.env.PORT || 5000;

app.set('trust proxy', 1); // Render sits behind a proxy; needed to see each visitor's real IP
app.use(express.json({ limit: '100kb' }));

// Allow the GitHub Pages site (and local testing) to call this API from the browser
const allowedOrigins = (process.env.CORS_ORIGINS || 'https://kwrwm-xyz.github.io,http://localhost:5000')
  .split(',')
  .map((o) => o.trim());
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  if (origin && allowedOrigins.includes(origin)) {
    res.set('Access-Control-Allow-Origin', origin);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// API routes
app.use('/api/contact', contactRoutes);
app.use('/api/posts', postRoutes);

app.get('/api/health', (req, res) => {
  const mongoose = require('mongoose');
  res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Static CV website (only the public folder is served, so .env is never exposed)
app.use(express.static(path.join(__dirname, 'public')));

// Fallback 404
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

connectDB().then(() => {
  verifyMailer();
  console.log(
    uploadsEnabled
      ? 'Cloudflare R2 ready: blog photo/video uploads are on'
      : 'Cloudflare R2 not set up: blog posts work, photo/video uploads are off'
  );
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
});
