/* Answer Sheet Maker: places answers into a grid of boxes on A4 pages.
   Works fully offline. Everything is stored on the device (localStorage). */
(function () {
  'use strict';

  // ---------------------------------------------------------------- settings
  const DEFAULTS = {
    rows: 4, cols: 5, fontSize: 10, lineHeight: 1.15, font: 'sans',
    bold: true, boldHeadings: true, order: 'rows', newBoxEach: false,
    gap: 1, margin: 8, padding: 1.5, border: 0.3
  };
  const FONTS = {
    sans: 'Calibri, Carlito, Arial, Roboto, "Helvetica Neue", sans-serif',
    serif: '"Times New Roman", "Noto Serif", Georgia, serif',
    mono: 'Consolas, "Cascadia Mono", "Roboto Mono", "Droid Sans Mono", monospace'
  };
  const HEADING = /^#(\s|\d|$)/;          // "# Title", "#1 Title" (not "#include")
  const STORE_KEY = 'answerSheetMaker.v1';

  // ---------------------------------------------------------------- helpers
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const fmt = n => String(Math.round(n * 100) / 100);

  // ---------------------------------------------------------------- storage
  let store;
  function loadStore() {
    try { store = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { store = null; }
    if (!store || !store.docs || !Object.keys(store.docs).length) {
      const d = newDoc('My answer sheet');
      store = { current: d.id, docs: { [d.id]: d } };
    }
    if (!store.docs[store.current]) store.current = Object.keys(store.docs)[0];
    Object.values(store.docs).forEach(d => { d.settings = Object.assign({}, DEFAULTS, d.settings); });
  }
  function newDoc(name) {
    return { id: uid(), name, updated: Date.now(), answers: [], settings: Object.assign({}, DEFAULTS) };
  }
  const saveNow = () => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
    catch (e) { toast('Could not save: storage is full'); }
  };
  const saveSoon = debounce(saveNow, 300);
  const doc = () => store.docs[store.current];
  function touch() { doc().updated = Date.now(); saveSoon(); relayoutSoon(); }

  // ---------------------------------------------------------------- text helpers
  function toLines(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    while (lines.length && !lines[0].trim()) lines.shift();
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    return lines.map(t => ({ t, h: HEADING.test(t) }));
  }
  function titleOf(text) {
    const first = toLines(text)[0];
    if (!first) return 'Empty answer';
    return first.t.replace(/^#+\s*/, '').trim() || 'Untitled';
  }
  function snippetOf(text) {
    return toLines(text).slice(1, 3).map(l => l.t).join('\n');
  }

  // ---------------------------------------------------------------- layout engine
  // Applies the sheet's settings as CSS variables on an element.
  function applyVars(node, s) {
    const st = node.style;
    st.setProperty('--rows', s.rows);
    st.setProperty('--cols', s.cols);
    st.setProperty('--fs', s.fontSize + 'pt');
    st.setProperty('--lh', s.lineHeight);
    st.setProperty('--ff', FONTS[s.font] || FONTS.sans);
    st.setProperty('--fw', s.bold ? 700 : 400);
    st.setProperty('--hw', s.boldHeadings ? 800 : (s.bold ? 700 : 400));
    st.setProperty('--gap', s.gap);
    st.setProperty('--pm', s.margin + 'mm');
    st.setProperty('--pad', s.padding + 'mm');
    st.setProperty('--bw', s.border + 'mm');
  }

  // Grid cell (1-based row/col) of box number i on its page.
  function cellOf(i, s) {
    const k = i % (s.rows * s.cols);
    return s.order === 'cols'
      ? { r: (k % s.rows) + 1, c: Math.floor(k / s.rows) + 1 }
      : { r: Math.floor(k / s.cols) + 1, c: (k % s.cols) + 1 };
  }

  function makePage(s) {
    const page = el('div', 'page');
    applyVars(page, s);
    const grid = el('div', 'grid');
    page.appendChild(grid);
    return { page, grid };
  }
  function makeBox(i, s) {
    const { r, c } = cellOf(i, s);
    const box = el('div', 'box');
    box.style.gridRow = r;
    box.style.gridColumn = c;
    if (c === s.cols) box.classList.add('last-col');
    if (r === s.rows) box.classList.add('last-row');
    const text = el('div', 'box-text');
    box.appendChild(text);
    return { box, text };
  }
  function lineNode(line, ai) {
    const n = el('div', line.h ? 'ln h' : 'ln', line.t);
    n.dataset.ai = ai;
    return n;
  }

  // Measures with a real (hidden) page so sizes match the printed page exactly.
  // The top-left box has borders on both sides, so it is the smallest box: what fits there fits everywhere.
  function layout(answers, s) {
    const root = $('#measureRoot');
    root.innerHTML = '';
    const { page, grid } = makePage(s);
    const probe = makeBox(0, s);
    probe.box.style.gridRow = 1; probe.box.style.gridColumn = 1;
    probe.box.classList.remove('last-col', 'last-row');
    if (s.cols === 1) probe.box.classList.add('last-col');
    if (s.rows === 1) probe.box.classList.add('last-row');
    grid.appendChild(probe.box);
    root.appendChild(page);
    const m = probe.text;
    const fits = () => m.scrollHeight <= m.clientHeight + 0.5;

    const boxes = [];
    const where = answers.map(() => []);
    let cur;
    const newBox = () => { cur = { segs: [] }; boxes.push(cur); m.innerHTML = ''; };
    const startSeg = (ai) => {
      const seg = { ai, lines: [], gap: cur.segs.length > 0 && s.gap > 0, nodes: [] };
      if (seg.gap) { const g = el('div', 'gap'); m.appendChild(g); seg.nodes.push(g); }
      cur.segs.push(seg);
      return seg;
    };
    const dropSeg = (seg) => {
      seg.nodes.forEach(n => n.remove());
      cur.segs.splice(cur.segs.indexOf(seg), 1);
    };
    const addLine = (seg, line) => {
      const n = lineNode(line, seg.ai);
      m.appendChild(n);
      if (fits()) { seg.lines.push(line); seg.nodes.push(n); return true; }
      n.remove();
      return false;
    };

    newBox();
    answers.forEach((a, ai) => {
      const lines = toLines(a.text);
      if (!lines.length) return;
      if (s.newBoxEach && cur.segs.length) newBox();
      let seg = startSeg(ai);
      let i = 0;
      let guard = 0;
      while (i < lines.length && guard++ < 100000) {
        const line = lines[i];
        if (addLine(seg, line)) { i++; continue; }
        const firstInBox = cur.segs[0] === seg;
        if (!seg.lines.length && firstInBox) {
          // A single line taller than a whole box: cut it into pieces.
          let lo = 1, hi = line.t.length - 1, best = 1;
          const n = lineNode({ t: '', h: line.h }, ai);
          m.appendChild(n);
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            n.textContent = line.t.slice(0, mid);
            if (fits()) { best = mid; lo = mid + 1; } else hi = mid - 1;
          }
          n.remove();
          const head = { t: line.t.slice(0, best), h: line.h };
          addLine(seg, head) || (m.appendChild(lineNode(head, ai)), seg.lines.push(head));
          lines[i] = { t: line.t.slice(best), h: line.h };
          newBox(); seg = startSeg(ai);
          continue;
        }
        if (seg.lines.length && !firstInBox && seg.lines.every(l => l.h)) {
          // Keep a heading together with the first line of its answer.
          const moved = seg.lines;
          dropSeg(seg); newBox(); seg = startSeg(ai);
          moved.forEach(l => addLine(seg, l));
          continue;
        }
        if (!seg.lines.length) dropSeg(seg);
        newBox(); seg = startSeg(ai);
      }
    });
    if (boxes.length > 1 && !cur.segs.length) boxes.pop();

    boxes.forEach((b, bi) => b.segs.forEach(sg => { if (!where[sg.ai].includes(bi)) where[sg.ai].push(bi); }));
    root.innerHTML = '';
    const perPage = s.rows * s.cols;
    const used = boxes.filter(b => b.segs.length).length;
    return { boxes, where, perPage, pages: Math.max(1, Math.ceil(boxes.length / perPage)), used };
  }

  function renderPages(L, s) {
    const wrap = $('#pages');
    wrap.innerHTML = '';
    for (let p = 0; p < L.pages; p++) {
      const { page, grid } = makePage(s);
      for (let k = 0; k < L.perPage; k++) {
        const bi = p * L.perPage + k;
        const { box, text } = makeBox(bi, s);
        const b = L.boxes[bi];
        box.dataset.box = bi;
        if (!b || !b.segs.length) box.classList.add('empty-box');
        else b.segs.forEach(sg => {
          if (sg.gap) text.appendChild(el('div', 'gap'));
          sg.lines.forEach(l => text.appendChild(lineNode(l, sg.ai)));
        });
        grid.appendChild(box);
      }
      wrap.appendChild(page);
    }
    wrap.style.setProperty('--zoom', zoom);
    $('#pageInfo').textContent = L.pages === 1 ? '1 page' : L.pages + ' pages';
  }

  // ---------------------------------------------------------------- state & rendering
  let L = null;
  let zoom = 0.45;
  let zoomSet = false;

  function describeWhere(boxIdx) {
    if (!boxIdx || !boxIdx.length || !L) return '';
    const per = L.perPage;
    const pg = i => Math.floor(i / per) + 1;
    const bx = i => (i % per) + 1;
    const a = boxIdx[0], b = boxIdx[boxIdx.length - 1];
    if (a === b) return `Page ${pg(a)} · Box ${bx(a)}`;
    if (pg(a) === pg(b)) return `Page ${pg(a)} · Boxes ${bx(a)}–${bx(b)}`;
    return `Page ${pg(a)} Box ${bx(a)} → Page ${pg(b)} Box ${bx(b)}`;
  }

  function relayout() {
    const d = doc();
    L = layout(d.answers, d.settings);
    renderPages(L, d.settings);
    renderList();
    if (editing) updateEditorFit();
  }
  const relayoutSoon = debounce(relayout, 150);

  function renderList() {
    const d = doc();
    $('#docName').textContent = d.name;
    const list = $('#answerList');
    list.innerHTML = '';
    const n = d.answers.length;
    $('#emptyState').classList.toggle('show', n === 0);
    $('#summary').style.display = n ? '' : 'none';
    if (L && n) {
      const free = L.pages * L.perPage - L.boxes.length;
      $('#summary').innerHTML = '';
      [[n, n === 1 ? 'answer' : 'answers'], [L.used, 'boxes filled'], [L.pages, L.pages === 1 ? 'page' : 'pages'], [free, 'boxes free']]
        .forEach(([v, t]) => { const p = el('span', 'pill'); p.append(el('b', null, v), ' ' + t); $('#summary').appendChild(p); });
    }
    d.answers.forEach((a, i) => {
      const card = el('div', 'answer');
      card.dataset.id = a.id;
      card.appendChild(el('div', 'num', i + 1));
      const body = el('button', 'body');
      body.appendChild(el('div', 'title', titleOf(a.text)));
      const snip = snippetOf(a.text);
      if (snip) body.appendChild(el('div', 'snippet', snip));
      const w = el('div', 'where');
      const desc = L ? describeWhere(L.where[i]) : '';
      if (desc) w.appendChild(el('span', 'tag', desc));
      if (L && L.where[i] && L.where[i].length > 2) w.appendChild(el('span', 'tag warn', `long: uses ${L.where[i].length} boxes`));
      body.appendChild(w);
      body.addEventListener('click', () => openEditor(a.id));
      card.appendChild(body);
      const moves = el('div', 'moves');
      const up = el('button'); up.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>';
      const dn = el('button'); dn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
      up.setAttribute('aria-label', 'Move up'); dn.setAttribute('aria-label', 'Move down');
      up.disabled = i === 0; dn.disabled = i === n - 1;
      up.onclick = () => move(i, -1);
      dn.onclick = () => move(i, 1);
      moves.append(up, dn);
      card.appendChild(moves);
      list.appendChild(card);
    });
  }

  function move(i, dir) {
    const a = doc().answers;
    const j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    touch(); relayout();
    const card = $(`.answer[data-id="${a[j].id}"]`);
    if (card) { card.classList.add('flash'); card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }

  // ---------------------------------------------------------------- tabs
  let activeTab = 'tabAnswers';
  function showTab(id) {
    activeTab = id;
    $$('.tab').forEach(t => t.classList.toggle('active', t.id === id));
    $$('.bottomnav button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
    $('#fab').classList.toggle('hide', id === 'tabSettings');
    if (id === 'tabPreview' && !zoomSet) fitZoom();
    window.scrollTo(0, 0);
  }
  $$('.bottomnav button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  function fitZoom() {
    const avail = Math.min(window.innerWidth, 760) - 28;
    const pagePx = 210 * 96 / 25.4;
    zoom = Math.max(0.2, Math.min(1.5, avail / pagePx));
    $('#pages').style.setProperty('--zoom', zoom);
  }
  function setZoom(f) {
    zoomSet = true;
    zoom = Math.max(0.2, Math.min(2, zoom * f));
    $('#pages').style.setProperty('--zoom', zoom);
  }
  $('#zoomIn').onclick = () => setZoom(1.25);
  $('#zoomOut').onclick = () => setZoom(0.8);

  $('#pages').addEventListener('click', e => {
    const line = e.target.closest('[data-ai]');
    const box = e.target.closest('.box');
    let ai = line ? +line.dataset.ai : null;
    if (ai == null && box && L) {
      const b = L.boxes[+box.dataset.box];
      if (b && b.segs.length) ai = b.segs[0].ai;
    }
    if (ai != null && doc().answers[ai]) openEditor(doc().answers[ai].id);
  });

  // ---------------------------------------------------------------- sheets / dialogs
  const openSheet = id => { $('#' + id).classList.add('open'); };
  const closeSheet = id => { $('#' + id).classList.remove('open'); };
  $$('.sheet-backdrop').forEach(b => {
    b.addEventListener('click', e => { if (e.target === b || e.target.closest('[data-close]')) b.classList.remove('open'); });
  });

  let dlgResolve = null;
  function ask({ title, text = '', input = null, ok = 'OK', danger = false }) {
    $('#dlgTitle').textContent = title;
    $('#dlgText').textContent = text;
    const inp = $('#dlgInput');
    inp.hidden = input == null;
    inp.value = input || '';
    $('#dlgOk').textContent = ok;
    $('#dlgOk').style.background = danger ? 'var(--danger)' : '';
    $('#dialog').classList.add('open');
    if (input != null) setTimeout(() => { inp.focus(); inp.select(); }, 60);
    return new Promise(res => { dlgResolve = res; });
  }
  function closeDialog(val) {
    $('#dialog').classList.remove('open');
    if (dlgResolve) { const r = dlgResolve; dlgResolve = null; r(val); }
  }
  $('#dlgOk').onclick = () => closeDialog($('#dlgInput').hidden ? true : $('#dlgInput').value);
  $('#dlgCancel').onclick = () => closeDialog(null);
  $('#dlgInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#dlgOk').click(); });
  $('#dialog').addEventListener('click', e => { if (e.target.id === 'dialog') closeDialog(null); });

  let snackTimer;
  function toast(text, action, fn) {
    $('#snackText').textContent = text;
    const b = $('#snackAction');
    b.textContent = action || '';
    b.onclick = () => { $('#snackbar').classList.remove('show'); fn && fn(); };
    $('#snackbar').classList.add('show');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => $('#snackbar').classList.remove('show'), action ? 5000 : 2500);
  }

  // ---------------------------------------------------------------- add actions
  $('#fab').onclick = () => {
    if (activeTab === 'tabSettings') return;
    openSheet('addMenu');
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    closeSheet('addMenu');
    if (a.dataset.action === 'new') openEditor(null);
    if (a.dataset.action === 'paste') openPaste('');
    if (a.dataset.action === 'import') $('#fileInput').click();
  });

  $('#fileInput').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => openPaste(String(r.result || ''));
    r.onerror = () => toast('Could not read that file');
    r.readAsText(f);
  });

  // ---------------------------------------------------------------- paste many
  let splitMode = 'hash';
  function splitText(text, mode) {
    const clean = String(text || '').replace(/\r\n?/g, '\n');
    if (!clean.trim()) return [];
    if (mode === 'one') return [clean.trim()];
    if (mode === 'blank') return clean.split(/\n\s*\n/).map(t => t.replace(/^\n+|\s+$/g, '')).filter(t => t.trim());
    const out = [];
    let cur = [];
    // A "# Title" line starts a new answer only at the top or after an empty line,
    // so code comments such as "# Method 1" inside an answer stay in that answer.
    let prevBlank = true;
    clean.split('\n').forEach(line => {
      if (HEADING.test(line) && prevBlank && cur.some(l => l.trim())) { out.push(cur.join('\n')); cur = []; }
      cur.push(line);
      prevBlank = !line.trim();
    });
    if (cur.some(l => l.trim())) out.push(cur.join('\n'));
    return out.map(t => t.replace(/^\n+|\s+$/g, ''));
  }
  function updatePasteCount() {
    const n = splitText($('#pasteText').value, splitMode).length;
    $('#pasteCount').textContent = n === 1 ? '1 answer found' : n + ' answers found';
    $('#pasteAdd').textContent = n ? `Add ${n} answer${n === 1 ? '' : 's'}` : 'Add answers';
    $('#pasteAdd').disabled = !n;
    $('#pasteAdd').style.opacity = n ? '' : '.5';
  }
  function openPaste(text) {
    $('#pasteText').value = text;
    updatePasteCount();
    openSheet('pasteSheet');
    if (!text) setTimeout(() => $('#pasteText').focus(), 250);
  }
  $('#pasteText').addEventListener('input', updatePasteCount);
  $$('#splitMode button').forEach(b => b.addEventListener('click', () => {
    splitMode = b.dataset.value;
    $$('#splitMode button').forEach(x => x.classList.toggle('on', x === b));
    updatePasteCount();
  }));
  $('#pasteAdd').onclick = () => {
    const parts = splitText($('#pasteText').value, splitMode);
    if (!parts.length) return;
    parts.forEach(t => doc().answers.push({ id: uid(), text: t }));
    closeSheet('pasteSheet');
    touch(); relayout();
    toast(`${parts.length} answer${parts.length === 1 ? '' : 's'} added`);
  };

  // ---------------------------------------------------------------- editor
  let editing = null;        // answer id being edited
  let editingIsNew = false;
  function openEditor(id) {
    const d = doc();
    if (id == null) {
      const a = { id: uid(), text: '' };
      d.answers.push(a);
      id = a.id; editingIsNew = true;
    } else editingIsNew = false;
    editing = id;
    const a = d.answers.find(x => x.id === id);
    $('#edText').value = a.text;
    $('#editor').classList.add('open');
    updateEditorFit();
    setTimeout(() => { if (editingIsNew) $('#edText').focus(); }, 260);
  }
  function updateEditorFit() {
    const d = doc();
    const i = d.answers.findIndex(x => x.id === editing);
    if (i < 0) return;
    $('#edHeading').textContent = `Answer ${i + 1}: ${titleOf(d.answers[i].text)}`;
    const desc = L && L.where[i] ? describeWhere(L.where[i]) : '';
    $('#edFit').textContent = desc || 'Start typing…';
  }
  function closeEditor() {
    if (!editing) return;
    const d = doc();
    const i = d.answers.findIndex(x => x.id === editing);
    if (i >= 0 && !d.answers[i].text.trim()) { d.answers.splice(i, 1); touch(); }
    editing = null;
    $('#edText').blur();
    $('#editor').classList.remove('open');
    relayout();
  }
  $('#edBack').onclick = closeEditor;
  $('#edText').addEventListener('input', () => {
    const a = doc().answers.find(x => x.id === editing);
    if (!a) return;
    a.text = $('#edText').value;
    touch();
  });
  $('#edDelete').onclick = async () => {
    const d = doc();
    const i = d.answers.findIndex(x => x.id === editing);
    if (i < 0) return;
    const removed = d.answers[i];
    if (!removed.text.trim()) { closeEditor(); return; }
    d.answers.splice(i, 1);
    editing = null;
    $('#editor').classList.remove('open');
    touch(); relayout();
    toast('Answer deleted', 'Undo', () => { d.answers.splice(i, 0, removed); touch(); relayout(); });
  };
  // Quick keys for code symbols that phone keyboards hide.
  $('#keyrow').addEventListener('mousedown', e => e.preventDefault());
  $('#keyrow').addEventListener('click', e => {
    const b = e.target.closest('[data-ins]');
    if (!b) return;
    const ta = $('#edText');
    ta.focus();
    const ins = b.dataset.ins;
    const ok = document.execCommand && document.execCommand('insertText', false, ins);
    if (!ok) {
      const s = ta.selectionStart, en = ta.selectionEnd;
      ta.value = ta.value.slice(0, s) + ins + ta.value.slice(en);
      ta.selectionStart = ta.selectionEnd = s + ins.length;
      ta.dispatchEvent(new Event('input'));
    }
  });
  $('#edText').addEventListener('keydown', e => {
    if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); }
  });

  // ---------------------------------------------------------------- settings
  function renderSettings() {
    const s = doc().settings;
    $$('.stepper').forEach(st => {
      const k = st.dataset.key, min = +st.dataset.min, max = +st.dataset.max;
      st.querySelector('output').textContent = fmt(s[k]);
      st.querySelector('.minus').disabled = s[k] <= min + 1e-9;
      st.querySelector('.plus').disabled = s[k] >= max - 1e-9;
    });
    $$('.chips[data-key]').forEach(c => $$('button', c).forEach(b => b.classList.toggle('on', b.dataset.value === s[c.dataset.key])));
    $$('input[type=checkbox][data-key]').forEach(i => { i.checked = !!s[i.dataset.key]; });
    const mg = $('#miniGrid');
    mg.style.gridTemplateColumns = `repeat(${s.cols}, 1fr)`;
    mg.style.gridTemplateRows = `repeat(${s.rows}, 1fr)`;
    mg.innerHTML = '';
    const cells = s.rows * s.cols;
    for (let k = 0; k < cells; k++) {
      const c = el('div');
      const { r, c: col } = cellOf(k, s);
      c.style.gridRow = r; c.style.gridColumn = col;
      mg.appendChild(c);
    }
  }
  function changeSetting(k, v) {
    doc().settings[k] = v;
    renderSettings();
    touch();
  }
  $$('.stepper').forEach(st => {
    const minus = el('button', 'minus', '−');
    const out = el('output');
    const plus = el('button', 'plus', '+');
    st.append(minus, out, plus);
    const k = st.dataset.key, min = +st.dataset.min, max = +st.dataset.max, step = +st.dataset.step;
    const bump = d => changeSetting(k, Math.round(Math.min(max, Math.max(min, doc().settings[k] + d * step)) * 100) / 100);
    minus.onclick = () => bump(-1);
    plus.onclick = () => bump(1);
  });
  $$('.chips[data-key]').forEach(c => $$('button', c).forEach(b => b.addEventListener('click', () => changeSetting(c.dataset.key, b.dataset.value))));
  $$('input[type=checkbox][data-key]').forEach(i => i.addEventListener('change', () => changeSetting(i.dataset.key, i.checked)));
  $('#btnResetSettings').onclick = () => {
    doc().settings = Object.assign({}, DEFAULTS);
    renderSettings(); touch();
    toast('Layout reset to 4 × 5 boxes, 10 pt');
  };

  // ---------------------------------------------------------------- sheets (documents)
  function renderDocs() {
    const list = $('#docList');
    list.innerHTML = '';
    Object.values(store.docs).sort((a, b) => b.updated - a.updated).forEach(d => {
      const row = el('div', 'doc' + (d.id === store.current ? ' current' : ''));
      const open = el('button', 'open');
      open.appendChild(el('b', null, d.name));
      const n = d.answers.length;
      open.appendChild(el('small', null, `${n} answer${n === 1 ? '' : 's'} · ${d.settings.rows}×${d.settings.cols} boxes · ${new Date(d.updated).toLocaleDateString()}`));
      open.onclick = () => { store.current = d.id; saveNow(); closeSheet('docsSheet'); zoomSet = false; refreshAll(); };
      const dup = el('button', 'icon-btn');
      dup.setAttribute('aria-label', 'Duplicate');
      dup.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 8h12v12H8zM4 16V4h12"/></svg>';
      dup.onclick = () => {
        const c = JSON.parse(JSON.stringify(d));
        c.id = uid(); c.name = d.name + ' (copy)'; c.updated = Date.now();
        c.answers.forEach(a => { a.id = uid(); });
        store.docs[c.id] = c; saveNow(); renderDocs();
      };
      const del = el('button', 'icon-btn');
      del.setAttribute('aria-label', 'Delete sheet');
      del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>';
      del.onclick = async () => {
        const yes = await ask({ title: 'Delete this sheet?', text: `"${d.name}" and its ${n} answer${n === 1 ? '' : 's'} will be removed from this phone. This cannot be undone.`, ok: 'Delete', danger: true });
        if (!yes) return;
        delete store.docs[d.id];
        if (!Object.keys(store.docs).length) { const f = newDoc('My answer sheet'); store.docs[f.id] = f; }
        if (!store.docs[store.current]) store.current = Object.values(store.docs).sort((a, b) => b.updated - a.updated)[0].id;
        saveNow(); renderDocs(); refreshAll();
      };
      row.append(open, dup, del);
      list.appendChild(row);
    });
  }
  $('#btnDocs').onclick = () => { renderDocs(); openSheet('docsSheet'); };
  $('#docNew').onclick = async () => {
    const name = await ask({ title: 'New sheet', text: 'Give it a name, for example the subject.', input: 'Answer sheet ' + (Object.keys(store.docs).length + 1), ok: 'Create' });
    if (!name || !name.trim()) return;
    const d = newDoc(name.trim());
    d.settings = Object.assign({}, doc().settings);   // keep the layout you are used to
    store.docs[d.id] = d; store.current = d.id;
    saveNow(); closeSheet('docsSheet'); showTab('tabAnswers'); refreshAll();
  };
  $('#btnRename').onclick = async () => {
    const name = await ask({ title: 'Rename sheet', input: doc().name, ok: 'Save' });
    if (!name || !name.trim()) return;
    doc().name = name.trim(); touch(); renderList();
  };

  // ---------------------------------------------------------------- PDF
  $('#btnPdf').onclick = () => {
    if (!doc().answers.some(a => a.text.trim())) { toast('Add some answers first'); return; }
    relayout();
    const name = doc().name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Answer sheet';
    if (window.AndroidBridge && window.AndroidBridge.printPdf) {
      window.AndroidBridge.printPdf(name);
    } else {
      const old = document.title;
      document.title = name;
      window.print();
      setTimeout(() => { document.title = old; }, 500);
    }
  };

  // ---------------------------------------------------------------- back button (called by Android)
  window.handleBack = function () {
    if ($('#dialog').classList.contains('open')) { closeDialog(null); return true; }
    const open = $$('.sheet-backdrop.open');
    if (open.length) { open.forEach(s => s.classList.remove('open')); return true; }
    if (editing) { closeEditor(); return true; }
    if (activeTab !== 'tabAnswers') { showTab('tabAnswers'); return true; }
    return false;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') window.handleBack(); });

  // ---------------------------------------------------------------- start
  function refreshAll() { renderSettings(); relayout(); }
  window.addEventListener('resize', debounce(() => { if (!zoomSet) fitZoom(); }, 200));
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  loadStore();
  fitZoom();
  refreshAll();
})();
