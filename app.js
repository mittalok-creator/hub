/* -----------------------------------------------------------------
   Hub — main app logic
   Local-first: state persists to localStorage on this device only.
   No network calls except loading fonts + icons on first visit.
   ----------------------------------------------------------------- */
'use strict';

const STORAGE_KEY = 'hub.v1.state';
const SETTINGS_KEY = 'hub.v1.settings';

/* -------- File type presets -------- */
const TYPE_META = {
  sheet:  { icon: 'ti-table',           bg: '#1F3320', fg: '#8FD498' },
  doc:    { icon: 'ti-file-text',       bg: '#1D2937', fg: '#8FB6E8' },
  pdf:    { icon: 'ti-file-type-pdf',   bg: '#33201F', fg: '#E89898' },
  image:  { icon: 'ti-photo',           bg: '#33291C', fg: '#E8B98A' },
  link:   { icon: 'ti-link',            bg: '#29223A', fg: '#B4A6F0' },
  other:  { icon: 'ti-file',            bg: '#252525', fg: '#B0B0B0' },
};
/* Light-mode overrides for icon tints */
const TYPE_META_LIGHT = {
  sheet:  { bg: '#E5F0E4', fg: '#3E7A3F' },
  doc:    { bg: '#E2ECF7', fg: '#22548E' },
  pdf:    { bg: '#F7E3E3', fg: '#983A3A' },
  image:  { bg: '#F5E9D6', fg: '#7A4B0E' },
  link:   { bg: '#E9E3F5', fg: '#4B3D8A' },
  other:  { bg: '#EAE5DA', fg: '#5F5A50' },
};

const CLOUD_META = {
  'onedrive-personal': { label: 'Personal OneDrive', color: '#4E8DF5' },
  'onedrive-office':   { label: 'Office OneDrive',   color: '#8B7DF5' },
  'drive':             { label: 'Google Drive',      color: '#5EBB63' },
  'local':             { label: 'Device',            color: '#A29E97' },
};

/* -------- Utilities -------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const uuid = () => (crypto?.randomUUID?.() ??
  ('id_' + Math.random().toString(36).slice(2) + Date.now().toString(36)));

const escapeHtml = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => (
  { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]
));

function timeAgo(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return `${d}d ago`;
  if (d < 30) return `${Math.floor(d/7)}w ago`;
  if (d < 365) return `${Math.floor(d/30)}mo ago`;
  return `${Math.floor(d/365)}y ago`;
}

function getTypeMeta(type) {
  const theme = document.documentElement.getAttribute('data-theme');
  const isLight = theme === 'light' ||
    (theme === 'auto' && matchMedia('(prefers-color-scheme: light)').matches) ||
    (!theme && matchMedia('(prefers-color-scheme: light)').matches);
  const base = TYPE_META[type] || TYPE_META.other;
  if (isLight) {
    const l = TYPE_META_LIGHT[type] || TYPE_META_LIGHT.other;
    return { icon: base.icon, bg: l.bg, fg: l.fg };
  }
  return base;
}

/* -------- State -------- */
const state = {
  files: [],
  filter: 'all',
  query: '',
  editingId: null,
};

const settings = {
  theme: 'auto',
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.files)) state.files = parsed.files;
    }
  } catch (e) {
    console.warn('Could not load saved state:', e);
  }
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) Object.assign(settings, JSON.parse(raw));
  } catch (e) { /* noop */ }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ files: state.files }));
  } catch (e) {
    toast('Could not save — storage is full or blocked.');
  }
}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}

/* -------- Seed data on first launch -------- */
function seedIfEmpty() {
  if (state.files.length > 0) return;
  const now = Date.now();
  state.files = [
    { id: uuid(), name: 'Office Master Sheet', url: 'https://onedrive.live.com/', cloud: 'onedrive-office', type: 'sheet', tags: ['office','sheet'], pinned: true, protected: false, createdAt: now - 8*864e5, lastOpenedAt: now - 18*36e5, openCount: 34 },
    { id: uuid(), name: 'Personal Budget 2026', url: 'https://onedrive.live.com/', cloud: 'onedrive-personal', type: 'sheet', tags: ['budget','personal'], pinned: true, protected: false, createdAt: now - 30*864e5, lastOpenedAt: now - 1*864e5, openCount: 12 },
    { id: uuid(), name: 'Aadhar + PAN scans', url: 'https://drive.google.com/', cloud: 'drive', type: 'pdf', tags: ['id','vault'], pinned: true, protected: true, createdAt: now - 90*864e5, lastOpenedAt: now - 20*864e5, openCount: 3 },
    { id: uuid(), name: 'Resume Final v4', url: 'https://drive.google.com/', cloud: 'drive', type: 'doc', tags: ['personal','doc'], pinned: true, protected: false, createdAt: now - 12*864e5, lastOpenedAt: now - 3*864e5, openCount: 8 },
    { id: uuid(), name: 'Vendor Dashboard', url: 'https://docs.google.com/spreadsheets/', cloud: 'drive', type: 'link', tags: ['office','dashboard'], pinned: true, protected: false, createdAt: now - 5*864e5, lastOpenedAt: now - 4*36e5, openCount: 22 },
    { id: uuid(), name: 'Signature.jpg', url: 'https://onedrive.live.com/', cloud: 'onedrive-personal', type: 'image', tags: ['scan'], pinned: true, protected: false, createdAt: now - 60*864e5, lastOpenedAt: now - 30*864e5, openCount: 2 },
    { id: uuid(), name: 'Client Contracts', url: 'https://onedrive.live.com/', cloud: 'onedrive-office', type: 'pdf', tags: ['office'], pinned: false, protected: false, createdAt: now - 15*864e5, lastOpenedAt: now - 7*864e5, openCount: 5 },
    { id: uuid(), name: 'Team Roster', url: 'https://docs.google.com/', cloud: 'drive', type: 'sheet', tags: ['office'], pinned: false, protected: false, createdAt: now - 20*864e5, lastOpenedAt: now - 12*36e5, openCount: 18 },
    { id: uuid(), name: 'Meeting Notes.txt', url: '', cloud: 'local', type: 'doc', tags: [], pinned: false, protected: false, createdAt: now - 2*864e5, lastOpenedAt: now - 6*36e5, openCount: 4 },
    { id: uuid(), name: 'Q3 Report', url: 'https://onedrive.live.com/', cloud: 'onedrive-office', type: 'sheet', tags: ['office','report'], pinned: false, protected: true, createdAt: now - 90*864e5, lastOpenedAt: now - 4*864e5, openCount: 6 },
  ];
  saveState();
  toast('Sample files loaded — replace with your own via the + button.');
}

/* -------- Filtering & search -------- */
function fileMatches(f) {
  if (state.filter === 'pinned' && !f.pinned) return false;
  if (state.filter !== 'all' && state.filter !== 'pinned' && f.cloud !== state.filter) return false;

  const q = state.query.trim().toLowerCase();
  if (!q) return true;
  const hay = [f.name, f.type, f.cloud, (f.tags||[]).join(' '), f.url].join(' ').toLowerCase();
  return q.split(/\s+/).every(tok => hay.includes(tok));
}

/* -------- Rendering -------- */
function renderGreeting() {
  const h = new Date().getHours();
  const day = new Date().toLocaleDateString(undefined, { weekday: 'long' });
  let g, s;
  const count = state.files.length;
  if (h < 5) {
    g = 'Late night. These were still open.';
    s = `${count} files ready · pick up where you left off`;
  } else if (h < 12) {
    g = 'Good morning. Everything is ready.';
    s = `${day} · ${count} files across your clouds`;
  } else if (h < 17) {
    g = 'Afternoon. Back to the desk?';
    s = `${count} files indexed · recent five surfaced below`;
  } else if (h < 21) {
    g = `${day} evening. One more thing before you close.`;
    s = `${count} files at hand · smart pick highlighted`;
  } else {
    g = 'Night shift. Quiet mode on.';
    s = `${count} files ready · only visible to you`;
  }
  $('#greeting').textContent = g;
  $('#greetingSub').textContent = s;
}

function renderCloudCounts() {
  const container = $('#clouds');
  const counts = state.files.reduce((acc, f) => {
    acc.all++;
    if (f.pinned) acc.pinned++;
    if (CLOUD_META[f.cloud]) acc[f.cloud] = (acc[f.cloud] || 0) + 1;
    return acc;
  }, { all: 0, pinned: 0 });
  $$('.cloud-pill', container).forEach(pill => {
    const key = pill.dataset.filter;
    pill.classList.toggle('active', state.filter === key);
    pill.setAttribute('aria-selected', state.filter === key ? 'true' : 'false');
  });
}

function pickHeroFile() {
  const cands = state.files.filter(fileMatches).slice();
  if (cands.length === 0) return null;
  const now = Date.now();
  cands.sort((a, b) => {
    const scoreA = (a.pinned ? 100 : 0) + Math.log((a.openCount || 0) + 1) * 10 - Math.min(30, (now - (a.lastOpenedAt || 0)) / 864e5);
    const scoreB = (b.pinned ? 100 : 0) + Math.log((b.openCount || 0) + 1) * 10 - Math.min(30, (now - (b.lastOpenedAt || 0)) / 864e5);
    return scoreB - scoreA;
  });
  return cands[0];
}

function renderHero() {
  const el = $('#heroSection');
  const f = pickHeroFile();
  if (!f) { el.innerHTML = ''; return; }
  const t = getTypeMeta(f.type);
  const cloud = CLOUD_META[f.cloud] || CLOUD_META.local;
  const last = f.lastOpenedAt ? `Opened ${timeAgo(f.lastOpenedAt)}` : 'Not opened yet';
  el.innerHTML = `
    <div class="hero-card" data-id="${f.id}" role="button" tabindex="0" aria-label="Open ${escapeHtml(f.name)}">
      <span class="hero-badge"><i class="ti ti-sparkles" aria-hidden="true"></i> Smart pick</span>
      <div class="hero-icon" style="background:${t.bg};color:${t.fg}">
        <i class="ti ${t.icon}" aria-hidden="true"></i>
      </div>
      <div class="hero-body">
        <p class="hero-name">${escapeHtml(f.name)}</p>
        <p class="hero-meta">
          <span class="cloud-dot" style="background:${cloud.color}"></span>
          <span>${cloud.label}</span>
          <span>·</span>
          <span>${last}</span>
        </p>
      </div>
      <i class="ti ti-arrow-up-right hero-arrow" aria-hidden="true"></i>
    </div>
  `;
}

function bentoLayoutFor(count) {
  const layouts = {
    0: [],
    1: ['span-4 row-2'],
    2: ['span-4 row-2', 'span-2 row-2'],
    3: ['span-4 row-2', 'span-2', 'span-2'],
    4: ['span-4 row-2', 'span-2', 'span-2', 'span-3'],
    5: ['span-4 row-2', 'span-2', 'span-2', 'span-2', 'span-2'],
    6: ['span-4 row-2', 'span-2', 'span-2', 'span-2', 'span-2', 'span-2'],
  };
  return layouts[Math.min(count, 6)] || layouts[6];
}

function renderBento() {
  const grid = $('#bentoGrid');
  const items = state.files.filter(f => f.pinned && fileMatches(f)).slice(0, 6);
  if (items.length === 0) {
    grid.innerHTML = `
      <div class="empty" style="grid-column: 1 / -1">
        <p class="empty-title">Nothing pinned yet.</p>
        <p class="empty-sub">Tap the pin on any file to bring it up here for one-glance access.</p>
      </div>`;
    return;
  }
  const layout = bentoLayoutFor(items.length);
  grid.innerHTML = items.map((f, i) => {
    const t = getTypeMeta(f.type);
    const cloud = CLOUD_META[f.cloud] || CLOUD_META.local;
    return `
      <div class="bento-card ${layout[i]}" data-id="${f.id}" role="listitem button" tabindex="0" aria-label="Open ${escapeHtml(f.name)}">
        <div class="bento-top">
          <div class="bento-icon" style="background:${t.bg};color:${t.fg}">
            <i class="ti ${t.icon}" aria-hidden="true"></i>
          </div>
          <span class="bento-dot" style="background:${cloud.color}" title="${cloud.label}"></span>
        </div>
        <div class="bento-body">
          <p class="bento-name">${escapeHtml(f.name)}</p>
          <p class="bento-meta">${cloud.label}${f.protected ? ' · locked' : ''}</p>
        </div>
        <div class="bento-actions">
          <button class="icon-btn edit-btn" data-id="${f.id}" title="Edit" aria-label="Edit ${escapeHtml(f.name)}">
            <i class="ti ti-pencil" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderRecent() {
  const strip = $('#recentStrip');
  const items = state.files
    .filter(f => f.lastOpenedAt && fileMatches(f))
    .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))
    .slice(0, 8);

  if (items.length === 0) {
    strip.innerHTML = '<p class="empty-sub" style="padding:6px 4px">Open a file to start building your recents.</p>';
    return;
  }
  strip.innerHTML = items.map(f => {
    const t = getTypeMeta(f.type);
    return `
      <div class="recent-card" data-id="${f.id}" role="listitem button" tabindex="0" aria-label="Open ${escapeHtml(f.name)}">
        <div class="recent-icon" style="background:${t.bg};color:${t.fg}">
          <i class="ti ${t.icon}" aria-hidden="true"></i>
        </div>
        <p class="recent-name">${escapeHtml(f.name)}</p>
        <p class="recent-time">${timeAgo(f.lastOpenedAt)}</p>
      </div>
    `;
  }).join('');
}

function renderList() {
  const list = $('#fileList');
  const items = state.files.filter(fileMatches);
  $('#allCount').textContent = `${items.length}`;
  if (items.length === 0) {
    list.innerHTML = `
      <div class="empty">
        <p class="empty-title">Nothing matches.</p>
        <p class="empty-sub">Try a different search, or clear the cloud filter.</p>
      </div>`;
    return;
  }
  list.innerHTML = items.map(f => {
    const t = getTypeMeta(f.type);
    const cloud = CLOUD_META[f.cloud] || CLOUD_META.local;
    const chips = [`<span class="chip"><span class="cloud-dot" style="background:${cloud.color}"></span>${cloud.label}</span>`];
    if (f.protected) chips.push(`<span class="chip lock"><i class="ti ti-lock" aria-hidden="true"></i> Locked</span>`);
    if (f.pinned) chips.push(`<span class="chip"><i class="ti ti-pin" aria-hidden="true"></i> Pinned</span>`);
    return `
      <div class="file-row" data-id="${f.id}" role="listitem button" tabindex="0" aria-label="Open ${escapeHtml(f.name)}">
        <div class="file-icon" style="background:${t.bg};color:${t.fg}">
          <i class="ti ${t.icon}" aria-hidden="true"></i>
        </div>
        <div class="file-info">
          <p class="file-name">${escapeHtml(f.name)}</p>
          <p class="file-meta">${chips.join(' ')}${f.lastOpenedAt ? ` <span>· ${timeAgo(f.lastOpenedAt)}</span>` : ''}</p>
        </div>
        <div class="file-actions">
          <button class="icon-btn pin-btn" data-id="${f.id}" title="${f.pinned ? 'Unpin' : 'Pin'}" aria-label="${f.pinned ? 'Unpin' : 'Pin'} ${escapeHtml(f.name)}">
            <i class="ti ${f.pinned ? 'ti-pin-filled' : 'ti-pin'}" aria-hidden="true"></i>
          </button>
          <button class="icon-btn edit-btn" data-id="${f.id}" title="Edit" aria-label="Edit ${escapeHtml(f.name)}">
            <i class="ti ti-pencil" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderStats() {
  const counts = state.files.reduce((acc, f) => {
    acc.total++;
    acc[f.cloud] = (acc[f.cloud] || 0) + 1;
    return acc;
  }, { total: 0 });
  $('#stats').innerHTML = `
    <span class="stats-item"><span class="stats-num">${counts.total}</span> total</span>
    <span class="stats-item"><span class="cloud-dot" style="background:${CLOUD_META['onedrive-personal'].color}"></span><span class="stats-num">${counts['onedrive-personal'] || 0}</span> personal</span>
    <span class="stats-item"><span class="cloud-dot" style="background:${CLOUD_META['onedrive-office'].color}"></span><span class="stats-num">${counts['onedrive-office'] || 0}</span> office</span>
    <span class="stats-item"><span class="cloud-dot" style="background:${CLOUD_META['drive'].color}"></span><span class="stats-num">${counts['drive'] || 0}</span> drive</span>
    <span class="stats-item"><i class="ti ti-shield-check" aria-hidden="true"></i> Stored only on this device</span>
  `;
}

function renderAll() {
  renderGreeting();
  renderCloudCounts();
  renderHero();
  renderBento();
  renderRecent();
  renderList();
  renderStats();
}

/* -------- Actions -------- */
function openFile(id) {
  const f = state.files.find(x => x.id === id);
  if (!f) return;
  f.lastOpenedAt = Date.now();
  f.openCount = (f.openCount || 0) + 1;
  saveState();
  renderAll();
  if (f.url && /^https?:\/\//i.test(f.url)) {
    window.open(f.url, '_blank', 'noopener');
  } else if (!f.url) {
    toast('No link saved for this file. Edit it to add one.');
  } else {
    toast('Link looks off. Edit it to fix.');
  }
}

function togglePin(id) {
  const f = state.files.find(x => x.id === id);
  if (!f) return;
  const pinnedCount = state.files.filter(x => x.pinned).length;
  if (!f.pinned && pinnedCount >= 6) {
    toast('Bento holds 6 pins. Unpin one first.');
    return;
  }
  f.pinned = !f.pinned;
  saveState();
  renderAll();
  toast(f.pinned ? 'Pinned to bento.' : 'Unpinned.');
}

function deleteFile(id) {
  const f = state.files.find(x => x.id === id);
  if (!f) return;
  if (!confirm(`Delete "${f.name}"? This only removes the shortcut — the original file stays in ${(CLOUD_META[f.cloud] || CLOUD_META.local).label}.`)) return;
  state.files = state.files.filter(x => x.id !== id);
  saveState();
  renderAll();
  toast('Deleted from Hub. Original file untouched.');
}

/* -------- Modal (add / edit) -------- */
function openModal(id = null) {
  state.editingId = id;
  const isEdit = !!id;
  $('#modalTitle').textContent = isEdit ? 'Edit file' : 'Add a file';
  $('#modalDeleteBtn').hidden = !isEdit;

  const f = isEdit ? state.files.find(x => x.id === id) : {};
  $('#fName').value = f?.name || '';
  $('#fUrl').value = f?.url || '';
  $('#fCloud').value = f?.cloud || 'onedrive-personal';
  $('#fType').value = f?.type || 'sheet';
  $('#fTags').value = (f?.tags || []).join(', ');
  $('#fPinned').checked = !!f?.pinned;
  $('#fProtected').checked = !!f?.protected;

  $('#modalBackdrop').hidden = false;
  setTimeout(() => $('#fName').focus(), 60);
}

function closeModal() {
  $('#modalBackdrop').hidden = true;
  state.editingId = null;
}

function saveFromModal() {
  const name = $('#fName').value.trim();
  const url  = $('#fUrl').value.trim();
  if (!name) { toast('Give the file a name.'); $('#fName').focus(); return; }

  const payload = {
    name,
    url,
    cloud: $('#fCloud').value,
    type:  $('#fType').value,
    tags:  $('#fTags').value.split(',').map(t => t.trim()).filter(Boolean),
    pinned:    $('#fPinned').checked,
    protected: $('#fProtected').checked,
  };

  if (state.editingId) {
    const f = state.files.find(x => x.id === state.editingId);
    Object.assign(f, payload);
    toast('Saved.');
  } else {
    if (payload.pinned && state.files.filter(f => f.pinned).length >= 6) {
      payload.pinned = false;
      toast('Bento is full — added without pin. Unpin something to add here.');
    }
    state.files.unshift({
      id: uuid(),
      ...payload,
      createdAt: Date.now(),
      lastOpenedAt: null,
      openCount: 0,
    });
    toast('Added.');
  }
  saveState();
  closeModal();
  renderAll();
}

/* -------- Settings modal -------- */
function openSettings() { $('#settingsBackdrop').hidden = false; applyThemeButtons(); }
function closeSettings() { $('#settingsBackdrop').hidden = true; }

function applyTheme() {
  const t = settings.theme || 'auto';
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  const meta = t === 'light' ? '#F5F2EB' : '#0F1112';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', meta);
  applyThemeButtons();
}
function applyThemeButtons() {
  $$('.theme-btn').forEach(b => b.classList.toggle('active', b.dataset.theme === settings.theme));
}

function exportJSON() {
  const blob = new Blob([JSON.stringify({ version: 1, files: state.files, exportedAt: Date.now() }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hub-backup-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  toast('Backup downloaded.');
}

function importJSON(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed.files)) throw new Error('Invalid file');
      if (!confirm(`Replace your current ${state.files.length} files with ${parsed.files.length} from the backup?`)) return;
      state.files = parsed.files;
      saveState();
      renderAll();
      closeSettings();
      toast('Restored from backup.');
    } catch (e) {
      toast('That file does not look like a Hub backup.');
    }
  };
  reader.readAsText(file);
}

function resetAll() {
  if (!confirm('Remove every file from this device? There is no undo.')) return;
  state.files = [];
  saveState();
  renderAll();
  closeSettings();
  toast('Reset complete.');
}

/* -------- Toast -------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

/* -------- Event wiring -------- */
function wireEvents() {
  // Search
  $('#search').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderHero(); renderBento(); renderRecent(); renderList();
  });

  // Cmd/Ctrl + K
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      $('#search').focus();
      $('#search').select();
    }
    if (e.key === 'Escape') {
      if (!$('#modalBackdrop').hidden) closeModal();
      else if (!$('#settingsBackdrop').hidden) closeSettings();
    }
  });

  // Cloud filter
  $('#clouds').addEventListener('click', (e) => {
    const pill = e.target.closest('.cloud-pill');
    if (!pill) return;
    state.filter = pill.dataset.filter;
    renderAll();
  });

  // FAB
  $('#fabAdd').addEventListener('click', () => openModal(null));

  // Delegated clicks for open/edit/pin
  document.addEventListener('click', (e) => {
    const editBtn = e.target.closest('.edit-btn');
    if (editBtn) { e.stopPropagation(); openModal(editBtn.dataset.id); return; }
    const pinBtn = e.target.closest('.pin-btn');
    if (pinBtn) { e.stopPropagation(); togglePin(pinBtn.dataset.id); return; }
    const opener = e.target.closest('[data-id]');
    if (opener && !e.target.closest('.icon-btn')) openFile(opener.dataset.id);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const opener = e.target.closest?.('[data-id][tabindex]');
    if (opener && !e.target.closest('.icon-btn')) { e.preventDefault(); openFile(opener.dataset.id); }
  });

  // Modal
  $('#modalCloseBtn').addEventListener('click', closeModal);
  $('#modalCancelBtn').addEventListener('click', closeModal);
  $('#modalSaveBtn').addEventListener('click', saveFromModal);
  $('#modalDeleteBtn').addEventListener('click', () => {
    if (state.editingId) { deleteFile(state.editingId); closeModal(); }
  });
  $('#modalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('#modalBackdrop')) closeModal();
  });

  // Settings
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#settingsCloseBtn').addEventListener('click', closeSettings);
  $('#settingsBackdrop').addEventListener('click', (e) => {
    if (e.target === $('#settingsBackdrop')) closeSettings();
  });
  $('#exportBtn').addEventListener('click', exportJSON);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', (e) => {
    if (e.target.files[0]) importJSON(e.target.files[0]);
    e.target.value = '';
  });
  $('#resetBtn').addEventListener('click', resetAll);
  $$('.theme-btn').forEach(b => b.addEventListener('click', () => {
    settings.theme = b.dataset.theme;
    saveSettings();
    applyTheme();
    renderAll();
  }));

  // Live theme react to system changes when auto
  matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => {
    if (settings.theme === 'auto') renderAll();
  });
}

/* -------- Service worker -------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW failed:', err));
  });
}

/* -------- PWA install prompt -------- */
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.createElement('button');
  btn.className = 'btn ghost';
  btn.innerHTML = '<i class="ti ti-download" aria-hidden="true"></i> Install app';
  btn.style.marginTop = '10px';
  btn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') toast('Installed.');
    deferredInstallPrompt = null;
    btn.remove();
  });
  document.getElementById('stats').appendChild(btn);
});

/* -------- Boot -------- */
function boot() {
  loadState();
  applyTheme();
  seedIfEmpty();
  wireEvents();
  renderAll();
  registerSW();
}
document.addEventListener('DOMContentLoaded', boot);
