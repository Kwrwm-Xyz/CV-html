// Shared helpers for the interest blog pages (Interests, an interest's page, a post, and the write page).

// Same server when run locally (npm start); the hosted API when the site is on GitHub Pages
const API_BASE = location.hostname.endsWith('github.io') ? 'https://kwrwm-cv.onrender.com' : '';

// The interests with their own blog page. Keep the slugs in step with config/interests.js on the server.
const INTERESTS = [
  { slug: 'nature', icon: '🌿', name: 'Exploring Nature', blurb: 'Discovering new places and the outdoors of North-East India.' },
  { slug: 'trekking', icon: '⛰️', name: 'Trekking', blurb: 'Hiking trails and reaching new viewpoints.' },
  { slug: 'travel', icon: '🎥', name: 'Travel & Vlogging', blurb: 'Documenting trips and two-wheeler journeys.' },
  { slug: 'harmonica', icon: '🎵', name: 'Harmonica & Guitar', blurb: 'Learning tunes on the harmonica and new songs on the guitar.' },
  { slug: 'reading', icon: '📚', name: 'Reading Novels', blurb: 'Getting lost in a good story now and then.' },
  { slug: 'horror', icon: '👻', name: 'Horror Movies', blurb: 'Watching horror films and sharing what I thought.' },
];
const interestBySlug = (slug) => INTERESTS.find((i) => i.slug === slug);

const api = async (path, options = {}) => {
  const res = await fetch(`${API_BASE}/api${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong.'), { status: res.status });
  return data;
};

// The free server sleeps when idle; tell visitors why the first load can be slow
const wakeNotice = (el) => {
  const t = setTimeout(() => {
    el.textContent = 'Waking up the server, this can take up to a minute the first time…';
  }, 4000);
  return () => clearTimeout(t);
};

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

// Plain text -> paragraphs, line breaks and clickable links (all text is escaped first)
const renderBody = (text) =>
  text
    .trim()
    .split(/\n\s*\n/)
    .map((para) => {
      const html = escapeHtml(para)
        .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)'"])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
        .replace(/\n/g, '<br>');
      return `<p>${html}</p>`;
    })
    .join('');

const youtubeId = (url) => {
  const m = String(url).match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
};

// Cloudinary photos: ask for a size that fits and the lightest format the browser supports
const imageUrl = (url, width) =>
  /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)
    ? url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`)
    : url;

// HTML for one photo / video / YouTube item of a post
const renderMedia = (m) => {
  const url = escapeHtml(m.url);
  if (m.kind === 'image') {
    return `<a class="media-item" href="${url}" target="_blank" rel="noopener"><img src="${escapeHtml(imageUrl(m.url, 900))}" alt="" loading="lazy"></a>`;
  }
  if (m.kind === 'video') {
    return `<div class="media-item media-wide"><video src="${url}" controls preload="metadata" playsinline></video></div>`;
  }
  const id = youtubeId(m.url);
  return id
    ? `<div class="media-item media-wide video-embed"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube video" loading="lazy" allowfullscreen
         allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div>`
    : `<p><a href="${url}" target="_blank" rel="noopener">Watch the video ↗</a></p>`;
};

// A post card for the lists
const renderPostCard = (p, { showTopic = false } = {}) => {
  const interest = interestBySlug(p.topic);
  const extras = [p.photos && `${p.photos} photo${p.photos > 1 ? 's' : ''}`, p.videos && `${p.videos} video${p.videos > 1 ? 's' : ''}`]
    .filter(Boolean)
    .join(' · ');
  return `
    <article class="card post-card">
      ${p.cover ? `<a href="post.html?id=${p.id}" class="post-cover"><img src="${escapeHtml(imageUrl(p.cover, 600))}" alt="" loading="lazy"></a>` : ''}
      <div class="post-card-body">
        <p class="post-meta">
          ${showTopic && interest ? `<span class="chip">${interest.icon} ${escapeHtml(interest.name)}</span>` : ''}
          <time datetime="${p.createdAt}">${formatDate(p.createdAt)}</time>${extras ? ` · ${extras}` : ''}
        </p>
        <h3><a href="post.html?id=${p.id}">${escapeHtml(p.title)}</a></h3>
        <p>${escapeHtml(p.excerpt)}</p>
        <a class="read-more" href="post.html?id=${p.id}">Read more →</a>
      </div>
    </article>`;
};
