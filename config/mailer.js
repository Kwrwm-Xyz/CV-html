const nodemailer = require('nodemailer');

// Emails each contact-form message to MAIL_TO.
// Two ways to send, chosen from .env:
//   1. BREVO_API_KEY set  -> Brevo's HTTPS email API (works on hosts that block SMTP, like Render's free plan)
//   2. SMTP_* values set  -> plain SMTP, e.g. Gmail with an App Password (works locally)
// With neither, messages are only saved to MongoDB.
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, BREVO_API_KEY } = process.env;
const MAIL_TO = process.env.MAIL_TO || 'kwrwmxyz@gmail.com';
const MAIL_FROM = process.env.MAIL_FROM || SMTP_USER || 'kwrwmhero3@gmail.com';

const smtpEnabled = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS);
const port = Number(SMTP_PORT) || 465;
const mode = BREVO_API_KEY ? 'brevo' : smtpEnabled ? 'smtp' : 'off';

const transporter =
  mode === 'smtp'
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465, // 465 = SSL, 587 = STARTTLS
        auth: { user: SMTP_USER, pass: SMTP_PASS },
        connectionTimeout: 15000, // fail fast where SMTP is blocked
        greetingTimeout: 15000,
        socketTimeout: 20000,
      })
    : null;

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Build the subject, plain-text and HTML versions of the email
const buildEmail = (msg) => {
  const name = [msg.firstName, msg.lastName].filter(Boolean).join(' ');
  const subject = msg.subject ? `Portfolio contact: ${msg.subject}` : `Portfolio contact from ${name}`;
  const rows = [
    ['Name', name],
    ['Email', msg.email],
    ['Phone', msg.phone || '—'],
    ['Subject', msg.subject || '—'],
  ];
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nMessage:\n${msg.message}\n`;
  const html = `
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
    </div>`;
  return { name, subject, text, html };
};

// Check the email setup once at startup so problems show up in the logs straight away.
const verifyMailer = async () => {
  if (mode === 'off') {
    console.warn('Email not configured: contact messages will be saved to MongoDB but not emailed.');
  } else if (mode === 'brevo') {
    console.log(`Brevo email ready: contact messages will be emailed to ${MAIL_TO}`);
  } else {
    try {
      await transporter.verify();
      console.log(`SMTP ready: contact messages will be emailed to ${MAIL_TO}`);
    } catch (err) {
      console.error(`SMTP login failed: ${err.message}`);
    }
  }
};

const sendContactEmail = async (msg) => {
  if (mode === 'off') return false;
  const { name, subject, text, html } = buildEmail(msg);

  if (mode === 'brevo') {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: 'CV Website', email: MAIL_FROM },
        to: [{ email: MAIL_TO }],
        replyTo: { email: msg.email, name },
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
    return true;
  }

  await transporter.sendMail({
    from: `"CV Website" <${MAIL_FROM}>`,
    to: MAIL_TO,
    replyTo: `"${name.replace(/"/g, '')}" <${msg.email}>`, // press Reply to answer the visitor directly
    subject,
    text,
    html,
  });
  return true;
};

module.exports = { sendContactEmail, verifyMailer };
