// Write page: unlock with the admin key, then publish, edit and delete blog posts.
// Photos and videos go straight from the browser to Cloudinary, using an upload signature from the API.
const KEY_NAME = 'kwrwm-admin-key';
let adminKey = localStorage.getItem(KEY_NAME) || sessionStorage.getItem(KEY_NAME) || '';
let uploadsOn = false;
let editingId = null;
let media = []; // [{ kind, url }] or, while uploading, { kind, uploading: true, name, progress }
let oldestMine = null;

const $ = (id) => document.getElementById(id);
const setStatus = (el, text, type = '') => {
  el.textContent = text;
  el.className = `form-status ${type}`;
};
const adminApi = (path, options = {}) =>
  api(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey, ...(options.headers || {}) },
  });

// ---------- Unlock ----------
const unlock = async (key, remember) => {
  adminKey = key;
  const { uploads } = await adminApi('/posts/check-key');
  uploadsOn = uploads;
  localStorage.removeItem(KEY_NAME);
  sessionStorage.removeItem(KEY_NAME);
  (remember ? localStorage : sessionStorage).setItem(KEY_NAME, key);
  $('loginForm').hidden = true;
  $('editorArea').hidden = false;
  $('logout').hidden = false;
  $('uploadHint').textContent = uploadsOn
    ? 'Photos are resized before upload. Videos up to 100 MB (longer ones: use a YouTube link).'
    : 'Uploads are off until Cloudinary is set up. You can still add YouTube links.';
  $('pickLabel').classList.toggle('disabled', !uploadsOn);
  $('files').disabled = !uploadsOn;
  loadMine(true);
};

$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const key = $('adminKey').value.trim();
  if (!key) return setStatus($('loginStatus'), 'Enter your admin key.', 'error');
  setStatus($('loginStatus'), 'Checking… (the server may take a minute to wake up)');
  try {
    await unlock(key, $('remember').checked);
    setStatus($('loginStatus'), '');
  } catch (err) {
    setStatus($('loginStatus'), err.message, 'error');
  }
});

$('logout').addEventListener('click', (e) => {
  e.preventDefault();
  localStorage.removeItem(KEY_NAME);
  sessionStorage.removeItem(KEY_NAME);
  location.reload();
});

// ---------- Media ----------
const renderMediaList = () => {
  $('mediaList').innerHTML = media
    .map((m, i) => {
      let preview;
      if (m.uploading) preview = `<div class="media-thumb uploading">${escapeHtml(m.name)}<br>${m.progress}%</div>`;
      else if (m.kind === 'image') preview = `<img class="media-thumb" src="${escapeHtml(m.url)}" alt="">`;
      else if (m.kind === 'video') preview = `<video class="media-thumb" src="${escapeHtml(m.url)}" muted preload="metadata"></video>`;
      else preview = `<div class="media-thumb yt">▶ YouTube</div>`;
      return `<li>${preview}${m.uploading ? '' : `<button type="button" class="remove" data-i="${i}" aria-label="Remove">✕</button>`}</li>`;
    })
    .join('');
};
$('mediaList').addEventListener('click', (e) => {
  const btn = e.target.closest('.remove');
  if (!btn) return;
  media.splice(Number(btn.dataset.i), 1);
  renderMediaList();
});

// Shrink big photos so pages load fast and storage lasts (GIFs are left as they are)
const resizeImage = (file, max = 1920) =>
  new Promise((resolve) => {
    if (file.type === 'image/gif') return resolve(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => resolve(blob && blob.size < file.size ? blob : file), 'image/jpeg', 0.85);
    };
    img.onerror = () => resolve(file);
    img.src = URL.createObjectURL(file);
  });

// Sends the file to Cloudinary with the signed fields; resolves with Cloudinary's reply
const postWithProgress = (url, fields, blob, filename, onProgress) =>
  new Promise((resolve, reject) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append('file', blob, filename);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const reply = xhr.response || {};
      if (xhr.status < 300 && reply.secure_url) resolve(reply);
      else reject(new Error((reply.error && reply.error.message) || `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your internet connection and try again.'));
    xhr.send(form);
  });

const uploadFile = async (file) => {
  const item = { kind: file.type.startsWith('video/') ? 'video' : 'image', uploading: true, name: file.name, progress: 0 };
  media.push(item);
  renderMediaList();
  try {
    const blob = item.kind === 'image' ? await resizeImage(file) : file;
    const type = blob.type || file.type;
    const { uploadUrl, fields, kind } = await adminApi('/posts/upload-url', {
      method: 'POST',
      body: JSON.stringify({ contentType: type, size: blob.size }),
    });
    const reply = await postWithProgress(uploadUrl, fields, blob, file.name, (p) => {
      item.progress = p;
      renderMediaList();
    });
    Object.assign(item, { kind, url: reply.secure_url, uploading: false });
  } catch (err) {
    media.splice(media.indexOf(item), 1);
    setStatus($('postStatus'), `${file.name}: ${err.message}`, 'error');
  }
  renderMediaList();
};

$('files').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  setStatus($('postStatus'), '');
  for (const file of files) await uploadFile(file); // one at a time keeps slow connections reliable
});

$('addYoutube').addEventListener('click', () => {
  const url = $('youtube').value.trim();
  if (!youtubeId(url)) return setStatus($('postStatus'), 'That does not look like a YouTube link.', 'error');
  media.push({ kind: 'youtube', url });
  $('youtube').value = '';
  setStatus($('postStatus'), '');
  renderMediaList();
});

// ---------- Publish / edit ----------
$('topic').innerHTML = INTERESTS.map((i) => `<option value="${i.slug}">${i.icon} ${escapeHtml(i.name)}</option>`).join('');

const resetForm = () => {
  editingId = null;
  media = [];
  $('postForm').reset();
  $('formTitle').textContent = 'New post';
  $('publishBtn').textContent = 'Publish';
  $('cancelEdit').hidden = true;
  renderMediaList();
};
$('cancelEdit').addEventListener('click', () => {
  resetForm();
  setStatus($('postStatus'), '');
});

$('postForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (media.some((m) => m.uploading)) return setStatus($('postStatus'), 'Wait for the uploads to finish.', 'error');
  const data = {
    topic: $('topic').value,
    title: $('title').value.trim(),
    body: $('body').value.trim(),
    media: media.map(({ kind, url }) => ({ kind, url })),
  };
  if (!data.title || !data.body) return setStatus($('postStatus'), 'Add a title and write something first.', 'error');

  $('publishBtn').disabled = true;
  setStatus($('postStatus'), editingId ? 'Saving…' : 'Publishing…');
  try {
    const { id } = await adminApi(editingId ? `/posts/${editingId}` : '/posts', {
      method: editingId ? 'PUT' : 'POST',
      body: JSON.stringify(data),
    });
    const wasEditing = Boolean(editingId);
    resetForm();
    $('postStatus').innerHTML = `${wasEditing ? 'Saved' : 'Published'}! <a href="post.html?id=${id}" target="_blank">View the post ↗</a>`;
    $('postStatus').className = 'form-status success';
    loadMine(true);
  } catch (err) {
    setStatus($('postStatus'), err.message, 'error');
  } finally {
    $('publishBtn').disabled = false;
  }
});

// ---------- My posts ----------
const loadMine = async (fresh) => {
  if (fresh) {
    oldestMine = null;
    $('myPosts').innerHTML = '';
  }
  try {
    const { posts, hasMore } = await api(`/posts?limit=20${oldestMine ? `&before=${encodeURIComponent(oldestMine)}` : ''}`);
    $('myPosts').insertAdjacentHTML(
      'beforeend',
      posts
        .map((p) => {
          const i = interestBySlug(p.topic);
          return `<li data-id="${p.id}">
            <div><strong>${escapeHtml(p.title)}</strong>
              <span class="post-meta">${i ? `${i.icon} ${escapeHtml(i.name)} · ` : ''}${formatDate(p.createdAt)}</span></div>
            <div class="row-actions">
              <a class="btn btn-outline btn-sm" href="post.html?id=${p.id}" target="_blank">View</a>
              <button class="btn btn-outline btn-sm" data-action="edit">Edit</button>
              <button class="btn btn-outline btn-sm danger" data-action="delete">Delete</button>
            </div></li>`;
        })
        .join('')
    );
    if (posts.length) oldestMine = posts[posts.length - 1].createdAt;
    $('moreMine').hidden = !hasMore;
    if (!$('myPosts').children.length) $('myPosts').innerHTML = '<li class="empty">No posts yet. Write your first one above!</li>';
  } catch (err) {
    $('myPosts').innerHTML = `<li class="empty">${escapeHtml(err.message)}</li>`;
  }
};
$('moreMine').addEventListener('click', () => loadMine(false));

$('myPosts').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const row = btn.closest('li');
  const id = row.dataset.id;

  if (btn.dataset.action === 'edit') {
    try {
      const { post } = await api(`/posts/${id}`);
      editingId = id;
      $('topic').value = post.topic;
      $('title').value = post.title;
      $('body').value = post.body;
      media = (post.media || []).map(({ kind, url }) => ({ kind, url }));
      renderMediaList();
      $('formTitle').textContent = 'Edit post';
      $('publishBtn').textContent = 'Save changes';
      $('cancelEdit').hidden = false;
      setStatus($('postStatus'), '');
      $('postForm').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      alert(err.message);
    }
  } else if (btn.dataset.action === 'delete') {
    const title = row.querySelector('strong').textContent;
    if (!confirm(`Delete "${title}" and its photos/videos? This cannot be undone.`)) return;
    try {
      await adminApi(`/posts/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      row.remove();
    } catch (err) {
      alert(err.message);
    }
  }
});

// Already unlocked on this device? Go straight to the editor.
if (adminKey) {
  setStatus($('loginStatus'), 'Signing you in… (the server may take a minute to wake up)');
  unlock(adminKey, Boolean(localStorage.getItem(KEY_NAME)))
    .then(() => setStatus($('loginStatus'), ''))
    .catch((err) => {
      // Forget the saved key only if it is wrong (not when the server is just unreachable)
      if (err.status === 401) {
        localStorage.removeItem(KEY_NAME);
        sessionStorage.removeItem(KEY_NAME);
      }
      adminKey = '';
      setStatus($('loginStatus'), err.message, 'error');
    });
}
