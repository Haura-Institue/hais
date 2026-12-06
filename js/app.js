import { B } from './backend.js';
import { HauraFinance } from './finance.js';
import { installHelp, syncInstallButtons } from './pwa.js';

const ADMIN_EMAILS = new Set([
  'ahmadfudhali@gmail.com',
  'admin@haurainstitute.id',
  'haurainstitute@gmail.com'
]);

const state = {
  authUser: null,
  profile: null,
  isAdmin: false,
  activeTab: 'pelatihan',
  settings: {},
  programs: [],
  news: [],
  enrollments: [],
  certificates: [],
  evaluations: [],
  evaluationSubmissions: [],
  ebooks: [],
  ebookAccess: [],
  charityDonations: [],
  chatPayments: [],
  alkesOrders: [],
  alkesCatalog: [],
  expenses: [],
  accessPayments: [],
  users: [],
  communityPosts: [],
  directMessages: [],
  selectedDmUid: '',
  hailinkBatchFilter: 'ALL',
  hailinkSearch: '',
  adminMemberBatchFilter: 'ALL',
  adminMemberSearch: '',
  evalDraftQuestions: [],
  cart: {},
  recapProgramFilter: 'ALL',
  bannerIndex: 0,
  activeEbook: null,
  socialPanelOpen: false,
  socialPlatform: 'facebook',
  socialCustomUrl: '',
  waQuickPhone: '',
  waQuickName: '',
  waQuickText: '',
  dmFloatingOpen: false,
  dmFloatingMinimized: false,
  ytmOpen: false,
  ytmMinimized: false,
  ytmUrl: 'https://www.youtube.com/embed/videoseries?list=RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs',
  ytmTitle: 'YouTube Music — Fokus & Relaksasi Klinis',
  storyCameraStream: null,
  storyCapturedBlob: null,
  storyEffect: 'none',
  customTheme: null,
  tts: {
    playing: false,
    paused: false,
    paragraphs: [],
    index: 0
  }
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function fmtDate(val) {
  if (!val) return '-';
  try {
    const d = typeof val?.toDate === 'function' ? val.toDate() : new Date(val.__hauraTime || val);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return '-'; }
}

function fmtDateTime(val) {
  if (!val) return '';
  try {
    const d = typeof val?.toDate === 'function' ? val.toDate() : new Date(val.__hauraTime || val);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return ''; }
}

function initials(name) {
  const parts = String(name || 'H').trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || 'H').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
}

function normalizeWaPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('0') ? '62' + digits.slice(1) : (digits.startsWith('62') ? digits : '62' + digits);
}

function formatWaUrl(phone, text = '') {
  const intl = normalizeWaPhone(phone);
  if (!intl) return '';
  return `https://api.whatsapp.com/send?phone=${intl}${text ? `&text=${encodeURIComponent(text)}` : ''}`;
}

function resolveSocialEmbedUrl(platform, customUrl = '') {
  const s = state.settings || {};
  const rawInput = String(customUrl || '').trim();

  if (platform === 'facebook') {
    const target = rawInput || String(s.facebookUrl || 'https://www.facebook.com/facebook').trim();
    if (target.includes('facebook.com/plugins/')) return target;
    return `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(target)}&tabs=timeline&width=800&height=640&small_header=false&adapt_container_width=true&hide_cover=false&show_facepile=true`;
  }

  if (platform === 'instagram') {
    const target = rawInput || String(s.instagramUrl || 'https://www.instagram.com/instagram').trim();
    const m = target.match(/instagram\.com\/([^?#]+)/i);
    if (m && m[1]) {
      const cleanPath = m[1].replace(/\/+$/, '');
      if (cleanPath.endsWith('/embed')) return `https://www.instagram.com/${cleanPath}`;
      return `https://www.instagram.com/${cleanPath}/embed`;
    }
    return 'https://www.instagram.com/instagram/embed';
  }

  if (platform === 'whatsapp') {
    return 'https://web.whatsapp.com';
  }

  if (platform === 'youtube') {
    const target = rawInput || String(s.heroYoutubeUrl || s.youtubeUrl || 'https://www.youtube.com').trim();
    const ytMatch = target.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/);
    if (ytMatch) return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0`;
    return target;
  }

  if (platform === 'tiktok') {
    const target = rawInput || String(s.tiktokUrl || 'https://www.tiktok.com').trim();
    const vidMatch = target.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/i);
    if (vidMatch) return `https://www.tiktok.com/embed/v2/${vidMatch[1]}`;
    return target;
  }

  if (rawInput) {
    return /^https?:\/\//i.test(rawInput) ? rawInput : `https://${rawInput}`;
  }
  return 'https://www.facebook.com/plugins/page.php?href=https%3A%2F%2Fwww.facebook.com%2Ffacebook&tabs=timeline&width=800&height=640&adapt_container_width=true';
}

function getUniqueBatches() {
  const set = new Set();
  for (const u of state.users) {
    const b = String(u.batch || '').trim();
    if (b) set.add(b);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
}

function parseCompetencyLines(raw) {
  const lines = String(raw || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const parts = line.split('|').map(s => s.trim());
    if (parts.length >= 2) {
      return {
        code: parts[0] || `KMP.${String(i + 1).padStart(2, '0')}`,
        title: parts[1] || line,
        jp: Number(parts[2] || 4) || 4,
        score: parts[3] || 'A'
      };
    }
    return {
      code: `KMP.${String(i + 1).padStart(2, '0')}`,
      title: line,
      jp: 4,
      score: 'A'
    };
  });
}

function groupUniqueEbooks(ebooks) {
  const map = new Map();
  for (const eb of ebooks) {
    const key = String(eb.title || eb.id).trim().toLowerCase();
    if (!map.has(key)) {
      map.set(key, { master: eb, duplicates: [] });
    } else {
      map.get(key).duplicates.push(eb);
    }
  }
  return Array.from(map.values());
}

function canUserAccessEbook(eb, profile, isAdmin, myAccessIds) {
  if (isAdmin || eb.isPublic === true) return true;
  if (myAccessIds.has(eb.id)) return true;
  const targetBatch = String(eb.targetBatch || '').trim().toLowerCase();
  const userBatch = String(profile?.batch || '').trim().toLowerCase();
  if (targetBatch && (targetBatch === 'all' || (userBatch && targetBatch === userBatch))) return true;
  const titleKey = String(eb.title || '').trim().toLowerCase();
  for (const accId of myAccessIds) {
    const matched = state.ebooks.find(x => x.id === accId);
    if (matched && String(matched.title || '').trim().toLowerCase() === titleKey) return true;
  }
  return false;
}

let toastTimer = null;
function showToast(msg, ms = 3400) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

let busyDepth = 0;
async function withBusy(label, fn) {
  const bar = $('#busy-indicator');
  const txt = $('#busy-text');
  busyDepth++;
  if (bar && txt) {
    txt.textContent = label || 'Sedang memproses…';
    bar.hidden = false;
  }
  try {
    return await fn();
  } finally {
    busyDepth = Math.max(0, busyDepth - 1);
    if (busyDepth === 0 && bar) bar.hidden = true;
  }
}

function openModal(title, html) {
  const dlg = $('#modal');
  const t = $('#modal-title');
  const b = $('#modal-body');
  if (!dlg || !t || !b) return;
  t.textContent = title;
  b.innerHTML = html;
  hydrateAsyncMedia(b);
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
}

function closeModal() {
  stopStoryCamera();
  const dlg = $('#modal');
  if (!dlg) return;
  if (typeof dlg.close === 'function' && dlg.open) dlg.close();
  else dlg.removeAttribute('open');
}

function openHtmlWindow(html) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  openModal('Pratinjau Dokumen', `<iframe src="${url}" style="width:100%;height:72vh;border:0;border-radius:8px;background:#fff"></iframe>`);
}

function makeQrSvg(text, size = 84) {
  const str = String(text || 'HAURA');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const n = 21;
  const cell = size / n;
  let rects = '';
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r >= n - 7 ? r - (n - 7) : r;
        const lc = c >= n - 7 ? c - (n - 7) : c;
        dark = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        const seed = (hash ^ (r * 37 + c * 131 + str.charCodeAt((r + c) % str.length))) >>> 0;
        dark = (seed % 3) === 0 || ((r + c) % 5 === 0 && (seed & 1) === 1);
      }
      if (dark) {
        rects += `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="#082740"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="background:#fff;padding:4px;border:1px solid #cbd5e1;border-radius:6px">${rects}</svg>`;
}

async function hydrateAsyncMedia(root = document) {
  const els = $$('[data-file-path]', root);
  for (const el of els) {
    const path = el.getAttribute('data-file-path');
    if (!path || el.dataset.loadedPath === path) continue;
    el.dataset.loadedPath = path;
    B.fileURL(path).then(url => {
      if (!url) return;
      if (el.tagName === 'IMG') {
        el.src = url;
        el.hidden = false;
      } else if (el.tagName === 'A') {
        el.href = url;
      } else {
        el.style.backgroundImage = `url("${url}")`;
      }
    }).catch(() => {});
  }
}


const THEME_STORAGE_KEY = 'haura_custom_theme_v1';
const THEME_PRESETS = {
  default: { name: 'Haura Navy & Emerald (Default)', primary: '#082740', accent: '#087b4b', gold: '#c6a44e', bg: '#f3f7fa', card: '#ffffff', radius: 16 },
  royal: { name: 'Royal Midnight & Gold', primary: '#111827', accent: '#b45309', gold: '#eab308', bg: '#f8fafc', card: '#ffffff', radius: 18 },
  teal: { name: 'Medical Teal & Cyan', primary: '#0f4c5c', accent: '#0d9488', gold: '#f59e0b', bg: '#f0fdfa', card: '#ffffff', radius: 16 },
  rose: { name: 'Soft Clinic Rose & Slate', primary: '#3b0764', accent: '#be185d', gold: '#d97706', bg: '#fdf2f8', card: '#ffffff', radius: 20 },
  darkglass: { name: 'Elegant Deep Slate', primary: '#020617', accent: '#059669', gold: '#d4af37', bg: '#e2e8f0', card: '#ffffff', radius: 14 }
};

function loadCustomTheme() {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    state.customTheme = raw ? { ...THEME_PRESETS.default, ...JSON.parse(raw) } : { ...THEME_PRESETS.default };
  } catch {
    state.customTheme = { ...THEME_PRESETS.default };
  }
  applyCustomTheme();
}

function applyCustomTheme() {
  const t = state.customTheme || THEME_PRESETS.default;
  const r = document.documentElement.style;
  r.setProperty('--haura-primary', t.primary || '#082740');
  r.setProperty('--haura-accent', t.accent || '#087b4b');
  r.setProperty('--haura-gold', t.gold || '#c6a44e');
  r.setProperty('--haura-bg', t.bg || '#f3f7fa');
  r.setProperty('--haura-card', t.card || '#ffffff');
  r.setProperty('--haura-radius', `${Number(t.radius ?? 16)}px`);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.primary || '#082740');
}

function saveCustomTheme(themeObj) {
  state.customTheme = { ...THEME_PRESETS.default, ...themeObj };
  try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(state.customTheme)); } catch {}
  applyCustomTheme();
}

const STORY_EFFECTS = {
  none: { label: 'Normal', css: 'none' },
  warm: { label: '✨ Warm Glow', css: 'contrast(1.08) saturate(1.28) sepia(0.18) brightness(1.04)' },
  clinical: { label: '💎 Crisp HD', css: 'contrast(1.16) saturate(1.12) brightness(1.05)' },
  vintage: { label: '🎞️ Vintage', css: 'sepia(0.42) contrast(1.05) brightness(0.98)' },
  bw: { label: '🖤 Mono Noir', css: 'grayscale(1) contrast(1.22)' },
  cool: { label: '❄️ Cool Blue', css: 'hue-rotate(15deg) saturate(1.18) brightness(1.04)' },
  vivid: { label: '🌈 Vivid Pop', css: 'saturate(1.55) contrast(1.12)' }
};

function stopStoryCamera() {
  if (state.storyCameraStream) {
    try { state.storyCameraStream.getTracks().forEach(t => t.stop()); } catch {}
    state.storyCameraStream = null;
  }
}

function extractYoutubeEmbed(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return 'https://www.youtube.com/embed/videoseries?list=RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs';
  const listMatch = s.match(/[?&]list=([A-Za-z0-9_-]+)/);
  const vidMatch = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/);
  if (vidMatch && listMatch) {
    return `https://www.youtube-nocookie.com/embed/${vidMatch[1]}?list=${listMatch[1]}&autoplay=1&rel=0`;
  }
  if (vidMatch) {
    return `https://www.youtube-nocookie.com/embed/${vidMatch[1]}?autoplay=1&rel=0`;
  }
  if (listMatch) {
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${listMatch[1]}&autoplay=1&rel=0`;
  }
  return `https://www.youtube-nocookie.com/embed?listType=search&list=${encodeURIComponent(s)}&autoplay=1`;
}

function renderFloatingDmWidget() {
  const box = $('#floating-dm-container');
  if (!box) return;
  if (!state.authUser || !state.dmFloatingOpen) {
    box.innerHTML = '';
    return;
  }
  const allFriends = state.users.filter(u => u.id !== state.authUser.uid && (u.status === 'approved' || u.role === 'admin'));
  if (!state.selectedDmUid && allFriends.length) state.selectedDmUid = allFriends[0].id;
  const peer = allFriends.find(u => u.id === state.selectedDmUid) || null;
  const dmThread = peer ? state.directMessages
    .filter(m => (m.fromUid === state.authUser.uid && m.toUid === peer.id) || (m.fromUid === peer.id && m.toUid === state.authUser.uid))
    .sort((a, b) => String(a.createdAt?.__hauraTime || a.createdAt || '').localeCompare(String(b.createdAt?.__hauraTime || b.createdAt || ''))) : [];

  if (peer && !state.dmFloatingMinimized) {
    setTimeout(() => B.markDirectRead(peer.id), 150);
  }

  if (state.dmFloatingMinimized) {
    box.innerHTML = `
      <div class="floating-dm-widget minimized">
        <div style="background:var(--haura-primary);color:#fff;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:6px">
          <button type="button" data-action="toggle-minimize-dm" style="background:none;border:0;color:#fff;font-weight:800;font-size:12px;cursor:pointer;text-align:left;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            💬 ${esc(peer ? (peer.fullName || peer.name) : 'Percakapan')}
          </button>
          <button type="button" data-action="close-floating-dm" style="background:rgba(255,255,255,.16);border:0;color:#fff;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:11px">✕</button>
        </div>
      </div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="floating-dm-widget">
      <div style="background:var(--haura-primary);color:#fff;padding:9px 12px;display:flex;align-items:center;justify-content:space-between;gap:6px">
        <div class="row" style="min-width:0;flex:1;gap:6px">
          <span class="online-dot ${peer && B.isUserOnline(peer.id) ? 'on' : ''}"></span>
          <div style="min-width:0;flex:1">
            <div style="font-weight:800;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(peer ? (peer.fullName || peer.name || peer.email) : 'Percakapan Anggota')}</div>
            <div style="font-size:10px;opacity:.82">${peer ? esc(peer.institution || 'Haura Institute') : 'Pilih kontak'}</div>
          </div>
        </div>
        <div class="actions" style="gap:4px">
          ${peer?.phone ? `<button type="button" class="button small green" data-action="open-inapp-wa-peer" data-phone="${esc(peer.phone)}" data-name="${esc(peer.fullName || peer.name || '')}" style="min-height:24px;padding:2px 7px;font-size:10.5px">WA</button>` : ''}
          <button type="button" data-action="toggle-minimize-dm" title="Minimize" style="background:rgba(255,255,255,.16);border:0;color:#fff;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:12px">—</button>
          <button type="button" data-action="close-floating-dm" title="Tutup" style="background:#dc2626;border:0;color:#fff;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:11px">✕</button>
        </div>
      </div>
      <div style="padding:6px 8px;background:#f1f5f9;border-bottom:1px solid #e2e8f0">
        <select id="dm-peer-select" style="min-height:30px;font-size:11.5px;padding:3px 8px">
          ${allFriends.map(u => `<option value="${esc(u.id)}" ${u.id === state.selectedDmUid ? 'selected' : ''}>${esc(u.fullName || u.name || u.email)} (${esc(u.batch || 'Umum')})</option>`).join('')}
        </select>
      </div>
      <div id="dm-scroll-area" style="height:240px;overflow-y:auto;padding:10px;background:#f8fafc;display:flex;flex-direction:column;gap:6px">
        ${!peer ? `<p class="empty">Belum ada kontak tersedia.</p>` : (!dmThread.length ? `<p class="empty">Mulai obrolan dengan ${esc(peer.fullName || peer.name)}.</p>` : dmThread.map(m => {
          const mine = m.fromUid === state.authUser.uid;
          return `
            <div class="chat-bubble ${mine ? 'mine' : ''}" style="font-size:12px;padding:7px 10px">
              ${m.imagePath ? `<img data-file-path="${esc(m.imagePath)}" alt="" style="max-width:170px;border-radius:8px;margin-bottom:4px;display:block">` : ''}
              <div style="white-space:pre-line">${esc(m.text || '')}</div>
              <div class="chat-meta">
                <span>${fmtDateTime(m.createdAt)}</span>
                ${mine ? `<span class="read-tick ${m.readAtMs ? 'read' : ''}">${m.readAtMs ? '✓✓' : '✓'}</span>` : ''}
              </div>
            </div>
          `;
        }).join(''))}
      </div>
      ${peer ? `
        <form id="form-send-dm" style="padding:7px;background:#fff;border-top:1px solid #d8e2e8;display:flex;gap:5px;align-items:center">
          <label class="button small light" style="margin:0;cursor:pointer;padding:4px 7px;min-height:30px" title="Kirim Gambar">
            📷 <input type="file" name="image" accept="image/*" hidden>
          </label>
          <input type="text" name="text" placeholder="Tulis pesan…" style="min-height:30px;font-size:12px;padding:4px 8px">
          <button type="submit" class="button small green" style="min-height:30px;padding:4px 10px;font-size:11.5px">Kirim</button>
        </form>
      ` : ''}
    </div>
  `;
  hydrateAsyncMedia(box);
  const sc = $('#dm-scroll-area');
  if (sc) sc.scrollTop = sc.scrollHeight;
}

function renderYtmPlayer() {
  const box = $('#ytm-player-container');
  if (!box) return;
  if (!state.ytmOpen) {
    box.innerHTML = '';
    return;
  }
  const embedSrc = extractYoutubeEmbed(state.ytmUrl);

  // Tetap pertahankan iframe saat minimize supaya musik tetap jalan di latar belakang!
  if (state.ytmMinimized) {
    box.innerHTML = `
      <div class="ytm-floating-player minimized">
        <div style="padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px">
          <button type="button" data-action="toggle-minimize-ytm" style="background:none;border:0;color:#fff;font-weight:800;font-size:11.5px;cursor:pointer;display:flex;align-items:center;gap:6px;flex:1;min-width:0">
            <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#ef4444;box-shadow:0 0 8px #ef4444;flex-shrink:0"></span>
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">🎵 ${esc(state.ytmTitle || 'YouTube Music')}</span>
          </button>
          <button type="button" data-action="close-ytm-player" style="background:rgba(255,255,255,.16);border:0;color:#fff;border-radius:50%;width:22px;height:22px;cursor:pointer;font-size:11px">✕</button>
        </div>
        <iframe src="${esc(embedSrc)}" allow="autoplay; encrypted-media" style="width:1px;height:1px;opacity:0;pointer-events:none;position:absolute"></iframe>
      </div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="ytm-floating-player">
      <div style="padding:9px 12px;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid rgba(255,255,255,.12)">
        <div style="display:flex;align-items:center;gap:7px;min-width:0">
          <span style="background:#dc2626;color:#fff;font-weight:900;font-size:10px;padding:2px 7px;border-radius:999px">YT MUSIC</span>
          <strong style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(state.ytmTitle)}</strong>
        </div>
        <div class="actions" style="gap:4px">
          <button type="button" data-action="toggle-minimize-ytm" title="Minimize (Tetap Putar)" style="background:rgba(255,255,255,.16);border:0;color:#fff;border-radius:6px;padding:2px 8px;cursor:pointer;font-size:11.5px">—</button>
          <button type="button" data-action="close-ytm-player" title="Tutup Pemutar" style="background:#dc2626;border:0;color:#fff;border-radius:6px;padding:2px 7px;cursor:pointer;font-size:11px">✕</button>
        </div>
      </div>

      <div style="padding:8px 10px;background:rgba(255,255,255,.04);border-bottom:1px solid rgba(255,255,255,.1)">
        <form id="form-ytm-search" class="row" style="gap:5px">
          <input type="text" name="query" placeholder="Cari lagu / tempel link YouTube Music…" style="min-height:30px;font-size:11.5px;padding:4px 9px;background:rgba(255,255,255,.12);color:#fff;border:1px solid rgba(255,255,255,.2)">
          <button type="submit" class="button small gold" style="min-height:30px;padding:4px 10px;font-size:11px">Putar</button>
        </form>
        <div class="actions" style="margin-top:6px;gap:4px;flex-wrap:wrap">
          <button type="button" class="dock-pill-btn" style="padding:3px 8px;font-size:10px" data-action="ytm-preset" data-title="Murottal & Ketenangan Hati" data-q="murottal al quran merdu penenang hati">🕌 Murottal</button>
          <button type="button" class="dock-pill-btn" style="padding:3px 8px;font-size:10px" data-action="ytm-preset" data-title="Instrumental Fokus Belajar" data-q="instrumental piano study focus relaxing music">🎹 Fokus</button>
          <button type="button" class="dock-pill-btn" style="padding:3px 8px;font-size:10px" data-action="ytm-preset" data-title="Pop Indonesia Hits" data-q="lagu pop indonesia terbaru hits">🎧 Pop ID</button>
          <a href="https://music.youtube.com" target="_blank" rel="noopener" class="dock-pill-btn" style="padding:3px 8px;font-size:10px;text-decoration:none">↗ App YTM</a>
        </div>
      </div>

      <div style="width:100%;height:190px;background:#000">
        <iframe src="${esc(embedSrc)}" title="YouTube Music Player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0;display:block"></iframe>
      </div>
    </div>
  `;
}

function getUserProfile() {
  if (!state.authUser) return null;
  const found = state.users.find(u => u.id === state.authUser.uid || u.uid === state.authUser.uid);
  return found || {
    id: state.authUser.uid,
    uid: state.authUser.uid,
    email: state.authUser.email || '',
    name: state.authUser.email?.split('@')[0] || 'Anggota Haura',
    role: 'member',
    status: 'approved'
  };
}

function computeIsAdmin(user, profile) {
  if (!user) return false;
  if (profile?.role === 'admin' || profile?.isAdmin === true) return true;
  if (ADMIN_EMAILS.has(String(user.email || '').toLowerCase())) return true;
  return false;
}

function renderAuthNav() {
  const nav = $('#auth-nav');
  if (!nav) return;
  if (!state.authUser) {
    nav.innerHTML = `
      <button type="button" class="button ghost compact" data-action="login">Masuk</button>
      <button type="button" class="button light compact" data-action="register">Daftar</button>
    `;
    return;
  }
  const p = state.profile || {};
  const name = p.fullName || p.name || state.authUser.email || 'Anggota';
  const roleLabel = state.isAdmin ? 'Administrator' : (p.status === 'approved' ? 'Anggota Aktif' : 'Menunggu Verifikasi');
  nav.innerHTML = `
    <div class="account-dropdown" id="account-dropdown">
      <button type="button" class="account-trigger" data-action="toggle-account-menu" aria-expanded="false">
        ${p.photoPath
          ? `<img class="account-avatar-mini" data-file-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="">`
          : `<span class="account-avatar-mini">${esc(initials(name))}</span>`}
        <span class="account-trigger-name">${esc(name)}</span>
        <span aria-hidden="true">▾</span>
      </button>
      <div class="account-menu" id="account-menu" hidden>
        <div class="account-menu-header">
          <div class="account-avatar-mini" style="width:40px;height:40px;font-size:14px">${esc(initials(name))}</div>
          <div style="min-width:0;flex:1">
            <div style="font-weight:800;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}</div>
            <div style="font-size:11.5px;color:#526878;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(state.authUser.email || '')}</div>
            <span class="pill" style="margin-top:3px;font-size:10.5px;padding:2px 8px">${esc(roleLabel)}</span>
          </div>
        </div>
        <button type="button" class="account-menu-item" data-action="edit-profile"><span>✏️ Edit Profil & Biodata</span></button>
        <button type="button" class="account-menu-item" data-action="open-custom-template"><span>🎨 Custom Template Aplikasi</span></button>
        <button type="button" class="account-menu-item" data-action="upload-avatar-trigger"><span>📷 Ganti Foto Profil</span></button>
        <button type="button" class="account-menu-item" data-action="upload-cover-trigger"><span>🖼️ Ganti Sampul Profil</span></button>
        <button type="button" class="account-menu-item" data-action="change-password"><span>🔑 Ganti Password</span></button>
        <button type="button" class="account-menu-item" id="dropdown-install-btn" data-action="install-help"><span>📲 Instal Aplikasi / APK</span></button>
        <div class="account-menu-divider"></div>
        <button type="button" class="account-menu-item danger" data-action="logout"><span>🚪 Keluar Akun</span></button>
      </div>
    </div>
  `;
  hydrateAsyncMedia(nav);
  syncInstallButtons();
}

function renderLanding() {
  const s = state.settings || {};
  if (s.logoText && $('#brand-text')) $('#brand-text').textContent = s.logoText;
  if (s.heroTitle && $('#hero-title')) $('#hero-title').innerHTML = esc(s.heroTitle);
  if (s.heroDescription && $('#hero-description')) $('#hero-description').textContent = s.heroDescription;

  const heroLogo = $('#hero-logo');
  const heroVideo = $('#hero-video');
  const heroIframe = $('#hero-iframe');
  const rawVideoUrl = String(s.heroYoutubeUrl || s.youtubeUrl || s.heroVideoUrl || s.videoUrl || '').trim();
  const rawVideoPath = String(s.heroVideoPath || s.videoPath || '').trim();

  const ytMatch = rawVideoUrl.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/);
  const gdMatch = rawVideoUrl.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);

  if (ytMatch && heroIframe) {
    heroIframe.src = `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&mute=1&loop=1&playlist=${ytMatch[1]}&rel=0`;
    heroIframe.hidden = false;
    if (heroLogo) heroLogo.hidden = true;
    if (heroVideo) heroVideo.hidden = true;
  } else if (gdMatch && heroIframe) {
    heroIframe.src = `https://drive.google.com/file/d/${gdMatch[1]}/preview`;
    heroIframe.hidden = false;
    if (heroLogo) heroLogo.hidden = true;
    if (heroVideo) heroVideo.hidden = true;
  } else if (rawVideoUrl && heroVideo) {
    heroVideo.muted = true;
    heroVideo.playsInline = true;
    heroVideo.loop = true;
    if (heroVideo.dataset.loadedUrl !== rawVideoUrl) {
      heroVideo.dataset.loadedUrl = rawVideoUrl;
      heroVideo.src = rawVideoUrl;
      heroVideo.load();
    }
    heroVideo.hidden = false;
    heroVideo.play().catch(() => {});
    if (heroLogo) heroLogo.hidden = true;
    if (heroIframe) heroIframe.hidden = true;
  } else if (rawVideoPath && heroVideo) {
    heroVideo.muted = true;
    heroVideo.playsInline = true;
    heroVideo.loop = true;
    B.fileURL(rawVideoPath).then(url => {
      if (url) {
        if (heroVideo.dataset.loadedUrl !== rawVideoPath) {
          heroVideo.dataset.loadedUrl = rawVideoPath;
          heroVideo.src = url;
          heroVideo.load();
        }
        heroVideo.hidden = false;
        heroVideo.play().catch(() => {});
        if (heroLogo) heroLogo.hidden = true;
        if (heroIframe) heroIframe.hidden = true;
      }
    }).catch(() => {});
  } else {
    if (heroLogo) heroLogo.hidden = false;
    if (heroVideo) heroVideo.hidden = true;
    if (heroIframe) heroIframe.hidden = true;
  }

  const banners = Array.isArray(s.banners) ? s.banners.filter(b => b && (b.imagePath || b.title)) : [];
  const slider = $('#top-banner-slider');
  if (slider) {
    if (!banners.length) {
      slider.hidden = true;
    } else {
      slider.hidden = false;
      const idx = state.bannerIndex % banners.length;
      const b = banners[idx];
      $('#banner-track').innerHTML = `
        <div style="position:relative;height:230px;background:linear-gradient(135deg,#082740,#087b4b);color:#fff;display:flex;align-items:flex-end;padding:22px">
          ${b.imagePath ? `<img data-file-path="${esc(b.imagePath)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.48">` : ''}
          <div style="position:relative;z-index:2;max-width:680px">
            <span class="eyebrow">SOROTAN HAURA INSTITUTE</span>
            <h2 style="margin:8px 0 4px;font-size:22px">${esc(b.title || '')}</h2>
            <p style="margin:0;font-size:13.5px;opacity:.92">${esc(b.subtitle || '')}</p>
          </div>
        </div>
      `;
      $('#banner-dots').innerHTML = banners.map((_, i) =>
        `<button type="button" class="banner-dot ${i === idx ? 'active' : ''}" data-action="banner-goto" data-idx="${i}" aria-label="Slide ${i + 1}"></button>`
      ).join('');
      hydrateAsyncMedia(slider);
    }
  }

  const progBox = $('#public-programs');
  if (progBox) {
    const activeProgs = state.programs.filter(p => p.active !== false);
    if (!activeProgs.length) {
      progBox.innerHTML = `<p class="empty">Katalog pelatihan akan segera diperbarui.</p>`;
    } else {
      progBox.innerHTML = activeProgs.slice(0, 6).map(p => {
        const fee = HauraFinance.programFee(p);
        const dp = HauraFinance.programMinDp(p);
        return `
          <div class="card">
            <div class="row spread" style="align-items:flex-start;flex-wrap:wrap">
              <div style="flex:1;min-width:200px">
                <span class="pill" style="margin-bottom:6px">${esc(p.category || 'Pelatihan Klinis')}</span>
                <h3 style="margin:0 0 4px;font-size:16px;color:#082740">${esc(p.title)}</h3>
                <p class="muted" style="margin:0 0 8px;font-size:13px">${esc(p.description || '')}</p>
                <div style="font-size:12.5px;color:#526878">
                  📅 Jadwal: <b>${esc(p.schedule || 'Menyesuaikan Angkatan')}</b> · 🎓 JP: <b>${esc(p.jp || '16')} JP</b>
                </div>
              </div>
              <div style="text-align:right">
                <div style="font-weight:800;color:#087b4b;font-size:15px">${fee > 0 ? HauraFinance.money(fee) : 'Gratis / Beasiswa'}</div>
                ${fee > 0 && dp < fee ? `<div style="font-size:11.5px;color:#526878">Min. DP: ${HauraFinance.money(dp)}</div>` : ''}
                <button type="button" class="button small green" style="margin-top:8px" data-action="register">Daftar Sekarang</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  const newsBox = $('#public-news');
  if (newsBox) {
    if (!state.news.length) {
      newsBox.innerHTML = `<p class="empty">Belum ada pengumuman terbaru.</p>`;
    } else {
      newsBox.innerHTML = state.news.slice(0, 5).map(n => `
        <div class="card">
          <div class="row spread">
            <strong style="color:#082740;font-size:14.5px">${esc(n.title)}</strong>
            <span class="muted" style="font-size:11.5px">${fmtDate(n.createdAt)}</span>
          </div>
          <p style="margin:6px 0 0;font-size:13px;color:#334155">${esc(n.content || n.body || '')}</p>
        </div>
      `).join('');
    }
  }

  const charityBox = $('#public-charity');
  if (charityBox) {
    const recap = HauraFinance.calculateCharityRecap(state.charityDonations, s.charityConfig);
    charityBox.hidden = false;
    charityBox.innerHTML = `
      <div class="panel-heading">
        <h2>🤲 Celengan Amal Haura Institute (Transparansi Publik)</h2>
        <button type="button" class="button small green" data-action="open-charity">Salurkan Donasi</button>
      </div>
      <div class="grid-3">
        <div class="card" style="margin:0;background:#f0fdf4;border-color:#bbf7d0">
          <small class="muted">Total Dana Terkumpul</small>
          <div style="font-size:19px;font-weight:800;color:#087b4b">${HauraFinance.money(recap.collected)}</div>
        </div>
        <div class="card" style="margin:0;background:#eff6ff;border-color:#bfdbfe">
          <small class="muted">Telah Disalurkan</small>
          <div style="font-size:19px;font-weight:800;color:#1d4ed8">${HauraFinance.money(recap.distributed)}</div>
        </div>
        <div class="card" style="margin:0;background:#fefce8;border-color:#fde68a">
          <small class="muted">Saldo Siap Salur (${recap.donorCount} Donatur)</small>
          <div style="font-size:19px;font-weight:800;color:#b45309">${HauraFinance.money(recap.balance)}</div>
        </div>
      </div>
    `;
  }
}

/* ================= FULL-BLEED COVER BANNER (TANPA AREA PUTIH DI BAWAH) ================= */
function renderPortalHeader() {
  const head = $('#portal-heading');
  if (!head || !state.authUser) return;
  const p = state.profile || {};
  const name = p.fullName || p.name || state.authUser.email || 'Anggota';
  const sbarActive = HauraFinance.canAccessChat(p, state.enrollments, state.isAdmin, state.settings, B.serverNow());
  const gate = HauraFinance.checkSubscriptionGate(p, state.settings, B.serverNow(), state.isAdmin);

  head.innerHTML = `
    <div class="hailink-profile-card" style="position:relative;overflow:hidden;border-radius:16px;min-height:192px;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(135deg,#082740 0%,#0c4a6e 55%,#087b4b 100%);box-shadow:0 10px 26px rgba(8,39,64,.16);border:1px solid rgba(255,255,255,.16);margin-bottom:14px">
      ${p.coverPath
        ? `<img data-file-path="${esc(p.coverPath)}" alt="Sampul Profil" hidden style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center;z-index:0">`
        : ''}
      <div aria-hidden="true" style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,39,64,.10) 0%,rgba(8,39,64,.42) 48%,rgba(8,39,64,.88) 100%);z-index:1;pointer-events:none"></div>

      <div style="position:relative;z-index:2;display:flex;justify-content:flex-end;padding:12px 14px 0">
        <button type="button" class="button small light" data-action="upload-cover-trigger" style="background:rgba(255,255,255,.9);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.65);color:#082740;font-weight:700;box-shadow:0 3px 10px rgba(0,0,0,.18)">
          📷 Ubah Sampul
        </button>
      </div>

      <div style="position:relative;z-index:2;padding:28px 16px 14px;display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:12px">
        <div class="hailink-avatar-group" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
          ${p.photoPath
            ? `<img class="hailink-avatar" data-file-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="${esc(name)}" style="margin:0;width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.32);flex-shrink:0;background:#082740">`
            : `<div class="hailink-avatar" style="margin:0;width:72px;height:72px;border-radius:50%;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.32);flex-shrink:0;background:#082740;color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800">${esc(initials(name))}</div>`}
          <div style="min-width:0">
            <h2 style="margin:0;font-size:19.5px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,.55)">${esc(name)}</h2>
            <div style="font-size:13px;color:rgba(255,255,255,.92);text-shadow:0 1px 3px rgba(0,0,0,.45);margin-top:2px">
              ${esc(p.institution || 'Haura Institute')} · Angkatan <b>${esc(p.batch || 'Umum')}</b> · ID: <code style="background:rgba(255,255,255,.18);color:#fff;padding:1px 6px;border-radius:5px">${esc(p.memberCode || state.authUser.uid.slice(0, 8).toUpperCase())}</code>
            </div>
            <div class="actions" style="margin-top:7px">
              <span class="status ${p.status === 'approved' || state.isAdmin ? 'approved' : 'pending'}" style="box-shadow:0 2px 6px rgba(0,0,0,.2)">
                ${state.isAdmin ? 'Administrator Utama' : (p.status === 'approved' ? 'Akun Terverifikasi' : 'Menunggu Persetujuan Admin')}
              </span>
              <span class="pill" style="background:${sbarActive ? '#dcfce7;color:#166534' : 'rgba(255,255,255,.88);color:#334155'};box-shadow:0 2px 6px rgba(0,0,0,.2)">
                ${sbarActive ? '🩺 Konsultasi SBAR Aktif' : '🔒 Konsultasi SBAR Terkunci'}
              </span>
              ${gate.daysLeft ? `<span class="pill" style="background:rgba(255,255,255,.9);color:#082740">⏳ Akses Portal: ${gate.daysLeft} hari tersisa</span>` : ''}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  hydrateAsyncMedia(head);
}

function getTabsList() {
  const pendingFinance =
    state.enrollments.reduce((s, e) => s + (e.payments || []).filter(p => p.status === 'pending').length, 0) +
    state.chatPayments.filter(c => c.status === 'pending').length +
    state.alkesOrders.filter(o => o.status === 'pending').length +
    state.accessPayments.filter(a => a.status === 'pending').length +
    state.charityDonations.filter(d => d.status === 'pending').length;

  const unreadDm = state.directMessages.filter(m => m.toUid === state.authUser?.uid && !m.readAtMs).length;

  const tabs = [
    { id: 'pelatihan', label: '🎓 Pelatihan & Tagihan' },
    { id: 'hailink', label: '🌐 Hai Link', badge: unreadDm },
    { id: 'modul', label: '🔊 Modul Bersuara' },
    { id: 'evaluasi', label: '📝 Evaluasi' },
    { id: 'sbar', label: '🩺 Konsultasi SBAR' },
    { id: 'alkes', label: '🧰 PO Alkes & Buku' },
    { id: 'sertifikat', label: '🏅 Sertifikat & ID Card' },
    { id: 'amal', label: '🤲 Celengan Amal' }
  ];
  if (state.isAdmin) {
    tabs.push({ id: 'admin-keuangan', label: '💰 Admin Keuangan', badge: pendingFinance });
    tabs.push({ id: 'admin-akademik', label: '⚙️ Admin Akademik & Sistem' });
  }
  return tabs;
}

function renderTabs() {
  const nav = $('#tabs');
  if (!nav) return;
  const tabs = getTabsList();
  if (!tabs.some(t => t.id === state.activeTab)) state.activeTab = tabs[0].id;
  nav.innerHTML = tabs.map(t => `
    <button type="button" role="tab" aria-selected="${t.id === state.activeTab}" data-action="switch-tab" data-tab="${t.id}">
      ${esc(t.label)} ${t.badge > 0 ? `<span class="badge">${t.badge}</span>` : ''}
    </button>
  `).join('');
}

/* ================= TAB 1: PELATIHAN & TAGIHAN ================= */
function renderTabPelatihan() {
  const myUid = state.authUser.uid;
  const myEnrs = state.enrollments.filter(e => e.userId === myUid);
  const enrolledProgIds = new Set(myEnrs.map(e => e.programId));
  const availableProgs = state.programs.filter(p => p.active !== false && !enrolledProgIds.has(p.id));

  let html = `
    <div class="panel-heading">
      <h2>Pelatihan Saya & Rincian Pembayaran</h2>
      <span>${myEnrs.length} Program Terdaftar</span>
    </div>
  `;

  if (!myEnrs.length) {
    html += `<div class="card"><p class="empty">Anda belum terdaftar di program pelatihan mana pun. Pilih program di bawah ini untuk mendaftar.</p></div>`;
  } else {
    html += myEnrs.map(enr => {
      const prog = state.programs.find(p => p.id === enr.programId) || {};
      const br = HauraFinance.billingBreakdown(enr);
      const st = HauraFinance.statusLabel(enr);
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap;align-items:flex-start">
            <div style="flex:1;min-width:220px">
              <span class="status ${st.code}">${esc(st.text)}</span>
              <h3 style="margin:6px 0 4px;font-size:16.5px;color:#082740">${esc(enr.programTitle || prog.title || 'Program Pelatihan')}</h3>
              <div class="muted" style="font-size:12.5px">Tanggal Daftar: ${fmtDate(enr.createdAt)} · Jadwal: ${esc(prog.schedule || '-')}</div>
            </div>
            ${br.billedTotal > 0 ? `
              <div style="text-align:right;min-width:190px">
                <div style="font-size:12px;color:#526878">Total Biaya: <b>${HauraFinance.money(br.billedTotal)}</b></div>
                <div style="font-size:12px;color:#087b4b">Telah Dibayar: <b>${HauraFinance.money(br.paidAmount)} (${br.percentPaid}%)</b></div>
                <div style="font-size:13.5px;font-weight:800;color:${br.isPaidFull ? '#166534' : '#b45309'}">
                  Sisa Tagihan: ${HauraFinance.money(br.remainingBalance)}
                </div>
              </div>
            ` : ''}
          </div>
          <div class="actions" style="margin-top:10px">
            ${!br.isPaidFull && br.remainingBalance > 0 ? `
              <button type="button" class="button small green" data-action="open-installment-modal" data-enr-id="${esc(enr.id)}">💳 Bayar Angsuran / Pelunasan</button>
            ` : ''}
            ${br.confirmedPayments.map(cp => `
              <button type="button" class="button small light" data-action="print-receipt" data-enr-id="${esc(enr.id)}" data-pay-id="${esc(cp.id)}">🧾 Kuitansi ${esc(cp.receiptNumber || cp.label || '')}</button>
            `).join('')}
          </div>
          ${br.pendingPayments.length ? `
            <div style="margin-top:8px;padding:8px 10px;background:#fef3c7;border-radius:8px;font-size:12.5px;color:#92400e">
              ⏳ Ada ${br.pendingPayments.length} bukti pembayaran (${HauraFinance.money(br.pendingAmount)}) sedang menunggu verifikasi admin.
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  html += `<div class="panel-heading" style="margin-top:24px"><h2>Katalog Program Tersedia</h2><span>${availableProgs.length} Program</span></div>`;
  if (!availableProgs.length) {
    html += `<p class="empty">Semua program aktif sudah Anda ikuti atau belum ada jadwal baru.</p>`;
  } else {
    html += `<div class="grid-2">` + availableProgs.map(p => {
      const fee = HauraFinance.programFee(p);
      const dp = HauraFinance.programMinDp(p);
      return `
        <div class="card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <span class="pill">${esc(p.category || 'Workshop Klinis')}</span>
            <h3 style="margin:8px 0 4px;font-size:16px;color:#082740">${esc(p.title)}</h3>
            <p class="muted" style="font-size:13px;margin:0 0 8px">${esc(p.description || '')}</p>
            <div style="font-size:12.5px;color:#334155">📅 ${esc(p.schedule || 'Jadwal Menyusul')} · 🎓 ${esc(p.jp || 16)} JP</div>
          </div>
          <div class="row spread" style="margin-top:12px;padding-top:10px;border-top:1px solid #f1f5f9">
            <div>
              <strong style="color:#087b4b;font-size:15px">${fee > 0 ? HauraFinance.money(fee) : 'Gratis'}</strong>
              ${fee > 0 && dp < fee ? `<div class="muted" style="font-size:11px">Min. DP ${HauraFinance.money(dp)}</div>` : ''}
            </div>
            <button type="button" class="button small green" data-action="open-enroll-modal" data-prog-id="${esc(p.id)}">Daftar Program</button>
          </div>
        </div>
      `;
    }).join('') + `</div>`;
  }
  return html;
}

/* ================= IN-APP INTEGRATED SOCIAL WORKSPACE (TANPA TAB BARU) ================= */
function renderInAppSocialWorkspace() {
  if (!state.socialPanelOpen) return '';
  const platform = state.socialPlatform || 'facebook';
  const embedUrl = resolveSocialEmbedUrl(platform, state.socialCustomUrl);
  const allFriends = state.users.filter(u => u.id !== state.authUser?.uid && u.phone);

  const platformMeta = {
    facebook: { title: 'Facebook Terintegrasi', badge: '📘 Facebook', color: '#1877f2' },
    whatsapp: { title: 'WhatsApp Web & Pesan Cepat', badge: '💬 WhatsApp', color: '#16a34a' },
    instagram: { title: 'Instagram Terintegrasi', badge: '📸 Instagram', color: '#db2777' },
    youtube: { title: 'YouTube Video & Live', badge: '▶️ YouTube', color: '#dc2626' },
    tiktok: { title: 'TikTok Edukasi', badge: '🎵 TikTok', color: '#0f172a' },
    custom: { title: 'Browser Web Terpadu', badge: '🌐 Web Portal', color: '#082740' }
  };
  const activeMeta = platformMeta[platform] || platformMeta.facebook;

  return `
    <div id="inapp-social-workspace" style="margin-bottom:16px;border-radius:16px;overflow:hidden;border:1.5px solid #cbd5e1;background:#fff;box-shadow:0 12px 30px rgba(8,39,64,.14)">
      <div style="background:linear-gradient(90deg,#082740,#0f3d63);color:#fff;padding:10px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <div class="row" style="gap:8px">
          <span style="background:${activeMeta.color};color:#fff;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:800">${activeMeta.badge}</span>
          <strong style="font-size:13.5px">${activeMeta.title} — Mode Menyatu di Aplikasi</strong>
        </div>
        <div class="actions">
          ${state.isAdmin ? `<button type="button" class="button small light" data-action="open-social-links-modal" style="min-height:30px;font-size:11.5px">⚙️ Atur Link</button>` : ''}
          <button type="button" class="button small light" data-action="reload-inapp-social" style="min-height:30px;font-size:11.5px">🔄 Muat Ulang</button>
          <button type="button" class="button small danger" data-action="close-inapp-social" style="min-height:30px;font-size:11.5px">✕ Tutup</button>
        </div>
      </div>

      <div style="background:#f1f5f9;padding:8px 12px;border-bottom:1px solid #d8e2e8;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px">
        <div class="actions" style="gap:5px;flex-wrap:wrap">
          <button type="button" class="social-pill-btn fb" data-action="open-inapp-social" data-platform="facebook" style="${platform === 'facebook' ? 'background:#1877f2;color:#fff;border-color:#1877f2' : ''}">📘 Facebook</button>
          <button type="button" class="social-pill-btn wa" data-action="open-inapp-social" data-platform="whatsapp" style="${platform === 'whatsapp' ? 'background:#16a34a;color:#fff;border-color:#16a34a' : ''}">💬 WhatsApp Web</button>
          <button type="button" class="social-pill-btn ig" data-action="open-inapp-social" data-platform="instagram" style="${platform === 'instagram' ? 'background:#db2777;color:#fff;border-color:#db2777' : ''}">📸 Instagram</button>
          <button type="button" class="social-pill-btn" data-action="open-inapp-social" data-platform="youtube" style="${platform === 'youtube' ? 'background:#dc2626;color:#fff;border-color:#dc2626' : ''}">▶️ YouTube</button>
          <button type="button" class="social-pill-btn" data-action="open-inapp-social" data-platform="tiktok" style="${platform === 'tiktok' ? 'background:#0f172a;color:#fff;border-color:#0f172a' : ''}">🎵 TikTok</button>
        </div>
        <form id="form-inapp-social-url" class="row" style="flex:1;min-width:230px;max-width:440px;gap:5px">
          <input type="url" name="url" value="${esc(state.socialCustomUrl)}" placeholder="Tempel link halaman FB / IG / YouTube / Web…" style="min-height:32px;font-size:12px;padding:4px 10px">
          <button type="submit" class="button small navy" style="min-height:32px;font-size:11.5px;white-space:nowrap">Buka</button>
        </form>
      </div>

      ${platform === 'whatsapp' ? `
        <div style="background:#f0fdf4;padding:10px 14px;border-bottom:1px solid #bbf7d0">
          <form id="form-inapp-wa-direct" class="row" style="flex-wrap:wrap;gap:8px;align-items:flex-end">
            <div style="flex:1;min-width:175px">
              <label style="display:block;font-size:11px;font-weight:700;color:#166534;margin-bottom:3px">Pilih Rekan / Nomor WA Tujuan</label>
              <select id="inapp-wa-contact-pick" style="min-height:34px;font-size:12px;padding:4px 8px">
                <option value="">-- Ketik Nomor Manual atau Pilih Anggota --</option>
                ${allFriends.map(u => `<option value="${esc(u.phone)}" ${state.waQuickPhone === u.phone ? 'selected' : ''}>${esc(u.fullName || u.name)} (${esc(u.phone)})</option>`).join('')}
              </select>
            </div>
            <div style="width:155px">
              <label style="display:block;font-size:11px;font-weight:700;color:#166534;margin-bottom:3px">Nomor WhatsApp</label>
              <input type="tel" name="phone" id="inapp-wa-phone-input" value="${esc(state.waQuickPhone)}" placeholder="08123456789" style="min-height:34px;font-size:12px;padding:4px 9px" required>
            </div>
            <div style="flex:2;min-width:200px">
              <label style="display:block;font-size:11px;font-weight:700;color:#166534;margin-bottom:3px">Isi Pesan WhatsApp</label>
              <input type="text" name="text" value="${esc(state.waQuickText)}" placeholder="Assalamu'alaikum, salam sejawat dari Haura Institute…" style="min-height:34px;font-size:12px;padding:4px 9px">
            </div>
            <button type="submit" class="button small green" style="min-height:34px;white-space:nowrap">💬 Kirim Pesan WA</button>
          </form>
        </div>
      ` : ''}

      <div style="position:relative;width:100%;height:560px;background:#f8fafc">
        <iframe
          id="inapp-social-frame"
          src="${esc(embedUrl)}"
          title="${esc(activeMeta.title)}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; camera; microphone"
          allowfullscreen
          style="width:100%;height:100%;border:0;display:block;background:#fff">
        </iframe>
      </div>
    </div>
  `;
}

/* ================= TAB 2: KOMUNITAS HAI LINK & DM ================= */
function renderTabHaiLink() {
  const now = B.serverNow();
  const me = state.profile || {};
  const myName = me.fullName || me.name || 'Anggota';
  const batches = getUniqueBatches();

  const stories = state.communityPosts.filter(p => p.kind === 'story' && (!p.expiresAtMs || Number(p.expiresAtMs) > now));
  const posts = state.communityPosts.filter(p => p.kind !== 'story')
    .sort((a, b) => String(b.createdAt?.__hauraTime || b.createdAt || '').localeCompare(String(a.createdAt?.__hauraTime || a.createdAt || '')));

  const allFriends = state.users.filter(u => u.id !== state.authUser.uid && (u.status === 'approved' || u.role === 'admin'));
  const filteredFriends = allFriends.filter(u => {
    const matchBatch = state.hailinkBatchFilter === 'ALL' || String(u.batch || '').trim() === state.hailinkBatchFilter;
    const q = state.hailinkSearch.trim().toLowerCase();
    const matchQuery = !q ||
      String(u.fullName || u.name || '').toLowerCase().includes(q) ||
      String(u.institution || '').toLowerCase().includes(q) ||
      String(u.phone || '').toLowerCase().includes(q);
    return matchBatch && matchQuery;
  });

  if (!state.selectedDmUid && allFriends.length) {
    state.selectedDmUid = allFriends[0].id;
  }
  const peer = allFriends.find(u => u.id === state.selectedDmUid) || null;
  const dmThread = peer ? state.directMessages
    .filter(m => (m.fromUid === state.authUser.uid && m.toUid === peer.id) || (m.fromUid === peer.id && m.toUid === state.authUser.uid))
    .sort((a, b) => String(a.createdAt?.__hauraTime || a.createdAt || '').localeCompare(String(b.createdAt?.__hauraTime || b.createdAt || ''))) : [];

  if (peer) {
    setTimeout(() => B.markDirectRead(peer.id), 150);
  }

  return `
    <div class="panel-heading">
      <h2>🌐 Beranda Hai Link, Kontak Rekan & Social Media</h2>
      <span>${allFriends.length + 1} Anggota Terhubung</span>
    </div>

    <div class="social-hub-bar" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <div class="row" style="gap:8px;flex:1;min-width:240px;flex-wrap:wrap">
        <strong style="font-size:12px;color:#082740;white-space:nowrap">🔗 Buka Aplikasi di Dalam Portal:</strong>
        <select id="inapp-social-dropdown" style="max-width:230px;min-height:34px;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:10px">
          <option value="facebook" ${state.socialPlatform === 'facebook' ? 'selected' : ''}>📘 Facebook</option>
          <option value="whatsapp" ${state.socialPlatform === 'whatsapp' ? 'selected' : ''}>💬 WhatsApp Web & Pesan</option>
          <option value="instagram" ${state.socialPlatform === 'instagram' ? 'selected' : ''}>📸 Instagram</option>
          <option value="youtube" ${state.socialPlatform === 'youtube' ? 'selected' : ''}>▶️ YouTube</option>
          <option value="tiktok" ${state.socialPlatform === 'tiktok' ? 'selected' : ''}>🎵 TikTok</option>
          <option value="custom" ${state.socialPlatform === 'custom' ? 'selected' : ''}>🌐 Portal Web / Link Bebas</option>
        </select>
        <button type="button" class="button small navy" data-action="launch-dropdown-social" style="min-height:34px">🚀 Buka Sekarang</button>
      </div>
      ${state.socialPanelOpen ? `<button type="button" class="button small danger" data-action="close-inapp-social" style="min-height:34px">✕ Tutup Tampilan</button>` : ''}
    </div>

    ${renderInAppSocialWorkspace()}

    <div class="stories-strip">
      <button type="button" class="story-card" data-action="open-story-modal">
        <div class="story-mini-avatar">+</div>
        <div><strong style="font-size:11.5px">Buat Story</strong><br><small style="font-size:10px;opacity:.85">Aktif 24 jam</small></div>
      </button>
      ${stories.map(st => `
        <button type="button" class="story-card has-story" data-action="view-story" data-post-id="${esc(st.id)}">
          ${st.imagePath ? `<img class="story-bg" data-file-path="${esc(st.imagePath)}" alt="">` : ''}
          <div class="story-mini-avatar">${esc(initials(st.authorName))}</div>
          <div>
            <strong style="font-size:11px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(st.authorName || 'Anggota')}</strong>
            <small style="font-size:9.5px;opacity:.9;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(st.text || 'Foto')}</small>
          </div>
        </button>
      `).join('')}
    </div>

    <div class="grid-2" style="align-items:start">
      <div>
        <form id="form-new-post" class="fb-composer">
          <div class="fb-composer-top">
            ${me.photoPath
              ? `<img class="fb-composer-avatar" data-file-path="${esc(me.photoPath)}" src="./assets/logo.png" alt="">`
              : `<div class="fb-composer-avatar">${esc(initials(myName))}</div>`}
            <textarea name="text" rows="2" placeholder="Apa yang ingin Anda bagikan hari ini, ${esc(myName.split(' ')[0])}?" required></textarea>
          </div>
          <div class="row spread" style="margin-top:8px;padding-top:8px;border-top:1px solid #f1f5f9;flex-wrap:wrap">
            <label class="button small light" style="margin:0;cursor:pointer">
              📷 Foto / Dokumentasi <input type="file" name="image" accept="image/*" hidden>
            </label>
            <button type="submit" class="button small green">Posting ke Beranda</button>
          </div>
        </form>

        ${!posts.length ? `<p class="empty">Belum ada postingan di beranda Hai Link.</p>` : posts.map(post => {
          const authorUser = state.users.find(u => u.id === post.userId);
          const photoPath = post.authorPhotoPath || authorUser?.photoPath || '';
          const likes = Array.isArray(post.likes) ? post.likes : [];
          const liked = likes.includes(state.authUser.uid);
          const comments = Array.isArray(post.comments) ? post.comments : [];
          const canDel = post.userId === state.authUser.uid || state.isAdmin;
          return `
            <article class="feed-card">
              <div class="row spread">
                <div class="row" style="min-width:0">
                  ${photoPath
                    ? `<img class="fb-composer-avatar" data-file-path="${esc(photoPath)}" src="./assets/logo.png" alt="">`
                    : `<div class="fb-composer-avatar">${esc(initials(post.authorName))}</div>`}
                  <div style="min-width:0">
                    <strong style="font-size:13px;color:#082740;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(post.authorName || 'Anggota')}</strong>
                    <div class="muted" style="font-size:11px">${esc(post.authorInstitution || 'Haura Institute')} · ${fmtDateTime(post.createdAt)}</div>
                  </div>
                </div>
                ${canDel ? `<button type="button" class="text-button" style="color:#b91c1c;font-size:11.5px" data-action="delete-post" data-post-id="${esc(post.id)}">Hapus</button>` : ''}
              </div>
              <p style="margin:8px 0 0;white-space:pre-line;font-size:13px">${esc(post.text || '')}</p>
              ${post.imagePath ? `<img class="feed-image" data-file-path="${esc(post.imagePath)}" alt="Lampiran">` : ''}
              <div class="feed-actions">
                <button type="button" class="feed-action-btn ${liked ? 'liked' : ''}" data-action="like-post" data-post-id="${esc(post.id)}">
                  👍 Suka (${likes.length})
                </button>
                <button type="button" class="feed-action-btn" data-action="focus-comment" data-post-id="${esc(post.id)}">
                  💬 Komentar (${comments.length})
                </button>
              </div>
              <div style="margin-top:6px">
                ${comments.map(c => `
                  <div style="background:#f8fafc;padding:5px 9px;border-radius:8px;font-size:12px;margin-top:4px">
                    <b>${esc(c.authorName || 'Anggota')}:</b> ${esc(c.text || '')}
                  </div>
                `).join('')}
                <form class="row" style="margin-top:6px" data-comment-form="${esc(post.id)}">
                  <input type="text" name="comment" placeholder="Tulis komentar…" style="min-height:33px;font-size:12px" required>
                  <button type="submit" class="button small navy">Kirim</button>
                </form>
              </div>
            </article>
          `;
        }).join('')}
      </div>

      <div>
        <div class="card" style="background:#f8fafc">
          <div class="row spread" style="margin-bottom:8px;flex-wrap:wrap">
            <strong style="font-size:13.5px;color:#082740">👥 Teman & Kontak Peserta (${filteredFriends.length})</strong>
            <select id="hailink-batch-filter" style="max-width:165px;min-height:32px;font-size:11.5px;padding:4px 8px">
              <option value="ALL" ${state.hailinkBatchFilter === 'ALL' ? 'selected' : ''}>Semua Angkatan</option>
              ${batches.map(b => `<option value="${esc(b)}" ${state.hailinkBatchFilter === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}
            </select>
          </div>
          <input type="search" id="hailink-friend-search" value="${esc(state.hailinkSearch)}" placeholder="Cari nama, institusi, atau nomor HP…" style="min-height:34px;font-size:12px;margin-bottom:10px">

          <div class="friends-grid-9">
            ${!filteredFriends.length ? `<p class="empty" style="grid-column:1/-1">Tidak ada kontak pada filter ini.</p>` : filteredFriends.map(u => {
              const online = B.isUserOnline(u.id);
              return `
                <div class="friend-card-mini" title="${esc(u.fullName || u.name || 'Anggota')} — ${esc(u.institution || '')}">
                  <div class="friend-avatar-wrap">
                    ${u.photoPath
                      ? `<img class="friend-avatar" data-file-path="${esc(u.photoPath)}" src="./assets/logo.png" alt="">`
                      : `<div class="friend-avatar">${esc(initials(u.fullName || u.name))}</div>`}
                    <span class="online-dot ${online ? 'on' : ''}"></span>
                  </div>
                  <div class="friend-name">${esc(u.fullName || u.name || 'Anggota')}</div>
                  <div class="friend-meta">${esc(u.batch || 'Umum')}</div>
                  <div class="friend-actions">
                    <button type="button" class="button small navy" data-action="select-dm-peer" data-uid="${esc(u.id)}">💬</button>
                    ${u.phone ? `<button type="button" class="button small green" data-action="open-inapp-wa-peer" data-phone="${esc(u.phone)}" data-name="${esc(u.fullName || u.name || '')}">WA</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center">
            <small class="muted" style="font-size:11px">Menampilkan 9 kotak kontak per tampilan</small>
            <button type="button" class="button small navy" data-action="open-floating-dm" style="min-height:28px;font-size:11px">💬 Buka Kotak Pesan</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ================= TAB 3: MODUL DIGITAL BERSUARA ================= */
function renderTabModul() {
  const myUid = state.authUser.uid;
  const myAccessIds = new Set(state.ebookAccess.filter(a => a.userId === myUid).map(a => a.ebookId));
  const rawAccessible = state.ebooks.filter(eb => canUserAccessEbook(eb, state.profile, state.isAdmin, myAccessIds));
  const accessible = groupUniqueEbooks(rawAccessible).map(g => g.master);

  return `
    <div class="panel-heading">
      <h2>Perpustakaan Modul Digital & Buku Saku Bersuara (TTS)</h2>
      <span>${accessible.length} Modul Tersedia</span>
    </div>
    <p class="muted" style="margin-top:0;font-size:13.5px">
      Klik <b>Baca & Dengarkan Suara</b> untuk membuka modul interaktif lengkap dengan fitur pembaca suara otomatis Bahasa Indonesia (Text-to-Voice).
    </p>
    ${!accessible.length ? `<p class="empty">Belum ada modul digital yang didistribusikan ke akun Anda.</p>` : `
      <div class="grid-2">
        ${accessible.map(eb => `
          <div class="card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between">
            <div>
              <span class="pill">📖 E-Book Interaktif + Suara</span>
              <h3 style="margin:8px 0 4px;font-size:16px;color:#082740">${esc(eb.title)}</h3>
              <p class="muted" style="font-size:13px;margin:0 0 8px">${esc(eb.description || 'Modul panduan klinis resmi Haura Institute.')}</p>
              ${eb.physicalPrice > 0 ? `<div style="font-size:12.5px;color:#087b4b">📦 Edisi Cetak Fisik: <b>${HauraFinance.money(eb.physicalPrice)}</b></div>` : ''}
            </div>
            <div class="actions" style="margin-top:12px">
              <button type="button" class="button small navy" data-action="open-ebook" data-ebook-id="${esc(eb.id)}">🔊 Baca & Dengarkan</button>
              ${eb.physicalPrice > 0 ? `<button type="button" class="button small light" data-action="order-physical-book" data-ebook-id="${esc(eb.id)}">Pesan Cetak</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;
}

/* ================= TAB 4: EVALUASI & KUIS DARING ================= */
function renderTabEvaluasi() {
  const myUid = state.authUser.uid;
  const myProgIds = new Set(state.enrollments.filter(e => e.userId === myUid).map(e => e.programId));
  const list = state.evaluations.filter(ev => state.isAdmin || !ev.programId || myProgIds.has(ev.programId));

  return `
    <div class="panel-heading">
      <h2>Evaluasi Kompetensi & Ujian Daring</h2>
      <span>${list.length} Evaluasi</span>
    </div>
    ${!list.length ? `<p class="empty">Belum ada jadwal evaluasi untuk program Anda.</p>` : list.map(ev => {
      const sub = state.evaluationSubmissions.find(s => s.evaluationId === ev.id && s.userId === myUid);
      const qCount = Array.isArray(ev.questions) ? ev.questions.length : 0;
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <span class="pill">${esc(ev.type || 'Post-Test / Evaluasi')}</span>
              <h3 style="margin:6px 0 4px;font-size:16px;color:#082740">${esc(ev.title)}</h3>
              <div class="muted" style="font-size:12.5px">Jumlah Soal: <b>${qCount} Butir</b> · Nilai Lulus (KKM): <b>${ev.passingScore || 75}</b></div>
            </div>
            <div style="text-align:right">
              ${sub ? `
                <div style="font-size:18px;font-weight:800;color:${Number(sub.score) >= Number(ev.passingScore || 75) ? '#087b4b' : '#b45309'}">
                  Nilai: ${sub.score}
                </div>
                <span class="status ${Number(sub.score) >= Number(ev.passingScore || 75) ? 'approved' : 'pending'}">
                  ${Number(sub.score) >= Number(ev.passingScore || 75) ? 'Kompeten / Lulus' : 'Perlu Remedial'}
                </span>
              ` : `
                <button type="button" class="button small green" data-action="take-evaluation" data-eval-id="${esc(ev.id)}">Mulai Kerjakan</button>
              `}
            </div>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

/* ================= TAB 5: KONSULTASI KLINIS SBAR ================= */
function renderTabSbar() {
  const canAccess = HauraFinance.canAccessChat(state.profile, state.enrollments, state.isAdmin, state.settings, B.serverNow());
  const fee = Number(state.settings?.chatFee || 50000);
  const myPending = state.chatPayments.find(c => c.userId === state.authUser.uid && c.status === 'pending');

  if (!canAccess) {
    return `
      <div class="panel-heading">
        <h2>🩺 Konsultasi Klinis & Pendampingan SBAR</h2>
        <span class="status pending">Akses Terkunci</span>
      </div>
      <div class="card" style="background:linear-gradient(135deg,#f8fafc,#eff6ff);border-color:#bfdbfe">
        <h3 style="margin-top:0;color:#082740">Layanan Konsultasi Kasus Klinis Terstruktur (SBAR)</h3>
        <p style="font-size:14px;color:#334155">
          Diskusikan penanganan luka, perawatan paliatif, pemasangan infus/hecting, maupun kasus pasien secara langsung bersama pembimbing klinis Haura Institute menggunakan format standar <b>SBAR (Situation, Background, Assessment, Recommendation)</b>.
        </p>
        <div class="card" style="background:#fff">
          <div>Biaya Aktivasi Akses Konsultasi SBAR: <strong style="color:#087b4b;font-size:17px">${HauraFinance.money(fee)}</strong> / periode</div>
          <div class="muted" style="font-size:12.5px;margin-top:4px">Rekening Tujuan: <b>${esc(state.settings?.bankAccount || 'Bank Mandiri / BRI a.n. Haura Institute')}</b></div>
        </div>
        ${myPending ? `
          <div style="padding:12px;background:#fef3c7;border-radius:10px;color:#92400e;font-weight:700">
            ⏳ Bukti pembayaran aktivasi SBAR Anda sedang diverifikasi oleh Admin.
          </div>
        ` : `
          <form id="form-subscribe-sbar" style="margin-top:12px">
            <div class="field">
              <label>Unggah Bukti Transfer Aktivasi SBAR</label>
              <input type="file" name="proof" accept="image/*" required>
            </div>
            <button type="submit" class="button green">Kirim Bukti & Aktifkan SBAR</button>
          </form>
        `}
      </div>
    `;
  }

  const admins = state.users.filter(u => u.role === 'admin' || ADMIN_EMAILS.has(String(u.email || '').toLowerCase()));
  const targetAdmin = admins[0] || state.users.find(u => u.id !== state.authUser.uid);

  return `
    <div class="panel-heading">
      <h2>🩺 Konsultasi Klinis Terstruktur (SBAR)</h2>
      <span class="status approved">Akses SBAR Aktif</span>
    </div>
    <div class="grid-2" style="align-items:start">
      <form id="form-sbar-consult" class="card">
        <h3 style="margin-top:0;color:#082740;font-size:16px">Formulir Laporan SBAR Baru</h3>
        <input type="hidden" name="targetUid" value="${esc(targetAdmin?.id || '')}">
        <div class="field">
          <label>S — Situation (Kondisi Utama Pasien / Keluhan Saat Ini)</label>
          <textarea name="situation" rows="2" placeholder="Contoh: Pasien Tn. A (54 th) dengan ulkus diabetikum pedis dekstra derajat III, eksudat purulen..." required></textarea>
        </div>
        <div class="field">
          <label>B — Background (Riwayat Penyakit, TTV, Terapi Sebelumnya)</label>
          <textarea name="background" rows="2" placeholder="Contoh: Riwayat DM tipe 2 sejak 8 tahun, GDS 265 mg/dL, TD 130/80 mmHg, Nadi 88x/mnt..." required></textarea>
        </div>
        <div class="field">
          <label>A — Assessment (Pengkajian Klinis / Masalah Keperawatan)</label>
          <textarea name="assessment" rows="2" placeholder="Contoh: Risiko penyebaran infeksi jaringan lunak, jaringan nekrotik 30%, nyeri skala 5..." required></textarea>
        </div>
        <div class="field">
          <label>R — Recommendation (Rencana Tindakan / Pertanyaan Konsultasi)</label>
          <textarea name="recommendation" rows="2" placeholder="Contoh: Mohon arahan pemilihan modern dressing (hydrogel/alginate) dan teknik debridement..." required></textarea>
        </div>
        <div class="field">
          <label>Foto Kondisi Klinis (Opsional — Privasi Terjaga)</label>
          <input type="file" name="image" accept="image/*">
        </div>
        <button type="submit" class="button green">📤 Kirim Konsultasi SBAR ke Pembimbing</button>
      </form>

      <div class="card">
        <h3 style="margin-top:0;color:#082740;font-size:16px">Panduan Singkat SBAR</h3>
        <ul style="padding-left:18px;font-size:13.5px;color:#334155;line-height:1.6">
          <li><b>Situation:</b> Sebutkan identitas ringkas pasien dan masalah klinis paling mendesak.</li>
          <li><b>Background:</b> Sertakan tanda-tanda vital, hasil lab relevan, alergi, dan riwayat perawatan luka/tindakan.</li>
          <li><b>Assessment:</b> Tuliskan analisis klinis Anda terhadap kondisi pasien saat ini.</li>
          <li><b>Recommendation:</b> Jelaskan intervensi yang diusulkan atau saran spesifik yang dibutuhkan dari pembimbing.</li>
        </ul>
        <p class="muted" style="font-size:12.5px">Laporan SBAR otomatis terkirim ke ruang pesan langsung pembimbing klinis dan dapat dipantau balasannya di tab <b>Hai Link</b>.</p>
      </div>
    </div>
  `;
}

/* ================= TAB 6: PO ALKES & BUKU ================= */
function renderTabAlkes() {
  const catalog = state.alkesCatalog || [];
  const myOrders = state.alkesOrders.filter(o => o.userId === state.authUser.uid);

  let cartTotal = 0;
  const cartItems = [];
  for (const [id, qty] of Object.entries(state.cart)) {
    const item = catalog.find(x => x.id === id);
    if (item && qty > 0) {
      const sub = Number(item.price || 0) * qty;
      cartTotal += sub;
      cartItems.push({ ...item, qty, sub });
    }
  }

  return `
    <div class="panel-heading">
      <h2>Pre-Order Alat Kesehatan, Instrumen & Buku Saku</h2>
      <span>${catalog.length} Produk Katalog</span>
    </div>

    <div class="grid-2" style="align-items:start">
      <div>
        ${!catalog.length ? `<p class="empty">Katalog alkes dan buku sedang diperbarui admin.</p>` : catalog.map(item => {
          const qty = Number(state.cart[item.id] || 0);
          return `
            <div class="card">
              <div class="row spread">
                <div>
                  <span class="pill">${esc(item.category || 'Alkes / BMHP')}</span>
                  <h3 style="margin:6px 0 3px;font-size:15.5px;color:#082740">${esc(item.name)}</h3>
                  <p class="muted" style="margin:0 0 6px;font-size:12.5px">${esc(item.description || '')}</p>
                  <strong style="color:#087b4b">${HauraFinance.money(item.price)}</strong>
                </div>
                <div class="row">
                  <button type="button" class="button small light" data-action="cart-dec" data-item-id="${esc(item.id)}">−</button>
                  <strong style="min-width:24px;text-align:center">${qty}</strong>
                  <button type="button" class="button small green" data-action="cart-inc" data-item-id="${esc(item.id)}">+</button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div>
        <div class="card" style="background:#f8fafc">
          <h3 style="margin-top:0;color:#082740;font-size:16px">🛒 Keranjang Pre-Order</h3>
          ${!cartItems.length ? `<p class="empty">Belum ada item dipilih.</p>` : `
            ${cartItems.map(c => `
              <div class="row spread" style="padding:6px 0;border-bottom:1px dashed #cbd5e1;font-size:13.5px">
                <span>${esc(c.name)} × <b>${c.qty}</b></span>
                <b>${HauraFinance.money(c.sub)}</b>
              </div>
            `).join('')}
            <div class="row spread" style="margin-top:10px;font-size:15px">
              <strong>Total Pembayaran:</strong>
              <strong style="color:#087b4b">${HauraFinance.money(cartTotal)}</strong>
            </div>
            <form id="form-order-alkes" style="margin-top:12px">
              <div class="field">
                <label>Alamat Pengiriman / Pengambilan di Kampus</label>
                <textarea name="shippingNote" rows="2" placeholder="Tulis alamat lengkap pengiriman atau catatan pengambilan…" required></textarea>
              </div>
              <div class="field">
                <label>Unggah Bukti Transfer (${esc(state.settings?.bankAccount || 'Rekening Haura Institute')})</label>
                <input type="file" name="proof" accept="image/*" required>
              </div>
              <button type="submit" class="button green" style="width:100%">Kirim Pesanan PO</button>
            </form>
          `}
        </div>

        <h3 style="font-size:15.5px;color:#082740;margin:18px 0 8px">Riwayat Pesanan Saya (${myOrders.length})</h3>
        ${myOrders.map(o => `
          <div class="card">
            <div class="row spread">
              <strong>${HauraFinance.money(o.totalAmount)}</strong>
              <span class="status ${o.status === 'confirmed' ? 'approved' : o.status === 'rejected' ? 'rejected' : 'pending'}">
                ${o.status === 'confirmed' ? 'Dikonfirmasi' : o.status === 'rejected' ? 'Ditolak' : 'Menunggu Verifikasi'}
              </span>
            </div>
            <div class="muted" style="font-size:12px;margin-top:4px">${fmtDate(o.createdAt)} · ${esc(o.shippingNote || '')}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

/* ================= TAB 7: SERTIFIKAT 2 HALAMAN & ID CARD ================= */
function buildCertificateTwoPageHtml(cert, p, cfg = {}) {
  const verifyUrl = `${location.origin}${location.pathname}?sertifikat=${encodeURIComponent(cert.certificateNumber || cert.id)}`;
  const qr = makeQrSvg(verifyUrl, 74);
  const frameClass = cfg.frameStyle ? `frame-${cfg.frameStyle}` : 'frame-classic-gold';
  const orientClass = cfg.orientation === 'portrait' ? 'orient-portrait' : '';

  const prog = state.programs.find(x => x.id === cert.programId);
  const defaultCfgComps = cfg.defaultCompetencies ? parseCompetencyLines(cfg.defaultCompetencies) : [];
  const comps = (Array.isArray(cert.competencies) && cert.competencies.length)
    ? cert.competencies
    : (Array.isArray(prog?.competencies) && prog.competencies.length)
      ? prog.competencies
      : defaultCfgComps.length
        ? defaultCfgComps
        : [
            { code: 'KMP.01', title: 'Pengkajian & Prinsip Aseptik Klinis', jp: 4, score: 'A' },
            { code: 'KMP.02', title: 'Prosedur Tindakan & Manajemen Risiko Pasien', jp: 6, score: 'A' },
            { code: 'KMP.03', title: 'Evaluasi & Dokumentasi Keperawatan Berbasis Bukti', jp: 6, score: 'A' }
          ];
  const totalJp = comps.reduce((s, c) => s + Number(c.jp || 0), 0);

  const pName = cert.participantName || p.fullName || p.name || 'Peserta';
  const pInst = cert.institution || p.institution || '';
  const progTitle = cert.programTitle || 'Pelatihan Klinis Keperawatan';
  const dateLbl = cert.issueDateLabel || fmtDate(cert.issuedAt);

  const rawBodyTpl = String(cfg.frontBodyTemplate || '').trim() ||
    'Telah menyelesaikan dan dinyatakan KOMPETEN pada kegiatan {program} yang diselenggarakan oleh Haura Institute pada tanggal {tanggal} dengan bobot {jp} Jam Pelajaran (JP).';
  const renderedFrontBody = esc(rawBodyTpl)
    .replace(/\{nama\}/gi, `<b>${esc(pName)}</b>`)
    .replace(/\{program\}/gi, `<b>${esc(progTitle)}</b>`)
    .replace(/\{tanggal\}/gi, `<b>${esc(dateLbl)}</b>`)
    .replace(/\{jp\}/gi, `<b>${totalJp}</b>`)
    .replace(/\{institusi\}/gi, `<b>${esc(pInst)}</b>`);

  const backTitle = cfg.backTitle || 'DAFTAR MATERI & CAPAIAN KOMPETENSI';
  const backPredicate = cfg.backPredicate || 'KOMPETEN (Sangat Baik)';
  const backFooterNote = cfg.backFooterNote || 'Scan QR Code untuk validasi keaslian sertifikat dan transkrip kompetensi.';

  return `
    <div style="margin-bottom:20px">
      <span class="cert-page-badge">HALAMAN 1 — SERTIFIKAT UTAMA</span>
      <div class="cert-scroll">
        <div class="certificate ${frameClass} ${orientClass}" style="--cert-primary:${esc(cfg.primaryColor || '#082740')};--cert-accent:${esc(cfg.accentColor || '#c6a44e')}">
          <div class="cert-header-logos">
            <img src="./assets/logo.png" alt="Logo Haura" style="width:60px;height:60px;object-fit:contain">
            <div style="flex:1">
              <div style="font-size:17px;font-weight:800;letter-spacing:1px;color:#082740">HAURA INSTITUTE</div>
              <div style="font-size:10.5px;color:#087b4b;font-weight:700">LEMBAGA BIMBINGAN PENUNJANG PENDIDIKAN KESEHATAN · IZIN NO. 1804220016539</div>
              ${cfg.partnerName ? `
                <div style="font-size:11px;font-weight:800;color:#082740;margin-top:3px">
                  BEKERJA SAMA DENGAN: ${esc(cfg.partnerName)} ${cfg.partnerLicense ? `(${esc(cfg.partnerLicense)})` : ''}
                </div>
              ` : ''}
              <div style="font-size:10px;color:#526878">${esc(cfg.partnerAddress || 'Desa Bagu, Kec. Pringgarata, Kab. Lombok Tengah, Nusa Tenggara Barat')}</div>
            </div>
            ${cfg.partnerLogoPath
              ? `<img data-file-path="${esc(cfg.partnerLogoPath)}" alt="Logo Mitra" style="width:60px;height:60px;object-fit:contain">`
              : `<div style="width:60px"></div>`}
          </div>

          <div style="margin:10px 0">
            <div style="font-size:27px;font-weight:800;letter-spacing:3px;color:#082740">${esc(cfg.frontTitle || 'SERTIFIKAT')}</div>
            <div style="font-size:12.5px;font-weight:700;color:#087b4b;margin-top:2px">Nomor: ${esc(cert.certificateNumber || '-')}</div>
            <div style="margin-top:12px;font-size:13px;color:#475569">${esc(cfg.frontIntro || 'Diberikan kepada:')}</div>
            <div style="font-size:25px;font-weight:800;color:#082740;border-bottom:2px solid #c6a44e;display:inline-block;padding:2px 24px;margin:5px 0">
              ${esc(pName)}
            </div>
            <div style="font-size:12.5px;color:#526878">${esc(pInst)}</div>
            <p style="max-width:670px;margin:10px auto 0;font-size:13px;line-height:1.55;color:#1e293b;white-space:pre-line">${renderedFrontBody}</p>
          </div>

          <div class="cert-bottom-grid">
            <div class="cert-sign-col">
              <div>Mengetahui,</div>
              <div><b>${esc(cfg.leftSignerRole || 'Koordinator Diklat')}</b></div>
              ${cfg.leftSignPath ? `<img class="sign-img" data-file-path="${esc(cfg.leftSignPath)}" alt="TTD Kiri">` : `<div class="signature-space"></div>`}
              <div style="font-weight:700;text-decoration:underline">${esc(cfg.leftSignerName || 'Tim Akademik Haura Institute')}</div>
            </div>
            <div class="cert-center-media">
              ${p.photoPath ? `<img class="cert-photo-3x4" data-file-path="${esc(p.photoPath)}" alt="Foto 3x4">` : ''}
              <div>
                ${qr}
                <div style="font-size:9px;color:#526878;margin-top:2px">Verifikasi QR</div>
              </div>
            </div>
            <div class="cert-sign-col">
              <div>Lombok Tengah, ${esc(dateLbl)}</div>
              <div><b>${esc(cfg.directorRole || 'Direktur Haura Institute')}</b></div>
              ${cfg.directorSignPath ? `<img class="sign-img" data-file-path="${esc(cfg.directorSignPath)}" alt="TTD Direktur">` : `<div class="signature-space"></div>`}
              <div style="font-weight:700;text-decoration:underline">${esc(cfg.directorName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div>
      <span class="cert-page-badge back">HALAMAN 2 — TRANSKRIP MATERI & KOMPETENSI</span>
      <div class="cert-scroll">
        <div class="certificate certificate-back ${frameClass} ${orientClass}" style="--cert-primary:${esc(cfg.primaryColor || '#082740')};--cert-accent:${esc(cfg.accentColor || '#c6a44e')}">
          <div>
            <div class="cert-back-header">
              <div>
                <div style="font-size:15.5px;font-weight:800;color:#082740">${esc(backTitle)}</div>
                <div style="font-size:12px;color:#087b4b;font-weight:700">${esc(progTitle)}</div>
              </div>
              <div style="text-align:right;font-size:11.5px;color:#526878">No. Sertifikat: <b>${esc(cert.certificateNumber || '-')}</b></div>
            </div>

            <div class="cert-back-identity">
              <div>Nama Peserta: <b>${esc(pName)}</b></div>
              <div>Institusi: <b>${esc(pInst || '-')}</b></div>
              <div>ID Anggota: <b>${esc(p.memberCode || state.authUser.uid.slice(0, 8).toUpperCase())}</b></div>
              <div>Predikat Kelulusan: <b>${esc(backPredicate)}</b></div>
            </div>

            <table class="cert-comp-table">
              <thead>
                <tr>
                  <th style="width:44px">No</th>
                  <th style="width:95px">Kode</th>
                  <th>Materi / Unit Kompetensi</th>
                  <th style="width:72px">Bobot JP</th>
                  <th style="width:84px">Predikat</th>
                </tr>
              </thead>
              <tbody>
                ${comps.map((c, idx) => `
                  <tr>
                    <td>${idx + 1}</td>
                    <td>${esc(c.code || `UNIT.${idx + 1}`)}</td>
                    <td>${esc(c.title)}</td>
                    <td>${esc(c.jp || 4)} JP</td>
                    <td><b>${esc(c.score || 'A')}</b></td>
                  </tr>
                `).join('')}
                <tr>
                  <th colspan="3" style="text-align:right">TOTAL JAM PELAJARAN (JP)</th>
                  <th colspan="2">${totalJp} JP</th>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="row spread" style="align-items:flex-end;margin-top:14px;font-size:12px">
            <div>
              ${qr}
              <div style="font-size:10px;color:#526878;max-width:320px">${esc(backFooterNote)}</div>
            </div>
            <div class="cert-sign-col">
              <div><b>${esc(cfg.directorRole || 'Direktur Haura Institute')}</b></div>
              ${cfg.directorSignPath ? `<img class="sign-img" data-file-path="${esc(cfg.directorSignPath)}" alt="TTD">` : `<div class="signature-space"></div>`}
              <div style="font-weight:700;text-decoration:underline">${esc(cfg.directorName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderTabSertifikat() {
  const p = state.profile || {};
  const myUid = state.authUser.uid;
  const myCerts = state.certificates.filter(c => c.userId === myUid && c.recalled !== true);
  const memberCode = p.memberCode || myUid.slice(0, 8).toUpperCase();
  const idVerifyUrl = `${location.origin}${location.pathname}?anggota=${encodeURIComponent(memberCode)}`;
  const idQr = makeQrSvg(idVerifyUrl, 76);

  return `
    <div class="panel-heading">
      <h2>ID Card Anggota & Sertifikat Resmi 2 Halaman</h2>
      <button type="button" class="button small navy" onclick="window.print()">🖨️ Cetak Dokumen</button>
    </div>

    <div class="card">
      <div class="row spread" style="margin-bottom:10px">
        <strong style="color:#082740">🪪 Kartu Tanda Anggota Digital (ID Card)</strong>
        <span class="pill">Aktif · Verifikasi QR</span>
      </div>
      <div class="idcard-stage">
        <div class="idcard-sheet">
          <div class="idcard-head">
            <img src="./assets/logo.png" alt="Logo" style="width:36px;height:36px;background:#fff;border-radius:8px;padding:2px">
            <div>
              <div style="font-weight:800;font-size:13.5px;letter-spacing:.6px">HAURA INSTITUTE</div>
              <div style="font-size:9.5px;color:#c6a44e;font-weight:700">CENTER OF MEDICAL EXCELLENCE</div>
            </div>
          </div>
          <div class="idcard-body-vert">
            ${p.photoPath
              ? `<img class="idcard-photo" data-file-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="Foto">`
              : `<div class="idcard-photo" style="display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;color:#082740">${esc(initials(p.fullName || p.name))}</div>`}
            <div style="font-weight:800;font-size:15.5px;color:#082740;margin-top:4px">${esc(p.fullName || p.name || 'Anggota')}</div>
            <div style="font-size:12px;color:#087b4b;font-weight:700">${esc(p.institution || 'Praktisi / Mahasiswa Kesehatan')}</div>
            <div style="font-size:11.5px;color:#526878">Angkatan: <b>${esc(p.batch || 'Umum')}</b></div>
            <div style="margin-top:6px">${idQr}</div>
            <code style="font-size:11px;color:#082740;font-weight:700">${esc(memberCode)}</code>
          </div>
          <div class="idcard-foot">
            <span>www.haurainstitute.id</span>
            <span>RESMI</span>
          </div>
        </div>
      </div>
    </div>

    <div class="panel-heading" style="margin-top:20px">
      <h2>Sertifikat Pelatihan Saya (${myCerts.length})</h2>
      <span>Format 2 Lembar (Depan & Transkrip)</span>
    </div>
    ${!myCerts.length ? `<p class="empty">Belum ada sertifikat yang diterbitkan untuk akun Anda.</p>` : myCerts.map(c => `
      <div class="card">
        ${buildCertificateTwoPageHtml(c, p, state.settings?.certConfig || {})}
      </div>
    `).join('')}
  `;
}

/* ================= TAB 8: CELENGAN AMAL ================= */
function renderTabAmal() {
  const recap = HauraFinance.calculateCharityRecap(state.charityDonations, state.settings?.charityConfig);
  const confirmedList = state.charityDonations.filter(d => d.status === 'confirmed' || d.status === 'distributed');

  return `
    <div class="panel-heading">
      <h2>🤲 Celengan Amal & Bakti Sosial Haura Institute</h2>
      <button type="button" class="button small green" data-action="open-charity">+ Salurkan Donasi</button>
    </div>
    <div class="grid-3" style="margin-bottom:16px">
      <div class="card" style="margin:0;background:#f0fdf4;border-color:#bbf7d0">
        <small class="muted">Terkumpul</small>
        <div style="font-size:19px;font-weight:800;color:#087b4b">${HauraFinance.money(recap.collected)}</div>
      </div>
      <div class="card" style="margin:0;background:#eff6ff;border-color:#bfdbfe">
        <small class="muted">Tersalurkan</small>
        <div style="font-size:19px;font-weight:800;color:#1d4ed8">${HauraFinance.money(recap.distributed)}</div>
      </div>
      <div class="card" style="margin:0;background:#fefce8;border-color:#fde68a">
        <small class="muted">Saldo Kas Amal</small>
        <div style="font-size:19px;font-weight:800;color:#b45309">${HauraFinance.money(recap.balance)}</div>
      </div>
    </div>
    <h3 style="font-size:15px;color:#082740">Mutasi Transparansi Celengan Amal (${confirmedList.length})</h3>
    ${!confirmedList.length ? `<p class="empty">Belum ada mutasi tercatat.</p>` : confirmedList.map(d => `
      <div class="card">
        <div class="row spread">
          <div>
            <strong>${d.status === 'distributed' ? '📤 Penyaluran: ' : '📥 Donasi: '}${esc(d.donorName || d.note || 'Hamba Allah')}</strong>
            <div class="muted" style="font-size:12px">${fmtDate(d.createdAt)} · ${esc(d.note || '')}</div>
          </div>
          <strong style="color:${d.status === 'distributed' ? '#1d4ed8' : '#087b4b'}">
            ${d.status === 'distributed' ? '− ' : '+ '}${HauraFinance.money(d.amount)}
          </strong>
        </div>
      </div>
    `).join('')}
  `;
}

/* ================= TAB 9: ADMIN KEUANGAN & VERIFIKASI ================= */
function renderTabAdminKeuangan() {
  const recap = HauraFinance.calculateRecap(
    state.enrollments, state.chatPayments, state.alkesOrders, state.expenses,
    state.recapProgramFilter, state.accessPayments
  );

  const pendingEnrPayments = [];
  for (const enr of state.enrollments) {
    for (const p of (enr.payments || [])) {
      if (p.status === 'pending') pendingEnrPayments.push({ enr, p });
    }
  }
  const pendingChat = state.chatPayments.filter(c => c.status === 'pending');
  const pendingAlkes = state.alkesOrders.filter(o => o.status === 'pending');
  const pendingAccess = state.accessPayments.filter(a => a.status === 'pending');
  const pendingDonations = state.charityDonations.filter(d => d.status === 'pending');

  return `
    <div class="panel-heading">
      <h2>💰 Rekapitulasi Keuangan & Verifikasi Pembayaran</h2>
      <select id="admin-recap-filter" style="max-width:250px;min-height:36px;font-size:13px">
        <option value="ALL" ${state.recapProgramFilter === 'ALL' ? 'selected' : ''}>Semua Program & Layanan</option>
        ${state.programs.map(p => `<option value="${esc(p.id)}" ${state.recapProgramFilter === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}
      </select>
    </div>

    <div class="grid-3" style="margin-bottom:14px">
      <div class="card" style="margin:0;background:#f0fdf4;border-color:#bbf7d0">
        <small class="muted">Total Kas Masuk (Terkonfirmasi)</small>
        <div style="font-size:20px;font-weight:800;color:#087b4b">${HauraFinance.money(recap.confirmedCashIn)}</div>
        <div class="muted" style="font-size:11.5px">Tunai: ${HauraFinance.money(recap.cashMethodIn)} · Transfer: ${HauraFinance.money(recap.transferMethodIn)}</div>
      </div>
      <div class="card" style="margin:0;background:#fef2f2;border-color:#fecaca">
        <small class="muted">Total Pengeluaran</small>
        <div style="font-size:20px;font-weight:800;color:#b91c1c">${HauraFinance.money(recap.totalExpense)}</div>
        <div class="muted" style="font-size:11.5px">BMHP: ${HauraFinance.money(recap.bmhp)} · Alkes: ${HauraFinance.money(recap.alkes)}</div>
      </div>
      <div class="card" style="margin:0;background:#eff6ff;border-color:#bfdbfe">
        <small class="muted">Kas Bersih / Saldo Akhir</small>
        <div style="font-size:20px;font-weight:800;color:#082740">${HauraFinance.money(recap.netCash)}</div>
        <div class="muted" style="font-size:11.5px">Sisa Piutang Peserta: ${HauraFinance.money(recap.remainingReceivables)}</div>
      </div>
    </div>

    <div class="actions" style="margin-bottom:16px">
      <button type="button" class="button small green" data-action="open-cash-modal">+ Input Pembayaran Tunai</button>
      <button type="button" class="button small navy" data-action="open-expense-modal">+ Catat Pengeluaran</button>
    </div>

    <h3 style="font-size:15.5px;color:#082740">Antrean Verifikasi Pembayaran (${recap.pendingProofCount})</h3>
    ${!recap.pendingProofCount ? `<p class="empty">Tidak ada bukti pembayaran yang menunggu verifikasi.</p>` : ''}

    ${pendingEnrPayments.map(({ enr, p }) => `
      <div class="card" style="border-left:4px solid #c6a44e">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <span class="pill">Pelatihan</span>
            <strong style="margin-left:6px">${esc(enr.participantName || 'Peserta')}</strong> — ${esc(enr.programTitle || '')}
            <div style="font-size:13px;margin-top:4px">Nominal Bukti: <b style="color:#087b4b">${HauraFinance.money(p.amount)}</b> · ${esc(p.label || '')}</div>
          </div>
          <div class="actions">
            ${p.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(p.proofPath)}">🖼️ Lihat Bukti</button>` : ''}
            <button type="button" class="button small green" data-action="confirm-enr-pay" data-enr-id="${esc(enr.id)}" data-pay-id="${esc(p.id)}" data-full="0">✓ Terima DP/Angsuran</button>
            <button type="button" class="button small navy" data-action="confirm-enr-pay" data-enr-id="${esc(enr.id)}" data-pay-id="${esc(p.id)}" data-full="1">✓ Tandai Lunas</button>
            <button type="button" class="button small danger" data-action="reject-enr-pay" data-enr-id="${esc(enr.id)}" data-pay-id="${esc(p.id)}">✕ Tolak</button>
          </div>
        </div>
      </div>
    `).join('')}

    ${pendingChat.map(cp => `
      <div class="card" style="border-left:4px solid #0284c7">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <span class="pill">Aktivasi SBAR</span>
            <strong style="margin-left:6px">${esc(cp.userName || cp.userId)}</strong> · <b>${HauraFinance.money(cp.amount)}</b>
          </div>
          <div class="actions">
            ${cp.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(cp.proofPath)}">🖼️ Bukti</button>` : ''}
            <button type="button" class="button small green" data-action="review-sbar-pay" data-id="${esc(cp.id)}" data-dec="confirmed">✓ Aktifkan SBAR</button>
            <button type="button" class="button small danger" data-action="review-sbar-pay" data-id="${esc(cp.id)}" data-dec="rejected">✕ Tolak</button>
          </div>
        </div>
      </div>
    `).join('')}

    ${pendingAlkes.map(ord => `
      <div class="card" style="border-left:4px solid #087b4b">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <span class="pill">PO Alkes</span>
            <strong style="margin-left:6px">${esc(ord.userName || ord.userId)}</strong> · <b>${HauraFinance.money(ord.totalAmount)}</b>
            <div class="muted" style="font-size:12px">${esc(ord.shippingNote || '')}</div>
          </div>
          <div class="actions">
            ${ord.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(ord.proofPath)}">🖼️ Bukti</button>` : ''}
            <button type="button" class="button small green" data-action="review-alkes" data-id="${esc(ord.id)}" data-dec="confirmed">✓ Konfirmasi PO</button>
            <button type="button" class="button small danger" data-action="review-alkes" data-id="${esc(ord.id)}" data-dec="rejected">✕ Tolak</button>
          </div>
        </div>
      </div>
    `).join('')}

    ${pendingAccess.map(ap => `
      <div class="card" style="border-left:4px solid #7c3aed">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <span class="pill">Akses Portal</span>
            <strong style="margin-left:6px">${esc(ap.userName || ap.userId)}</strong> · <b>${HauraFinance.money(ap.amount)}</b>
          </div>
          <div class="actions">
            ${ap.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(ap.proofPath)}">🖼️ Bukti</button>` : ''}
            <button type="button" class="button small green" data-action="review-access" data-id="${esc(ap.id)}" data-dec="confirmed">✓ Aktifkan Akses</button>
            <button type="button" class="button small danger" data-action="review-access" data-id="${esc(ap.id)}" data-dec="rejected">✕ Tolak</button>
          </div>
        </div>
      </div>
    `).join('')}

    ${pendingDonations.map(d => `
      <div class="card" style="border-left:4px solid #059669">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <span class="pill">Celengan Amal</span>
            <strong style="margin-left:6px">${esc(d.donorName || 'Hamba Allah')}</strong> · <b>${HauraFinance.money(d.amount)}</b>
          </div>
          <div class="actions">
            ${d.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(d.proofPath)}">🖼️ Bukti</button>` : ''}
            <button type="button" class="button small green" data-action="review-donation" data-id="${esc(d.id)}" data-dec="confirmed">✓ Konfirmasi Donasi</button>
            <button type="button" class="button small danger" data-action="review-donation" data-id="${esc(d.id)}" data-dec="rejected">✕ Tolak</button>
          </div>
        </div>
      </div>
    `).join('')}

    <h3 style="font-size:15.5px;color:#082740;margin-top:20px">Daftar Pengeluaran (${state.expenses.length})</h3>
    ${state.expenses.map(ex => `
      <div class="card">
        <div class="row spread">
          <div>
            <span class="pill">${esc(ex.category || 'Operasional')}</span>
            <strong style="margin-left:6px">${esc(ex.description || '')}</strong>
            <div class="muted" style="font-size:12px">${fmtDate(ex.createdAt)}</div>
          </div>
          <div class="row">
            <strong style="color:#b91c1c">${HauraFinance.money(ex.amount)}</strong>
            <button type="button" class="text-button" style="color:#b91c1c" data-action="remove-expense" data-id="${esc(ex.id)}">Hapus</button>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

/* ================= TAB 10: ADMIN AKADEMIK, SERTIFIKAT & SISTEM ================= */
function renderTabAdminAkademik() {
  const uniqueEbooks = groupUniqueEbooks(state.ebooks);
  const totalDupCount = uniqueEbooks.reduce((s, g) => s + g.duplicates.length, 0);
  const batches = getUniqueBatches();

  const filteredUsers = state.users.filter(u => {
    const matchBatch = state.adminMemberBatchFilter === 'ALL' || String(u.batch || '').trim() === state.adminMemberBatchFilter;
    const q = state.adminMemberSearch.trim().toLowerCase();
    const matchQ = !q ||
      String(u.fullName || u.name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.institution || '').toLowerCase().includes(q) ||
      String(u.phone || '').toLowerCase().includes(q);
    return matchBatch && matchQ;
  });

  return `
    <div class="panel-heading">
      <h2>⚙️ Manajemen Akademik, Sertifikat, Modul & Sistem</h2>
      <div class="actions">
        <button type="button" class="button small navy" data-action="open-hero-settings">🎬 Video & Beranda</button>
        <button type="button" class="button small light" data-action="open-social-links-modal">🔗 Link Sosmed</button>
        <button type="button" class="button small light" data-action="export-backup">⬇️ Backup</button>
        <button type="button" class="button small light" data-action="open-restore-modal">⬆️ Restore</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:14px">
      <div class="card" style="margin:0">
        <div class="row spread">
          <strong>🎓 Program Pelatihan (${state.programs.length})</strong>
          <button type="button" class="button small green" data-action="open-program-modal">+ Program Baru</button>
        </div>
        <div style="margin-top:8px;max-height:240px;overflow-y:auto">
          ${state.programs.map(p => `
            <div class="row spread" style="padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px">
              <div>
                <b>${esc(p.title)}</b><br>
                <span class="muted">${HauraFinance.money(HauraFinance.programFee(p))} · ${esc(p.jp || 16)} JP · ${(p.competencies || []).length} Kompetensi</span>
              </div>
              <div class="actions">
                <button type="button" class="text-button" data-action="edit-program" data-id="${esc(p.id)}">Edit</button>
                <button type="button" class="text-button" style="color:#b91c1c" data-action="delete-program" data-id="${esc(p.id)}">Hapus</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card" style="margin:0">
        <div class="row spread">
          <strong>🏅 Sertifikat, Redaksi, TTD & Mitra (${state.certificates.filter(c => !c.recalled).length})</strong>
          <div class="actions">
            <button type="button" class="button small light" data-action="open-cert-config">⚙️ Redaksi/TTD/Mitra</button>
            <button type="button" class="button small navy" data-action="open-issue-cert">+ Terbitkan</button>
          </div>
        </div>
        <div style="margin-top:8px;max-height:240px;overflow-y:auto">
          ${state.certificates.filter(c => !c.recalled).map(c => `
            <div class="row spread" style="padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px">
              <div>
                <b>${esc(c.participantName)}</b><br>
                <span class="muted">${esc(c.certificateNumber)} · ${esc(c.programTitle)}</span>
              </div>
              <button type="button" class="text-button" style="color:#b91c1c" data-action="recall-cert" data-id="${esc(c.id)}">Tarik</button>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:14px">
      <div class="card" style="margin:0">
        <div class="row spread" style="flex-wrap:wrap">
          <strong>🔊 Modul Digital HTML (${uniqueEbooks.length} Judul)</strong>
          <div class="actions">
            ${totalDupCount > 0 ? `<button type="button" class="button small danger" data-action="dedupe-ebooks">🧹 Hapus ${totalDupCount} Duplikat</button>` : ''}
            <button type="button" class="button small green" data-action="open-ebook-create">+ Upload / Buat Modul</button>
          </div>
        </div>
        <div style="margin-top:8px;max-height:280px;overflow-y:auto">
          ${uniqueEbooks.map(({ master: eb, duplicates }) => {
            const targetLabel = eb.isPublic ? 'Publik (Semua)' : (eb.targetBatch ? `Angkatan: ${eb.targetBatch}` : 'Khusus Terpilih');
            return `
              <div class="row spread" style="padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px;flex-wrap:wrap">
                <div style="flex:1;min-width:170px">
                  <b>📖 ${esc(eb.title)}</b>
                  <div class="muted" style="font-size:11px">Target: <b>${esc(targetLabel)}</b>${duplicates.length ? ` · (${duplicates.length} salinan lama tergabung)` : ''}</div>
                </div>
                <div class="actions">
                  <button type="button" class="button small light" data-action="edit-ebook-batch" data-id="${esc(eb.id)}">🎯 Atur Angkatan</button>
                  <button type="button" class="text-button" style="color:#b91c1c" data-action="delete-ebook-group" data-title="${esc(eb.title)}">Hapus</button>
                </div>
              </div>
            `;
          }).join('') || `<p class="empty">Belum ada modul digital.</p>`}
        </div>
      </div>

      <div class="card" style="margin:0">
        <div class="row spread">
          <strong>📝 Bank Evaluasi & Kuis (${state.evaluations.length})</strong>
          <button type="button" class="button small green" data-action="open-eval-create">+ Buat Soal & HTML</button>
        </div>
        <div style="margin-top:8px;max-height:280px;overflow-y:auto">
          ${state.evaluations.map(ev => `
            <div class="row spread" style="padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px">
              <div><b>${esc(ev.title)}</b> (${(ev.questions || []).length} soal) · KKM ${ev.passingScore || 75}</div>
              <button type="button" class="text-button" style="color:#b91c1c" data-action="delete-eval" data-id="${esc(ev.id)}">Hapus</button>
            </div>
          `).join('') || `<p class="empty">Belum ada evaluasi.</p>`}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="row spread" style="margin-bottom:10px;flex-wrap:wrap">
        <strong>👥 Manajemen Anggota & Kontak Peserta (${filteredUsers.length} / ${state.users.length})</strong>
        <div class="actions">
          <button type="button" class="button small light" data-action="open-news-modal">+ Berita</button>
          <button type="button" class="button small light" data-action="open-alkes-modal">+ Katalog Alkes</button>
          <button type="button" class="button small navy" data-action="open-bulk-enroll">📋 Daftar Kolektif Angkatan</button>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:10px">
        <select id="admin-member-batch-filter">
          <option value="ALL" ${state.adminMemberBatchFilter === 'ALL' ? 'selected' : ''}>Filter: Semua Angkatan (${state.users.length})</option>
          ${batches.map(b => {
            const cnt = state.users.filter(u => String(u.batch || '').trim() === b).length;
            return `<option value="${esc(b)}" ${state.adminMemberBatchFilter === b ? 'selected' : ''}>Angkatan: ${esc(b)} (${cnt} orang)</option>`;
          }).join('')}
        </select>
        <input type="search" id="admin-member-search" value="${esc(state.adminMemberSearch)}" placeholder="Cari nama peserta, institusi, atau nomor HP…">
      </div>

      <div style="max-height:460px;overflow-y:auto">
        ${filteredUsers.map(u => {
          return `
            <div class="card" style="padding:10px 12px;margin-bottom:8px;background:#f8fafc">
              <div class="row spread" style="flex-wrap:wrap;align-items:flex-start">
                <div class="row" style="flex:1;min-width:210px">
                  ${u.photoPath
                    ? `<img class="account-avatar-mini" data-file-path="${esc(u.photoPath)}" src="./assets/logo.png" alt="">`
                    : `<span class="account-avatar-mini" style="background:#082740;color:#fff">${esc(initials(u.fullName || u.name))}</span>`}
                  <div style="min-width:0">
                    <strong style="font-size:13px;color:#082740">${esc(u.fullName || u.name || '-')}</strong>
                    <div class="muted" style="font-size:11px">${esc(u.institution || '-')} · <span class="pill" style="padding:1px 7px;font-size:10.5px">Angkatan: ${esc(u.batch || 'Umum')}</span></div>
                    <div style="font-size:11.5px;margin-top:3px">
                      📧 ${esc(u.email || '-')}
                      ${u.phone ? ` · 📱 <b>${esc(u.phone)}</b> <button type="button" class="text-button" data-action="open-inapp-wa-peer" data-phone="${esc(u.phone)}" data-name="${esc(u.fullName || u.name || '')}" style="color:#087b4b;font-weight:700">[Chat WA]</button>` : ''}
                    </div>
                  </div>
                </div>
                <div class="actions">
                  <span class="status ${u.status === 'approved' ? 'approved' : 'pending'}">${esc(u.status || 'pending')}</span>
                  ${u.status !== 'approved' ? `<button type="button" class="button small green" data-action="approve-user" data-uid="${esc(u.id)}">Setujui</button>` : ''}
                  <button type="button" class="button small light" data-action="toggle-user-sbar" data-uid="${esc(u.id)}" data-val="${u.chatAccess ? '0' : '1'}">${u.chatAccess ? '🔓 SBAR' : '🔒 SBAR'}</button>
                  <button type="button" class="button small light" data-action="reset-user-pass" data-uid="${esc(u.id)}">Reset Sandi</button>
                </div>
              </div>
            </div>
          `;
        }).join('') || `<p class="empty">Tidak ada anggota yang cocok dengan filter.</p>`}
      </div>
    </div>
  `;
}

/* ================= MASTER RENDER LOOP ================= */
function renderApp() {
  state.profile = getUserProfile();
  state.isAdmin = computeIsAdmin(state.authUser, state.profile);

  renderAuthNav();

  const landing = $('#landing-view');
  const lockView = $('#subscription-lock-view');
  const portal = $('#portal-view');

  if (!state.authUser) {
    if (landing) landing.hidden = false;
    if (lockView) lockView.hidden = true;
    if (portal) portal.hidden = true;
    renderLanding();
    renderYtmPlayer();
    return;
  }

  const gate = HauraFinance.checkSubscriptionGate(state.profile, state.settings, B.serverNow(), state.isAdmin);
  if (gate.blocked) {
    if (landing) landing.hidden = true;
    if (portal) portal.hidden = true;
    if (lockView) {
      lockView.hidden = false;
      lockView.innerHTML = `
        <div class="panel" style="max-width:560px;margin:28px auto">
          <span class="eyebrow">AKTIVASI KEANGGOTAAN</span>
          <h2 style="margin:10px 0 6px;color:#082740">${esc(gate.packageName)}</h2>
          <p class="muted">Masa aktif akses portal tahunan Anda belum aktif atau telah berakhir. Silakan lakukan aktivasi untuk mengakses seluruh pelatihan, modul suara, dan sertifikat.</p>
          <div class="card" style="background:#f8fafc">
            <div>Biaya Paket: <strong style="color:#087b4b;font-size:18px">${HauraFinance.money(gate.price)}</strong> / ${gate.durationDays} hari</div>
            <div class="muted" style="font-size:12.5px;margin-top:4px">${esc(state.settings?.bankAccount || 'Transfer ke Rekening Haura Institute')}</div>
          </div>
          <form id="form-subscribe-gate">
            <div class="field">
              <label>Unggah Bukti Pembayaran</label>
              <input type="file" name="proof" accept="image/*" required>
            </div>
            <button type="submit" class="button green" style="width:100%">Kirim Bukti Aktivasi</button>
          </form>
        </div>
      `;
    }
    return;
  }

  if (landing) landing.hidden = true;
  if (lockView) lockView.hidden = true;
  if (portal) portal.hidden = false;

  renderPortalHeader();
  renderTabs();

  const content = $('#portal-content');
  if (!content) return;
  switch (state.activeTab) {
    case 'pelatihan': content.innerHTML = renderTabPelatihan(); break;
    case 'hailink': content.innerHTML = renderTabHaiLink(); break;
    case 'modul': content.innerHTML = renderTabModul(); break;
    case 'evaluasi': content.innerHTML = renderTabEvaluasi(); break;
    case 'sbar': content.innerHTML = renderTabSbar(); break;
    case 'alkes': content.innerHTML = renderTabAlkes(); break;
    case 'sertifikat': content.innerHTML = renderTabSertifikat(); break;
    case 'amal': content.innerHTML = renderTabAmal(); break;
    case 'admin-keuangan': content.innerHTML = renderTabAdminKeuangan(); break;
    case 'admin-akademik': content.innerHTML = renderTabAdminAkademik(); break;
    default: content.innerHTML = renderTabPelatihan();
  }
  hydrateAsyncMedia(content);
  renderFloatingDmWidget();
  renderYtmPlayer();
}

/* ================= E-BOOK READER & TEXT-TO-VOICE ENGINE ================= */
function populateVoices() {
  const sel = $('#tts-voice');
  if (!sel || !('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices();
  const idVoices = voices.filter(v => /id/i.test(v.lang));
  const list = idVoices.length ? idVoices : voices;
  sel.innerHTML = `<option value="">Suara Indonesia Otomatis</option>` +
    list.map(v => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
}
if ('speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = populateVoices;
  populateVoices();
}

function stopTts() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  state.tts.playing = false;
  state.tts.paused = false;
  state.tts.index = 0;
  const playBtn = $('#tts-play-btn');
  const pauseBtn = $('#tts-pause-btn');
  const stopBtn = $('#tts-stop-btn');
  const bar = $('#tts-status-bar');
  if (playBtn) playBtn.textContent = '🔊 Baca Suara';
  if (pauseBtn) pauseBtn.hidden = true;
  if (stopBtn) stopBtn.hidden = true;
  if (bar) bar.style.display = 'none';
}

function speakNextParagraph() {
  if (!state.tts.playing || state.tts.paused) return;
  if (state.tts.index >= state.tts.paragraphs.length) {
    stopTts();
    showToast('Pembacaan modul selesai.');
    return;
  }
  const text = state.tts.paragraphs[state.tts.index];
  const bar = $('#tts-status-bar');
  if (bar) {
    bar.style.display = 'block';
    bar.textContent = `🔊 Membaca bagian ${state.tts.index + 1} dari ${state.tts.paragraphs.length}: "${text.slice(0, 95)}${text.length > 95 ? '…' : ''}"`;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'id-ID';
  utter.rate = Number($('#tts-rate')?.value || 1);
  const chosenVoice = $('#tts-voice')?.value;
  if (chosenVoice) {
    const v = speechSynthesis.getVoices().find(x => x.name === chosenVoice);
    if (v) utter.voice = v;
  }
  utter.onend = () => {
    if (state.tts.playing && !state.tts.paused) {
      state.tts.index++;
      speakNextParagraph();
    }
  };
  utter.onerror = () => {
    state.tts.index++;
    if (state.tts.playing) speakNextParagraph();
  };
  speechSynthesis.speak(utter);
}

async function openEbookReader(ebookId) {
  const eb = state.ebooks.find(x => x.id === ebookId);
  if (!eb) return;
  state.activeEbook = eb;
  stopTts();

  let htmlContent = eb.htmlContent || '';
  if (!htmlContent && eb.htmlPath) {
    htmlContent = await withBusy('Memuat modul digital…', () => B.readHtmlFile(eb.htmlPath));
  }
  if (!htmlContent) {
    htmlContent = `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>body{font-family:sans-serif;max-width:780px;margin:28px auto;padding:0 18px;line-height:1.7;color:#1e293b}h1{color:#082740}</style></head><body><h1>${esc(eb.title)}</h1><p>${esc(eb.description || 'Konten modul.')}</p></body></html>`;
  }

  const reader = $('#ebook-reader');
  const frame = $('#ebook-reader-frame');
  const title = $('#ebook-reader-title');
  const physBtn = $('#ebook-order-physical-btn');
  if (title) title.textContent = eb.title;
  if (physBtn) physBtn.hidden = !(Number(eb.physicalPrice || 0) > 0);
  if (frame) frame.srcdoc = htmlContent;
  if (reader) reader.style.display = 'flex';
}

/* ================= EVENT DELEGATION & FORM SUBMISSIONS ================= */
document.addEventListener('click', async e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) {
    if (!e.target.closest('#account-dropdown')) {
      const menu = $('#account-menu');
      if (menu) menu.hidden = true;
    }
    return;
  }

  const action = btn.dataset.action;
  try {
    if (action === 'login') {
      await B.login();
    } else if (action === 'register') {
      await B.register();
    } else if (action === 'logout') {
      await withBusy('Keluar akun…', () => B.logout());
      showToast('Anda telah keluar.');
    } else if (action === 'change-password') {
      await B.changePassword();
    } else if (action === 'install-help') {
      await installHelp();
    } else if (action === 'close-modal') {
      closeModal();
    } else if (action === 'toggle-account-menu') {
      const menu = $('#account-menu');
      if (menu) {
        menu.hidden = !menu.hidden;
        btn.setAttribute('aria-expanded', String(!menu.hidden));
      }
    } else if (action === 'switch-tab') {
      state.activeTab = btn.dataset.tab;
      renderApp();
    } else if (action === 'open-inapp-social') {
      state.socialPlatform = btn.dataset.platform || 'facebook';
      state.socialCustomUrl = '';
      state.socialPanelOpen = true;
      state.activeTab = 'hailink';
      renderApp();
      document.getElementById('inapp-social-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (action === 'open-inapp-wa-peer') {
      state.socialPlatform = 'whatsapp';
      state.socialPanelOpen = true;
      state.waQuickPhone = btn.dataset.phone || '';
      state.waQuickName = btn.dataset.name || '';
      state.waQuickText = btn.dataset.name ? `Halo ${btn.dataset.name}, salam sejawat dari Portal Haura Institute.` : '';
      state.activeTab = 'hailink';
      renderApp();
      document.getElementById('inapp-social-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (action === 'reload-inapp-social') {
      const frame = $('#inapp-social-frame');
      if (frame) frame.src = resolveSocialEmbedUrl(state.socialPlatform, state.socialCustomUrl);
    } else if (action === 'close-inapp-social') {
      state.socialPanelOpen = false;
      renderApp();
    } else if (action === 'open-social-links-modal') {
      const fb = state.settings?.facebookUrl || 'https://www.facebook.com';
      const ig = state.settings?.instagramUrl || 'https://www.instagram.com';
      const tt = state.settings?.tiktokUrl || 'https://www.tiktok.com';
      openModal('🔗 Pengaturan Tautan Sosial Media Resmi', `
        <form id="form-save-social-links">
          <div class="field"><label>Tautan Halaman / Grup Facebook</label><input type="url" name="facebookUrl" value="${esc(fb)}"></div>
          <div class="field"><label>Tautan Profil / Feed Instagram</label><input type="url" name="instagramUrl" value="${esc(ig)}"></div>
          <div class="field"><label>Tautan Akun / Video TikTok</label><input type="url" name="tiktokUrl" value="${esc(tt)}"></div>
          <button type="submit" class="button navy" style="width:100%">Simpan Tautan Sosmed</button>
        </form>
      `);
    } else if (action === 'banner-prev') {
      const len = (state.settings?.banners || []).length || 1;
      state.bannerIndex = (state.bannerIndex - 1 + len) % len;
      renderLanding();
    } else if (action === 'banner-next') {
      const len = (state.settings?.banners || []).length || 1;
      state.bannerIndex = (state.bannerIndex + 1) % len;
      renderLanding();
    } else if (action === 'banner-goto') {
      state.bannerIndex = Number(btn.dataset.idx || 0);
      renderLanding();
    } else if (action === 'privacy') {
      openModal('Ketentuan Layanan & Privasi', `
        <p style="font-size:14px;line-height:1.6">
          Portal <b>Haura Institute</b> dikelola oleh Lembaga Bimbingan Penunjang Pendidikan Kesehatan (Izin No. 1804220016539).
          Seluruh data peserta, rekam evaluasi, kuitansi pembayaran, sertifikat digital berverifikasi QR, dan konsultasi klinis SBAR dijaga kerahasiaannya sesuai etika profesi keperawatan.
        </p>
      `);
    } else if (action === 'verify-cert-modal') {
      openModal('Verifikasi Keaslian Sertifikat', `
        <form id="form-verify-cert">
          <div class="field">
            <label>Masukkan Nomor Sertifikat</label>
            <input type="text" name="certNo" placeholder="Contoh: HI/2026/001" required>
          </div>
          <button type="submit" class="button green">Cek Sertifikat</button>
        </form>
        <div id="verify-cert-result" style="margin-top:12px"></div>
      `);
    } else if (action === 'verify-receipt-modal') {
      openModal('Verifikasi Keaslian Kuitansi', `
        <form id="form-verify-receipt">
          <div class="field">
            <label>Masukkan Nomor Kuitansi</label>
            <input type="text" name="receiptNo" placeholder="Contoh: KW-2026-0001" required>
          </div>
          <button type="submit" class="button green">Cek Kuitansi</button>
        </form>
        <div id="verify-receipt-result" style="margin-top:12px"></div>
      `);
    } else if (action === 'open-charity') {
      openModal('🤲 Salurkan Donasi Celengan Amal', `
        <p style="font-size:13.5px;color:#334155;margin-top:0">
          Donasi disalurkan untuk kegiatan bakti sosial kesehatan, santunan masyarakat prasejahtera, dan layanan kesehatan komunitas.
        </p>
        <div class="card" style="background:#f8fafc;font-size:13px">
          Rekening Celengan Amal: <b>${esc(state.settings?.charityConfig?.bankAccount || state.settings?.bankAccount || 'Rekening Resmi Haura Institute')}</b>
        </div>
        <form id="form-donate">
          <div class="field"><label>Nama Donatur (boleh Hamba Allah)</label><input type="text" name="donorName" value="${esc(state.profile?.fullName || 'Hamba Allah')}" required></div>
          <div class="field"><label>Nominal Donasi (Rp)</label><input type="number" name="amount" min="5000" step="1000" value="50000" required></div>
          <div class="field"><label>Doa / Keterangan</label><input type="text" name="note" placeholder="Semoga berkah dan bermanfaat"></div>
          <div class="field"><label>Bukti Transfer</label><input type="file" name="proof" accept="image/*" required></div>
          <button type="submit" class="button green" style="width:100%">Kirim Donasi</button>
        </form>
      `);
    } else if (action === 'edit-profile') {
      const p = state.profile || {};
      openModal('Lengkapi Profil & Biodata Anggota', `
        <form id="form-edit-profile">
          <div class="field"><label>Nama Lengkap & Gelar (untuk Sertifikat)</label><input type="text" name="fullName" value="${esc(p.fullName || p.name || '')}" required></div>
          <div class="grid-2">
            <div class="field"><label>Institusi / Kampus / RS</label><input type="text" name="institution" value="${esc(p.institution || '')}" required></div>
            <div class="field"><label>Angkatan / Batch</label><input type="text" name="batch" value="${esc(p.batch || '')}" placeholder="Contoh: Gelombang 12"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Nomor WhatsApp</label><input type="tel" name="phone" value="${esc(p.phone || '')}" placeholder="08..."></div>
            <div class="field"><label>Profesi / Status</label><input type="text" name="profession" value="${esc(p.profession || 'Perawat / Mahasiswa Keperawatan')}"></div>
          </div>
          <button type="submit" class="button green" style="width:100%">Simpan Perubahan Profil</button>
        </form>
      `);
    } else if (action === 'upload-avatar-trigger' || action === 'upload-cover-trigger') {
      const isCover = action === 'upload-cover-trigger';
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        await withBusy(isCover ? 'Mengunggah sampul profil…' : 'Mengunggah foto profil…', async () => {
          const ext = file.name.split('.').pop() || 'webp';
          const path = `${isCover ? 'covers' : 'profiles'}/${state.authUser.uid}-${Date.now()}.${ext}`;
          await B.uploadFile(path, file);
          await B.setDoc(B.doc('users', state.authUser.uid), isCover ? { coverPath: path } : { photoPath: path }, { merge: true });
        });
        showToast(isCover ? 'Sampul profil diperbarui.' : 'Foto profil diperbarui.');
      };
      inp.click();
    } else if (action === 'open-enroll-modal') {
      const prog = state.programs.find(p => p.id === btn.dataset.progId);
      if (!prog) return;
      const fee = HauraFinance.programFee(prog);
      const minDp = HauraFinance.programMinDp(prog);
      openModal(`Daftar: ${prog.title}`, `
        <div class="card" style="background:#f8fafc">
          <div>Biaya Pelatihan: <b>${fee > 0 ? HauraFinance.money(fee) : 'Gratis'}</b></div>
          ${fee > 0 ? `<div>Minimal DP: <b>${HauraFinance.money(minDp)}</b></div>
          <div class="muted" style="font-size:12.5px;margin-top:4px">${esc(state.settings?.bankAccount || 'Rekening Resmi Haura Institute')}</div>` : ''}
        </div>
        <form id="form-enroll-program">
          <input type="hidden" name="programId" value="${esc(prog.id)}">
          ${fee > 0 ? `
            <div class="field"><label>Nominal Transfer Saat Ini (DP atau Lunas)</label><input type="number" name="amount" min="${minDp}" max="${fee}" value="${fee}" required></div>
            <div class="field"><label>Unggah Bukti Transfer</label><input type="file" name="proof" accept="image/*" required></div>
          ` : `<input type="hidden" name="amount" value="0">`}
          <button type="submit" class="button green" style="width:100%">Konfirmasi Pendaftaran</button>
        </form>
      `);
    } else if (action === 'open-installment-modal') {
      const enr = state.enrollments.find(x => x.id === btn.dataset.enrId);
      if (!enr) return;
      const sisa = HauraFinance.remainingBalance(enr);
      openModal(`Pelunasan: ${enr.programTitle}`, `
        <div class="card" style="background:#f8fafc">
          <div>Sisa Tagihan Anda: <strong style="color:#b45309;font-size:17px">${HauraFinance.money(sisa)}</strong></div>
          <div class="muted" style="font-size:12.5px;margin-top:4px">${esc(state.settings?.bankAccount || 'Rekening Resmi Haura Institute')}</div>
        </div>
        <form id="form-installment-pay">
          <input type="hidden" name="enrollmentId" value="${esc(enr.id)}">
          <div class="field"><label>Nominal Pembayaran (Rp)</label><input type="number" name="amount" min="10000" max="${sisa}" value="${sisa}" required></div>
          <div class="field"><label>Bukti Transfer</label><input type="file" name="proof" accept="image/*" required></div>
          <button type="submit" class="button green" style="width:100%">Kirim Bukti Pelunasan</button>
        </form>
      `);
    } else if (action === 'print-receipt') {
      const enr = state.enrollments.find(x => x.id === btn.dataset.enrId);
      const pay = (enr?.payments || []).find(x => x.id === btn.dataset.payId);
      if (!enr || !pay) return;
      const br = HauraFinance.billingBreakdown(enr);
      const html = HauraFinance.buildReceiptHtml({
        ...pay,
        participantName: enr.participantName || state.profile?.fullName,
        institution: enr.institution || state.profile?.institution,
        programTitle: enr.programTitle,
        billedTotal: br.billedTotal,
        paidAmount: br.paidAmount,
        remainingBalance: br.remainingBalance,
        isPaidFull: br.isPaidFull
      }, state.settings);
      openHtmlWindow(html);
    } else if (action === 'open-story-modal') {
      stopStoryCamera();
      state.storyCapturedBlob = null;
      state.storyEffect = 'none';
      openModal('📸 Buat Story Kamera & Efek (24 Jam)', `
        <form id="form-new-story">
          <div style="background:#082740;border-radius:14px;overflow:hidden;position:relative;margin-bottom:10px">
            <video id="story-cam-video" autoplay playsinline muted hidden style="width:100%;max-height:290px;object-fit:cover;display:block;transform:scaleX(-1)"></video>
            <canvas id="story-cam-canvas" hidden style="width:100%;max-height:290px;object-fit:contain;display:block;background:#020617"></canvas>
            <div id="story-cam-placeholder" style="padding:28px 16px;text-align:center;color:#fff">
              <div style="font-size:32px;margin-bottom:6px">📷</div>
              <div style="font-size:13px;font-weight:700">Ambil Foto Langsung dari Kamera atau Pilih Galeri</div>
              <div style="font-size:11.5px;opacity:.8;margin-top:2px">Dilengkapi efek warna klinis & artistik</div>
            </div>
          </div>

          <div class="actions" style="margin-bottom:10px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="button small navy" data-action="start-story-camera">🎥 Buka Kamera</button>
            <button type="button" class="button small gold" id="btn-snap-story" data-action="snap-story-photo" hidden>📸 Jepret Foto</button>
            <button type="button" class="button small light" id="btn-retake-story" data-action="start-story-camera" hidden>🔄 Ulangi</button>
            <label class="button small light" style="margin:0;cursor:pointer">
              🖼️ Dari Galeri <input type="file" name="image" id="story-gallery-input" accept="image/*" hidden>
            </label>
          </div>

          <div class="field">
            <label>Pilih Efek Kamera / Foto</label>
            <div class="actions" style="flex-wrap:wrap;gap:5px">
              ${Object.entries(STORY_EFFECTS).map(([k, ef]) => `
                <button type="button" class="button small ${k === 'none' ? 'green' : 'light'}" data-action="set-story-effect" data-effect="${k}" style="font-size:11px;padding:4px 9px;min-height:28px">${ef.label}</button>
              `).join('')}
            </div>
          </div>

          <div class="field"><label>Teks / Caption Story</label><input type="text" name="text" maxlength="140" placeholder="Sedang praktik hecting & perawatan luka…" required></div>
          <button type="submit" class="button green" style="width:100%">🚀 Bagikan Story Sekarang</button>
        </form>
      `);
    } else if (action === 'start-story-camera') {
      stopStoryCamera();
      state.storyCapturedBlob = null;
      const vid = $('#story-cam-video');
      const cvs = $('#story-cam-canvas');
      const ph = $('#story-cam-placeholder');
      const snapBtn = $('#btn-snap-story');
      const retakeBtn = $('#btn-retake-story');
      if (!navigator.mediaDevices?.getUserMedia) {
        showToast('Perangkat/browser tidak mendukung kamera langsung. Gunakan tombol Dari Galeri.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      state.storyCameraStream = stream;
      if (vid) {
        vid.srcObject = stream;
        vid.style.filter = STORY_EFFECTS[state.storyEffect]?.css || 'none';
        vid.hidden = false;
      }
      if (cvs) cvs.hidden = true;
      if (ph) ph.hidden = true;
      if (snapBtn) snapBtn.hidden = false;
      if (retakeBtn) retakeBtn.hidden = true;
    } else if (action === 'set-story-effect') {
      state.storyEffect = btn.dataset.effect || 'none';
      const cssFilter = STORY_EFFECTS[state.storyEffect]?.css || 'none';
      const vid = $('#story-cam-video');
      const cvs = $('#story-cam-canvas');
      if (vid) vid.style.filter = cssFilter;
      if (cvs) cvs.style.filter = cssFilter;
      $$('[data-action="set-story-effect"]').forEach(b => {
        b.classList.toggle('green', b.dataset.effect === state.storyEffect);
        b.classList.toggle('light', b.dataset.effect !== state.storyEffect);
      });
    } else if (action === 'snap-story-photo') {
      const vid = $('#story-cam-video');
      const cvs = $('#story-cam-canvas');
      if (!vid || !cvs || vid.hidden) return;
      const w = vid.videoWidth || 720;
      const h = vid.videoHeight || 960;
      cvs.width = w;
      cvs.height = h;
      const ctx = cvs.getContext('2d');
      ctx.save();
      ctx.filter = STORY_EFFECTS[state.storyEffect]?.css || 'none';
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(vid, 0, 0, w, h);
      ctx.restore();
      stopStoryCamera();
      vid.hidden = true;
      cvs.hidden = false;
      cvs.style.filter = 'none';
      if ($('#btn-snap-story')) $('#btn-snap-story').hidden = true;
      if ($('#btn-retake-story')) $('#btn-retake-story').hidden = false;
      cvs.toBlob(blob => { state.storyCapturedBlob = blob; }, 'image/webp', 0.88);
    } else if (action === 'view-story') {
      const st = state.communityPosts.find(x => x.id === btn.dataset.postId);
      if (!st) return;
      openModal(`Story — ${st.authorName || 'Anggota'}`, `
        ${st.imagePath ? `<img data-file-path="${esc(st.imagePath)}" alt="" style="width:100%;max-height:420px;object-fit:contain;border-radius:10px;background:#082740;margin-bottom:10px">` : ''}
        <p style="font-size:15px;font-weight:600">${esc(st.text || '')}</p>
        <div class="muted" style="font-size:12px">${esc(st.authorInstitution || '')} · ${fmtDateTime(st.createdAt)}</div>
      `);
    } else if (action === 'like-post') {
      await B.toggleLikePost(btn.dataset.postId);
    } else if (action === 'delete-post') {
      await withBusy('Menghapus postingan…', () => B.deleteCommunityContent({ mode: 'single', postId: btn.dataset.postId }));
      showToast('Postingan dihapus.');
    } else if (action === 'focus-comment') {
      const form = document.querySelector(`[data-comment-form="${btn.dataset.postId}"] input`);
      if (form) form.focus();
    } else if (action === 'launch-dropdown-social') {
      const sel = $('#inapp-social-dropdown');
      state.socialPlatform = sel?.value || state.socialPlatform || 'facebook';
      state.socialCustomUrl = '';
      state.socialPanelOpen = true;
      state.activeTab = 'hailink';
      renderApp();
      document.getElementById('inapp-social-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (action === 'select-dm-peer') {
      state.selectedDmUid = btn.dataset.uid;
      state.dmFloatingOpen = true;
      state.dmFloatingMinimized = false;
      renderFloatingDmWidget();
    } else if (action === 'open-floating-dm') {
      state.dmFloatingOpen = true;
      state.dmFloatingMinimized = false;
      renderFloatingDmWidget();
    } else if (action === 'toggle-minimize-dm') {
      state.dmFloatingMinimized = !state.dmFloatingMinimized;
      renderFloatingDmWidget();
    } else if (action === 'close-floating-dm') {
      state.dmFloatingOpen = false;
      renderFloatingDmWidget();
    } else if (action === 'quick-books') {
      if (!state.authUser) {
        showToast('Silakan masuk akun untuk membaca modul & buku saku.');
        await B.login();
      } else {
        state.activeTab = 'modul';
        renderApp();
        $('#portal-view')?.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (action === 'quick-consult') {
      if (!state.authUser) {
        showToast('Silakan masuk akun untuk layanan Konsultasi SBAR.');
        await B.login();
      } else {
        state.activeTab = 'sbar';
        renderApp();
        $('#portal-view')?.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (action === 'open-ytm-player') {
      state.ytmOpen = true;
      state.ytmMinimized = false;
      renderYtmPlayer();
    } else if (action === 'toggle-minimize-ytm') {
      state.ytmMinimized = !state.ytmMinimized;
      renderYtmPlayer();
    } else if (action === 'close-ytm-player') {
      state.ytmOpen = false;
      renderYtmPlayer();
    } else if (action === 'ytm-preset') {
      state.ytmTitle = btn.dataset.title || 'YouTube Music';
      state.ytmUrl = btn.dataset.q || '';
      state.ytmOpen = true;
      state.ytmMinimized = false;
      renderYtmPlayer();
    } else if (action === 'open-custom-template') {
      const menu = $('#account-menu');
      if (menu) menu.hidden = true;
      const t = state.customTheme || THEME_PRESETS.default;
      openModal('🎨 Custom Template & Tampilan Aplikasi', `
        <form id="form-custom-template">
          <div class="field">
            <label>Preset Tema Cepat</label>
            <div class="actions" style="flex-wrap:wrap;gap:6px">
              ${Object.entries(THEME_PRESETS).map(([key, p]) => `
                <button type="button" class="button small light" data-action="apply-theme-preset" data-preset="${key}" style="border-left:6px solid ${p.primary}">${esc(p.name)}</button>
              `).join('')}
            </div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Warna Utama (Header & Navigasi)</label><input type="color" name="primary" value="${esc(t.primary)}"></div>
            <div class="field"><label>Warna Aksen (Tombol & Sorotan)</label><input type="color" name="accent" value="${esc(t.accent)}"></div>
            <div class="field"><label>Warna Emas / Badge</label><input type="color" name="gold" value="${esc(t.gold)}"></div>
            <div class="field"><label>Warna Latar Belakang</label><input type="color" name="bg" value="${esc(t.bg)}"></div>
          </div>
          <div class="field">
            <label>Kelengkungan Sudut Kartu (Radius: <span id="radius-val-lbl">${t.radius}</span>px)</label>
            <input type="range" name="radius" min="6" max="28" value="${t.radius}" oninput="document.getElementById('radius-val-lbl').textContent=this.value">
          </div>
          <div class="row spread" style="margin-top:12px">
            <button type="button" class="button small light" data-action="reset-custom-theme">Reset Default</button>
            <button type="submit" class="button green">Simpan & Terapkan Template</button>
          </div>
        </form>
      `);
    } else if (action === 'apply-theme-preset') {
      const p = THEME_PRESETS[btn.dataset.preset];
      if (p) {
        saveCustomTheme(p);
        closeModal();
        showToast(`Tema "${p.name}" diterapkan.`);
      }
    } else if (action === 'reset-custom-theme') {
      saveCustomTheme(THEME_PRESETS.default);
      closeModal();
      showToast('Template dikembalikan ke pengaturan awal.');
    } else if (action === 'open-hero-settings') {
      const s = state.settings || {};
      openModal('🎬 Pengaturan Video Beranda & Tampilan Awal', `
        <form id="form-hero-settings">
          <div class="field"><label>Judul Utama Beranda</label><input type="text" name="heroTitle" value="${esc(s.heroTitle || 'Tumbuh bersama. Merawat lebih baik.')}"></div>
          <div class="field"><label>Deskripsi Beranda</label><textarea name="heroDescription" rows="2">${esc(s.heroDescription || '')}</textarea></div>
          <div class="field"><label>Tautan Video YouTube / Google Drive / MP4 URL</label><input type="url" name="heroYoutubeUrl" value="${esc(s.heroYoutubeUrl || s.youtubeUrl || s.videoUrl || '')}" placeholder="https://youtu.be/... atau link MP4"></div>
          <div class="field"><label>Atau Upload File Video MP4 Langsung dari HP/Laptop</label><input type="file" name="heroVideoFile" accept="video/mp4,video/webm,video/*"></div>
          <button type="submit" class="button green" style="width:100%">Simpan & Terapkan ke Beranda</button>
        </form>
      `);
    } else if (action === 'open-ebook') {
      await openEbookReader(btn.dataset.ebookId);
    } else if (action === 'close-ebook') {
      stopTts();
      const reader = $('#ebook-reader');
      if (reader) reader.style.display = 'none';
    } else if (action === 'toggle-fullscreen-ebook') {
      const reader = $('#ebook-reader');
      if (!document.fullscreenElement) reader?.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    } else if (action === 'tts-toggle') {
      if (!('speechSynthesis' in window)) {
        showToast('Browser ini belum mendukung fitur pembaca suara.');
        return;
      }
      if (state.tts.paused) {
        state.tts.paused = false;
        speechSynthesis.resume();
        btn.textContent = '🔊 Sedang Membaca';
        return;
      }
      if (state.tts.playing) return;
      const doc = $('#ebook-reader-frame')?.contentDocument;
      const rawText = doc?.body?.innerText || '';
      const paras = rawText.split(/\n+/).map(s => s.trim()).filter(s => s.length > 2);
      if (!paras.length) {
        showToast('Teks modul kosong.');
        return;
      }
      state.tts.paragraphs = paras;
      state.tts.index = 0;
      state.tts.playing = true;
      state.tts.paused = false;
      btn.textContent = '🔊 Sedang Membaca';
      if ($('#tts-pause-btn')) $('#tts-pause-btn').hidden = false;
      if ($('#tts-stop-btn')) $('#tts-stop-btn').hidden = false;
      speakNextParagraph();
    } else if (action === 'tts-pause') {
      if ('speechSynthesis' in window && state.tts.playing) {
        state.tts.paused = true;
        speechSynthesis.pause();
        if ($('#tts-play-btn')) $('#tts-play-btn').textContent = '▶️ Lanjutkan';
      }
    } else if (action === 'tts-stop') {
      stopTts();
    } else if (action === 'order-physical-book' || action === 'order-physical-from-reader') {
      const eb = action === 'order-physical-from-reader'
        ? state.activeEbook
        : state.ebooks.find(x => x.id === btn.dataset.ebookId);
      if (!eb) return;
      openModal(`Pesan Edisi Cetak: ${eb.title}`, `
        <div class="card" style="background:#f8fafc">
          <div>Harga Cetak Fisik: <strong style="color:#087b4b">${HauraFinance.money(eb.physicalPrice)}</strong> / eksemplar</div>
          <div class="muted" style="font-size:12.5px;margin-top:4px">${esc(state.settings?.bankAccount || 'Rekening Haura Institute')}</div>
        </div>
        <form id="form-order-book">
          <input type="hidden" name="bookTitle" value="${esc(eb.title)}">
          <input type="hidden" name="unitPrice" value="${Number(eb.physicalPrice || 0)}">
          <div class="field"><label>Jumlah Eksemplar</label><input type="number" name="qty" min="1" value="1" required></div>
          <div class="field"><label>Alamat Pengiriman Lengkap</label><textarea name="shippingNote" rows="2" required></textarea></div>
          <div class="field"><label>Bukti Transfer</label><input type="file" name="proof" accept="image/*" required></div>
          <button type="submit" class="button green" style="width:100%">Kirim Pesanan Cetak</button>
        </form>
      `);
    } else if (action === 'take-evaluation') {
      const ev = state.evaluations.find(x => x.id === btn.dataset.evalId);
      if (!ev) return;
      await withBusy('Menyiapkan lembar evaluasi…', () => B.startEvaluation(ev.id));
      const qs = Array.isArray(ev.questions) ? ev.questions : [];
      openModal(ev.title, `
        <form id="form-submit-eval">
          <input type="hidden" name="evaluationId" value="${esc(ev.id)}">
          ${qs.map((q, idx) => `
            <div class="card">
              <div style="font-weight:700;margin-bottom:8px">${idx + 1}. ${esc(q.question)}</div>
              ${(q.options || []).map((opt, oi) => `
                <label style="display:flex;align-items:center;gap:8px;padding:5px 0;font-weight:400;cursor:pointer">
                  <input type="radio" name="q_${idx}" value="${oi}" required>
                  <span>${esc(opt)}</span>
                </label>
              `).join('')}
            </div>
          `).join('')}
          <button type="submit" class="button green" style="width:100%">Kumpulkan Jawaban</button>
        </form>
      `);
    } else if (action === 'cart-inc') {
      const id = btn.dataset.itemId;
      state.cart[id] = Number(state.cart[id] || 0) + 1;
      renderApp();
    } else if (action === 'cart-dec') {
      const id = btn.dataset.itemId;
      state.cart[id] = Math.max(0, Number(state.cart[id] || 0) - 1);
      renderApp();
    } else if (action === 'view-proof') {
      openModal('Bukti Pembayaran', `<img data-file-path="${esc(btn.dataset.path)}" alt="Bukti" style="width:100%;border-radius:10px">`);
    } else if (action === 'confirm-enr-pay') {
      const full = btn.dataset.full === '1';
      await withBusy('Memverifikasi pembayaran…', () =>
        B.confirmPayment(btn.dataset.enrId, btn.dataset.payId, 'confirmed', full ? 'Lunas' : 'Diterima', full)
      );
      showToast('Pembayaran terverifikasi & kuitansi diterbitkan.');
    } else if (action === 'reject-enr-pay') {
      await withBusy('Menolak bukti pembayaran…', () =>
        B.confirmPayment(btn.dataset.enrId, btn.dataset.payId, 'rejected', 'Bukti tidak valid', false)
      );
      showToast('Bukti pembayaran ditolak.');
    } else if (action === 'review-sbar-pay') {
      await withBusy('Memproses aktivasi SBAR…', () => B.reviewChatPayment(btn.dataset.id, btn.dataset.dec));
      showToast('Status SBAR diperbarui.');
    } else if (action === 'review-alkes') {
      await withBusy('Memproses PO Alkes…', () => B.reviewAlkesOrder(btn.dataset.id, btn.dataset.dec));
      showToast('Status PO Alkes diperbarui.');
    } else if (action === 'review-access') {
      await withBusy('Memproses akses portal…', () => B.reviewAccessPayment(btn.dataset.id, btn.dataset.dec));
      showToast('Status akses portal diperbarui.');
    } else if (action === 'review-donation') {
      await withBusy('Memverifikasi donasi…', () => B.reviewDonation({ donationId: btn.dataset.id, decision: btn.dataset.dec }));
      showToast('Mutasi Celengan Amal diperbarui.');
    } else if (action === 'open-cash-modal') {
      openModal('Input Pembayaran Tunai Peserta', `
        <form id="form-cash-pay">
          <div class="field">
            <label>Pilih Pendaftaran Peserta</label>
            <select name="enrollmentId" required>
              ${state.enrollments.map(e => `<option value="${esc(e.id)}">${esc(e.participantName)} — ${esc(e.programTitle)} (Sisa: ${HauraFinance.money(HauraFinance.remainingBalance(e))})</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Nominal Tunai Diterima (Rp)</label><input type="number" name="amount" min="1000" required></div>
          <div class="field"><label>Keterangan</label><input type="text" name="label" value="Pembayaran Tunai" required></div>
          <label style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><input type="checkbox" name="markAsPaidFull"> Tandai Lunas Sekaligus</label>
          <button type="submit" class="button green" style="width:100%">Simpan & Terbitkan Kuitansi</button>
        </form>
      `);
    } else if (action === 'open-expense-modal') {
      openModal('Catat Pengeluaran Operasional / BMHP', `
        <form id="form-add-expense">
          <div class="field">
            <label>Kategori</label>
            <select name="category">
              <option value="BMHP">BMHP (Bahan Medis Habis Pakai)</option>
              <option value="Instrumen/Alkes">Instrumen / Alkes</option>
              <option value="Operasional">Operasional & Konsumsi</option>
            </select>
          </div>
          <div class="field">
            <label>Terkait Program</label>
            <select name="programId">
              <option value="ALL">Umum / Lembaga</option>
              ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Keterangan Pengeluaran</label><input type="text" name="description" required></div>
          <div class="field"><label>Nominal (Rp)</label><input type="number" name="amount" min="1000" required></div>
          <button type="submit" class="button danger" style="width:100%">Simpan Pengeluaran</button>
        </form>
      `);
    } else if (action === 'remove-expense') {
      await withBusy('Menghapus pengeluaran…', () => B.removeExpense(btn.dataset.id));
      showToast('Pengeluaran dihapus.');
    } else if (action === 'open-program-modal' || action === 'edit-program') {
      const p = action === 'edit-program' ? state.programs.find(x => x.id === btn.dataset.id) : {};
      const compLines = Array.isArray(p?.competencies)
        ? p.competencies.map(c => `${c.code || ''} | ${c.title || ''} | ${c.jp || 4}`).join('\n')
        : '';
      openModal(p?.id ? 'Edit Program Pelatihan & Kompetensi' : 'Tambah Program Pelatihan', `
        <form id="form-save-program">
          <input type="hidden" name="id" value="${esc(p?.id || '')}">
          <div class="field"><label>Nama Pelatihan / Workshop</label><input type="text" name="title" value="${esc(p?.title || '')}" required></div>
          <div class="grid-2">
            <div class="field"><label>Kategori</label><input type="text" name="category" value="${esc(p?.category || 'Workshop Klinis')}"></div>
            <div class="field"><label>Total Jam Pelajaran (JP)</label><input type="number" name="jp" value="${esc(p?.jp || 16)}"></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Biaya Standar (Rp)</label><input type="number" name="totalFee" value="${esc(p?.totalFee ?? p?.price ?? 350000)}" required></div>
            <div class="field"><label>Minimal DP (Rp)</label><input type="number" name="minDownPayment" value="${esc(p?.minDownPayment ?? 150000)}" required></div>
          </div>
          <div class="field"><label>Jadwal & Lokasi</label><input type="text" name="schedule" value="${esc(p?.schedule || '')}" placeholder="Contoh: 20–21 Desember 2026 · Kampus UNIQHBA Bagu"></div>
          <div class="field"><label>Deskripsi Singkat</label><textarea name="description" rows="2">${esc(p?.description || '')}</textarea></div>
          <div class="field">
            <label>Daftar Tindakan & Kompetensi Pelatihan (1 baris per tindakan: Kode | Nama Tindakan / Kompetensi | JP)</label>
            <textarea name="competenciesRaw" rows="4" placeholder="KMP.01 | Teknik Debridement & Modern Wound Dressing | 6&#10;KMP.02 | Penjahitan Luka (Hecting) & Anestesi Lokal | 6&#10;KMP.03 | Pemasangan Infus & Pengambilan Darah Arteri/Vena | 4">${esc(compLines)}</textarea>
          </div>
          <button type="submit" class="button green" style="width:100%">Simpan Program & Kompetensi</button>
        </form>
      `);
    } else if (action === 'delete-program') {
      await withBusy('Menghapus program…', () => B.deleteDoc(B.doc('programs', btn.dataset.id)));
      showToast('Program dihapus.');
    } else if (action === 'open-cert-config') {
      const cfg = state.settings?.certConfig || {};
      openModal('⚙️ Pengaturan Sertifikat, Redaksi, TTD & Mitra Kerja Sama', `
        <form id="form-cert-config">
          <div class="grid-2">
            <div class="field">
              <label>Gaya Bingkai</label>
              <select name="frameStyle">
                <option value="classic-gold" ${cfg.frameStyle === 'classic-gold' ? 'selected' : ''}>Classic Gold Double</option>
                <option value="emerald-med" ${cfg.frameStyle === 'emerald-med' ? 'selected' : ''}>Emerald Medical</option>
                <option value="royal-ornate" ${cfg.frameStyle === 'royal-ornate' ? 'selected' : ''}>Royal Ornate</option>
                <option value="modern-clean" ${cfg.frameStyle === 'modern-clean' ? 'selected' : ''}>Modern Clean</option>
              </select>
            </div>
            <div class="field">
              <label>Orientasi</label>
              <select name="orientation">
                <option value="landscape" ${cfg.orientation !== 'portrait' ? 'selected' : ''}>Landscape (Mendatar)</option>
                <option value="portrait" ${cfg.orientation === 'portrait' ? 'selected' : ''}>Portrait (Tegak)</option>
              </select>
            </div>
          </div>

          <strong style="display:block;color:#082740;margin:8px 0 4px">1. Redaksi Kata-Kata Halaman Depan</strong>
          <div class="grid-2">
            <div class="field"><label>Judul Utama Sertifikat</label><input type="text" name="frontTitle" value="${esc(cfg.frontTitle || 'SERTIFIKAT')}"></div>
            <div class="field"><label>Kalimat Pembuka Nama</label><input type="text" name="frontIntro" value="${esc(cfg.frontIntro || 'Diberikan kepada:')}"></div>
          </div>
          <div class="field">
            <label>Narasi Utama Halaman Depan (Gunakan {program}, {tanggal}, {jp} atau ketik redaksi sendiri)</label>
            <textarea name="frontBodyTemplate" rows="3">${esc(cfg.frontBodyTemplate || 'Telah menyelesaikan dan dinyatakan KOMPETEN pada kegiatan {program} yang diselenggarakan oleh Haura Institute pada tanggal {tanggal} dengan bobot {jp} Jam Pelajaran (JP).')}</textarea>
          </div>

          <strong style="display:block;color:#082740;margin:8px 0 4px">2. Redaksi & Materi Lembar Balik (Halaman 2)</strong>
          <div class="grid-2">
            <div class="field"><label>Judul Lembar Balik</label><input type="text" name="backTitle" value="${esc(cfg.backTitle || 'DAFTAR MATERI & CAPAIAN KOMPETENSI')}"></div>
            <div class="field"><label>Predikat Kelulusan</label><input type="text" name="backPredicate" value="${esc(cfg.backPredicate || 'KOMPETEN (Sangat Baik)')}"></div>
          </div>
          <div class="field">
            <label>Daftar Materi / Kompetensi Default Lembar Balik (Kode | Materi | JP | Predikat)</label>
            <textarea name="defaultCompetencies" rows="3" placeholder="KMP.01 | Pengkajian & Prinsip Aseptik Klinis | 4 | A">${esc(cfg.defaultCompetencies || '')}</textarea>
          </div>
          <div class="field"><label>Catatan Bawah Lembar Balik</label><input type="text" name="backFooterNote" value="${esc(cfg.backFooterNote || 'Scan QR Code untuk validasi keaslian sertifikat dan transkrip kompetensi.')}"></div>

          <strong style="display:block;color:#082740;margin:8px 0 4px">3. Tanda Tangan Pejabat Kiri & Kanan</strong>
          <div class="grid-2">
            <div class="field"><label>Nama Pejabat Kiri</label><input type="text" name="leftSignerName" value="${esc(cfg.leftSignerName || 'Tim Akademik Haura Institute')}"></div>
            <div class="field"><label>Jabatan Pejabat Kiri</label><input type="text" name="leftSignerRole" value="${esc(cfg.leftSignerRole || 'Koordinator Diklat')}"></div>
          </div>
          <div class="field"><label>Upload PNG Tanda Tangan Pejabat Kiri</label><input type="file" name="leftSign" accept="image/png,image/*"></div>

          <div class="grid-2">
            <div class="field"><label>Nama Direktur (Kanan)</label><input type="text" name="directorName" value="${esc(cfg.directorName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}"></div>
            <div class="field"><label>Jabatan Direktur (Kanan)</label><input type="text" name="directorRole" value="${esc(cfg.directorRole || 'Direktur Haura Institute')}"></div>
          </div>
          <div class="field"><label>Upload PNG Tanda Tangan Direktur (Kanan)</label><input type="file" name="directorSign" accept="image/png,image/*"></div>

          <strong style="display:block;color:#082740;margin:8px 0 4px">4. Form Kerja Sama Lembaga Mitra Lain</strong>
          <div class="grid-2">
            <div class="field"><label>Nama Lembaga Mitra Kerja Sama</label><input type="text" name="partnerName" value="${esc(cfg.partnerName || '')}" placeholder="Contoh: DPW PPNI NTB / FIKES UNIQHBA"></div>
            <div class="field"><label>Nomor Izin / SK Kerja Sama Mitra</label><input type="text" name="partnerLicense" value="${esc(cfg.partnerLicense || '')}" placeholder="Contoh: No. SK 012/MOU/2026"></div>
          </div>
          <div class="field"><label>Alamat / Keterangan Kop Sertifikat</label><input type="text" name="partnerAddress" value="${esc(cfg.partnerAddress || 'Desa Bagu, Kec. Pringgarata, Kab. Lombok Tengah, Nusa Tenggara Barat')}"></div>
          <div class="field"><label>Upload Logo Lembaga Mitra Kerja Sama</label><input type="file" name="partnerLogo" accept="image/png,image/*"></div>

          <button type="submit" class="button navy" style="width:100%">Simpan Seluruh Pengaturan Sertifikat</button>
        </form>
      `);
    } else if (action === 'open-issue-cert') {
      const batches = getUniqueBatches();
      openModal('Terbitkan Sertifikat (Per Orang / Per Angkatan / Per Pelatihan)', `
        <form id="form-issue-cert">
          <div class="field">
            <label>Mode Penerbitan Sertifikat</label>
            <select name="issueMode" id="issue-cert-mode">
              <option value="single">Per Orang (1 Peserta)</option>
              <option value="batch">Per Angkatan / Batch (Kolektif 1 Angkatan)</option>
              <option value="program">Per Pelatihan (Semua Peserta Terdaftar di Program)</option>
            </select>
          </div>
          <div class="field" id="issue-single-box">
            <label>Pilih Peserta</label>
            <select name="userId">
              ${state.users.map(u => `<option value="${esc(u.id)}">${esc(u.fullName || u.name || u.email)} — Angkatan ${esc(u.batch || 'Umum')}</option>`).join('')}
            </select>
          </div>
          <div class="field" id="issue-batch-box" hidden>
            <label>Pilih Angkatan / Batch</label>
            <select name="batch">
              ${batches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Program Pelatihan</label>
            <select name="programId" required>
              ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
            </select>
          </div>
          <div class="grid-2">
            <div class="field"><label>Awalan / Nomor Sertifikat</label><input type="text" name="certificateNumber" value="HI/${new Date().getFullYear()}/${String(state.certificates.length + 1).padStart(3, '0')}" required></div>
            <div class="field"><label>Tanggal Terbit (Teks)</label><input type="text" name="issueDateLabel" value="${fmtDate(new Date())}" required></div>
          </div>
          <button type="submit" class="button green" style="width:100%">Terbitkan Sertifikat Sekarang</button>
        </form>
      `);
    } else if (action === 'recall-cert') {
      await withBusy('Menarik sertifikat…', () => B.recallCertificate(btn.dataset.id));
      showToast('Sertifikat ditarik.');
    } else if (action === 'open-ebook-create') {
      const batches = getUniqueBatches();
      openModal('Upload / Buat Modul Digital & Sebar Per Angkatan', `
        <form id="form-create-ebook">
          <div class="field"><label>Judul Modul / Buku Saku</label><input type="text" name="title" placeholder="Contoh: Buku Saku Komprehensif Keperawatan" required></div>
          <div class="grid-2">
            <div class="field">
              <label>Sebarkan ke Angkatan</label>
              <select name="targetBatch">
                <option value="ALL">Semua Anggota (Publik)</option>
                ${batches.map(b => `<option value="${esc(b)}">Khusus Angkatan: ${esc(b)}</option>`).join('')}
              </select>
            </div>
            <div class="field"><label>Harga Edisi Cetak Fisik (Rp)</label><input type="number" name="physicalPrice" value="0" min="0"></div>
          </div>
          <div class="field"><label>Deskripsi Singkat</label><input type="text" name="description" placeholder="Panduan klinis resmi Haura Institute"></div>
          <div class="field"><label>1. Upload File HTML Buku (.html / .htm)</label><input type="file" name="htmlFile" accept=".html,.htm,text/html"></div>
          <div class="field"><label>2. Atau Copy-Paste Kode HTML Buku di Sini</label><textarea name="htmlCode" rows="4" placeholder="<!doctype html><html>... paste kode HTML buku di sini ...</html>"></textarea></div>
          <div class="field"><label>3. Atau Tulis Teks Materi Biasa (Otomatis Dibacakan Suara)</label><textarea name="bodyText" rows="3" placeholder="Isi jika tidak memakai file/kode HTML di atas…"></textarea></div>
          <button type="submit" class="button green" style="width:100%">Simpan & Distribusikan Buku</button>
        </form>
      `);
    } else if (action === 'edit-ebook-batch') {
      const eb = state.ebooks.find(x => x.id === btn.dataset.id);
      if (!eb) return;
      const batches = getUniqueBatches();
      openModal(`Atur Distribusi Angkatan: ${eb.title}`, `
        <form id="form-update-ebook-batch">
          <input type="hidden" name="ebookId" value="${esc(eb.id)}">
          <input type="hidden" name="title" value="${esc(eb.title)}">
          <div class="field">
            <label>Target Sebaran Angkatan</label>
            <select name="targetBatch">
              <option value="ALL" ${eb.isPublic ? 'selected' : ''}>Semua Anggota (Publik)</option>
              ${batches.map(b => `<option value="${esc(b)}" ${eb.targetBatch === b ? 'selected' : ''}>Khusus Angkatan: ${esc(b)}</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="button green" style="width:100%">Terapkan ke Buku Ini</button>
        </form>
      `);
    } else if (action === 'dedupe-ebooks') {
      const groups = groupUniqueEbooks(state.ebooks);
      await withBusy('Membersihkan duplikat buku…', async () => {
        for (const g of groups) {
          for (const dup of g.duplicates) {
            await B.deleteDoc(B.doc('ebooks', dup.id));
          }
        }
      });
      showToast('Seluruh duplikat buku berhasil dibersihkan.');
    } else if (action === 'delete-ebook-group') {
      const titleKey = String(btn.dataset.title || '').trim().toLowerCase();
      const targets = state.ebooks.filter(x => String(x.title || '').trim().toLowerCase() === titleKey);
      await withBusy('Menghapus modul…', async () => {
        for (const t of targets) {
          await B.deleteDoc(B.doc('ebooks', t.id));
        }
      });
      showToast('Modul dihapus.');
    } else if (action === 'open-eval-create') {
      state.evalDraftQuestions = [];
      openModal('Buat Soal Evaluasi & Generate HTML Otomatis', `
        <form id="form-create-eval">
          <div class="grid-2">
            <div class="field"><label>Judul Evaluasi</label><input type="text" name="title" id="eval-title-inp" placeholder="Post-Test Perawatan Luka Modern" required></div>
            <div class="field"><label>Nilai Minimal Lulus (KKM)</label><input type="number" name="passingScore" id="eval-kkm-inp" value="75" min="1" max="100"></div>
          </div>
          <div class="field">
            <label>Untuk Program</label>
            <select name="programId">
              <option value="">Semua Peserta</option>
              ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
            </select>
          </div>

          <div class="card" style="background:#f8fafc">
            <strong style="display:block;font-size:13px;color:#082740;margin-bottom:6px">Tambah Butir Soal & Kunci Jawaban Langsung</strong>
            <div class="field"><label>Pertanyaan</label><textarea id="q-draft-text" rows="2" placeholder="Ketik pertanyaan di sini…"></textarea></div>
            <div class="grid-2">
              <div class="field"><label>Opsi A</label><input type="text" id="q-draft-a" placeholder="Pilihan A"></div>
              <div class="field"><label>Opsi B</label><input type="text" id="q-draft-b" placeholder="Pilihan B"></div>
              <div class="field"><label>Opsi C</label><input type="text" id="q-draft-c" placeholder="Pilihan C"></div>
              <div class="field"><label>Opsi D</label><input type="text" id="q-draft-d" placeholder="Pilihan D"></div>
            </div>
            <div class="row spread" style="flex-wrap:wrap">
              <div class="row">
                <label style="font-size:12px;font-weight:700">Jawaban Benar:</label>
                <select id="q-draft-ans" style="width:auto;min-height:34px">
                  <option value="0">Opsi A</option>
                  <option value="1">Opsi B</option>
                  <option value="2">Opsi C</option>
                  <option value="3">Opsi D</option>
                </select>
              </div>
              <button type="button" class="button small navy" data-action="add-eval-draft-q">+ Tambah Soal ke Daftar</button>
            </div>
          </div>

          <div id="eval-draft-list" style="margin-bottom:10px">
            <p class="empty" style="padding:10px">Belum ada soal ditambahkan. Ketik soal di atas lalu klik <b>+ Tambah Soal ke Daftar</b>.</p>
          </div>

          <div class="actions" style="margin-bottom:10px">
            <button type="button" class="button small light" data-action="generate-eval-html">⚡ Generate Kode HTML Penentu Nilai</button>
          </div>
          <div id="eval-generated-html-box" hidden style="margin-bottom:10px">
            <label style="font-size:11.5px;font-weight:700;color:#087b4b">Kode HTML Ujian Otomatis (Siap Salin / Unduh):</label>
            <textarea id="eval-generated-html-code" rows="4" readonly style="font-family:monospace;font-size:11px;background:#0f172a;color:#e2e8f0"></textarea>
          </div>

          <button type="submit" class="button green" style="width:100%">Simpan Evaluasi ke Portal</button>
        </form>
      `);
    } else if (action === 'add-eval-draft-q') {
      const qText = String($('#q-draft-text')?.value || '').trim();
      const opts = [
        String($('#q-draft-a')?.value || '').trim(),
        String($('#q-draft-b')?.value || '').trim(),
        String($('#q-draft-c')?.value || '').trim(),
        String($('#q-draft-d')?.value || '').trim()
      ];
      const ans = Number($('#q-draft-ans')?.value || 0);
      if (!qText || !opts[0] || !opts[1]) {
        showToast('Isi pertanyaan dan minimal Opsi A & B.');
        return;
      }
      state.evalDraftQuestions.push({ question: qText, options: opts, answerIndex: ans });
      $('#q-draft-text').value = '';
      $('#q-draft-a').value = '';
      $('#q-draft-b').value = '';
      $('#q-draft-c').value = '';
      $('#q-draft-d').value = '';
      const listEl = $('#eval-draft-list');
      if (listEl) {
        const letters = ['A', 'B', 'C', 'D'];
        listEl.innerHTML = state.evalDraftQuestions.map((item, idx) => `
          <div class="card" style="padding:8px 10px;margin-bottom:6px;font-size:12px">
            <b>${idx + 1}. ${esc(item.question)}</b>
            <div class="muted">A: ${esc(item.options[0])} · B: ${esc(item.options[1])} · C: ${esc(item.options[2])} · D: ${esc(item.options[3])}</div>
            <div style="color:#087b4b;font-weight:700">✓ Kunci Jawaban: ${letters[item.answerIndex] || 'A'}</div>
          </div>
        `).join('');
      }
    } else if (action === 'generate-eval-html') {
      if (!state.evalDraftQuestions.length) {
        showToast('Tambahkan minimal 1 soal terlebih dahulu.');
        return;
      }
      const title = String($('#eval-title-inp')?.value || 'Evaluasi Kompetensi Haura Institute');
      const kkm = Number($('#eval-kkm-inp')?.value || 75);
      const qJson = JSON.stringify(state.evalDraftQuestions);
      const quizHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{font-family:sans-serif;max-width:740px;margin:20px auto;padding:0 14px;background:#f8fafc;color:#0f172a}.card{background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin-bottom:12px}label{display:block;padding:6px 0;cursor:pointer}button{background:#087b4b;color:#fff;border:0;padding:12px 18px;border-radius:10px;font-weight:700;width:100%;font-size:15px;cursor:pointer}#res{margin-top:14px;padding:14px;border-radius:12px;font-weight:700;display:none}</style></head><body><h2>${esc(title)}</h2><p>Nilai Minimal Lulus (KKM): <b>${kkm}</b></p><form id="quiz"></form><button type="button" onclick="grade()">Hitung Nilai Sekarang</button><div id="res"></div><script>const QS=${qJson};const f=document.getElementById('quiz');QS.forEach((q,i)=>{f.innerHTML+='<div class="card"><b>'+(i+1)+'. '+q.question+'</b>'+q.options.map((o,oi)=>'<label><input type="radio" name="q'+i+'" value="'+oi+'"> '+o+'</label>').join('')+'</div>';});function grade(){let ok=0;QS.forEach((q,i)=>{const el=document.querySelector('input[name="q'+i+'"]:checked');if(el&&Number(el.value)===q.answerIndex)ok++;});const score=Math.round((ok/QS.length)*100);const r=document.getElementById('res');r.style.display='block';r.style.background=score>=${kkm}?'#dcfce7':'#fee2e2';r.style.color=score>=${kkm}?'#166534':'#991b1b';r.innerHTML='Skor Anda: '+score+' ('+ok+' dari '+QS.length+' benar) — '+(score>=${kkm}?'LULUS / KOMPETEN':'BELUM LULUS (REMEDIAL)');}<\/script></body></html>`;
      const box = $('#eval-generated-html-box');
      const codeArea = $('#eval-generated-html-code');
      if (box && codeArea) {
        box.hidden = false;
        codeArea.value = quizHtml;
        navigator.clipboard?.writeText(quizHtml).catch(() => {});
        showToast('Kode HTML ujian berhasil di-generate & disalin ke clipboard!');
      }
    } else if (action === 'delete-eval') {
      await withBusy('Menghapus evaluasi…', () => B.deleteDoc(B.doc('evaluations', btn.dataset.id)));
      showToast('Evaluasi dihapus.');
    } else if (action === 'approve-user') {
      await withBusy('Menyetujui akun…', () => B.updateDoc(B.doc('users', btn.dataset.uid), { status: 'approved' }));
      showToast('Akun anggota disetujui.');
    } else if (action === 'toggle-user-sbar') {
      const enable = btn.dataset.val === '1';
      await withBusy('Mengubah akses SBAR…', () => B.setUserAccess({ uid: btn.dataset.uid, chatAccess: enable }));
      showToast(enable ? 'Akses SBAR dibuka.' : 'Akses SBAR dikunci.');
    } else if (action === 'reset-user-pass') {
      const res = await withBusy('Mereset password…', () => B.adminResetUser(btn.dataset.uid));
      openModal('Password Sementara Anggota', `<p>Berikan password sementara berikut kepada anggota:</p><div class="card" style="font-size:20px;font-weight:800;text-align:center">${esc(res?.tempPassword || 'Haura2026!')}</div>`);
    } else if (action === 'open-news-modal') {
      openModal('Publikasikan Pengumuman / Berita', `
        <form id="form-add-news">
          <div class="field"><label>Judul Pengumuman</label><input type="text" name="title" required></div>
          <div class="field"><label>Isi Pengumuman</label><textarea name="content" rows="4" required></textarea></div>
          <button type="submit" class="button green" style="width:100%">Terbitkan</button>
        </form>
      `);
    } else if (action === 'open-alkes-modal') {
      openModal('Tambah Item Katalog Alkes / Buku', `
        <form id="form-add-alkes">
          <div class="field"><label>Nama Alkes / Instrumen / Buku</label><input type="text" name="name" required></div>
          <div class="grid-2">
            <div class="field"><label>Kategori</label><input type="text" name="category" value="Instrumen / Alkes"></div>
            <div class="field"><label>Harga Satuan (Rp)</label><input type="number" name="price" min="1000" required></div>
          </div>
          <div class="field"><label>Spesifikasi / Keterangan</label><textarea name="description" rows="2"></textarea></div>
          <button type="submit" class="button green" style="width:100%">Simpan ke Katalog</button>
        </form>
      `);
    } else if (action === 'open-bulk-enroll') {
      openModal('Pendaftaran Kolektif Per Angkatan', `
        <form id="form-bulk-enroll">
          <div class="field">
            <label>Program Pelatihan</label>
            <select name="programId" required>
              ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Nama Angkatan / Batch (sesuai profil anggota)</label><input type="text" name="batch" placeholder="Contoh: Gelombang 12" required></div>
          <button type="submit" class="button navy" style="width:100%">Daftarkan Seluruh Anggota Batch Ini</button>
        </form>
      `);
    } else if (action === 'export-backup') {
      const data = await withBusy('Menyiapkan backup JSON…', () => B.exportBackup());
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `haura-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      showToast('Backup JSON berhasil diunduh.');
    } else if (action === 'open-restore-modal') {
      openModal('Restore Database dari Backup JSON', `
        <form id="form-restore-backup">
          <div class="field"><label>Pilih File Backup (.json)</label><input type="file" name="file" accept=".json,application/json" required></div>
          <button type="submit" class="button danger" style="width:100%">Mulai Restore</button>
        </form>
      `);
    }
  } catch (err) {
    showToast(B.errorMessage(err), 4500);
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'dm-peer-select') {
    state.selectedDmUid = e.target.value;
    renderApp();
  } else if (e.target.id === 'admin-recap-filter') {
    state.recapProgramFilter = e.target.value;
    renderApp();
  } else if (e.target.id === 'hailink-batch-filter') {
    state.hailinkBatchFilter = e.target.value;
    renderApp();
  } else if (e.target.id === 'admin-member-batch-filter') {
    state.adminMemberBatchFilter = e.target.value;
    renderApp();
  } else if (e.target.id === 'issue-cert-mode') {
    const mode = e.target.value;
    if ($('#issue-single-box')) $('#issue-single-box').hidden = mode !== 'single';
    if ($('#issue-batch-box')) $('#issue-batch-box').hidden = mode !== 'batch';
  } else if (e.target.id === 'inapp-wa-contact-pick') {
    const phone = e.target.value;
    state.waQuickPhone = phone;
    const inp = $('#inapp-wa-phone-input');
    if (inp && phone) inp.value = phone;
  } else if (e.target.id === 'inapp-social-dropdown') {
    state.socialPlatform = e.target.value;
    state.socialCustomUrl = '';
    state.socialPanelOpen = true;
    renderApp();
  } else if (e.target.id === 'story-gallery-input') {
    const file = e.target.files?.[0];
    if (!file) return;
    stopStoryCamera();
    state.storyCapturedBlob = null;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const cvs = $('#story-cam-canvas');
      const vid = $('#story-cam-video');
      const ph = $('#story-cam-placeholder');
      if (cvs) {
        cvs.width = img.width;
        cvs.height = img.height;
        const ctx = cvs.getContext('2d');
        ctx.filter = STORY_EFFECTS[state.storyEffect]?.css || 'none';
        ctx.drawImage(img, 0, 0);
        cvs.hidden = false;
        cvs.style.filter = 'none';
        cvs.toBlob(blob => { state.storyCapturedBlob = blob; }, 'image/webp', 0.88);
      }
      if (vid) vid.hidden = true;
      if (ph) ph.hidden = true;
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
});

document.addEventListener('input', e => {
  if (e.target.id === 'hailink-friend-search' || e.target.id === 'admin-member-search') {
    const targetId = e.target.id;
    const pos = e.target.selectionStart;
    if (targetId === 'hailink-friend-search') state.hailinkSearch = e.target.value;
    else state.adminMemberSearch = e.target.value;
    renderApp();
    const el = document.getElementById(targetId);
    if (el) {
      el.focus();
      if (typeof pos === 'number') el.setSelectionRange(pos, pos);
    }
  }
});

document.addEventListener('submit', async e => {
  const form = e.target;
  e.preventDefault();
  const fd = new FormData(form);

  try {
    if (form.id === 'form-inapp-social-url') {
      const url = String(fd.get('url') || '').trim();
      if (!url) return;
      state.socialCustomUrl = url;
      if (/facebook\.com/i.test(url)) state.socialPlatform = 'facebook';
      else if (/instagram\.com/i.test(url)) state.socialPlatform = 'instagram';
      else if (/whatsapp\.com|wa\.me/i.test(url)) state.socialPlatform = 'whatsapp';
      else if (/youtube\.com|youtu\.be/i.test(url)) state.socialPlatform = 'youtube';
      else if (/tiktok\.com/i.test(url)) state.socialPlatform = 'tiktok';
      else state.socialPlatform = 'custom';
      renderApp();
    } else if (form.id === 'form-inapp-wa-direct') {
      const phone = String(fd.get('phone') || '').trim();
      const text = String(fd.get('text') || '').trim();
      const waUrl = formatWaUrl(phone, text);
      if (!waUrl) throw new Error('Masukkan nomor WhatsApp tujuan terlebih dahulu.');
      state.waQuickPhone = phone;
      state.waQuickText = text;
      window.location.assign(waUrl);
    } else if (form.id === 'form-edit-profile') {
      await withBusy('Menyimpan profil…', () => B.setDoc(B.doc('users', state.authUser.uid), {
        fullName: fd.get('fullName'),
        name: fd.get('fullName'),
        institution: fd.get('institution'),
        batch: fd.get('batch'),
        phone: fd.get('phone'),
        profession: fd.get('profession')
      }, { merge: true }));
      closeModal();
      showToast('Profil berhasil disimpan.');
    } else if (form.id === 'form-enroll-program') {
      const progId = fd.get('programId');
      const amount = Number(fd.get('amount') || 0);
      const proof = fd.get('proof');
      await withBusy('Mendaftarkan program…', async () => {
        let proofPath = '';
        if (proof && proof.size > 0) {
          proofPath = `proofs/${state.authUser.uid}-${Date.now()}.webp`;
          await B.uploadFile(proofPath, proof);
        }
        await B.paidEnroll(progId, amount, proofPath);
      });
      closeModal();
      showToast('Pendaftaran berhasil dikirim.');
    } else if (form.id === 'form-installment-pay') {
      const enrId = fd.get('enrollmentId');
      const amount = Number(fd.get('amount') || 0);
      const proof = fd.get('proof');
      await withBusy('Mengirim bukti pelunasan…', async () => {
        const proofPath = `proofs/${state.authUser.uid}-${Date.now()}.webp`;
        await B.uploadFile(proofPath, proof);
        await B.submitPayment(enrId, amount, proofPath);
      });
      closeModal();
      showToast('Bukti pelunasan terkirim.');
    } else if (form.id === 'form-new-post') {
      const text = String(fd.get('text') || '').trim();
      const img = fd.get('image');
      await withBusy('Menerbitkan postingan…', async () => {
        let imagePath = '';
        if (img && img.size > 0) {
          imagePath = `community/${state.authUser.uid}-${Date.now()}.webp`;
          await B.uploadFile(imagePath, img);
        }
        await B.createCommunityPost({
          kind: 'post',
          text,
          imagePath,
          authorName: state.profile?.fullName || state.profile?.name || 'Anggota',
          authorInstitution: state.profile?.institution || '',
          authorBatch: state.profile?.batch || '',
          authorPhotoPath: state.profile?.photoPath || ''
        });
      });
      form.reset();
      showToast('Postingan diterbitkan.');
    } else if (form.id === 'form-new-story') {
      const text = String(fd.get('text') || '').trim();
      const imgFile = state.storyCapturedBlob || fd.get('image');
      await withBusy('Membagikan story…', async () => {
        let imagePath = '';
        if (imgFile && imgFile.size > 0) {
          imagePath = `community/story-${state.authUser.uid}-${Date.now()}.webp`;
          await B.uploadFile(imagePath, imgFile);
        }
        await B.createCommunityPost({
          kind: 'story',
          text,
          imagePath,
          authorName: state.profile?.fullName || state.profile?.name || 'Anggota',
          authorInstitution: state.profile?.institution || ''
        });
      });
      state.storyCapturedBlob = null;
      closeModal();
      showToast('Story aktif selama 24 jam.');
    } else if (form.id === 'form-ytm-search') {
      const q = String(fd.get('query') || '').trim();
      if (!q) return;
      state.ytmTitle = q.length > 34 ? q.slice(0, 34) + '…' : q;
      state.ytmUrl = q;
      state.ytmOpen = true;
      state.ytmMinimized = false;
      renderYtmPlayer();
    } else if (form.id === 'form-custom-template') {
      saveCustomTheme({
        primary: fd.get('primary'),
        accent: fd.get('accent'),
        gold: fd.get('gold'),
        bg: fd.get('bg'),
        radius: Number(fd.get('radius') || 16)
      });
      closeModal();
      showToast('Custom template aplikasi berhasil disimpan!');
    } else if (form.dataset.commentForm) {
      const postId = form.dataset.commentForm;
      const text = String(fd.get('comment') || '').trim();
      if (!text) return;
      await B.commentPost(postId, text, {
        name: state.profile?.fullName || state.profile?.name || 'Anggota',
        photoPath: state.profile?.photoPath || ''
      });
      form.reset();
    } else if (form.id === 'form-send-dm') {
      const text = String(fd.get('text') || '').trim();
      const img = fd.get('image');
      if (!text && (!img || !img.size)) return;
      await withBusy('Mengirim pesan…', async () => {
        let imagePath = '';
        if (img && img.size > 0) {
          imagePath = `community/dm-${state.authUser.uid}-${Date.now()}.webp`;
          await B.uploadFile(imagePath, img);
        }
        await B.sendDirectMessage({ toUid: state.selectedDmUid, text, imagePath });
      });
      form.reset();
    } else if (form.id === 'form-subscribe-sbar') {
      const proof = fd.get('proof');
      await withBusy('Mengirim bukti aktivasi SBAR…', async () => {
        const proofPath = `proofs/sbar-${state.authUser.uid}-${Date.now()}.webp`;
        await B.uploadFile(proofPath, proof);
        await B.subscribeChat(proofPath);
      });
      showToast('Bukti aktivasi SBAR terkirim.');
    } else if (form.id === 'form-sbar-consult') {
      const targetUid = fd.get('targetUid');
      if (!targetUid) throw new Error('Pembimbing klinis belum tersedia.');
      const msg = [
        '🩺 KONSULTASI KLINIS SBAR',
        `• S (Situation): ${fd.get('situation')}`,
        `• B (Background): ${fd.get('background')}`,
        `• A (Assessment): ${fd.get('assessment')}`,
        `• R (Recommendation): ${fd.get('recommendation')}`
      ].join('\n');
      const img = fd.get('image');
      await withBusy('Mengirim laporan SBAR…', async () => {
        let imagePath = '';
        if (img && img.size > 0) {
          imagePath = `community/sbar-${state.authUser.uid}-${Date.now()}.webp`;
          await B.uploadFile(imagePath, img);
        }
        await B.sendDirectMessage({ toUid: targetUid, text: msg, imagePath });
      });
      state.selectedDmUid = targetUid;
      state.activeTab = 'hailink';
      renderApp();
      showToast('Konsultasi SBAR terkirim ke Pembimbing.');
    } else if (form.id === 'form-order-alkes') {
      const items = [];
      for (const [id, qty] of Object.entries(state.cart)) {
        const it = state.alkesCatalog.find(x => x.id === id);
        if (it && qty > 0) items.push({ itemId: id, name: it.name, price: Number(it.price || 0), qty });
      }
      const proof = fd.get('proof');
      await withBusy('Mengirim pesanan PO Alkes…', async () => {
        const proofPath = `proofs/alkes-${state.authUser.uid}-${Date.now()}.webp`;
        await B.uploadFile(proofPath, proof);
        await B.orderAlkes(items, fd.get('shippingNote'), proofPath);
      });
      state.cart = {};
      showToast('Pesanan PO Alkes berhasil dikirim.');
    } else if (form.id === 'form-order-book') {
      const qty = Math.max(1, Number(fd.get('qty') || 1));
      const price = Number(fd.get('unitPrice') || 0);
      const proof = fd.get('proof');
      await withBusy('Mengirim pesanan cetak modul…', async () => {
        const proofPath = `proofs/book-${state.authUser.uid}-${Date.now()}.webp`;
        await B.uploadFile(proofPath, proof);
        await B.orderAlkes([{ itemId: 'BOOK', name: `Cetak Modul: ${fd.get('bookTitle')}`, price, qty }], fd.get('shippingNote'), proofPath);
      });
      closeModal();
      showToast('Pesanan edisi cetak modul terkirim.');
    } else if (form.id === 'form-submit-eval') {
      const evalId = fd.get('evaluationId');
      const ev = state.evaluations.find(x => x.id === evalId);
      const qs = ev?.questions || [];
      const answers = qs.map((_, i) => Number(fd.get(`q_${i}`)));
      const res = await withBusy('Menilai hasil evaluasi…', () => B.submitEvaluation(evalId, answers));
      closeModal();
      showToast(`Evaluasi selesai! Nilai Anda: ${res?.score ?? '-'}`);
    } else if (form.id === 'form-donate') {
      const proof = fd.get('proof');
      await withBusy('Mengirim bukti donasi…', async () => {
        const proofPath = `proofs/amal-${Date.now()}.webp`;
        await B.uploadFile(proofPath, proof);
        await B.donate({
          donorName: fd.get('donorName'),
          amount: Number(fd.get('amount') || 0),
          note: fd.get('note'),
          proofPath
        });
      });
      closeModal();
      showToast('Terima kasih! Donasi Celengan Amal berhasil dikirim.');
    } else if (form.id === 'form-subscribe-gate') {
      const proof = fd.get('proof');
      await withBusy('Mengirim bukti aktivasi…', async () => {
        const proofPath = `proofs/access-${state.authUser.uid}-${Date.now()}.webp`;
        await B.uploadFile(proofPath, proof);
        await B.subscribeAccess(proofPath);
      });
      showToast('Bukti aktivasi terkirim. Menunggu verifikasi admin.');
    } else if (form.id === 'form-cash-pay') {
      await withBusy('Mencatat pembayaran tunai…', () => B.recordCashPayment({
        enrollmentId: fd.get('enrollmentId'),
        amount: Number(fd.get('amount') || 0),
        label: fd.get('label'),
        markAsPaidFull: fd.get('markAsPaidFull') === 'on'
      }));
      closeModal();
      showToast('Pembayaran tunai tercatat.');
    } else if (form.id === 'form-add-expense') {
      await withBusy('Menyimpan pengeluaran…', () => B.addExpense({
        category: fd.get('category'),
        programId: fd.get('programId'),
        description: fd.get('description'),
        amount: Number(fd.get('amount') || 0)
      }));
      closeModal();
      showToast('Pengeluaran tercatat.');
    } else if (form.id === 'form-save-program') {
      const id = fd.get('id');
      const fee = Number(fd.get('totalFee') || 0);
      const payload = {
        title: fd.get('title'),
        category: fd.get('category'),
        jp: Number(fd.get('jp') || 16),
        totalFee: fee,
        price: fee,
        minDownPayment: Number(fd.get('minDownPayment') || 0),
        schedule: fd.get('schedule'),
        description: fd.get('description'),
        competencies: parseCompetencyLines(fd.get('competenciesRaw')),
        active: true
      };
      await withBusy('Menyimpan program…', () =>
        id ? B.updateDoc(B.doc('programs', id), payload) : B.addDoc(B.col('programs'), payload)
      );
      closeModal();
      showToast('Program pelatihan & kompetensi disimpan.');
    } else if (form.id === 'form-cert-config') {
      const cfg = Object.assign({}, state.settings?.certConfig || {}, {
        frameStyle: fd.get('frameStyle'),
        orientation: fd.get('orientation'),
        frontTitle: fd.get('frontTitle'),
        frontIntro: fd.get('frontIntro'),
        frontBodyTemplate: fd.get('frontBodyTemplate'),
        backTitle: fd.get('backTitle'),
        backPredicate: fd.get('backPredicate'),
        defaultCompetencies: fd.get('defaultCompetencies'),
        backFooterNote: fd.get('backFooterNote'),
        directorName: fd.get('directorName'),
        directorRole: fd.get('directorRole'),
        leftSignerName: fd.get('leftSignerName'),
        leftSignerRole: fd.get('leftSignerRole'),
        partnerName: fd.get('partnerName'),
        partnerLicense: fd.get('partnerLicense'),
        partnerAddress: fd.get('partnerAddress')
      });
      const leftFile = fd.get('leftSign');
      const signFile = fd.get('directorSign');
      const partnerFile = fd.get('partnerLogo');
      await withBusy('Menyimpan pengaturan sertifikat…', async () => {
        if (leftFile && leftFile.size > 0) {
          const p = `public/sign/left-${Date.now()}.png`;
          await B.uploadFile(p, leftFile);
          cfg.leftSignPath = p;
        }
        if (signFile && signFile.size > 0) {
          const p = `public/sign/director-${Date.now()}.png`;
          await B.uploadFile(p, signFile);
          cfg.directorSignPath = p;
        }
        if (partnerFile && partnerFile.size > 0) {
          const p = `public/partners/partner-${Date.now()}.png`;
          await B.uploadFile(p, partnerFile);
          cfg.partnerLogoPath = p;
        }
        await B.saveCertConfig(cfg);
      });
      closeModal();
      showToast('Pengaturan sertifikat, TTD & lembaga mitra disimpan.');
    } else if (form.id === 'form-issue-cert') {
      const mode = String(fd.get('issueMode') || 'single');
      const prog = state.programs.find(x => x.id === fd.get('programId'));
      const baseNo = String(fd.get('certificateNumber') || 'HI/2026/001').trim();
      const dateLbl = String(fd.get('issueDateLabel') || fmtDate(new Date()));

      let targets = [];
      if (mode === 'batch') {
        const b = String(fd.get('batch') || '').trim().toLowerCase();
        targets = state.users.filter(u => String(u.batch || '').trim().toLowerCase() === b);
      } else if (mode === 'program') {
        const uids = new Set(state.enrollments.filter(e => e.programId === prog.id).map(e => e.userId));
        targets = state.users.filter(u => uids.has(u.id));
      } else {
        const u = state.users.find(x => x.id === fd.get('userId'));
        if (u) targets = [u];
      }
      if (!targets.length) throw new Error('Tidak ada peserta pada pilihan tersebut.');

      await withBusy(`Menerbitkan ${targets.length} sertifikat…`, async () => {
        for (let i = 0; i < targets.length; i++) {
          const u = targets[i];
          const certNo = targets.length === 1 ? baseNo : `${baseNo}-${String(i + 1).padStart(2, '0')}`;
          await B.addDoc(B.col('certificates'), {
            userId: u.id,
            participantName: u.fullName || u.name || u.email,
            institution: u.institution || '',
            programId: prog.id,
            programTitle: prog.title,
            competencies: prog.competencies || [],
            certificateNumber: certNo,
            issueDateLabel: dateLbl,
            issuedAt: B.serverTimestamp(),
            recalled: false
          });
        }
      });
      closeModal();
      showToast(`${targets.length} sertifikat berhasil diterbitkan.`);
    } else if (form.id === 'form-create-ebook') {
      const title = String(fd.get('title') || '').trim();
      const targetBatch = String(fd.get('targetBatch') || 'ALL').trim();
      const htmlFile = fd.get('htmlFile');
      const htmlCode = String(fd.get('htmlCode') || '').trim();
      const bodyText = String(fd.get('bodyText') || '').trim();

      let finalHtml = '';
      if (htmlFile && htmlFile.size > 0) {
        finalHtml = await htmlFile.text();
      } else if (htmlCode) {
        finalHtml = htmlCode;
      } else {
        const paras = bodyText.split(/\n+/).map(s => `<p>${esc(s)}</p>`).join('');
        finalHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><style>body{font-family:Georgia,serif;max-width:760px;margin:28px auto;padding:0 20px;line-height:1.75;color:#1e293b;font-size:17px}h1{color:#082740;border-bottom:2px solid #c6a44e;padding-bottom:8px}</style></head><body><h1>${esc(title)}</h1>${paras}</body></html>`;
      }

      await withBusy('Mengunggah & mendistribusikan buku…', async () => {
        const path = `ebooks/mod-${Date.now()}.html`;
        await B.uploadHtmlFile(path, finalHtml);
        await B.addDoc(B.col('ebooks'), {
          title,
          description: fd.get('description'),
          physicalPrice: Number(fd.get('physicalPrice') || 0),
          htmlPath: path,
          isPublic: targetBatch === 'ALL',
          targetBatch,
          createdAt: B.serverTimestamp()
        });
      });
      closeModal();
      showToast('Modul digital berhasil diunggah & didistribusikan.');
    } else if (form.id === 'form-update-ebook-batch') {
      const targetBatch = String(fd.get('targetBatch') || 'ALL').trim();
      const titleKey = String(fd.get('title') || '').trim().toLowerCase();
      const targets = state.ebooks.filter(x => String(x.title || '').trim().toLowerCase() === titleKey);
      await withBusy('Memperbarui target angkatan buku…', async () => {
        for (const t of targets) {
          await B.updateDoc(B.doc('ebooks', t.id), {
            isPublic: targetBatch === 'ALL',
            targetBatch
          });
        }
      });
      closeModal();
      showToast('Target angkatan buku diperbarui.');
    } else if (form.id === 'form-create-eval') {
      if (!state.evalDraftQuestions.length) {
        throw new Error('Tambahkan minimal 1 butir soal ke daftar terlebih dahulu.');
      }
      await withBusy('Menyimpan evaluasi…', () => B.saveEvaluation({
        title: fd.get('title'),
        programId: fd.get('programId'),
        passingScore: Number(fd.get('passingScore') || 75),
        questions: state.evalDraftQuestions
      }));
      state.evalDraftQuestions = [];
      closeModal();
      showToast('Evaluasi daring tersimpan.');
    } else if (form.id === 'form-hero-settings') {
      const videoFile = fd.get('heroVideoFile');
      const patch = {
        heroTitle: fd.get('heroTitle'),
        heroDescription: fd.get('heroDescription'),
        heroYoutubeUrl: fd.get('heroYoutubeUrl')
      };
      await withBusy('Menyimpan pengaturan beranda & video…', async () => {
        if (videoFile && videoFile.size > 0) {
          const p = `public/hero-video-${Date.now()}.mp4`;
          await B.uploadFile(p, videoFile);
          patch.heroVideoPath = p;
          patch.heroYoutubeUrl = '';
        }
        await B.setDoc(B.doc('settings', 'portal'), patch, { merge: true });
      });
      closeModal();
      showToast('Video & tampilan beranda diperbarui.');
    } else if (form.id === 'form-save-social-links') {
      await withBusy('Menyimpan tautan sosial media…', () => B.setDoc(B.doc('settings', 'portal'), {
        facebookUrl: fd.get('facebookUrl'),
        instagramUrl: fd.get('instagramUrl'),
        tiktokUrl: fd.get('tiktokUrl')
      }, { merge: true }));
      closeModal();
      showToast('Tautan sosial media disimpan.');
    } else if (form.id === 'form-add-news') {
      await withBusy('Menerbitkan pengumuman…', () => B.addDoc(B.col('news'), {
        title: fd.get('title'),
        content: fd.get('content'),
        createdAt: B.serverTimestamp()
      }));
      closeModal();
      showToast('Pengumuman diterbitkan.');
    } else if (form.id === 'form-add-alkes') {
      await withBusy('Menambah katalog alkes…', () => B.addDoc(B.col('alkesCatalog'), {
        name: fd.get('name'),
        category: fd.get('category'),
        price: Number(fd.get('price') || 0),
        description: fd.get('description')
      }));
      closeModal();
      showToast('Item alkes ditambahkan.');
    } else if (form.id === 'form-bulk-enroll') {
      const res = await withBusy('Mendaftarkan angkatan…', () => B.bulkEnrollBatch({
        programId: fd.get('programId'),
        batch: fd.get('batch')
      }));
      closeModal();
      showToast(`Berhasil mendaftarkan ${res?.count ?? 0} peserta.`);
    } else if (form.id === 'form-restore-backup') {
      const file = fd.get('file');
      const text = await file.text();
      await withBusy('Merestore database…', () => B.restoreBackup(JSON.parse(text)));
      closeModal();
      showToast('Database berhasil direstore.');
    } else if (form.id === 'form-verify-cert') {
      const no = String(fd.get('certNo') || '').trim().toLowerCase();
      const found = state.certificates.find(c => !c.recalled && String(c.certificateNumber || '').toLowerCase() === no);
      const box = $('#verify-cert-result');
      if (box) {
        box.innerHTML = found
          ? `<div class="card" style="background:#f0fdf4;border-color:#86efac"><b>✅ SERTIFIKAT SAH & TERDAFTAR</b><br>Nama: <b>${esc(found.participantName)}</b><br>Program: ${esc(found.programTitle)}<br>Tanggal: ${esc(found.issueDateLabel || fmtDate(found.issuedAt))}</div>`
          : `<div class="card" style="background:#fef2f2;border-color:#fecaca"><b>❌ Sertifikat tidak ditemukan atau telah ditarik.</b></div>`;
      }
    } else if (form.id === 'form-verify-receipt') {
      const no = String(fd.get('receiptNo') || '').trim();
      const res = await withBusy('Memeriksa kuitansi…', () => B.verifyReceipt(no));
      const box = $('#verify-receipt-result');
      if (box) {
        box.innerHTML = res?.valid
          ? `<div class="card" style="background:#f0fdf4;border-color:#86efac"><b>✅ KUITANSI SAH</b><br>Peserta: <b>${esc(res.participantName)}</b><br>Program: ${esc(res.programTitle)}<br>Nominal: <b>${HauraFinance.money(res.amount)}</b></div>`
          : `<div class="card" style="background:#fef2f2;border-color:#fecaca"><b>❌ Nomor kuitansi tidak ditemukan.</b></div>`;
      }
    }
  } catch (err) {
    showToast(B.errorMessage(err), 4500);
  }
});

/* ================= BOOTSTRAP & REALTIME SNAPSHOT SUBSCRIPTIONS ================= */
function bindCollections() {
  const bind = (colName, assign) => {
    B.onSnapshot(B.col(colName), snap => {
      assign(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      renderApp();
    });
  };
  B.onSnapshot(B.doc('settings', 'portal'), doc => {
    state.settings = doc.exists() ? doc.data() : {};
    renderApp();
  });
  bind('programs', r => { state.programs = r; });
  bind('news', r => { state.news = r; });
  bind('enrollments', r => { state.enrollments = r; });
  bind('certificates', r => { state.certificates = r; });
  bind('evaluations', r => { state.evaluations = r; });
  bind('evaluationSubmissions', r => { state.evaluationSubmissions = r; });
  bind('ebooks', r => { state.ebooks = r; });
  bind('ebookAccess', r => { state.ebookAccess = r; });
  bind('charityDonations', r => { state.charityDonations = r; });
  bind('chatPayments', r => { state.chatPayments = r; });
  bind('alkesOrders', r => { state.alkesOrders = r; });
  bind('alkesCatalog', r => { state.alkesCatalog = r; });
  bind('expenses', r => { state.expenses = r; });
  bind('accessPayments', r => { state.accessPayments = r; });
  bind('users', r => { state.users = r; });
  bind('communityPosts', r => { state.communityPosts = r; });
  bind('directMessages', r => { state.directMessages = r; });
}

B.onAuth(user => {
  state.authUser = user;
  renderApp();
});

loadCustomTheme();
bindCollections();
renderApp();

// Deep-link QR verification (?sertifikat=... or ?kuitansi=...)
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(location.search);
  const certParam = params.get('sertifikat');
  const receiptParam = params.get('kuitansi');
  if (certParam) {
    setTimeout(() => {
      const found = state.certificates.find(c => !c.recalled && (c.certificateNumber === certParam || c.id === certParam));
      openModal('Hasil Verifikasi QR Sertifikat', found
        ? `<div class="card" style="background:#f0fdf4"><b>✅ SERTIFIKAT ASLI HAURA INSTITUTE</b><br>Nomor: <b>${esc(found.certificateNumber)}</b><br>Nama: <b>${esc(found.participantName)}</b><br>Program: ${esc(found.programTitle)}</div>`
        : `<p>Memeriksa nomor sertifikat <b>${esc(certParam)}</b>… Silakan pastikan koneksi internet aktif.</p>`
      );
    }, 800);
  } else if (receiptParam) {
    B.verifyReceipt(receiptParam).then(res => {
      openModal('Hasil Verifikasi QR Kuitansi', res?.valid
        ? `<div class="card" style="background:#f0fdf4"><b>✅ KUITANSI SAH HAURA INSTITUTE</b><br>No: <b>${esc(receiptParam)}</b><br>Nama: <b>${esc(res.participantName)}</b><br>Nominal: <b>${HauraFinance.money(res.amount)}</b></div>`
        : `<div class="card" style="background:#fef2f2"><b>❌ Kuitansi ${esc(receiptParam)} tidak ditemukan.</b></div>`
      );
    }).catch(() => {});
  }
});
