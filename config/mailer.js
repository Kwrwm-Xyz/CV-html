const nodemailer = require('nodemailer');

// Sends contact-form messages by email over SMTP, using the SMTP_* values from .env.
// If SMTP is not configured, emails are skipped and messages are only saved to MongoDB.
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
const MAIL_TO = process.env.MAIL_TO || 'kwrwmxyz@gmail.com';

const enabled = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);
const port = Number(SMTP_PORT) || 465;

const transporter = enabled
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465, // 465 = SSL, 587 = STARTTLS
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
  : null;

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Check the SMTP login once at startup so problems show up in the console straight away.
const verifyMailer = async () => {
  if (!enabled) {
    console.warn('SMTP not configured: contact messages will be saved to MongoDB but not emailed.');
    return;
  }
  try {
    await transporter.verify();
    console.log(`SMTP ready: contact messages will be emailed to ${MAIL_TO}`);
  } catch (err) {
    console.error(`SMTP login failed: ${err.message}`);
  }
};

const sendContactEmail = async (msg) => {
  if (!enabled) return false;
  const name = [msg.firstName, msg.lastName].filter(Boolean).join(' ');
  const subject = msg.subject ? `Portfolio contact: ${msg.subject}` : `Portfolio contact from ${name}`;
  const rows = [
    ['Name', name],
    ['Email', msg.email],
    ['Phone', msg.phone || '—'],
    ['Subject', msg.subject || '—'],
  ];

  await transporter.sendMail({
    from: `"CV Website" <${SMTP_USER}>`,
    to: MAIL_TO,
    replyTo: `"${name.replace(/"/g, '')}" <${msg.email}>`, // press Reply to answer the visitor directly
    subject,
    text: `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nMessage:\n${msg.message}\n`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;color:#1e293b">
        <h2 style="color:#0f2942;margin:0 0 12px">New message from your CV website</h2>
        <table style="border-collapse:collapse;width:100%;margin-bottom:16px">
          ${rows
            .map(
              ([k, v]) => `<tr>
                <td style="padding:6px 10px;background:#f1f5f9;font-weight:bold;width:90px">${k}</td>
                <td style="padding:6px 10px;border-bottom:1px solid #e2e8f0">${escapeHtml(v)}</td>
              </tr>`
            )
            .join('')}
        </table>
        <div style="padding:14px;border-left:4px solid #c99a2e;background:#fafafa;white-space:pre-wrap">${escapeHtml(msg.message)}</div>
        <p style="font-size:12px;color:#64748b;margin-top:16px">Reply to this email to answer ${escapeHtml(name)} directly.</p>
      </div>`,
  });
  return true;
};

module.exports = { sendContactEmail, verifyMailer };
