// Contact form: validates input and sends it to the Express API, which saves it to MongoDB.
const form = document.getElementById('contactForm');
const statusEl = document.getElementById('formStatus');
const submitBtn = document.getElementById('submitBtn');
// Same server when run locally (npm start); the hosted API when the site is on GitHub Pages
const API_BASE = location.hostname.endsWith('github.io') ? form.dataset.api : '';

const showStatus = (text, type) => {
  statusEl.textContent = text;
  statusEl.className = `form-status ${type}`;
};

const validate = (data) => {
  const errors = [];
  form.querySelectorAll('.invalid').forEach((el) => el.classList.remove('invalid'));

  if (!data.firstName.trim()) errors.push('firstName');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push('email');
  if (data.phone && !/^\d{10}$/.test(data.phone)) errors.push('phone');
  if (!data.message.trim()) errors.push('message');

  errors.forEach((name) => form.elements[name].classList.add('invalid'));
  return errors.length === 0;
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());

  if (!validate(data)) {
    showStatus('Please fill in the highlighted fields correctly.', 'error');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'Sending...';
  showStatus('', '');

  try {
    const res = await fetch(`${API_BASE}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.error || 'Something went wrong.');

    form.reset();
    showStatus('Thank you! Your message has been sent successfully.', 'success');
  } catch (err) {
    showStatus(
      err instanceof TypeError
        ? 'Could not reach the server. Please email me directly instead.'
        : err.message,
      'error'
    );
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Send Message';
  }
});
