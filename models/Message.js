const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: [true, 'First name is required'], trim: true, maxlength: 50 },
    lastName: { type: String, trim: true, maxlength: 50 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email'],
    },
    phone: { type: String, trim: true, match: [/^\d{10}$/, 'Phone must be 10 digits'] },
    subject: { type: String, trim: true, maxlength: 120 },
    message: { type: String, required: [true, 'Message is required'], trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Message', messageSchema);
