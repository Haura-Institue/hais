// HAURA INSTITUTE PORTAL v6.3.0 — Executive Medical Education, Per-Account Custom UI, Real YT Music Search, Native WA Direct & Resilient Persistence
import { B } from './backend.js';
import { HauraFinance } from './finance.js';
import { installHelp } from './pwa.js';

const ADMIN_EMAILS = new Set(['ahmadfudhali@gmail.com']);
const isAdminEmail = e => ADMIN_EMAILS.has(String(e || '').trim().toLowerCase());
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = v => HauraFinance.money(v);
const fmtDate = v => {
  if (!v) return '-';
  const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v?.__hauraTime || v);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};
const fmtTime = v => {
  if (!v) return '';
  const d = typeof v?.toDate === 'function' ? v.toDate() : new Date(v?.__hauraTime || v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
};
const initials = n => String(n || 'H').trim().split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase() || 'H';

function normalizeWaPhone(raw) {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  return digits;
}

function openWhatsAppSmart(phone, text = '') {
  const cleanPhone = normalizeWaPhone(phone);
  const encodedText = encodeURIComponent(text || '');
  const isAndroid = /Android/i.test(navigator.userAgent || '');
  const webUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}${encodedText ? `?text=${encodedText}` : ''}`
    : `https://wa.me/${encodedText ? `?text=${encodedText}` : ''}`;
  const nativeUri = cleanPhone
    ? `whatsapp://send?phone=${cleanPhone}${encodedText ? `&text=${encodedText}` : ''}`
    : `whatsapp://send${encodedText ? `?text=${encodedText}` : ''}`;

  if (isAndroid) {
    // Pada Android WebView APK & Chrome Android, whatsapp:// memicu Intent aplikasi WhatsApp secara langsung
    window.location.href = nativeUri;
    setTimeout(() => {
      if (document.visibilityState === 'visible') {
        window.open(webUrl, '_blank', 'noopener');
      }
    }, 1100);
  } else {
    const win = window.open(webUrl, '_blank', 'noopener');
    if (!win) window.location.assign(webUrl);
  }
}

const DEFAULT_CERT_CONFIG = {
  templateId: 'classic-gold',
  orientation: 'landscape',
  primaryColor: '#082740',
  accentColor: '#c6a44e',
  orgTopLabel: 'LEMBAGA BIMBINGAN PENUNJANG PENDIDIKAN KESEHATAN',
  orgName: 'HAURA INSTITUTE',
  orgSubLabel: 'Center of Medical Excellence · Izin No. 1804220016539',
  certTitle: 'SERTIFIKAT KOMPETENSI',
  certSubtitle: 'Diberikan kepada:',
  statementPrefix: 'Telah mengikuti dan dinyatakan kompeten pada pelatihan:',
  directorTitle: 'Direktur Haura Institute',
  directorName: 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.',
  directorNip: 'NIRA. 52020671645',
  partnerLabel: 'Mitra / Penanggung Jawab Akademik',
  partnerName: '',
  partnerTitle: '',
  cityName: 'Lombok Tengah',
  showParticipantPhoto: true,
  showQr: true,
  backTitle: 'DAFTAR KOMPETENSI & MATERI PELATIHAN',
  backNote: 'Dokumen ini merupakan bagian tidak terpisahkan dari sertifikat utama dan tervalidasi secara elektronik.'
};

const CUSTOM_THEME_PRESETS = {
  'haura-default': {
    label: 'Haura Navy Emerald',
    primary: '#082740',
    accent: '#087b4b',
    gold: '#c6a44e',
    bg: '#f1f5f9',
    card: '#ffffff',
    font: 'sans',
    radius: 14,
    density: 'comfortable',
    darkMode: false
  },
  'dark-executive': {
    label: 'Dark Executive (Shift Malam)',
    primary: '#0f172a',
    accent: '#10b981',
    gold: '#eab308',
    bg: '#0b1120',
    card: '#111827',
    font: 'sans',
    radius: 14,
    density: 'comfortable',
    darkMode: true
  },
  'midnight-gold': {
    label: 'Midnight Gold',
    primary: '#111827',
    accent: '#b45309',
    gold: '#d97706',
    bg: '#fafaf9',
    card: '#ffffff',
    font: 'serif',
    radius: 12,
    density: 'comfortable',
    darkMode: false
  },
  'clinical-teal': {
    label: 'Clinical Teal',
    primary: '#0f4c5c',
    accent: '#0d9488',
    gold: '#e09f3e',
    bg: '#f0fdfa',
    card: '#ffffff',
    font: 'sans',
    radius: 16,
    density: 'comfortable',
    darkMode: false
  },
  'royal-maroon': {
    label: 'Royal Maroon',
    primary: '#4c0519',
    accent: '#9f1239',
    gold: '#d4af37',
    bg: '#fff1f2',
    card: '#ffffff',
    font: 'serif',
    radius: 14,
    density: 'comfortable',
    darkMode: false
  },
  'slate-compact': {
    label: 'Slate Minimalist (Kompak)',
    primary: '#1e293b',
    accent: '#2563eb',
    gold: '#eab308',
    bg: '#f8fafc',
    card: '#ffffff',
    font: 'compact',
    radius: 10,
    density: 'compact',
    darkMode: false
  }
};

function themeStorageKey(uid) {
  return uid ? `haura_custom_theme_${uid}` : 'haura_custom_theme_guest';
}

function loadCustomTheme(uid = '', profileTheme = null) {
  if (profileTheme && typeof profileTheme === 'object' && profileTheme.primary) {
    const merged = { ...CUSTOM_THEME_PRESETS['haura-default'], ...profileTheme };
    try { localStorage.setItem(themeStorageKey(uid), JSON.stringify(merged)); } catch {}
    return merged;
  }
  try {
    const raw = JSON.parse(localStorage.getItem(themeStorageKey(uid)) || 'null');
    if (raw && typeof raw === 'object') return { ...CUSTOM_THEME_PRESETS['haura-default'], ...raw };
  } catch {}
  return { ...CUSTOM_THEME_PRESETS['haura-default'] };
}

function applyCustomTheme(theme) {
  const t = { ...CUSTOM_THEME_PRESETS['haura-default'], ...(theme || {}) };
  const root = document.documentElement;
  root.style.setProperty('--haura-primary', t.primary);
  root.style.setProperty('--haura-primary-2', t.primary);
  root.style.setProperty('--haura-accent', t.accent);
  root.style.setProperty('--haura-accent-2', t.accent);
  root.style.setProperty('--haura-gold', t.gold);
  root.style.setProperty('--haura-radius', `${Number(t.radius || 14)}px`);

  document.body.classList.toggle('haura-dark-mode', t.darkMode === true);
  document.body.classList.toggle('haura-compact', t.density === 'compact');

  if (t.darkMode) {
    root.style.setProperty('--haura-bg', '#0b1120');
    root.style.setProperty('--haura-card', '#111827');
  } else {
    root.style.setProperty('--haura-bg', t.bg || '#f1f5f9');
    root.style.setProperty('--haura-card', t.card || '#ffffff');
  }

  const fontMap = {
    sans: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    serif: 'Georgia, "Times New Roman", Times, serif',
    compact: '"Segoe UI", system-ui, -apple-system, sans-serif'
  };
  root.style.setProperty('--haura-font', fontMap[t.font] || fontMap.sans);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', t.primary);
}

const CURATED_YTM_TRACKS = [
  { id: 'jfKfPfyJRdk', title: 'Lofi Clinical Study & Fokus', author: 'Lofi Girl · Instrumental', duration: 'Live' },
  { id: '2OEL4P1Rz04', title: 'Relaxing Piano & Nature Ambience', author: 'Soothing Relaxation', duration: '3:00:00' },
  { id: 'm7Bc3pLyij0', title: 'Murottal Surah Al-Kahfi Merdu', author: 'Murottal Al-Qur’an', duration: '28:14' },
  { id: 'b6vSf0cA9qY', title: 'Murottal Juz Amma Penenang Hati', author: 'Murottal Al-Qur’an', duration: '42:10' },
  { id: 'lTRiuFIWV54', title: '1 A.M Study Session · Calm Beats', author: 'Chillhop Music', duration: '1:01:12' },
  { id: 'DWcJFNfaw9c', title: 'Deep Focus Ambient Medical Study', author: 'Ambient Worlds', duration: '2:00:00' }
];

const state = {
  user: null,
  profile: null,
  isAdmin: false,
  tab: 'pelatihan',
  settings: {},
  programs: [],
  news: [],
  enrollments: [],
  users: [],
  evaluations: [],
  submissions: [],
  ebooks: [],
  ebookOrders: [],
  certificates: [],
  communityPosts: [],
  directMessages: [],
  donations: [],
  chatPayments: [],
  alkesItems: [],
  alkesOrders: [],
  expenses: [],
  accessPayments: [],
  financeProgramFilter: 'ALL',
  dmPeerUid: '',
  dmOpen: false,
  dmMinimized: false,
  ytmOpen: false,
  ytmMinimized: false,
  ytmQuery: '',
  ytmCurrentId: 'jfKfPfyJRdk',
  ytmCurrentTitle: 'Lofi Clinical Study & Fokus',
  ytmResults: [...CURATED_YTM_TRACKS],
  ytmSearching: false,
  socialEmbedPlatform: '',
  waSelectedUid: '',
  waPhoneInput: '',
  waMessageInput: 'Assalamualaikum sejawat, izin berdiskusi terkait program Haura Institute.',
  customTheme: loadCustomTheme(''),
  unsubs: [],
  activeExam: null,
  bannerIndex: 0
};

let busyCount = 0;
function setBusy(active, label = 'Memproses…') {
  busyCount = Math.max(0, busyCount + (active ? 1 : -1));
  const bar = document.querySelector('#busy-indicator');
  const txt = document.querySelector('#busy-text');
  if (txt && label) txt.textContent = label;
  if (bar) bar.hidden = busyCount === 0;
}

async function withBusy(label, fn) {
  setBusy(true, label);
  try {
    return await fn();
  } finally {
    setBusy(false);
  }
}

function showToast(msg, ms = 3200) {
  const el = document.querySelector('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.hidden = true; }, ms);
}

function openModal(title, html) {
  const dlg = document.querySelector('#modal');
  document.querySelector('#modal-title').textContent = title;
  document.querySelector('#modal-body').innerHTML = html;
  hydrateMedia(document.querySelector('#modal-body'));
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
}

function closeModal() {
  const dlg = document.querySelector('#modal');
  if (dlg?.open) dlg.close();
  else dlg?.removeAttribute('open');
}

function parseYouTubeInput(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return null;
  const listMatch = s.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (listMatch) return { type: 'list', id: listMatch[1] };
  const vidMatch = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|music\.youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (vidMatch) return { type: 'video', id: vidMatch[1] };
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return { type: 'video', id: s };
  return null;
}

function buildYoutubeEmbedSrc() {
  const id = state.ytmCurrentId || 'jfKfPfyJRdk';
  if (id.startsWith('PL') || id.startsWith('OLAK') || id.length > 15) {
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(id)}&autoplay=1&rel=0&playsinline=1`;
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1`;
}

async function searchYoutubeMusic(query) {
  const q = String(query || '').trim();
  state.ytmQuery = q;
  if (!q) {
    state.ytmResults = [...CURATED_YTM_TRACKS];
    renderYoutubeMusicPlayer();
    return;
  }
  const direct = parseYouTubeInput(q);
  if (direct) {
    state.ytmCurrentId = direct.id;
    state.ytmCurrentTitle = direct.type === 'list' ? 'Playlist YouTube Music' : `Track (${direct.id})`;
    state.ytmResults = [{ id: direct.id, title: state.ytmCurrentTitle, author: 'Link Langsung', duration: 'Play' }, ...CURATED_YTM_TRACKS];
    renderYoutubeMusicPlayer();
    return;
  }

  state.ytmSearching = true;
  renderYoutubeMusicPlayer();

  // Cari melalui API publik Piped / Invidious dengan fallback otomatis
  const mirrors = [
    `https://pipedapi.kavin.rocks/search?q=${encodeURIComponent(q)}&filter=music_songs`,
    `https://pipedapi.tokhmi.xyz/search?q=${encodeURIComponent(q)}&filter=videos`,
    `https://inv.nadeko.net/api/v1/search?q=${encodeURIComponent(q)}&type=video`
  ];

  let found = [];
  for (const endpoint of mirrors) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5500);
      const res = await fetch(endpoint, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) continue;
      const json = await res.json();
      const items = Array.isArray(json?.items) ? json.items : (Array.isArray(json) ? json : []);
      found = items.map(it => {
        const rawUrl = String(it.url || '');
        const vid = it.videoId || (rawUrl.match(/v=([a-zA-Z0-9_-]{11})/)?.[1]) || '';
        if (!vid) return null;
        const sec = Number(it.duration || it.lengthSeconds || 0);
        const dur = sec > 0 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : 'Audio';
        return {
          id: vid,
          title: it.title || 'Lagu YouTube',
          author: it.uploaderName || it.author || 'YouTube Music',
          duration: dur
        };
      }).filter(Boolean).slice(0, 12);
      if (found.length) break;
    } catch {}
  }

  state.ytmSearching = false;
  if (found.length) {
    state.ytmResults = found;
    state.ytmCurrentId = found[0].id;
    state.ytmCurrentTitle = found[0].title;
  } else {
    // Filter katalog bawaan jika API eksternal dibatasi jaringan
    const localFiltered = CURATED_YTM_TRACKS.filter(x =>
      x.title.toLowerCase().includes(q.toLowerCase()) || x.author.toLowerCase().includes(q.toLowerCase())
    );
    state.ytmResults = localFiltered.length ? localFiltered : CURATED_YTM_TRACKS;
    showToast('Menampilkan katalog audio tersedia. Anda juga dapat menempelkan link YouTube langsung.');
  }
  renderYoutubeMusicPlayer();
}

function renderYoutubeMusicPlayer() {
  const host = document.querySelector('#ytm-player-container');
  if (!host) return;
  if (!state.ytmOpen) {
    host.innerHTML = '';
    return;
  }

  const embedSrc = buildYoutubeEmbedSrc();
  if (state.ytmMinimized) {
    // Jaga iframe tetap aktif (2x2px opacity 0.01) agar musik tidak terputus saat di-minimize
    host.innerHTML = `
      <div class="ytm-floating-player minimized">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 12px;gap:8px">
          <button type="button" data-action="ytm-expand" style="background:none;border:0;color:#fff;font-weight:700;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:6px;min-width:0;flex:1;text-align:left">
            <span>🎵</span>
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(state.ytmCurrentTitle || 'YT Music Aktif')}</span>
          </button>
          <div style="display:flex;gap:4px;flex-shrink:0">
            <button type="button" data-action="ytm-expand" title="Perbesar" style="background:rgba(255,255,255,.16);border:0;color:#fff;width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:12px">□</button>
            <button type="button" data-action="close-ytm-player" title="Tutup" style="background:rgba(239,68,68,.85);border:0;color:#fff;width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:12px">✕</button>
          </div>
        </div>
        <iframe src="${esc(embedSrc)}" title="YT Music Background" allow="autoplay; encrypted-media" style="position:fixed;bottom:0;left:0;width:2px;height:2px;opacity:0.01;pointer-events:none;border:0"></iframe>
      </div>
    `;
    return;
  }

  host.innerHTML = `
    <div class="ytm-floating-player">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.12)">
        <div style="display:flex;align-items:center;gap:7px;min-width:0">
          <span style="font-size:15px">🎵</span>
          <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(state.ytmCurrentTitle || 'YouTube Music')}</strong>
        </div>
        <div style="display:flex;align-items:center;gap:5px;flex-shrink:0">
          <button type="button" data-action="ytm-minimize" title="Minimize (Audio Tetap Jalan)" style="background:rgba(255,255,255,.16);border:0;color:#fff;width:26px;height:26px;border-radius:50%;cursor:pointer;font-weight:800">—</button>
          <button type="button" data-action="close-ytm-player" title="Tutup" style="background:rgba(239,68,68,.85);border:0;color:#fff;width:26px;height:26px;border-radius:50%;cursor:pointer;font-weight:800">✕</button>
        </div>
      </div>
      <div style="padding:10px">
        <form id="form-ytm-search" style="display:flex;gap:5px">
          <input name="q" value="${esc(state.ytmQuery)}" placeholder="Cari lagu, murottal, atau tempel link…" style="flex:1;min-height:33px;padding:5px 9px;font-size:12px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.1);color:#fff">
          <button type="submit" class="button small gold" style="min-height:33px;padding:4px 10px">${state.ytmSearching ? '…' : 'Cari'}</button>
        </form>
        <div style="margin-top:8px;border-radius:10px;overflow:hidden;background:#000">
          <iframe src="${esc(embedSrc)}" title="YouTube Music Player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;height:165px;border:0;display:block"></iframe>
        </div>
        <div class="ytm-results-list">
          ${state.ytmResults.map(tr => `
            <button type="button" class="ytm-track-item ${tr.id === state.ytmCurrentId ? 'active' : ''}" data-action="ytm-play-track" data-id="${esc(tr.id)}" data-title="${esc(tr.title)}">
              <span style="font-size:13px">${tr.id === state.ytmCurrentId ? '▶' : '♪'}</span>
              <span style="flex:1;min-width:0">
                <div style="font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tr.title)}</div>
                <div style="font-size:10px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tr.author)}</div>
              </span>
              <span style="font-size:10px;opacity:.8">${esc(tr.duration || '')}</span>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function hydrateMedia(root = document) {
  root.querySelectorAll('[data-file-path]').forEach(async el => {
    const path = el.getAttribute('data-file-path');
    if (!path || el.dataset.loadedPath === path) return;
    el.dataset.loadedPath = path;
    const url = await B.fileURL(path);
    if (!url) return;
    if (el.tagName === 'IMG' || el.tagName === 'VIDEO') {
      el.src = url;
      el.hidden = false;
    } else if (el.tagName === 'A') {
      el.href = url;
    }
  });
}

function computeIsAdmin() {
  if (!state.user) return false;
  return isAdminEmail(state.user.email) || state.profile?.role === 'admin';
}

function isApprovedMember() {
  return state.isAdmin || state.profile?.status === 'approved';
}

function activeEnrollments() {
  if (!state.user) return [];
  return state.enrollments.filter(e => e.userId === state.user.uid);
}

function myEnrollmentFor(programId) {
  return activeEnrollments().find(e => e.programId === programId) || null;
}

function renderAuthNav() {
  const nav = document.querySelector('#auth-nav');
  if (!nav) return;
  if (!state.user) {
    nav.innerHTML = `
      <button type="button" class="button ghost compact" data-action="login">Masuk</button>
      <button type="button" class="button light compact" data-action="register">Daftar</button>
    `;
    return;
  }
  const name = state.profile?.fullName || state.user.email?.split('@')[0] || 'Akun';
  const photo = state.profile?.photoPath || '';
  const unreadDm = state.directMessages.filter(m => m.toUid === state.user.uid && !m.readAtMs).length;
  nav.innerHTML = `
    <div class="account-dropdown">
      <button type="button" class="account-trigger" data-action="toggle-account-menu" aria-expanded="false">
        ${photo
          ? `<img class="account-avatar-mini" data-file-path="${esc(photo)}" alt="">`
          : `<span class="account-avatar-mini">${esc(initials(name))}</span>`}
        <span class="account-trigger-name">${esc(name)}</span>
        ${unreadDm ? `<span class="badge">${unreadDm}</span>` : ''}
        <span style="font-size:10px;opacity:.8">▾</span>
      </button>
      <div id="account-menu" class="account-menu" hidden>
        <div class="account-menu-header">
          ${photo
            ? `<img class="account-avatar-mini" data-file-path="${esc(photo)}" alt="" style="width:38px;height:38px">`
            : `<span class="account-avatar-mini" style="width:38px;height:38px;font-size:14px">${esc(initials(name))}</span>`}
          <div style="min-width:0">
            <strong style="display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}</strong>
            <small class="muted" style="display:block;font-size:11px">${esc(state.profile?.institution || state.user.email || '')}</small>
          </div>
        </div>
        <button type="button" class="account-menu-item" data-action="open-profile-modal"><span>👤 Profil & Foto Akun</span></button>
        <button type="button" class="account-menu-item" data-action="open-theme-modal"><span>🎨 Custom Tampilan Akun</span><span class="pill" style="font-size:10px">${esc(state.customTheme.label || 'Custom')}</span></button>
        <button type="button" class="account-menu-item" data-action="toggle-dark-mode"><span>🌓 Mode Malam (Shift)</span><span>${state.customTheme.darkMode ? 'Aktif' : 'Nonaktif'}</span></button>
        <button type="button" class="account-menu-item" data-action="change-password"><span>🔑 Ganti Password</span></button>
        <button type="button" id="dropdown-install-btn" class="account-menu-item" data-action="install-help"><span>📲 Instal / APK GitHub</span></button>
        <div class="account-menu-divider"></div>
        <button type="button" class="account-menu-item danger" data-action="logout"><span>🚪 Keluar</span></button>
      </div>
    </div>
  `;
  hydrateMedia(nav);
}

function renderLanding() {
  const s = state.settings || {};
  const logoEl = document.querySelector('#header-logo');
  const heroLogoEl = document.querySelector('#hero-logo');
  if (s.logoPath) {
    if (logoEl) logoEl.setAttribute('data-file-path', s.logoPath);
    if (heroLogoEl) heroLogoEl.setAttribute('data-file-path', s.logoPath);
    hydrateMedia(document);
  }
  const titleEl = document.querySelector('#hero-title');
  const descEl = document.querySelector('#hero-description');
  if (titleEl && s.heroTitle) titleEl.innerHTML = esc(s.heroTitle);
  if (descEl && s.heroDescription) descEl.textContent = s.heroDescription;

  const progEl = document.querySelector('#public-programs');
  if (progEl) {
    const active = state.programs.filter(p => p.active !== false);
    progEl.innerHTML = active.length ? active.map(p => `
      <div class="card">
        <div class="row spread" style="margin-bottom:4px">
          <strong>${esc(p.title)}</strong>
          <span class="pill">${esc(p.jp || 16)} JP</span>
        </div>
        <div class="muted" style="font-size:12.5px">${esc(p.category || 'Pelatihan Klinis')} · Jadwal: ${esc(p.schedule || 'Menyesuaikan')}</div>
        <div class="row spread" style="margin-top:8px">
          <strong style="color:var(--green)">${HauraFinance.programFee(p) > 0 ? money(HauraFinance.programFee(p)) : 'Gratis'}</strong>
          <button type="button" class="button small green" data-action="${state.user ? 'open-enroll-modal' : 'login'}" data-id="${esc(p.id)}">Daftar</button>
        </div>
      </div>
    `).join('') : '<p class="empty">Program pelatihan segera dibuka.</p>';
  }

  const newsEl = document.querySelector('#public-news');
  if (newsEl) {
    newsEl.innerHTML = state.news.length ? state.news.slice(0, 5).map(n => `
      <div class="card">
        <div class="row spread"><strong>${esc(n.title)}</strong><small class="muted">${fmtDate(n.createdAt)}</small></div>
        <p style="margin:6px 0 0;font-size:13px">${esc(n.body || '')}</p>
      </div>
    `).join('') : '<p class="empty">Belum ada pengumuman terbaru.</p>';
  }

  const chBox = document.querySelector('#public-charity');
  if (chBox) {
    const ch = s.charity || {};
    if (ch.enabled) {
      const recap = HauraFinance.calculateCharityRecap(state.donations, ch);
      chBox.hidden = false;
      chBox.innerHTML = `
        <div class="panel-heading"><h2>${esc(ch.title || 'Celengan Amal Haura')}</h2><button type="button" class="button small gold" data-action="open-charity">Salurkan Donasi</button></div>
        <div class="grid-3">
          <div class="card"><small class="muted">Terkumpul</small><strong style="display:block;font-size:16px;color:var(--green)">${money(recap.collected)}</strong></div>
          <div class="card"><small class="muted">Tersalurkan</small><strong style="display:block;font-size:16px">${money(recap.distributed)}</strong></div>
          <div class="card"><small class="muted">Saldo Amanah</small><strong style="display:block;font-size:16px;color:var(--gold)">${money(recap.balance)}</strong></div>
        </div>
      `;
    } else {
      chBox.hidden = true;
    }
  }
}

function renderTabs() {
  const nav = document.querySelector('#tabs');
  if (!nav) return;
  const unreadDm = state.directMessages.filter(m => m.toUid === state.user?.uid && !m.readAtMs).length;
  const pendingFinance = state.isAdmin
    ? (state.enrollments.reduce((s, e) => s + (e.payments || []).filter(p => p.status === 'pending').length, 0)
      + state.chatPayments.filter(p => p.status === 'pending').length
      + state.alkesOrders.filter(o => o.status === 'pending').length)
    : 0;

  const items = [
    { id: 'pelatihan', label: '🎓 Pelatihan' },
    { id: 'hailink', label: `💬 Hai Link${unreadDm ? ` (${unreadDm})` : ''}` },
    { id: 'modul', label: '📖 Modul Audio' },
    { id: 'evaluasi', label: '📝 Evaluasi' },
    { id: 'sbar', label: '🩺 Konsultasi SBAR' },
    { id: 'alkes', label: '🧰 PO Alkes' },
    { id: 'sertifikat', label: '🏅 Sertifikat & ID' },
    { id: 'amal', label: '🤲 Celengan Amal' }
  ];
  if (state.isAdmin) {
    items.push({ id: 'keuangan', label: `💳 Keuangan${pendingFinance ? ` (${pendingFinance})` : ''}` });
    items.push({ id: 'sistem', label: '⚙️ Sistem & Akademik' });
  }

  nav.innerHTML = items.map(it => `
    <button type="button" role="tab" aria-selected="${state.tab === it.id}" data-action="switch-tab" data-tab="${esc(it.id)}">${esc(it.label)}</button>
  `).join('');
}

function renderPortalHeading() {
  const box = document.querySelector('#portal-heading');
  if (!box) return;
  const p = state.profile || {};
  const myEnr = activeEnrollments();
  const myCerts = state.certificates.filter(c => c.userId === state.user?.uid && !c.recalled);
  const canChat = HauraFinance.canAccessChat(p, myEnr, state.isAdmin, state.settings, B.serverNow());

  box.innerHTML = `
    <div class="panel" style="margin:14px 0 11px;padding:13px 16px">
      <div class="row spread" style="flex-wrap:wrap;gap:10px">
        <div>
          <span class="eyebrow">${state.isAdmin ? 'ADMINISTRATOR UTAMA' : (p.status === 'approved' ? 'MEMBER TERVERIFIKASI' : 'AKUN TERDAFTAR')}</span>
          <h2 style="margin:5px 0 2px;font-size:18px">${esc(p.fullName || state.user?.email || 'Peserta')}</h2>
          <div class="muted" style="font-size:12px">${esc(p.institution || 'Haura Institute')} ${p.batch ? `· ${esc(p.batch)}` : ''}</div>
        </div>
        <div class="actions">
          <button type="button" class="button small light" data-action="open-theme-modal">🎨 Tema Akun</button>
          <button type="button" class="button small navy" data-action="open-profile-modal">Profil</button>
        </div>
      </div>
    </div>
    <div class="exec-kpi-strip">
      <div class="exec-kpi-card"><small>Pelatihan Diikuti</small><strong>${myEnr.length} Program</strong></div>
      <div class="exec-kpi-card"><small>Sertifikat Sah</small><strong>${myCerts.length} Dokumen</strong></div>
      <div class="exec-kpi-card"><small>Layanan SBAR</small><strong style="color:${canChat ? 'var(--green)' : 'var(--muted)'}">${canChat ? 'Aktif' : 'Nonaktif'}</strong></div>
      <div class="exec-kpi-card"><small>Tampilan Akun</small><strong>${esc(state.customTheme.label || 'Custom')}</strong></div>
    </div>
  `;
}

// ==========================================
// TAB 1: PELATIHAN
// ==========================================
function renderPelatihanTab() {
  const activePrograms = state.programs.filter(p => p.active !== false);
  const myEnr = activeEnrollments();

  return `
    <div class="panel-heading">
      <h2>Program Pelatihan Klinis</h2>
      ${state.isAdmin ? `<button type="button" class="button small green" data-action="open-program-modal">+ Tambah Pelatihan</button>` : `<span>${activePrograms.length} Program Tersedia</span>`}
    </div>
    <div class="grid-2">
      ${activePrograms.length ? activePrograms.map(p => {
        const enr = myEnrollmentFor(p.id);
        const fee = HauraFinance.programFee(p);
        const minDp = HauraFinance.programMinDp(p);
        const st = enr ? HauraFinance.statusLabel(enr) : null;
        return `
          <div class="card">
            <div class="row spread" style="margin-bottom:5px">
              <span class="pill">${esc(p.category || 'Workshop Klinis')} · ${esc(p.jp || 16)} JP</span>
              ${st ? `<span class="status ${st.code}">${esc(st.text)}</span>` : ''}
            </div>
            <h3 style="margin:4px 0;font-size:15.5px">${esc(p.title)}</h3>
            <p class="muted" style="margin:4px 0 8px;font-size:12.5px">${esc(p.description || 'Pelatihan praktik klinis terstandar.')}</p>
            <div style="font-size:12px;margin-bottom:8px">
              <div><b>Jadwal:</b> ${esc(p.schedule || 'Menyesuaikan')}</div>
              <div><b>Biaya:</b> <span style="color:var(--green);font-weight:800">${fee > 0 ? money(fee) : 'Gratis'}</span> ${fee > 0 && minDp < fee ? `(Min. DP ${money(minDp)})` : ''}</div>
            </div>
            <div class="actions">
              ${!enr ? `<button type="button" class="button small green" data-action="open-enroll-modal" data-id="${esc(p.id)}">Daftar Pelatihan</button>` : ''}
              ${enr && !HauraFinance.isPaidFull(enr) ? `<button type="button" class="button small gold" data-action="open-pay-installment" data-id="${esc(enr.id)}">Bayar / Lunasi (${money(HauraFinance.remainingBalance(enr))})</button>` : ''}
              ${enr && (enr.payments || []).some(x => x.status === 'confirmed') ? `<button type="button" class="button small light" data-action="view-enrollment-receipts" data-id="${esc(enr.id)}">🧾 Kuitansi</button>` : ''}
              ${state.isAdmin ? `<button type="button" class="button small outline" data-action="open-program-modal" data-id="${esc(p.id)}">Edit</button>` : ''}
            </div>
          </div>
        `;
      }).join('') : '<p class="empty">Belum ada program pelatihan aktif.</p>'}
    </div>
  `;
}

// ==========================================
// TAB 2: HAI LINK (KOMUNITAS, DM & WHATSAPP DIRECT)
// ==========================================
function renderHaiLinkTab() {
  const now = B.serverNow();
  const stories = state.communityPosts.filter(p => p.kind === 'story' && Number(p.expiresAtMs || 0) > now);
  const feeds = state.communityPosts.filter(p => p.kind !== 'story');
  const members = state.users.filter(u => u.id !== state.user?.uid);
  const selectedWaUser = members.find(u => u.id === state.waSelectedUid) || null;
  const effectiveWaPhone = state.waPhoneInput || selectedWaUser?.phone || '';

  return `
    <div class="panel-heading">
      <h2>Hai Link · Jejaring & Komunikasi Sejawat</h2>
      <div class="actions">
        <button type="button" class="button small gold" data-action="open-story-modal">+ Story 24 Jam</button>
      </div>
    </div>

    <div class="social-hub-bar">
      <span style="font-size:12px;font-weight:700">Koneksi Langsung:</span>
      <div class="actions">
        <button type="button" class="social-pill-btn wa" data-action="toggle-social-panel" data-platform="whatsapp">📱 WhatsApp Direct</button>
        <a href="https://www.instagram.com" target="_blank" rel="noopener" class="social-pill-btn ig">📸 Instagram</a>
        <a href="https://www.facebook.com" target="_blank" rel="noopener" class="social-pill-btn fb">🌐 Facebook</a>
      </div>
    </div>

    ${state.socialEmbedPlatform === 'whatsapp' ? `
      <div class="card" style="border-color:#22c55e;background:rgba(34,197,94,.06);margin-bottom:14px">
        <div class="row spread" style="margin-bottom:8px">
          <strong style="color:#15803d">📱 WhatsApp Direct Console (Web & Android APK)</strong>
          <button type="button" class="button small light" data-action="toggle-social-panel" data-platform="">Tutup</button>
        </div>
        <div class="grid-2">
          <div class="field" style="margin-bottom:6px">
            <label>Pilih Sejawat Terdaftar</label>
            <select id="wa-member-select">
              <option value="">-- Pilih Anggota / Ketik Nomor Manual --</option>
              ${members.map(m => `<option value="${esc(m.id)}" ${m.id === state.waSelectedUid ? 'selected' : ''}>${esc(m.fullName || m.email)} ${m.phone ? `(${esc(m.phone)})` : ''}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="margin-bottom:6px">
            <label>Nomor WhatsApp Tujuan</label>
            <input id="wa-phone-field" type="tel" value="${esc(effectiveWaPhone)}" placeholder="081234567890 atau 62812...">
          </div>
        </div>
        <div class="actions" style="margin:6px 0">
          <button type="button" class="button small light" data-action="wa-fill-tpl" data-tpl="Assalamualaikum sejawat, mohon konfirmasi jadwal pelatihan di Haura Institute.">Template Jadwal</button>
          <button type="button" class="button small light" data-action="wa-fill-tpl" data-tpl="Assalamualaikum, izin mengirimkan konfirmasi pembayaran program Haura Institute.">Template Pembayaran</button>
          <button type="button" class="button small light" data-action="wa-fill-tpl" data-tpl="Assalamualaikum sejawat, izin berdiskusi terkait kasus klinis / SBAR.">Template Klinis</button>
        </div>
        <div class="field" style="margin-bottom:8px">
          <label>Isi Pesan</label>
          <textarea id="wa-message-field" rows="2">${esc(state.waMessageInput)}</textarea>
        </div>
        <div class="actions">
          <button type="button" class="button small green" data-action="send-wa-direct">🚀 Buka Aplikasi WhatsApp</button>
          ${selectedWaUser ? `<button type="button" class="button small navy" data-action="open-dm" data-uid="${esc(selectedWaUser.id)}">💬 Chat di Portal (Tanpa Keluar)</button>` : ''}
        </div>
      </div>
    ` : ''}

    <div class="stories-strip">
      <button type="button" class="story-card" data-action="open-story-modal">
        <span class="story-mini-avatar">+</span>
        <strong style="font-size:11.5px">Buat Story</strong>
      </button>
      ${stories.map(st => `
        <button type="button" class="story-card has-story" data-action="view-story" data-id="${esc(st.id)}">
          ${st.imagePath ? `<img class="story-bg" data-file-path="${esc(st.imagePath)}" alt="">` : ''}
          <span class="story-mini-avatar">${esc(initials(st.authorName))}</span>
          <strong style="font-size:11px;line-height:1.2">${esc(st.authorName)}</strong>
        </button>
      `).join('')}
    </div>

    <div class="grid-2" style="grid-template-columns:minmax(0,1.35fr) minmax(0,.85fr)">
      <div>
        <form id="form-community-post" class="fb-composer">
          <div class="fb-composer-top">
            <span class="fb-composer-avatar">${esc(initials(state.profile?.fullName))}</span>
            <textarea name="text" rows="2" placeholder="Bagikan informasi klinis, jadwal jaga, atau diskusi sejawat…" required></textarea>
          </div>
          <div class="row spread" style="margin-top:8px;flex-wrap:wrap">
            <input type="file" name="photo" accept="image/*" style="max-width:220px;min-height:34px;padding:4px;font-size:12px">
            <button type="submit" class="button small green">Posting</button>
          </div>
        </form>

        ${feeds.length ? feeds.map(post => {
          const likes = Array.isArray(post.likes) ? post.likes : [];
          const liked = likes.includes(state.user?.uid);
          const comments = Array.isArray(post.comments) ? post.comments : [];
          const canDel = state.isAdmin || post.userId === state.user?.uid;
          return `
            <article class="feed-card">
              <div class="row spread">
                <div>
                  <strong>${esc(post.authorName || 'Sejawat')}</strong>
                  <div class="muted" style="font-size:11px">${esc(post.authorInstitution || '')} · ${fmtDate(post.createdAt)} ${fmtTime(post.createdAt)}</div>
                </div>
                ${canDel ? `<button type="button" class="text-button" style="color:var(--danger);font-size:11.5px" data-action="delete-post" data-id="${esc(post.id)}">Hapus</button>` : ''}
              </div>
              <p style="margin:8px 0 4px;white-space:pre-line">${esc(post.text || '')}</p>
              ${post.imagePath ? `<img class="feed-image" data-file-path="${esc(post.imagePath)}" alt="Lampiran">` : ''}
              <div class="feed-actions">
                <button type="button" class="feed-action-btn ${liked ? 'liked' : ''}" data-action="toggle-like" data-id="${esc(post.id)}">👍 Suka (${likes.length})</button>
                <button type="button" class="feed-action-btn" data-action="focus-comment" data-id="${esc(post.id)}">💬 Komentar (${comments.length})</button>
              </div>
              ${comments.length ? `
                <div style="margin-top:8px;padding-top:6px;border-top:1px dashed var(--border);display:flex;flex-direction:column;gap:5px">
                  ${comments.map(c => `<div style="font-size:12px"><b>${esc(c.authorName)}:</b> ${esc(c.text)}</div>`).join('')}
                </div>
              ` : ''}
              <form class="form-post-comment" data-id="${esc(post.id)}" style="display:flex;gap:6px;margin-top:8px">
                <input name="comment" placeholder="Tulis komentar…" style="min-height:34px;font-size:12.5px" required>
                <button type="submit" class="button small navy">Kirim</button>
              </form>
            </article>
          `;
        }).join('') : '<p class="empty">Belum ada kiriman di komunitas.</p>'}
      </div>

      <div>
        <div class="card">
          <div class="row spread" style="margin-bottom:8px">
            <strong style="font-size:13.5px">Sejawat & Anggota (${members.length})</strong>
            <span class="pill" style="font-size:10.5px">Online</span>
          </div>
          <div class="friends-grid-9">
            ${members.map(m => {
              const online = B.isUserOnline(m.id);
              return `
                <div class="friend-card-mini">
                  <div class="friend-avatar-wrap">
                    ${m.photoPath
                      ? `<img class="friend-avatar" data-file-path="${esc(m.photoPath)}" alt="">`
                      : `<div class="friend-avatar">${esc(initials(m.fullName))}</div>`}
                    <span class="online-dot ${online ? 'on' : ''}"></span>
                  </div>
                  <div class="friend-name">${esc(m.fullName || 'Member')}</div>
                  <div class="friend-meta">${esc(m.institution || '-')}</div>
                  <div class="friend-actions">
                    <button type="button" class="button navy" data-action="open-dm" data-uid="${esc(m.id)}">Chat</button>
                    ${m.phone ? `<button type="button" class="button green" data-action="quick-wa-member" data-uid="${esc(m.id)}">WA</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// TAB 3: MODUL AUDIO & E-BOOK
// ==========================================
function renderModulTab() {
  return `
    <div class="panel-heading">
      <h2>Modul Digital & Pembaca Suara</h2>
      ${state.isAdmin ? `<button type="button" class="button small green" data-action="open-ebook-upload-modal">+ Upload Modul HTML</button>` : `<span>${state.ebooks.length} Modul</span>`}
    </div>
    <div class="grid-3">
      ${state.ebooks.length ? state.ebooks.map(b => `
        <div class="card">
          <span class="pill" style="margin-bottom:6px">${esc(b.category || 'Modul Klinis')}</span>
          <h3 style="margin:4px 0;font-size:15px">${esc(b.title)}</h3>
          <p class="muted" style="font-size:12px;margin:4px 0 10px">${esc(b.description || 'Modul pembelajaran interaktif dengan dukungan suara otomatis.')}</p>
          <div class="actions">
            <button type="button" class="button small navy" data-action="open-ebook-reader" data-id="${esc(b.id)}">📖 Baca & Dengar</button>
            ${Number(b.physicalPrice || 0) > 0 ? `<button type="button" class="button small gold" data-action="order-physical-ebook" data-id="${esc(b.id)}">Cetak (${money(b.physicalPrice)})</button>` : ''}
          </div>
        </div>
      `).join('') : '<p class="empty">Belum ada modul digital tersedia.</p>'}
    </div>
  `;
}

// ==========================================
// TAB 4: EVALUASI
// ==========================================
function renderEvaluasiTab() {
  return `
    <div class="panel-heading">
      <h2>Evaluasi & Ujian Kompetensi</h2>
      ${state.isAdmin ? `<button type="button" class="button small green" data-action="open-eval-modal">+ Buat Evaluasi</button>` : `<span>${state.evaluations.length} Paket</span>`}
    </div>
    <div class="grid-2">
      ${state.evaluations.length ? state.evaluations.map(ev => {
        const sub = state.submissions.find(s => s.evaluationId === ev.id && s.userId === state.user?.uid);
        return `
          <div class="card">
            <div class="row spread">
              <strong>${esc(ev.title)}</strong>
              <span class="pill">${esc(ev.durationMinutes || 30)} Menit</span>
            </div>
            <p class="muted" style="font-size:12.5px;margin:6px 0">${esc(ev.description || 'Evaluasi pemahaman materi pelatihan.')}</p>
            ${sub ? `
              <div class="row spread" style="margin-top:8px">
                <span class="status approved">Nilai: ${esc(sub.score ?? 0)} / 100</span>
                <small class="muted">${fmtDate(sub.submittedAt)}</small>
              </div>
            ` : `
              <button type="button" class="button small green" style="margin-top:6px" data-action="start-evaluation" data-id="${esc(ev.id)}">Mulai Evaluasi</button>
            `}
          </div>
        `;
      }).join('') : '<p class="empty">Belum ada jadwal evaluasi aktif.</p>'}
    </div>
  `;
}

// ==========================================
// TAB 5: KONSULTASI SBAR
// ==========================================
function renderSbarTab() {
  const canChat = HauraFinance.canAccessChat(state.profile, activeEnrollments(), state.isAdmin, state.settings, B.serverNow());
  const admins = state.users.filter(u => isAdminEmail(u.email) || u.role === 'admin');
  const mentor = admins[0] || null;
  const price = Number(state.settings?.chatSubscriptionPrice || 25000);

  if (!canChat) {
    return `
      <div class="panel-heading"><h2>Konsultasi Klinis SBAR</h2><span class="status pending">Belum Aktif</span></div>
      <div class="card">
        <h3>Aktivasi Layanan Konsultasi SBAR</h3>
        <p class="muted" style="font-size:13px">Konsultasi kasus klinis terstruktur (Situation, Background, Assessment, Recommendation) langsung bersama mentor Haura Institute.</p>
        <div class="row spread" style="margin-top:10px">
          <strong style="font-size:16px;color:var(--green)">Biaya Akses: ${money(price)}</strong>
          <button type="button" class="button green" data-action="open-chat-sub-modal">Aktivasi Sekarang</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="panel-heading">
      <h2>Lembar Konsultasi SBAR</h2>
      ${mentor ? `<button type="button" class="button small navy" data-action="open-dm" data-uid="${esc(mentor.id)}">💬 Buka Ruang Chat Mentor</button>` : ''}
    </div>
    <form id="form-sbar-consult" class="card">
      <div class="grid-2">
        <div class="field"><label>S — Situation (Situasi Klinis Utama)</label><textarea name="situation" rows="2" placeholder="Keluhan utama, TTV terkini, kondisi akut…" required></textarea></div>
        <div class="field"><label>B — Background (Riwayat & Terapi)</label><textarea name="background" rows="2" placeholder="Riwayat penyakit, obat, tindakan yang sudah dilakukan…" required></textarea></div>
        <div class="field"><label>A — Assessment (Pengkajian Perawat)</label><textarea name="assessment" rows="2" placeholder="Analisis masalah keperawatan / risiko klinis…" required></textarea></div>
        <div class="field"><label>R — Recommendation (Usulan Tindakan)</label><textarea name="recommendation" rows="2" placeholder="Rencana kolaborasi atau evaluasi yang diharapkan…" required></textarea></div>
      </div>
      <button type="submit" class="button green">Kirim SBAR ke Mentor</button>
    </form>
  `;
}

// ==========================================
// TAB 6: PO ALKES
// ==========================================
function renderAlkesTab() {
  return `
    <div class="panel-heading">
      <h2>Pre-Order Alat Kesehatan & Instrumen</h2>
      ${state.isAdmin ? `<button type="button" class="button small green" data-action="open-alkes-modal">+ Tambah Item Alkes</button>` : `<span>${state.alkesItems.length} Produk</span>`}
    </div>
    <div class="grid-3">
      ${state.alkesItems.length ? state.alkesItems.map(it => `
        <div class="card">
          ${it.imagePath ? `<img data-file-path="${esc(it.imagePath)}" alt="" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:8px">` : ''}
          <strong>${esc(it.name)}</strong>
          <div class="muted" style="font-size:12px;margin:4px 0">${esc(it.description || '')}</div>
          <div class="row spread" style="margin-top:8px">
            <strong style="color:var(--green)">${money(it.price)}</strong>
            <button type="button" class="button small gold" data-action="order-alkes-item" data-id="${esc(it.id)}">Pesan</button>
          </div>
        </div>
      `).join('') : '<p class="empty">Katalog PO Alkes segera diperbarui.</p>'}
    </div>
  `;
}

// ==========================================
// TAB 7: SERTIFIKAT & ID CARD
// ==========================================
function renderSertifikatTab() {
  const myCerts = state.certificates.filter(c => c.userId === state.user?.uid && !c.recalled);
  const p = state.profile || {};
  const cfg = { ...DEFAULT_CERT_CONFIG, ...(state.settings?.certConfig || {}) };

  return `
    <div class="panel-heading">
      <h2>Sertifikat Kompetensi & Kartu Anggota</h2>
      <button type="button" class="button small navy" onclick="window.print()">🖨 Cetak Dokumen</button>
    </div>

    <div class="grid-2" style="margin-bottom:16px">
      <div class="idcard-stage">
        <div class="idcard-sheet">
          <div class="idcard-head">
            <img src="./assets/logo.png" alt="Logo" width="32" height="32" style="background:#fff;border-radius:6px;padding:2px">
            <div><strong style="font-size:13px;display:block">HAURA INSTITUTE</strong><small style="font-size:10px;color:var(--gold)">KARTU ANGGOTA RESMI</small></div>
          </div>
          <div class="idcard-body-vert">
            ${p.photoPath ? `<img class="idcard-photo" data-file-path="${esc(p.photoPath)}" alt="Foto">` : `<div class="idcard-photo" style="display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800">${esc(initials(p.fullName))}</div>`}
            <strong style="font-size:14px">${esc(p.fullName || 'Anggota Haura')}</strong>
            <small class="muted">${esc(p.institution || 'Institusi Kesehatan')}</small>
            <span class="pill" style="margin-top:4px">${esc(p.batch || 'Angkatan Aktif')}</span>
          </div>
          <div class="idcard-foot">
            <span>ID: ${esc((state.user?.uid || '').slice(0, 8).toUpperCase())}</span>
            <span>TERVERIFIKASI</span>
          </div>
        </div>
      </div>

      <div>
        ${myCerts.length ? myCerts.map(c => `
          <div class="card">
            <span class="status approved">Sertifikat Sah</span>
            <h3 style="margin:6px 0 4px">${esc(c.programTitle)}</h3>
            <div class="muted" style="font-size:12px">Nomor: <b>${esc(c.certificateNumber)}</b> · ${esc(c.jp || 16)} JP</div>
            <button type="button" class="button small green" style="margin-top:8px" data-action="preview-certificate" data-id="${esc(c.id)}">Lihat Sertifikat 2 Halaman</button>
          </div>
        `).join('') : '<div class="card"><p class="empty">Sertifikat akan muncul setelah pelatihan dinyatakan lulus.</p></div>'}
      </div>
    </div>

    ${myCerts.length ? renderCertificatePreviewHtml(myCerts[0], cfg) : ''}
  `;
}

function renderCertificatePreviewHtml(cert, cfg) {
  const comps = Array.isArray(cert.competencies) ? cert.competencies : [];
  return `
    <div class="cert-scroll">
      <span class="cert-page-badge">Halaman 1 — Sertifikat Utama</span>
      <div class="certificate frame-${esc(cfg.templateId || 'classic-gold')}" style="--cert-primary:${esc(cfg.primaryColor)};--cert-accent:${esc(cfg.accentColor)}">
        <div class="cert-header-logos">
          <img src="./assets/logo.png" alt="Logo" width="54" height="54">
          <div>
            <div style="font-size:11px;font-weight:700;letter-spacing:1px">${esc(cfg.orgTopLabel)}</div>
            <div style="font-size:20px;font-weight:800;color:${esc(cfg.primaryColor)}">${esc(cfg.orgName)}</div>
            <div style="font-size:11px;color:#475569">${esc(cfg.orgSubLabel)}</div>
          </div>
          <div style="font-size:11px;font-weight:700">No: ${esc(cert.certificateNumber)}</div>
        </div>
        <div>
          <h2 style="font-size:26px;letter-spacing:2px;margin:8px 0 4px;color:${esc(cfg.primaryColor)}">${esc(cfg.certTitle)}</h2>
          <div style="font-size:13px">${esc(cfg.certSubtitle)}</div>
          <div style="font-size:24px;font-weight:800;margin:8px 0;text-decoration:underline">${esc(cert.participantName)}</div>
          <div style="font-size:13.5px;max-width:620px;margin:0 auto">${esc(cfg.statementPrefix)} <b>${esc(cert.programTitle)}</b> (${esc(cert.jp || 16)} Jam Pelajaran).</div>
        </div>
        <div class="cert-bottom-grid">
          <div class="cert-sign-col">
            <div>${esc(cfg.partnerTitle || 'Penanggung Jawab')}</div>
            <div class="signature-space"></div>
            <strong>${esc(cfg.partnerName || 'Tim Akademik Haura')}</strong>
          </div>
          <div class="cert-center-media">
            ${cert.photoPath ? `<img class="cert-photo-3x4" data-file-path="${esc(cert.photoPath)}" alt="Foto">` : ''}
          </div>
          <div class="cert-sign-col">
            <div>${esc(cfg.cityName)}, ${fmtDate(cert.issuedAt)}</div>
            <div>${esc(cfg.directorTitle)}</div>
            <div class="signature-space"></div>
            <strong>${esc(cfg.directorName)}</strong>
            <small>${esc(cfg.directorNip)}</small>
          </div>
        </div>
      </div>

      ${comps.length ? `
        <div style="margin-top:14px">
          <span class="cert-page-badge back">Halaman 2 — Daftar Kompetensi</span>
          <div class="certificate certificate-back" style="--cert-primary:${esc(cfg.primaryColor)}">
            <div class="cert-back-header">
              <strong>${esc(cfg.backTitle)}</strong>
              <span>No: ${esc(cert.certificateNumber)}</span>
            </div>
            <table class="cert-comp-table">
              <thead><tr><th>No</th><th>Materi / Kompetensi Klinis</th><th>JP</th></tr></thead>
              <tbody>
                ${comps.map((c, idx) => `<tr><td>${idx + 1}</td><td>${esc(c.name || c)}</td><td>${esc(c.jp || 2)}</td></tr>`).join('')}
              </tbody>
            </table>
            <p style="font-size:11.5px;color:#475569;margin-top:12px">${esc(cfg.backNote)}</p>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// ==========================================
// TAB 8: CELENGAN AMAL
// ==========================================
function renderAmalTab() {
  const ch = state.settings?.charity || {};
  const recap = HauraFinance.calculateCharityRecap(state.donations, ch);
  return `
    <div class="panel-heading">
      <h2>${esc(ch.title || 'Celengan Amal Haura')}</h2>
      <button type="button" class="button small gold" data-action="open-charity">+ Salurkan Donasi</button>
    </div>
    <div class="grid-3" style="margin-bottom:14px">
      <div class="card"><small class="muted">Total Terkumpul</small><strong style="display:block;font-size:17px;color:var(--green)">${money(recap.collected)}</strong></div>
      <div class="card"><small class="muted">Total Tersalurkan</small><strong style="display:block;font-size:17px">${money(recap.distributed)}</strong></div>
      <div class="card"><small class="muted">Saldo Tersedia</small><strong style="display:block;font-size:17px;color:var(--gold)">${money(recap.balance)}</strong></div>
    </div>
    ${state.donations.map(d => `
      <div class="card row spread">
        <div>
          <strong>${esc(d.donorName || 'Hamba Allah')}</strong>
          <div class="muted" style="font-size:12px">${esc(d.note || 'Donasi Sosial')} · ${fmtDate(d.createdAt)}</div>
        </div>
        <div class="actions">
          <strong>${money(d.amount)}</strong>
          <span class="status ${d.status === 'confirmed' || d.status === 'distributed' ? 'approved' : 'pending'}">${esc(d.status)}</span>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada riwayat donasi.</p>'}
  `;
}

// ==========================================
// TAB 9: KEUANGAN (ADMIN)
// ==========================================
function renderKeuanganTab() {
  const recap = HauraFinance.calculateRecap(
    state.enrollments, state.chatPayments, state.alkesOrders, state.expenses,
    state.financeProgramFilter, state.accessPayments
  );

  const pendingPayments = [];
  for (const enr of state.enrollments) {
    for (const p of (enr.payments || [])) {
      if (p.status === 'pending') pendingPayments.push({ enr, p });
    }
  }

  return `
    <div class="panel-heading">
      <h2>Manajemen Keuangan & Kas</h2>
      <div class="actions">
        <button type="button" class="button small green" data-action="open-cash-modal">+ Pembayaran Tunai</button>
        <button type="button" class="button small danger" data-action="open-expense-modal">+ Catat Pengeluaran</button>
      </div>
    </div>

    <div class="grid-4" style="margin-bottom:14px">
      <div class="card"><small class="muted">Kas Masuk Sah</small><strong style="display:block;font-size:15.5px;color:var(--green)">${money(recap.confirmedCashIn)}</strong></div>
      <div class="card"><small class="muted">Piutang Peserta</small><strong style="display:block;font-size:15.5px;color:#b45309">${money(recap.remainingReceivables)}</strong></div>
      <div class="card"><small class="muted">Total Pengeluaran</small><strong style="display:block;font-size:15.5px;color:var(--danger)">${money(recap.totalExpense)}</strong></div>
      <div class="card"><small class="muted">Saldo Kas Bersih</small><strong style="display:block;font-size:15.5px">${money(recap.netCash)}</strong></div>
    </div>

    <h3 style="font-size:15px;margin:10px 0">Verifikasi Pembayaran Masuk (${pendingPayments.length})</h3>
    ${pendingPayments.length ? pendingPayments.map(({ enr, p }) => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap;gap:8px">
          <div>
            <strong>${esc(enr.participantName)}</strong> — ${esc(enr.programTitle)}
            <div class="muted" style="font-size:12px">Nominal: <b>${money(p.amount)}</b> · ${fmtDate(p.submittedAt)}</div>
          </div>
          <div class="actions">
            ${p.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(p.proofPath)}">Bukti</button>` : ''}
            <button type="button" class="button small green" data-action="confirm-payment" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}" data-decision="confirmed">Terima</button>
            <button type="button" class="button small danger" data-action="confirm-payment" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}" data-decision="rejected">Tolak</button>
          </div>
        </div>
      </div>
    `).join('') : '<p class="empty">Tidak ada pembayaran menunggu verifikasi.</p>'}
  `;
}

// ==========================================
// TAB 10: SISTEM & AKADEMIK (ADMIN)
// ==========================================
function renderSistemTab() {
  return `
    <div class="panel-heading">
      <h2>Sistem & Akademik</h2>
      <div class="actions">
        <button type="button" class="button small green" data-action="open-program-modal">+ Program Pelatihan</button>
        <button type="button" class="button small navy" data-action="open-issue-cert-modal">+ Terbitkan Sertifikat</button>
        <button type="button" class="button small gold" data-action="open-news-modal">+ Pengumuman</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="row spread" style="margin-bottom:8px">
          <strong>Daftar Program Pelatihan (${state.programs.length})</strong>
          <button type="button" class="button small green" data-action="open-program-modal">+ Baru</button>
        </div>
        ${state.programs.map(p => `
          <div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px">
            <div style="min-width:0">
              <strong style="display:block;font-size:13px">${esc(p.title)}</strong>
              <small class="muted">${esc(p.jp || 16)} JP · ${money(HauraFinance.programFee(p))}</small>
            </div>
            <div class="actions">
              <button type="button" class="button small outline" data-action="open-program-modal" data-id="${esc(p.id)}">Edit</button>
              <button type="button" class="button small danger" data-action="delete-program" data-id="${esc(p.id)}">Hapus</button>
            </div>
          </div>
        `).join('') || '<p class="empty">Belum ada program.</p>'}
      </div>

      <div class="card">
        <div class="row spread" style="margin-bottom:8px">
          <strong>Verifikasi Akun Member (${state.users.length})</strong>
        </div>
        <div style="max-height:340px;overflow-y:auto">
          ${state.users.map(u => `
            <div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px">
              <div style="min-width:0">
                <strong style="display:block;font-size:13px">${esc(u.fullName || u.email)}</strong>
                <small class="muted">${esc(u.institution || '-')} · ${esc(u.status || 'pending')}</small>
              </div>
              <div class="actions">
                ${u.status !== 'approved' ? `<button type="button" class="button small green" data-action="approve-user" data-uid="${esc(u.id)}">Setujui</button>` : '<span class="status approved">Aktif</span>'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="row spread">
        <strong>Cadangan Data & Pemulihan (JSON)</strong>
        <div class="actions">
          <button type="button" class="button small navy" data-action="export-backup">Unduh Backup JSON</button>
        </div>
      </div>
    </div>
  `;
}

// ==========================================
// FLOATING DM WIDGET
// ==========================================
function renderFloatingDm() {
  const box = document.querySelector('#floating-dm-container');
  if (!box) return;
  if (!state.dmOpen || !state.dmPeerUid || !state.user) {
    box.innerHTML = '';
    return;
  }
  const peer = state.users.find(u => u.id === state.dmPeerUid) || { id: state.dmPeerUid, fullName: 'Sejawat' };
  const thread = state.directMessages.filter(m =>
    (m.fromUid === state.user.uid && m.toUid === peer.id) ||
    (m.fromUid === peer.id && m.toUid === state.user.uid)
  );

  if (state.dmMinimized) {
    box.innerHTML = `
      <div class="floating-dm-widget minimized">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:var(--navy);color:#fff">
          <button type="button" data-action="dm-expand" style="background:none;border:0;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer">💬 ${esc(peer.fullName)}</button>
          <button type="button" data-action="close-dm" style="background:none;border:0;color:#fff;cursor:pointer">✕</button>
        </div>
      </div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="floating-dm-widget">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:var(--navy);color:#fff">
        <strong style="font-size:13px">💬 ${esc(peer.fullName)}</strong>
        <div style="display:flex;gap:6px">
          ${peer.phone ? `<button type="button" data-action="quick-wa-member" data-uid="${esc(peer.id)}" title="Lanjut di WhatsApp" style="background:#22c55e;border:0;color:#fff;padding:2px 7px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer">WA</button>` : ''}
          <button type="button" data-action="dm-minimize" style="background:none;border:0;color:#fff;cursor:pointer;font-weight:800">—</button>
          <button type="button" data-action="close-dm" style="background:none;border:0;color:#fff;cursor:pointer;font-weight:800">✕</button>
        </div>
      </div>
      <div style="padding:10px;height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;background:rgba(148,163,184,.06)">
        ${thread.length ? thread.map(m => {
          const mine = m.fromUid === state.user.uid;
          return `
            <div class="chat-bubble ${mine ? 'mine' : ''}">
              <div>${esc(m.text || '')}</div>
              <div class="chat-meta"><span>${fmtTime(m.createdAt)}</span>${mine ? `<span class="read-tick ${m.readAtMs ? 'read' : ''}">${m.readAtMs ? '✓✓' : '✓'}</span>` : ''}</div>
            </div>
          `;
        }).join('') : '<p class="empty" style="padding:16px">Mulai percakapan dengan sejawat.</p>'}
      </div>
      <form id="form-send-dm" style="display:flex;gap:6px;padding:8px;border-top:1px solid var(--border)">
        <input name="text" placeholder="Tulis pesan…" style="min-height:34px;font-size:12.5px" required>
        <button type="submit" class="button small green">Kirim</button>
      </form>
    </div>
  `;
}

function renderApp() {
  renderAuthNav();
  const landing = document.querySelector('#landing-view');
  const portal = document.querySelector('#portal-view');
  const lockView = document.querySelector('#subscription-lock-view');

  if (!state.user) {
    if (landing) landing.hidden = false;
    if (portal) portal.hidden = true;
    if (lockView) lockView.hidden = true;
    renderLanding();
    renderFloatingDm();
    renderYoutubeMusicPlayer();
    return;
  }

  const gate = HauraFinance.checkSubscriptionGate(state.profile, state.settings, B.serverNow(), state.isAdmin);
  if (gate.blocked) {
    if (landing) landing.hidden = true;
    if (portal) portal.hidden = true;
    if (lockView) {
      lockView.hidden = false;
      lockView.innerHTML = `
        <div class="panel" style="max-width:540px;margin:24px auto;text-align:center">
          <span class="eyebrow">AKTIVASI PORTAL</span>
          <h2 style="margin:10px 0 6px">${esc(gate.packageName)}</h2>
          <p class="muted">Aktifkan akses penuh pelatihan, modul audio, dan sertifikasi digital.</p>
          <strong style="display:block;font-size:22px;color:var(--green);margin:10px 0">${money(gate.price)}</strong>
          <button type="button" class="button green" data-action="open-access-sub-modal">Aktivasi Akses</button>
        </div>
      `;
    }
    return;
  }

  if (landing) landing.hidden = true;
  if (lockView) lockView.hidden = true;
  if (portal) portal.hidden = false;

  renderPortalHeading();
  renderTabs();
  const content = document.querySelector('#portal-content');
  if (content) {
    if (state.tab === 'pelatihan') content.innerHTML = renderPelatihanTab();
    else if (state.tab === 'hailink') content.innerHTML = renderHaiLinkTab();
    else if (state.tab === 'modul') content.innerHTML = renderModulTab();
    else if (state.tab === 'evaluasi') content.innerHTML = renderEvaluasiTab();
    else if (state.tab === 'sbar') content.innerHTML = renderSbarTab();
    else if (state.tab === 'alkes') content.innerHTML = renderAlkesTab();
    else if (state.tab === 'sertifikat') content.innerHTML = renderSertifikatTab();
    else if (state.tab === 'amal') content.innerHTML = renderAmalTab();
    else if (state.tab === 'keuangan' && state.isAdmin) content.innerHTML = renderKeuanganTab();
    else if (state.tab === 'sistem' && state.isAdmin) content.innerHTML = renderSistemTab();
    else content.innerHTML = renderPelatihanTab();
    hydrateMedia(content);
  }
  renderFloatingDm();
  renderYoutubeMusicPlayer();
}

function parseCompetencyLines(raw) {
  return String(raw || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const [name, jp] = line.split('|').map(x => x.trim());
      return { name, jp: Number(jp || 2) };
    });
}

// ==========================================
// MODAL HANDLERS (PROGRAM, CUSTOM THEME, PROFIL, DLL)
// ==========================================
function openProgramModal(programId = '') {
  const p = programId ? state.programs.find(x => x.id === programId) : null;
  const compLines = (p?.competencies || []).map(c => `${c.name || c} | ${c.jp || 2}`).join('\n');
  openModal(p ? 'Edit Program Pelatihan' : 'Tambah Program Pelatihan', `
    <form id="form-save-program">
      <input type="hidden" name="id" value="${esc(p?.id || '')}">
      <div class="field"><label>Judul Pelatihan</label><input name="title" value="${esc(p?.title || '')}" placeholder="Contoh: Workshop Perawatan Luka Modern" required></div>
      <div class="grid-2">
        <div class="field"><label>Kategori</label><input name="category" value="${esc(p?.category || 'Workshop Klinis')}" required></div>
        <div class="field"><label>Jumlah JP</label><input name="jp" type="number" min="1" value="${esc(p?.jp ?? 16)}" required></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Biaya Total (Rp)</label><input name="totalFee" type="number" min="0" value="${esc(HauraFinance.programFee(p))}" required></div>
        <div class="field"><label>Minimal DP (Rp)</label><input name="minDownPayment" type="number" min="0" value="${esc(p ? HauraFinance.programMinDp(p) : 150000)}" required></div>
      </div>
      <div class="field"><label>Jadwal & Lokasi</label><input name="schedule" value="${esc(p?.schedule || '')}" placeholder="Sabtu–Minggu · Gedung Haura Institute / Hybrid"></div>
      <div class="field"><label>Deskripsi Ringkas</label><textarea name="description" rows="2" placeholder="Tujuan & fokus keterampilan klinis…">${esc(p?.description || '')}</textarea></div>
      <div class="field"><label>Daftar Kompetensi (1 baris per materi: Nama Materi | JP)</label><textarea name="competenciesRaw" rows="3" placeholder="Pengkajian Luka Akut & Kronis | 4&#10;Teknik Debridement & Dressing | 6">${esc(compLines)}</textarea></div>
      <div class="actions" style="justify-content:flex-end">
        <button type="button" class="button light" data-action="close-modal">Batal</button>
        <button type="submit" class="button green">Simpan Program</button>
      </div>
    </form>
  `);
}

function openCustomThemeModal() {
  const t = state.customTheme;
  openModal('Custom Tampilan Akun', `
    <form id="form-save-theme">
      <p class="muted" style="font-size:12.5px;margin-top:0">Pengaturan ini tersimpan khusus untuk akun Anda dan aktif otomatis saat masuk.</p>
      <div class="field">
        <label>Pilih Preset Eksekutif</label>
        <div class="grid-2" style="gap:7px">
          ${Object.entries(CUSTOM_THEME_PRESETS).map(([key, pr]) => `
            <button type="button" class="button small light" data-action="apply-theme-preset" data-preset="${esc(key)}" style="justify-content:flex-start;border-left:5px solid ${esc(pr.primary)}">
              <span>${esc(pr.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>
      <div class="grid-3">
        <div class="field"><label>Warna Utama</label><input type="color" name="primary" value="${esc(t.primary)}"></div>
        <div class="field"><label>Warna Aksen</label><input type="color" name="accent" value="${esc(t.accent)}"></div>
        <div class="field"><label>Warna Highlight</label><input type="color" name="gold" value="${esc(t.gold)}"></div>
      </div>
      <div class="grid-3">
        <div class="field">
          <label>Gaya Huruf</label>
          <select name="font">
            <option value="sans" ${t.font === 'sans' ? 'selected' : ''}>Modern Sans</option>
            <option value="serif" ${t.font === 'serif' ? 'selected' : ''}>Executive Serif</option>
            <option value="compact" ${t.font === 'compact' ? 'selected' : ''}>Compact UI</option>
          </select>
        </div>
        <div class="field">
          <label>Kepadatan Layar</label>
          <select name="density">
            <option value="comfortable" ${t.density === 'comfortable' ? 'selected' : ''}>Nyaman</option>
            <option value="compact" ${t.density === 'compact' ? 'selected' : ''}>Kompak</option>
          </select>
        </div>
        <div class="field">
          <label>Kelengkungan Sudut (${Number(t.radius || 14)}px)</label>
          <input type="range" name="radius" min="6" max="24" value="${Number(t.radius || 14)}">
        </div>
      </div>
      <label class="row" style="margin-bottom:12px;font-size:13px;font-weight:700">
        <input type="checkbox" name="darkMode" ${t.darkMode ? 'checked' : ''}>
        <span>Aktifkan Mode Malam (Dark Executive Mode)</span>
      </label>
      <div class="actions" style="justify-content:flex-end">
        <button type="button" class="button light" data-action="close-modal">Tutup</button>
        <button type="submit" class="button green">Simpan Tampilan Akun</button>
      </div>
    </form>
  `);
}

function openProfileModal() {
  const p = state.profile || {};
  openModal('Profil & Foto Akun', `
    <form id="form-save-profile">
      <div class="field"><label>Nama Lengkap & Gelar</label><input name="fullName" value="${esc(p.fullName || '')}" required></div>
      <div class="grid-2">
        <div class="field"><label>Nomor WhatsApp</label><input name="phone" value="${esc(p.phone || '')}" placeholder="081234567890" required></div>
        <div class="field"><label>Angkatan / Batch</label><input name="batch" value="${esc(p.batch || '')}"></div>
      </div>
      <div class="field"><label>Institusi / RS / Kampus</label><input name="institution" value="${esc(p.institution || '')}" required></div>
      <div class="field"><label>Foto Profil (Opsional)</label><input type="file" name="photo" accept="image/*"></div>
      <button type="submit" class="button green" style="width:100%">Simpan Profil</button>
    </form>
  `);
}

function openEnrollModal(programId) {
  const p = state.programs.find(x => x.id === programId);
  if (!p) return;
  const fee = HauraFinance.programFee(p);
  const minDp = HauraFinance.programMinDp(p);
  openModal(`Daftar: ${p.title}`, `
    <form id="form-enroll-program">
      <input type="hidden" name="programId" value="${esc(p.id)}">
      <div class="card" style="margin-bottom:10px">
        <div><b>Biaya Pelatihan:</b> ${fee > 0 ? money(fee) : 'Gratis'}</div>
        ${fee > 0 ? `<div><b>Minimal Pembayaran Awal:</b> ${money(minDp)}</div>` : ''}
      </div>
      ${fee > 0 ? `
        <div class="field"><label>Nominal Transfer Sekarang (Rp)</label><input name="amount" type="number" min="${minDp}" max="${fee}" value="${fee}" required></div>
        <div class="field"><label>Bukti Transfer / QRIS</label><input name="proof" type="file" accept="image/*" required></div>
      ` : ''}
      <button type="submit" class="button green" style="width:100%">Konfirmasi Pendaftaran</button>
    </form>
  `);
}

// ==========================================
// EVENT DELEGATION
// ==========================================
document.addEventListener('click', async e => {
  const btn = e.target.closest('[data-action]');
  if (!btn) {
    const menu = document.querySelector('#account-menu');
    if (menu && !menu.hidden && !e.target.closest('.account-dropdown')) menu.hidden = true;
    return;
  }
  const action = btn.dataset.action;

  try {
    if (action === 'login') await B.login();
    else if (action === 'register') await B.register();
    else if (action === 'change-password') await B.changePassword();
    else if (action === 'logout') await B.logout();
    else if (action === 'install-help') await installHelp();
    else if (action === 'close-modal') closeModal();
    else if (action === 'toggle-account-menu') {
      const m = document.querySelector('#account-menu');
      if (m) m.hidden = !m.hidden;
    } else if (action === 'switch-tab') {
      state.tab = btn.dataset.tab;
      renderApp();
    } else if (action === 'quick-books') {
      if (!state.user) return B.login();
      state.tab = 'modul'; renderApp();
    } else if (action === 'quick-consult') {
      if (!state.user) return B.login();
      state.tab = 'sbar'; renderApp();
    } else if (action === 'open-ytm-player') {
      state.ytmOpen = true;
      state.ytmMinimized = false;
      renderYoutubeMusicPlayer();
    } else if (action === 'ytm-minimize') {
      state.ytmMinimized = true;
      renderYoutubeMusicPlayer();
    } else if (action === 'ytm-expand') {
      state.ytmMinimized = false;
      renderYoutubeMusicPlayer();
    } else if (action === 'close-ytm-player') {
      state.ytmOpen = false;
      renderYoutubeMusicPlayer();
    } else if (action === 'ytm-play-track') {
      state.ytmCurrentId = btn.dataset.id;
      state.ytmCurrentTitle = btn.dataset.title || 'YouTube Music';
      renderYoutubeMusicPlayer();
    } else if (action === 'toggle-social-panel') {
      state.socialEmbedPlatform = btn.dataset.platform || '';
      renderApp();
    } else if (action === 'wa-fill-tpl') {
      state.waMessageInput = btn.dataset.tpl || '';
      const area = document.querySelector('#wa-message-field');
      if (area) area.value = state.waMessageInput;
    } else if (action === 'send-wa-direct') {
      const phone = document.querySelector('#wa-phone-field')?.value || state.waPhoneInput;
      const msg = document.querySelector('#wa-message-field')?.value || state.waMessageInput;
      if (!normalizeWaPhone(phone)) return showToast('Masukkan nomor WhatsApp tujuan terlebih dahulu.');
      openWhatsAppSmart(phone, msg);
    } else if (action === 'quick-wa-member') {
      const member = state.users.find(u => u.id === btn.dataset.uid);
      if (!member?.phone) return showToast('Nomor WhatsApp sejawat belum tersedia.');
      openWhatsAppSmart(member.phone, `Assalamualaikum ${member.fullName || 'sejawat'}, salam dari portal Haura Institute.`);
    } else if (action === 'open-dm') {
      state.dmPeerUid = btn.dataset.uid;
      state.dmOpen = true;
      state.dmMinimized = false;
      renderFloatingDm();
      B.markDirectRead(state.dmPeerUid);
    } else if (action === 'dm-minimize') {
      state.dmMinimized = true; renderFloatingDm();
    } else if (action === 'dm-expand') {
      state.dmMinimized = false; renderFloatingDm();
    } else if (action === 'close-dm') {
      state.dmOpen = false; renderFloatingDm();
    } else if (action === 'open-program-modal') {
      openProgramModal(btn.dataset.id || '');
    } else if (action === 'delete-program') {
      if (!confirm('Hapus program pelatihan ini?')) return;
      await withBusy('Menghapus program…', () => B.deleteDoc(B.doc('programs', btn.dataset.id)));
      showToast('Program dihapus.');
    } else if (action === 'open-enroll-modal') {
      openEnrollModal(btn.dataset.id);
    } else if (action === 'open-theme-modal') {
      openCustomThemeModal();
    } else if (action === 'apply-theme-preset') {
      const pr = CUSTOM_THEME_PRESETS[btn.dataset.preset];
      if (pr) {
        state.customTheme = { ...pr };
        applyCustomTheme(state.customTheme);
        openCustomThemeModal();
      }
    } else if (action === 'toggle-dark-mode') {
      state.customTheme = { ...state.customTheme, darkMode: !state.customTheme.darkMode };
      applyCustomTheme(state.customTheme);
      const uid = state.user?.uid || '';
      try { localStorage.setItem(themeStorageKey(uid), JSON.stringify(state.customTheme)); } catch {}
      if (uid) B.setDoc(B.doc('users', uid), { uiTheme: state.customTheme }, { merge: true }).catch(() => {});
      renderApp();
    } else if (action === 'open-profile-modal') {
      openProfileModal();
    } else if (action === 'toggle-like') {
      await B.toggleLikePost(btn.dataset.id);
    } else if (action === 'delete-post') {
      await withBusy('Menghapus…', () => B.deleteCommunityContent({ mode: 'single', postId: btn.dataset.id }));
      showToast('Kiriman dihapus.');
    } else if (action === 'open-story-modal') {
      openModal('Buat Story 24 Jam', `
        <form id="form-create-story">
          <div class="field"><label>Teks Story</label><textarea name="text" rows="2" placeholder="Bagikan aktivitas klinis hari ini…" required></textarea></div>
          <div class="field"><label>Foto (Opsional)</label><input type="file" name="photo" accept="image/*"></div>
          <button type="submit" class="button gold" style="width:100%">Terbitkan Story</button>
        </form>
      `);
    } else if (action === 'view-story') {
      const st = state.communityPosts.find(x => x.id === btn.dataset.id);
      if (st) {
        openModal(st.authorName || 'Story', `
          ${st.imagePath ? `<img data-file-path="${esc(st.imagePath)}" style="width:100%;max-height:380px;object-fit:contain;border-radius:10px;margin-bottom:10px">` : ''}
          <p style="font-size:15px">${esc(st.text || '')}</p>
        `);
      }
    } else if (action === 'open-ebook-reader') {
      const book = state.ebooks.find(b => b.id === btn.dataset.id);
      if (!book) return;
      const html = await withBusy('Memuat modul…', () => B.readHtmlFile(book.htmlPath));
      if (!html) return showToast('Berkas modul tidak ditemukan.');
      document.querySelector('#ebook-reader-title').textContent = book.title;
      document.querySelector('#ebook-reader-frame').srcdoc = html;
      document.querySelector('#ebook-reader').style.display = 'flex';
    } else if (action === 'close-ebook') {
      window.speechSynthesis?.cancel();
      document.querySelector('#ebook-reader').style.display = 'none';
      document.querySelector('#ebook-reader-frame').srcdoc = '';
    } else if (action === 'tts-toggle') {
      const frame = document.querySelector('#ebook-reader-frame');
      const txt = frame?.contentDocument?.body?.innerText || '';
      if (!txt.trim()) return showToast('Teks modul kosong.');
      window.speechSynthesis?.cancel();
      const utt = new SpeechSynthesisUtterance(txt.slice(0, 12000));
      utt.lang = 'id-ID';
      utt.rate = Number(document.querySelector('#tts-rate')?.value || 1);
      window.speechSynthesis?.speak(utt);
      document.querySelector('#tts-pause-btn').hidden = false;
      document.querySelector('#tts-stop-btn').hidden = false;
    } else if (action === 'tts-pause') {
      if (window.speechSynthesis?.paused) window.speechSynthesis.resume();
      else window.speechSynthesis?.pause();
    } else if (action === 'tts-stop') {
      window.speechSynthesis?.cancel();
      document.querySelector('#tts-pause-btn').hidden = true;
      document.querySelector('#tts-stop-btn').hidden = true;
    } else if (action === 'approve-user') {
      await withBusy('Memverifikasi akun…', () => B.setUserAccess({ uid: btn.dataset.uid, status: 'approved' }));
      showToast('Akun member disetujui.');
    } else if (action === 'confirm-payment') {
      await withBusy('Memverifikasi pembayaran…', () =>
        B.confirmPayment(btn.dataset.enr, btn.dataset.pay, btn.dataset.decision)
      );
      showToast('Status pembayaran diperbarui.');
    } else if (action === 'view-proof') {
      openModal('Bukti Pembayaran', `<img data-file-path="${esc(btn.dataset.path)}" style="width:100%;border-radius:10px">`);
    } else if (action === 'export-backup') {
      const data = await withBusy('Menyiapkan cadangan…', () => B.exportBackup());
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `haura-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } else if (action === 'open-charity') {
      openModal('Salurkan Donasi Celengan Amal', `
        <form id="form-donate">
          <div class="field"><label>Nama Donatur</label><input name="donorName" value="${esc(state.profile?.fullName || '')}" placeholder="Hamba Allah"></div>
          <div class="field"><label>Nominal Donasi (Rp)</label><input name="amount" type="number" min="5000" value="50000" required></div>
          <div class="field"><label>Doa / Keterangan</label><input name="note" placeholder="Semoga berkah"></div>
          <div class="field"><label>Bukti Transfer (Opsional)</label><input name="proof" type="file" accept="image/*"></div>
          <button type="submit" class="button gold" style="width:100%">Kirim Donasi</button>
        </form>
      `);
    }
  } catch (err) {
    showToast(B.errorMessage(err), 4200);
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'wa-member-select') {
    state.waSelectedUid = e.target.value;
    const m = state.users.find(u => u.id === state.waSelectedUid);
    if (m?.phone) {
      state.waPhoneInput = m.phone;
      const inp = document.querySelector('#wa-phone-field');
      if (inp) inp.value = m.phone;
    }
  }
});

document.addEventListener('submit', async e => {
  const form = e.target;
  e.preventDefault();
  const fd = new FormData(form);

  try {
    if (form.id === 'form-ytm-search') {
      await searchYoutubeMusic(fd.get('q'));
    } else if (form.id === 'form-save-program') {
      const id = String(fd.get('id') || '').trim();
      const fee = Math.max(0, Number(fd.get('totalFee') || 0));
      const rawDp = Math.max(0, Number(fd.get('minDownPayment') || 0));
      const minDp = fee === 0 ? 0 : Math.min(rawDp, fee);
      const payload = {
        title: String(fd.get('title') || '').trim(),
        category: String(fd.get('category') || 'Workshop Klinis').trim(),
        jp: Math.max(1, Number(fd.get('jp') || 16)),
        totalFee: fee,
        price: fee,
        minDownPayment: minDp,
        schedule: String(fd.get('schedule') || '').trim(),
        description: String(fd.get('description') || '').trim(),
        competencies: parseCompetencyLines(fd.get('competenciesRaw')),
        active: true,
        updatedAt: new Date().toISOString()
      };
      const res = await withBusy('Menyimpan pelatihan…', () =>
        id ? B.setDoc(B.doc('programs', id), payload, { merge: true }) : B.addDoc(B.col('programs'), payload)
      );
      closeModal();
      renderApp();
      showToast(res?.queued
        ? 'Program tersimpan di perangkat & akan otomatis disinkronkan saat koneksi stabil.'
        : 'Program pelatihan berhasil disimpan.');
    } else if (form.id === 'form-save-theme') {
      const nextTheme = {
        label: 'Custom Akun',
        primary: fd.get('primary') || '#082740',
        accent: fd.get('accent') || '#087b4b',
        gold: fd.get('gold') || '#c6a44e',
        bg: state.customTheme.bg || '#f1f5f9',
        card: state.customTheme.card || '#ffffff',
        font: fd.get('font') || 'sans',
        density: fd.get('density') || 'comfortable',
        radius: Number(fd.get('radius') || 14),
        darkMode: fd.get('darkMode') === 'on'
      };
      state.customTheme = nextTheme;
      applyCustomTheme(nextTheme);
      const uid = state.user?.uid || '';
      try { localStorage.setItem(themeStorageKey(uid), JSON.stringify(nextTheme)); } catch {}
      if (uid) {
        await withBusy('Menyimpan tampilan akun…', () =>
          B.setDoc(B.doc('users', uid), { uiTheme: nextTheme }, { merge: true })
        );
      }
      closeModal();
      renderApp();
      showToast('Tampilan unik akun Anda disimpan.');
    } else if (form.id === 'form-save-profile') {
      const uid = state.user?.uid;
      if (!uid) return;
      let photoPath = state.profile?.photoPath || '';
      const photoFile = fd.get('photo');
      if (photoFile && photoFile.size > 0) {
        photoPath = await withBusy('Mengunggah foto…', () => B.uploadFile(`profiles/${uid}_${Date.now()}.webp`, photoFile));
      }
      await withBusy('Menyimpan profil…', () => B.setDoc(B.doc('users', uid), {
        fullName: fd.get('fullName'),
        phone: fd.get('phone'),
        batch: fd.get('batch'),
        institution: fd.get('institution'),
        photoPath
      }, { merge: true }));
      closeModal();
      showToast('Profil diperbarui.');
    } else if (form.id === 'form-enroll-program') {
      const programId = fd.get('programId');
      const amount = Number(fd.get('amount') || 0);
      const proofFile = fd.get('proof');
      let proofPath = '';
      if (proofFile && proofFile.size > 0) {
        proofPath = await withBusy('Mengunggah bukti…', () => B.uploadFile(`proofs/${state.user.uid}_${Date.now()}.webp`, proofFile));
      }
      await withBusy('Mendaftarkan pelatihan…', () => B.paidEnroll(programId, amount, proofPath));
      closeModal();
      showToast('Pendaftaran pelatihan berhasil dikirim.');
    } else if (form.id === 'form-community-post') {
      let imagePath = '';
      const file = fd.get('photo');
      if (file && file.size > 0) {
        imagePath = await withBusy('Mengunggah foto…', () => B.uploadFile(`community/${state.user.uid}_${Date.now()}.webp`, file));
      }
      await withBusy('Mengirim kiriman…', () => B.createCommunityPost({
        kind: 'post',
        text: fd.get('text'),
        imagePath,
        authorName: state.profile?.fullName || 'Sejawat',
        authorInstitution: state.profile?.institution || '',
        authorBatch: state.profile?.batch || '',
        authorPhotoPath: state.profile?.photoPath || ''
      }));
      form.reset();
      showToast('Kiriman diterbitkan.');
    } else if (form.id === 'form-create-story') {
      let imagePath = '';
      const file = fd.get('photo');
      if (file && file.size > 0) {
        imagePath = await withBusy('Mengunggah story…', () => B.uploadFile(`community/story_${state.user.uid}_${Date.now()}.webp`, file));
      }
      await withBusy('Menerbitkan story…', () => B.createCommunityPost({
        kind: 'story',
        text: fd.get('text'),
        imagePath,
        authorName: state.profile?.fullName || 'Sejawat',
        authorPhotoPath: state.profile?.photoPath || ''
      }));
      closeModal();
      showToast('Story aktif selama 24 jam.');
    } else if (form.classList.contains('form-post-comment')) {
      const postId = form.dataset.id;
      await B.commentPost(postId, fd.get('comment'), {
        name: state.profile?.fullName || 'Sejawat',
        photoPath: state.profile?.photoPath || ''
      });
      form.reset();
    } else if (form.id === 'form-send-dm') {
      await B.sendDirectMessage({ toUid: state.dmPeerUid, text: fd.get('text') });
      form.reset();
    } else if (form.id === 'form-sbar-consult') {
      const admins = state.users.filter(u => isAdminEmail(u.email) || u.role === 'admin');
      const mentorUid = admins[0]?.id;
      if (!mentorUid) return showToast('Mentor belum tersedia.');
      const msg = `[KONSULTASI SBAR]\nS: ${fd.get('situation')}\nB: ${fd.get('background')}\nA: ${fd.get('assessment')}\nR: ${fd.get('recommendation')}`;
      await withBusy('Mengirim SBAR…', () => B.sendDirectMessage({ toUid: mentorUid, text: msg }));
      form.reset();
      state.dmPeerUid = mentorUid;
      state.dmOpen = true;
      renderFloatingDm();
      showToast('Lembar SBAR terkirim ke mentor.');
    } else if (form.id === 'form-donate') {
      let proofPath = '';
      const file = fd.get('proof');
      if (file && file.size > 0) {
        proofPath = await withBusy('Mengunggah bukti…', () => B.uploadFile(`charity/${Date.now()}.webp`, file));
      }
      await withBusy('Mengirim donasi…', () => B.donate({
        donorName: fd.get('donorName') || 'Hamba Allah',
        amount: Number(fd.get('amount') || 0),
        note: fd.get('note') || '',
        proofPath
      }));
      closeModal();
      showToast('Terima kasih atas donasi Anda.');
    }
  } catch (err) {
    showToast(B.errorMessage(err), 4200);
  }
});

// ==========================================
// DATA SUBSCRIPTIONS & AUTH BOOTSTRAP
// ==========================================
function bindCollections() {
  state.unsubs.forEach(u => u());
  state.unsubs = [
    B.onSnapshot(B.doc('settings', 'public'), snap => {
      state.settings = snap.data() || {};
      renderApp();
    }),
    B.onSnapshot(B.col('programs'), snap => {
      state.programs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('news'), snap => {
      state.news = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('enrollments'), snap => {
      state.enrollments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('users'), snap => {
      state.users = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (state.user) {
        state.profile = state.users.find(u => u.id === state.user.uid) || state.profile;
        state.isAdmin = computeIsAdmin();
        if (state.profile?.uiTheme) {
          state.customTheme = loadCustomTheme(state.user.uid, state.profile.uiTheme);
          applyCustomTheme(state.customTheme);
        }
      }
      renderApp();
    }),
    B.onSnapshot(B.col('evaluations'), snap => {
      state.evaluations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('submissions'), snap => {
      state.submissions = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('ebooks'), snap => {
      state.ebooks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('certificates'), snap => {
      state.certificates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('communityPosts'), snap => {
      state.communityPosts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('directMessages'), snap => {
      state.directMessages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('donations'), snap => {
      state.donations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('chatPayments'), snap => {
      state.chatPayments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('alkesItems'), snap => {
      state.alkesItems = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('alkesOrders'), snap => {
      state.alkesOrders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    }),
    B.onSnapshot(B.col('expenses'), snap => {
      state.expenses = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      renderApp();
    })
  ];
}

applyCustomTheme(state.customTheme);
B.onAuth(user => {
  state.user = user;
  state.profile = user ? (state.users.find(u => u.id === user.uid) || null) : null;
  state.isAdmin = computeIsAdmin();
  state.customTheme = loadCustomTheme(user?.uid || '', state.profile?.uiTheme || null);
  applyCustomTheme(state.customTheme);
  renderApp();
});
bindCollections();
