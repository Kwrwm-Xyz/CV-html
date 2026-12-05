const express = require('express');
const Message = require('../models/Message');

const router = express.Router();

// POST /api/contact – save a message from the contact form
router.post('/', async (req, res) => {
  try {
    const { firstName, lastName, email, phone, subject, message } = req.body;
    const saved = await Message.create({
      firstName,
      lastName,
      email,
      phone: phone || undefined,
      subject,
      message,
    });
    res.status(201).json({ success: true, id: saved._id });
  } catch (err) {
    if (err.name === 'ValidationError') {
      const error = Object.values(err.errors).map((e) => e.message).join(', ');
      return res.status(400).json({ success: false, error });
    }
    console.error(err);
    res.status(500).json({ success: false, error: 'Server error. Please try again later.' });
  }
});

// GET /api/contact – list received messages (protected by ADMIN_KEY from .env)
router.get('/', async (req, res) => {
  if (!process.env.ADMIN_KEY || req.get('x-admin-key') !== process.env.ADMIN_KEY) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const messages = await Message.find().sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, count: messages.length, messages });
});

module.exports = router;
