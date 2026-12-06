require('dotenv').config();
const path = require('path');
const express = require('express');
const connectDB = require('./config/db');
const contactRoutes = require('./routes/contact');
const { verifyMailer } = require('./config/mailer');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json({ limit: '20kb' }));

// API routes
app.use('/api/contact', contactRoutes);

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
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
});
