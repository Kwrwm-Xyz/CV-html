const crypto = require('crypto');

// Protects admin-only routes (writing posts, reading messages) with the ADMIN_KEY from .env.
// The browser sends the key in the "x-admin-key" header.
// After 10 wrong keys from one address in 15 minutes, that address is blocked for the rest of the window.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map(); // ip -> { count, since }

const keyMatches = (given) => {
  const expected = process.env.ADMIN_KEY;
  if (!expected || !given) return false;
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
};

const requireAdmin = (req, res, next) => {
  const now = Date.now();
  const entry = failures.get(req.ip);
  if (entry && now - entry.since > WINDOW_MS) failures.delete(req.ip);
  const record = failures.get(req.ip);
  if (record && record.count >= MAX_FAILURES) {
    return res.status(429).json({ success: false, error: 'Too many wrong keys. Try again in 15 minutes.' });
  }

  if (keyMatches(req.get('x-admin-key'))) {
    failures.delete(req.ip);
    return next();
  }

  if (record) record.count += 1;
  else failures.set(req.ip, { count: 1, since: now });
  res.status(401).json({ success: false, error: 'Wrong admin key.' });
};

module.exports = { requireAdmin };
