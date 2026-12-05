import { B } from './backend.js';
import { HauraFinance } from './finance.js';
import { installHelp } from './pwa.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = v => HauraFinance.money(v);
const fmtDate = d => {
  if (!d) return '-';
  const dt = d?.toDate ? d.toDate() : new Date(d);
  return isNaN(dt) ? String(d) : dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};
const fmtTimeAgo = d => {
  if (!d) return '';
  const dt = d?.toDate ? d.toDate() : new Date(d);
  if (isNaN(dt)) return '';
  const diff = Math.max(1, Math.floor((B.serverNow() - dt.getTime()) / 1000));
  if (diff < 60) return 'Baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} mnt lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
};

/* ============================================================================
   AUTOMATIC DEVICE MODE DETECTOR (HP, TABLET, LAPTOP)
   ============================================================================ */
function syncDeviceMode() {
  const w = window.innerWidth || document.documentElement.clientWidth || 1024;
  const mode = w <= 640 ? 'mobile' : w <= 1024 ? 'tablet' : 'desktop';
  document.documentElement.dataset.device = mode;
  if (document.body) document.body.dataset.device = mode;
}
syncDeviceMode();
window.addEventListener('resize', syncDeviceMode, { passive: true });

/* ============================================================================
   GLOBAL BUSY / PROCESSING INDICATOR (POIN 10)
   ============================================================================ */
let busyDepth = 0;
function setBusy(active, text = 'Sedang memproses…') {
  const bar = $('#busy-indicator');
  const lbl = $('#busy-text');
  if (active) {
    busyDepth++;
    if (lbl) lbl.textContent = text;
    if (bar) bar.hidden = false;
  } else {
    busyDepth = Math.max(0, busyDepth - 1);
    if (busyDepth === 0 && bar) bar.hidden = true;
  }
}

async function withBusy(text, fn) {
  setBusy(true, text);
  try {
    return await fn();
  } finally {
    setBusy(false);
  }
}

const state = {
  user: null,
  profile: null,
  isAdmin: false,
  tab: 'hailink',
  settings: null,
  users: [],
  programs: [],
  news: [],
  schedules: [],
  enrollments: [],
  chatPayments: [],
  accessPayments: [],
  alkes: [],
  alkesOrders: [],
  ebooks: [],
  certificates: [],
  expenses: [],
  donations: [],
  evaluations: [],
  evaluationSubmissions: [],
  communityPosts: [],
  directMessages: [],
  sbarMessages: [],
  activeChatUid: '',
  activeDirectPeerUid: '',
  selectedIdCardUid: '',
  certSelectedBatch: '',
  certSelectedProgramId: '',
  certConfigProgramId: '',
  finSelectedBatch: '',
  bannerIdx: 0,
  dropdownOpen: false,
  activeExam: null,
  examAnswers: {},
  unsubs: []
};

let bannerTimer = null;
const resolvedUrlCache = new Map();

function toast(msg, ms = 3400) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.hidden = true; }, ms);
}

function showModal(title, html) {
  const dlg = $('#modal');
  if (!dlg) return;
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  hydrateImages($('#modal-body'));
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else {
    dlg.setAttribute('open', '');
  }
}

function closeModal() {
  const dlg = $('#modal');
  if (!dlg) return;
  if (typeof dlg.close === 'function' && dlg.open) dlg.close();
  else dlg.removeAttribute('open');
}

async function resolveImg(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  if (resolvedUrlCache.has(path)) return resolvedUrlCache.get(path);
  const url = await B.fileURL(path);
  if (url) resolvedUrlCache.set(path, url);
  return url || '';
}

function hydrateImages(root = document) {
  $$('[data-img-path]', root).forEach(async el => {
    const p = el.dataset.imgPath;
    if (!p || el.dataset.loadedPath === p) return;
    const url = await resolveImg(p);
    if (url) {
      el.dataset.loadedPath = p;
      if (el.tagName === 'IMG' || el.tagName === 'VIDEO') {
        el.src = url;
        el.hidden = false;
      } else {
        el.style.backgroundImage = `url("${url}")`;
      }
    }
  });
}

function initialsOf(name) {
  const parts = String(name || 'H').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'H';
}

function avatarHtml(userObj, size = 40, extraClass = '') {
  const name = userObj?.fullTitleName || userObj?.name || 'Anggota';
  if (userObj?.photoPath) {
    return `<img data-img-path="${esc(userObj.photoPath)}" src="./assets/logo.png" alt="${esc(name)}" class="${esc(extraClass)}" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;flex-shrink:0">`;
  }
  return `<div class="${esc(extraClass)}" style="width:${size}px;height:${size}px;border-radius:50%;background:var(--navy);color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:${Math.max(12, Math.round(size * 0.36))}px;flex-shrink:0">${esc(initialsOf(name))}</div>`;
}

/* ============================================================================
   MASTER ANGKATAN HELPER (POIN 10: BUAT ANGKATAN DULU -> DROPDOWN DI SEMUA FORM)
   ============================================================================ */
function getAllBatches() {
  const cmsBatches = Array.isArray(state.settings?.batches) ? state.settings.batches : [];
  const names = new Set();
  cmsBatches.forEach(b => {
    const nm = typeof b === 'string' ? b.trim() : String(b?.name || '').trim();
    if (nm) names.add(nm);
  });
  state.users.forEach(u => {
    const nm = String(u.batch || '').trim();
    if (nm) names.add(nm);
  });
  return [...names];
}

function renderBatchOptionsHtml(selected = '', includeEmptyLabel = '-- Pilih Angkatan --', includeAllOption = false) {
  const batches = getAllBatches();
  let html = '';
  if (includeAllOption) {
    html += `<option value="ALL" ${selected === 'ALL' ? 'selected' : ''}>Semua Angkatan (ALL)</option>`;
  } else if (includeEmptyLabel) {
    html += `<option value="">${esc(includeEmptyLabel)}</option>`;
  }
  batches.forEach(b => {
    html += `<option value="${esc(b)}" ${selected === b ? 'selected' : ''}>${esc(b)}</option>`;
  });
  return html;
}

function toEmbedVideoUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  const ytMatch = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&mute=1&rel=0`;
  const driveMatch = raw.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if (driveMatch) return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  return raw;
}

/* ============================================================================
   TOP NAVIGATION BAR (POIN 11: DROPDOWN POJOK KANAN + FOTO BIODATA OTOMATIS)
   ============================================================================ */
function renderAuthNav() {
  const nav = $('#auth-nav');
  if (!nav) return;
  if (!state.user) {
    nav.innerHTML = `
      <button type="button" class="button ghost compact" data-action="login">Masuk</button>
      <button type="button" class="button light compact" data-action="register">Daftar</button>
    `;
    return;
  }
  const p = state.profile || {};
  const displayName = p.fullTitleName || p.name || state.user.email || 'Akun';
  const shortName = String(displayName).split(',')[0].trim();
  const unreadDm = state.directMessages.filter(m => m.toUid === state.user.uid && !m.readAtMs).length;

  nav.innerHTML = `
    <div class="account-dropdown">
      <button type="button" class="account-trigger" data-action="toggle-account-menu" aria-expanded="${state.dropdownOpen ? 'true' : 'false'}">
        ${p.photoPath
          ? `<img data-img-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="Profil" class="account-avatar-mini">`
          : `<span class="account-avatar-mini">${esc(initialsOf(displayName))}</span>`}
        <span class="account-trigger-name">${esc(shortName)}</span>
        <span style="font-size:11px;opacity:.85">▾</span>
      </button>
      <div id="account-dropdown-menu" class="account-menu" ${state.dropdownOpen ? '' : 'hidden'}>
        <div class="account-menu-header">
          ${avatarHtml(p, 46, 'avatar-fallback')}
          <div style="min-width:0;flex:1">
            <div style="font-weight:800;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(displayName)}</div>
            <div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.institution || (state.isAdmin ? 'Administrator' : 'Peserta'))}</div>
          </div>
        </div>
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="profile">👤 Biodata & Pas Foto 3×4</button>
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="idcard">🪪 ID Card & Pengaturan</button>
        ${!state.isAdmin ? `<button type="button" class="account-menu-item" data-action="nav-tab" data-tab="certificates">🎓 Sertifikat Saya</button>` : ''}
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="directchat">💬 Pesan Langsung ${unreadDm ? `<span class="badge">${unreadDm}</span>` : ''}</button>
        <button type="button" class="account-menu-item" data-action="change-password">🔑 Ganti Password</button>
        ${state.isAdmin ? `<button type="button" class="account-menu-item" data-action="open-backup-modal">💾 Backup & Restore Data</button>` : ''}
        <div class="account-menu-divider"></div>
        <button type="button" class="account-menu-item danger" data-action="logout">🚪 Keluar</button>
      </div>
    </div>
  `;
  hydrateImages(nav);
}

/* ============================================================================
   LANDING PAGE & VIDEO BERANDA
   ============================================================================ */
async function renderPublic() {
  const cms = state.settings || {};
  $('#brand-text').textContent = cms.logoText || 'HAURA';
  if (cms.welcomeTitle) $('#hero-title').innerHTML = esc(cms.welcomeTitle).replace(/\n/g, '<br>');
  if (cms.welcomeText) $('#hero-description').textContent = cms.welcomeText;

  if (cms.logoPath) {
    const logoUrl = await resolveImg(cms.logoPath);
    if (logoUrl) {
      $('#header-logo').src = logoUrl;
      if (!cms.videoPath && !cms.videoUrl) $('#hero-logo').src = logoUrl;
    }
  }

  const videoEl = $('#hero-video');
  const iframeEl = $('#hero-iframe');
  const heroLogoEl = $('#hero-logo');
  if (cms.videoPath) {
    const vUrl = await resolveImg(cms.videoPath);
    if (vUrl && videoEl) {
      if (videoEl.src !== vUrl) {
        videoEl.src = vUrl;
        videoEl.load();
      }
      videoEl.hidden = false;
      if (iframeEl) iframeEl.hidden = true;
      if (heroLogoEl) heroLogoEl.hidden = true;
      videoEl.play().catch(() => {});
    }
  } else if (cms.videoUrl) {
    const emb = toEmbedVideoUrl(cms.videoUrl);
    if (emb && iframeEl) {
      if (iframeEl.src !== emb) iframeEl.src = emb;
      iframeEl.hidden = false;
      if (videoEl) videoEl.hidden = true;
      if (heroLogoEl) heroLogoEl.hidden = true;
    }
  } else {
    if (videoEl) { videoEl.pause(); videoEl.hidden = true; }
    if (iframeEl) iframeEl.hidden = true;
    if (heroLogoEl) heroLogoEl.hidden = false;
  }

  const banners = Array.isArray(cms.banners) ? cms.banners : [];
  const slider = $('#top-banner-slider');
  if (banners.length && slider) {
    slider.hidden = false;
    if (state.bannerIdx >= banners.length) state.bannerIdx = 0;
    const activeB = banners[state.bannerIdx];
    const bUrl = await resolveImg(activeB.imagePath || activeB.url);
    $('#banner-track').innerHTML = `
      <div style="position:relative;height:250px;background:#082740">
        ${bUrl ? `<img src="${esc(bUrl)}" alt="${esc(activeB.title || '')}" style="width:100%;height:100%;object-fit:cover;opacity:.85">` : ''}
        <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,39,64,.82),rgba(8,39,64,.25));display:flex;flex-direction:column;justify-content:center;padding:24px 48px;color:#fff">
          <h3 style="margin:0 0 6px;font-size:21px">${esc(activeB.title || 'Haura Institute')}</h3>
          <p style="margin:0;max-width:520px;font-size:13.5px;color:#e2e8f0">${esc(activeB.caption || '')}</p>
        </div>
      </div>
    `;
    $('#banner-dots').innerHTML = banners.map((_, i) => `<button type="button" class="banner-dot ${i === state.bannerIdx ? 'active' : ''}" data-action="banner-dot" data-idx="${i}"></button>`).join('');
    clearInterval(bannerTimer);
    bannerTimer = setInterval(() => {
      state.bannerIdx = (state.bannerIdx + 1) % banners.length;
      renderPublic();
    }, 6000);
  } else if (slider) {
    slider.hidden = true;
  }

  const progs = state.programs.filter(p => p.published && !p.archived);
  $('#public-programs').innerHTML = progs.length ? progs.map(p => {
    const fee = HauraFinance.programFee(p);
    const dp = HauraFinance.programMinDp(p);
    return `
      <div class="card">
        <div class="row spread">
          <strong>${esc(p.title)}</strong>
          <span class="pill">${fee > 0 ? money(fee) : 'Gratis'}</span>
        </div>
        <p class="muted" style="font-size:13.5px;margin:6px 0">${esc(p.description)}</p>
        <div class="row spread" style="margin-top:8px;flex-wrap:wrap">
          <small class="muted">${dp > 0 && dp < fee ? `DP Minimal: ${money(dp)}` : 'Pelatihan Terakreditasi'}</small>
          <button type="button" class="button small green" data-action="${state.user ? 'goto-programs' : 'register'}">${state.user ? 'Daftar Program' : 'Daftar'}</button>
        </div>
      </div>
    `;
  }).join('') : '<p class="empty">Belum ada program aktif.</p>';

  const news = state.news.filter(n => n.published);
  $('#public-news').innerHTML = news.length ? news.map(n => `
    <div class="card">
      <div class="row spread"><strong>${esc(n.title)}</strong><small class="muted">${fmtDate(n.createdAt)}</small></div>
      <p style="font-size:13.5px;margin:6px 0 0;white-space:pre-line">${esc(n.content)}</p>
    </div>
  `).join('') : '<p class="empty">Belum ada berita terbaru.</p>';

  const charitySec = $('#public-charity');
  if (cms.charity?.enabled !== false && charitySec) {
    charitySec.hidden = false;
    const recap = HauraFinance.calculateCharityRecap(state.donations, cms.charity);
    charitySec.innerHTML = `
      <div class="row spread" style="flex-wrap:wrap">
        <div>
          <span class="eyebrow green">SOSIAL & KEMANUSIAAN</span>
          <h3 style="margin:6px 0 4px">${esc(cms.charity?.title || 'Celengan Amal Haura')}</h3>
          <p class="muted" style="margin:0;font-size:13.5px">${esc(cms.charity?.description || 'Dana sosial kesehatan dan santunan masyarakat.')}</p>
        </div>
        <div class="row" style="flex-wrap:wrap">
          <div class="pill">Terkumpul: ${money(recap.collected)}</div>
          <div class="pill">Tersalurkan: ${money(recap.distributed)}</div>
          <button type="button" class="button green small" data-action="open-charity">Salurkan Amal</button>
        </div>
      </div>
    `;
  }
}

/* ============================================================================
   PORTAL UTAMA & TABS (CLEAN & ORGANIZED)
   ============================================================================ */
function renderPortal() {
  const landing = $('#landing-view');
  const lockView = $('#subscription-lock-view');
  const portal = $('#portal-view');

  if (!state.user) {
    landing.hidden = false;
    lockView.hidden = true;
    portal.hidden = true;
    renderPublic();
    return;
  }

  const p = state.profile || {};
  const gate = HauraFinance.checkSubscriptionGate(p, state.settings, B.serverNow(), state.isAdmin);
  if (gate.blocked) {
    landing.hidden = true;
    portal.hidden = true;
    lockView.hidden = false;
    renderSubscriptionLock(lockView, gate);
    return;
  }

  landing.hidden = true;
  lockView.hidden = true;
  portal.hidden = false;

  const isApproved = state.isAdmin || p.status === 'approved';
  const unreadDm = state.directMessages.filter(m => m.toUid === state.user.uid && !m.readAtMs).length;
  const onlineCount = Object.keys(B.getOnlineUids()).filter(uid => uid !== state.user.uid && B.isUserOnline(uid)).length;

  $('#portal-heading').innerHTML = `
    <div class="panel" style="margin-top:12px;padding:12px 16px">
      <div class="row spread" style="flex-wrap:wrap">
        <div class="row">
          ${avatarHtml(p, 46)}
          <div>
            <h2 style="margin:0;font-size:16.5px;color:var(--navy)">${esc(p.fullTitleName || p.name || state.user.email)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(p.institution || 'Haura Institute')} ${p.batch ? `· Angkatan ${esc(p.batch)}` : ''} · <span class="status ${isApproved ? 'approved' : 'pending'}">${state.isAdmin ? 'Admin' : (isApproved ? 'Aktif' : 'Menunggu Persetujuan')}</span></div>
          </div>
        </div>
        <div class="row" style="flex-wrap:wrap">
          <span class="pill" style="background:#dcfce7;color:#166534">● ${onlineCount} Online</span>
          <button type="button" class="button small light" data-action="sync-now" title="Segarkan Data">🔄 Sinkron</button>
        </div>
      </div>
    </div>
  `;
  hydrateImages($('#portal-heading'));

  if (!isApproved) {
    $('#tabs').innerHTML = `<button type="button" aria-selected="true">Menunggu Verifikasi</button>`;
    $('#portal-content').innerHTML = `
      <div class="card" style="text-align:center;padding:24px">
        <h3>Akun Sedang Diverifikasi</h3>
        <p class="muted">Pendaftaran Anda telah diterima dan sedang ditinjau oleh Admin Haura Institute. Silakan lengkapi biodata dan pas foto 3×4 sambil menunggu aktivasi.</p>
        <div style="max-width:520px;margin:16px auto;text-align:left" id="pending-profile-box"></div>
      </div>
    `;
    renderProfileTab($('#pending-profile-box'));
    return;
  }

  // Tab utama bersih & fokus pada alur kegiatan (Biodata, ID Card, Password ada di dropdown pojok kanan)
  const tabs = state.isAdmin ? [
    { id: 'hailink', label: '🌐 Hai Link' },
    { id: 'directchat', label: `💬 Pesan${unreadDm ? ` (${unreadDm})` : ''}` },
    { id: 'admin-users', label: '👥 Peserta & Angkatan' },
    { id: 'admin-programs', label: '📚 Program' },
    { id: 'admin-finance', label: '💰 Keuangan' },
    { id: 'admin-certs', label: '🎓 Sertifikat' },
    { id: 'admin-evals', label: '📝 Evaluasi' },
    { id: 'admin-ebooks', label: '📖 Modul & E-Book' },
    { id: 'admin-alkes', label: '🩺 Katalog & PO Alkes' },
    { id: 'chat', label: '🏥 Konsultasi SBAR' },
    { id: 'admin-cms', label: '⚙️ Pengaturan Portal' }
  ] : [
    { id: 'hailink', label: '🌐 Hai Link' },
    { id: 'directchat', label: `💬 Pesan${unreadDm ? ` (${unreadDm})` : ''}` },
    { id: 'programs', label: '📚 Pelatihan' },
    { id: 'evaluations', label: '📝 Evaluasi' },
    { id: 'ebooks', label: '📖 Modul & E-Book' },
    { id: 'certificates', label: '🎓 Sertifikat' },
    { id: 'alkes', label: '🩺 Alkes & PO' },
    { id: 'chat', label: '🏥 Konsultasi SBAR' }
  ];

  const extraViews = ['profile', 'idcard'];
  if (!tabs.some(t => t.id === state.tab) && !extraViews.includes(state.tab)) {
    state.tab = tabs[0].id;
  }

  $('#tabs').innerHTML = tabs.map(t => `<button type="button" data-action="nav-tab" data-tab="${t.id}" aria-selected="${state.tab === t.id}">${esc(t.label)}</button>`).join('');

  const el = $('#portal-content');
  if (state.tab === 'hailink') renderHaiLinkTab(el);
  else if (state.tab === 'directchat') renderDirectChatTab(el);
  else if (state.tab === 'idcard') renderIdCardTab(el);
  else if (state.tab === 'profile') renderProfileTab(el);
  else if (state.tab === 'programs') renderMemberProgramsTab(el);
  else if (state.tab === 'evaluations') renderMemberEvaluationsTab(el);
  else if (state.tab === 'ebooks') renderMemberEbooksTab(el);
  else if (state.tab === 'certificates') renderMemberCertificatesTab(el);
  else if (state.tab === 'alkes') renderMemberAlkesTab(el);
  else if (state.tab === 'chat') renderChatTab(el);
  else if (state.tab === 'admin-users') renderAdminUsersTab(el);
  else if (state.tab === 'admin-programs') renderAdminProgramsTab(el);
  else if (state.tab === 'admin-finance') renderAdminFinanceTab(el);
  else if (state.tab === 'admin-certs') renderAdminCertsTab(el);
  else if (state.tab === 'admin-evals') renderAdminEvalsTab(el);
  else if (state.tab === 'admin-ebooks') renderAdminEbooksTab(el);
  else if (state.tab === 'admin-alkes') renderAdminAlkesTab(el);
  else if (state.tab === 'admin-cms') renderAdminCmsTab(el);

  hydrateImages(el);
}

/* ============================================================================
   HAI LINK — KOMUNITAS SOSIAL MEDIA
   ============================================================================ */
function renderHaiLinkTab(el) {
  const p = state.profile || {};
  const now = B.serverNow();
  const activeStories = state.communityPosts
    .filter(x => x.kind === 'story' && Number(x.expiresAtMs || 0) > now)
    .sort((a, b) => (b.createdAt?.__hauraTime || '').localeCompare(a.createdAt?.__hauraTime || ''));

  const feedPosts = state.communityPosts
    .filter(x => x.kind !== 'story')
    .sort((a, b) => (b.createdAt?.__hauraTime || '').localeCompare(a.createdAt?.__hauraTime || ''));

  const approvedPeers = state.users.filter(u => u.status === 'approved');
  const onlinePeers = approvedPeers.filter(u => B.isUserOnline(u.id));

  el.innerHTML = `
    <div class="hailink-profile-card">
      <div class="hailink-cover" ${p.coverPath ? `data-img-path="${esc(p.coverPath)}"` : ''}>
        <div class="hailink-cover-actions">
          <label class="button small light" style="cursor:pointer;margin:0">
            📷 Ubah Banner
            <input type="file" accept="image/*" data-action="upload-cover" hidden>
          </label>
        </div>
      </div>
      <div class="hailink-profile-body">
        <div class="hailink-avatar-group">
          ${p.photoPath
            ? `<img data-img-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="" class="hailink-avatar">`
            : `<div class="hailink-avatar">${esc(initialsOf(p.fullTitleName || p.name))}</div>`}
          <div style="padding-bottom:4px">
            <h2 style="margin:0;font-size:19px;color:var(--navy)">${esc(p.fullTitleName || p.name || 'Anggota Haura')}</h2>
            <div style="font-size:12.5px;color:var(--muted)">${esc(p.institution || 'Haura Institute')} ${p.batch ? `· Angkatan ${esc(p.batch)}` : ''}</div>
            <div style="font-size:13px;margin-top:4px;color:var(--text)">${esc(p.bio || 'Anggota komunitas Hai Link — Haura Institute')}</div>
          </div>
        </div>
        <div class="row" style="flex-wrap:wrap">
          <button type="button" class="button small outline" data-action="edit-bio-modal">✏️ Edit Bio</button>
          <button type="button" class="button small green" data-action="nav-tab" data-tab="directchat">💬 Pesan (${onlinePeers.length} Online)</button>
        </div>
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <strong style="font-size:14px;color:var(--navy)">Story Hai Link (24 Jam)</strong>
      <small class="muted">${activeStories.length} story aktif</small>
    </div>
    <div class="stories-strip">
      <button type="button" class="story-card" data-action="open-story-composer">
        <div class="story-mini-avatar" style="background:var(--gold);color:var(--navy)">+</div>
        <div>
          <strong style="font-size:12px;display:block">Buat Story</strong>
          <small style="font-size:10.5px;opacity:.85">Foto / Status</small>
        </div>
      </button>
      ${activeStories.map(st => `
        <button type="button" class="story-card has-story" data-action="view-story" data-id="${esc(st.id)}">
          ${st.imagePath ? `<img class="story-bg" data-img-path="${esc(st.imagePath)}" src="./assets/logo.png" alt="">` : ''}
          <div class="story-mini-avatar">${esc(initialsOf(st.authorName))}</div>
          <div>
            <strong style="font-size:11.5px;display:block;line-height:1.2">${esc(String(st.authorName || '').split(',')[0])}</strong>
            <small style="font-size:10px;opacity:.85">${fmtTimeAgo(st.createdAt)}</small>
          </div>
        </button>
      `).join('')}
    </div>

    <form data-form="hailink-post" class="card" style="margin-bottom:16px">
      <div class="row" style="align-items:flex-start">
        ${avatarHtml(p, 40)}
        <div style="flex:1">
          <textarea name="text" rows="2" placeholder="Bagikan informasi klinis, pengalaman praktik, atau status hari ini…" style="min-height:64px"></textarea>
          <div class="row spread" style="margin-top:8px;flex-wrap:wrap">
            <label class="button small light" style="cursor:pointer;margin:0">
              🖼️ Tambah Foto
              <input type="file" name="photo" accept="image/*" hidden>
            </label>
            <div class="row">
              <label style="font-size:12.5px;display:flex;align-items:center;gap:5px"><input type="checkbox" name="asStory"> Jadikan Story (24 Jam)</label>
              <button type="submit" class="button small green">Kirim</button>
            </div>
          </div>
        </div>
      </div>
    </form>

    <div id="hailink-feed">
      ${feedPosts.length ? feedPosts.map(post => {
        const likes = Array.isArray(post.likes) ? post.likes : [];
        const liked = likes.includes(state.user.uid);
        const comments = Array.isArray(post.comments) ? post.comments : [];
        const canDel = state.isAdmin || post.userId === state.user.uid;
        return `
          <article class="feed-card">
            <div class="row spread">
              <div class="row">
                ${avatarHtml({ name: post.authorName, photoPath: post.authorPhotoPath }, 40)}
                <div>
                  <strong style="font-size:14px;color:var(--navy)">${esc(post.authorName)}</strong>
                  <div style="font-size:11.5px;color:var(--muted)">${esc(post.authorInstitution || 'Haura Institute')} ${post.authorBatch ? `· ${esc(post.authorBatch)}` : ''} · ${fmtTimeAgo(post.createdAt)}</div>
                </div>
              </div>
              <div class="row">
                ${post.userId !== state.user.uid ? `<button type="button" class="button small light" data-action="start-direct-chat" data-uid="${esc(post.userId)}">💬 Chat</button>` : ''}
                ${canDel ? `<button type="button" class="button small danger" data-action="delete-community-post" data-id="${esc(post.id)}" title="Hapus">🗑️</button>` : ''}
              </div>
            </div>
            ${post.text ? `<p style="margin:10px 0 0;white-space:pre-line;font-size:14px">${esc(post.text)}</p>` : ''}
            ${post.imagePath ? `<img class="feed-image" data-img-path="${esc(post.imagePath)}" src="./assets/logo.png" alt="Foto kiriman">` : ''}
            <div class="feed-actions">
              <button type="button" class="feed-action-btn ${liked ? 'liked' : ''}" data-action="toggle-like" data-id="${esc(post.id)}">
                ${liked ? '👍 Disukai' : '👍 Suka'} (${likes.length})
              </button>
              <button type="button" class="feed-action-btn" data-action="focus-comment" data-id="${esc(post.id)}">
                💬 Komentar (${comments.length})
              </button>
            </div>
            ${comments.length ? `
              <div style="margin-top:10px;padding-top:8px;border-top:1px solid #f1f5f9;display:flex;flex-direction:column;gap:6px">
                ${comments.map(c => `
                  <div style="background:#f8fafc;padding:7px 11px;border-radius:10px;font-size:12.5px">
                    <strong style="color:var(--navy)">${esc(c.authorName)}</strong> <small class="muted">· ${fmtTimeAgo(c.createdAt)}</small>
                    <div style="margin-top:2px">${esc(c.text)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <form data-form="comment-post" data-id="${esc(post.id)}" class="row" style="margin-top:8px">
              <input name="text" placeholder="Tulis komentar…" required maxlength="1000" style="min-height:38px;padding:7px 12px;font-size:13px">
              <button type="submit" class="button small navy" style="min-height:38px">Kirim</button>
            </form>
          </article>
        `;
      }).join('') : '<p class="empty">Belum ada kiriman di Hai Link. Jadilah yang pertama berbagi informasi hari ini.</p>'}
    </div>
  `;
}

/* ============================================================================
   PESAN ANTAR AKUN
   ============================================================================ */
function renderDirectChatTab(el) {
  const myUid = state.user.uid;
  const peers = state.users
    .filter(u => u.id !== myUid && u.status === 'approved')
    .sort((a, b) => {
      const aOn = B.isUserOnline(a.id) ? 1 : 0;
      const bOn = B.isUserOnline(b.id) ? 1 : 0;
      if (bOn !== aOn) return bOn - aOn;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });

  if (!state.activeDirectPeerUid && peers.length) state.activeDirectPeerUid = peers[0].id;
  const activePeer = peers.find(u => u.id === state.activeDirectPeerUid) || null;
  if (activePeer) B.markDirectRead(activePeer.id);

  const threadMsgs = activePeer
    ? state.directMessages
        .filter(m => (m.fromUid === myUid && m.toUid === activePeer.id) || (m.fromUid === activePeer.id && m.toUid === myUid))
        .sort((a, b) => (a.createdAt?.__hauraTime || '').localeCompare(b.createdAt?.__hauraTime || ''))
    : [];

  el.innerHTML = `
    <div class="panel-heading">
      <h2>Pesan Langsung</h2>
      <span class="pill" style="background:#dcfce7;color:#166534">● ${peers.filter(u => B.isUserOnline(u.id)).length} Online</span>
    </div>
    <div class="chat-layout">
      <div class="chat-sidebar">
        <input type="search" id="chat-peer-search" placeholder="Cari anggota…" style="min-height:38px;margin-bottom:8px;font-size:13px">
        <div id="chat-peer-list">
          ${peers.map(peer => {
            const isOn = B.isUserOnline(peer.id);
            const unread = state.directMessages.filter(m => m.fromUid === peer.id && m.toUid === myUid && !m.readAtMs).length;
            return `
              <button type="button" class="chat-peer-btn ${peer.id === state.activeDirectPeerUid ? 'active' : ''}" data-action="select-direct-peer" data-uid="${esc(peer.id)}" data-name="${esc((peer.fullTitleName || peer.name || '').toLowerCase())}">
                <div style="position:relative">
                  ${avatarHtml(peer, 36)}
                  <span class="online-dot ${isOn ? 'on' : ''}" style="position:absolute;right:0;bottom:0"></span>
                </div>
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(peer.fullTitleName || peer.name)}</div>
                  <div style="font-size:11px;color:${isOn ? '#16a34a' : 'var(--muted)'}">${isOn ? 'Online' : (peer.institution || 'Offline')}</div>
                </div>
                ${unread ? `<span class="badge">${unread}</span>` : ''}
              </button>
            `;
          }).join('') || '<p class="empty">Belum ada anggota lain.</p>'}
        </div>
      </div>

      <div class="chat-thread-box">
        ${activePeer ? `
          <div style="padding:10px 14px;border-bottom:1px solid var(--border);background:#fff;display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div class="row">
              ${avatarHtml(activePeer, 36)}
              <div>
                <strong style="font-size:14px;display:block">${esc(activePeer.fullTitleName || activePeer.name)}</strong>
                <small style="color:${B.isUserOnline(activePeer.id) ? '#16a34a' : 'var(--muted)'};font-weight:600">
                  ${B.isUserOnline(activePeer.id) ? '● Online' : `Offline · ${activePeer.institution || 'Haura Institute'}`}
                </small>
              </div>
            </div>
          </div>
          <div class="chat-messages-scroll" id="direct-messages-scroll">
            ${threadMsgs.length ? threadMsgs.map(m => {
              const mine = m.fromUid === myUid;
              const isRead = Number(m.readAtMs || 0) > 0;
              return `
                <div class="chat-bubble ${mine ? 'mine' : 'theirs'}">
                  ${m.text ? `<div style="white-space:pre-line">${esc(m.text)}</div>` : ''}
                  ${m.imagePath ? `<img data-img-path="${esc(m.imagePath)}" src="./assets/logo.png" alt="Lampiran" style="max-width:210px;border-radius:8px;margin-top:6px">` : ''}
                  <div class="chat-meta">
                    <span>${fmtTimeAgo(m.createdAt)}</span>
                    ${mine ? `<span class="read-tick ${isRead ? 'read' : ''}">${isRead ? '✓✓ Dibaca' : '✓ Terkirim'}</span>` : ''}
                  </div>
                </div>
              `;
            }).join('') : '<p class="empty" style="margin:auto">Mulai percakapan dengan mengirim pesan pertama.</p>'}
          </div>
          <form data-form="send-direct-msg" style="padding:10px;border-top:1px solid var(--border);background:#fff;display:flex;gap:8px;align-items:center">
            <label class="button small light" style="margin:0;cursor:pointer" title="Kirim Foto">
              📷
              <input type="file" name="photo" accept="image/*" hidden>
            </label>
            <input name="text" placeholder="Tulis pesan…" autocomplete="off" style="min-height:40px">
            <button type="submit" class="button small green" style="min-height:40px">Kirim</button>
          </form>
        ` : '<p class="empty" style="margin:auto">Pilih anggota untuk memulai percakapan.</p>'}
      </div>
    </div>
  `;

  const scroller = $('#direct-messages-scroll');
  if (scroller) scroller.scrollTop = scroller.scrollHeight;

  const searchInput = $('#chat-peer-search');
  if (searchInput) {
    searchInput.oninput = () => {
      const q = searchInput.value.trim().toLowerCase();
      $$('.chat-peer-btn').forEach(btn => {
        btn.style.display = (!q || (btn.dataset.name || '').includes(q)) ? 'flex' : 'none';
      });
    };
  }
}

/* ============================================================================
   KONSULTASI SBAR
   ============================================================================ */
function renderChatTab(el) {
  const p = state.profile || {};
  const cms = state.settings || {};
  const unlocked = HauraFinance.canAccessChat(p, state.enrollments, state.isAdmin);

  if (!unlocked) {
    const fee = Number(cms.chatFee || 50000);
    const dur = cms.chatDurationLabel || '30 Hari';
    const pendingPay = state.chatPayments.find(x => x.userId === state.user.uid && x.status === 'pending');

    el.innerHTML = `
      <div class="panel-heading"><h2>Konsultasi Klinis SBAR</h2><span class="status rejected">🔒 Terkunci</span></div>
      <div class="card" style="max-width:540px;margin:16px auto;text-align:center;padding:22px">
        <div style="font-size:38px;margin-bottom:8px">🔒</div>
        <h3 style="margin:0 0 8px;color:var(--navy)">Layanan Konsultasi Terkunci</h3>
        <p class="muted" style="margin:0 0 14px">Aktifkan paket langganan konsultasi klinis SBAR bersama instruktur Haura Institute.</p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:12px;margin-bottom:14px">
          <div style="font-size:12.5px;color:var(--muted)">Biaya Langganan (${esc(dur)})</div>
          <div style="font-size:22px;font-weight:800;color:var(--green)">${money(fee)}</div>
        </div>
        ${cms.qrisPath ? `<img data-img-path="${esc(cms.qrisPath)}" src="./assets/logo.png" alt="QRIS" style="max-width:210px;border-radius:12px;border:1px solid var(--border);margin:0 auto 12px;display:block">` : ''}
        ${cms.paymentInfo ? `<div style="background:#f8fafc;padding:10px;border-radius:10px;font-size:13px;margin-bottom:12px;white-space:pre-line">${esc(cms.paymentInfo)}</div>` : ''}
        ${pendingPay ? `
          <div class="status pending" style="padding:10px 16px;font-size:13px">Bukti pembayaran Anda sedang diverifikasi Admin.</div>
        ` : `
          <form data-form="subscribe-chat" style="text-align:left">
            <div class="field"><label>Unggah Bukti Pembayaran (JPG/PNG)</label><input type="file" name="proof" accept="image/*" required></div>
            <button type="submit" class="button green" style="width:100%">Ajukan Aktivasi Konsultasi</button>
          </form>
        `}
      </div>
    `;
    return;
  }

  const threadUid = state.isAdmin ? (state.activeChatUid || state.users.find(u => u.id !== state.user.uid)?.id || state.user.uid) : state.user.uid;
  if (state.isAdmin && threadUid !== state.activeChatUid) {
    state.activeChatUid = threadUid;
    subscribeAdminSbar(threadUid);
  }

  el.innerHTML = `
    <div class="panel-heading"><h2>Konsultasi Klinis SBAR</h2><span class="status approved">Aktif</span></div>
    ${state.isAdmin ? `
      <div class="field">
        <label>Pilih Peserta Konsultasi</label>
        <select id="admin-sbar-user-select">
          ${state.users.filter(u => u.id !== state.user.uid).map(u => `<option value="${esc(u.id)}" ${u.id === threadUid ? 'selected' : ''}>${esc(u.fullTitleName || u.name)} (${esc(u.institution || '-')})</option>`).join('')}
        </select>
      </div>
    ` : ''}
    <div style="background:#f1f5f9;border:1px solid var(--border);border-radius:12px;padding:14px;max-height:350px;overflow-y:auto;margin-bottom:14px;display:flex;flex-direction:column;gap:10px">
      ${state.sbarMessages.length ? state.sbarMessages.map(m => {
        const isMine = m.senderId === state.user.uid;
        return `
          <div class="chat-bubble ${isMine ? 'mine' : 'theirs'}" style="max-width:86%">
            <div style="font-size:11px;font-weight:700;opacity:.85;margin-bottom:4px">${m.senderRole === 'admin' ? 'Instruktur / Admin' : 'Peserta'} · ${fmtTimeAgo(m.createdAt)}</div>
            ${m.kind === 'sbar' && m.sbar ? `
              <div style="font-size:13px">
                <div><b>S (Situation):</b> ${esc(m.sbar.s)}</div>
                <div><b>B (Background):</b> ${esc(m.sbar.b)}</div>
                <div><b>A (Assessment):</b> ${esc(m.sbar.a)}</div>
                <div><b>R (Recommendation):</b> ${esc(m.sbar.r)}</div>
              </div>
            ` : `<div style="white-space:pre-line">${esc(m.text)}</div>`}
          </div>
        `;
      }).join('') : '<p class="empty">Belum ada riwayat konsultasi SBAR.</p>'}
    </div>
    <form data-form="send-sbar" data-thread-uid="${esc(threadUid)}">
      ${state.isAdmin ? `
        <div class="field"><label>Balasan Instruktur</label><textarea name="text" required placeholder="Tulis jawaban atau arahan klinis…"></textarea></div>
      ` : `
        <div class="grid-2">
          <div class="field"><label>S — Situation</label><textarea name="s" required></textarea></div>
          <div class="field"><label>B — Background</label><textarea name="b" required></textarea></div>
          <div class="field"><label>A — Assessment</label><textarea name="a" required></textarea></div>
          <div class="field"><label>R — Recommendation</label><textarea name="r" required></textarea></div>
        </div>
      `}
      <button type="submit" class="button green">Kirim Konsultasi</button>
    </form>
  `;

  const sel = $('#admin-sbar-user-select');
  if (sel) {
    sel.onchange = () => {
      state.activeChatUid = sel.value;
      subscribeAdminSbar(sel.value);
    };
  }
}

/* ============================================================================
   ID CARD & PENGATURAN (DIAKSES DARI DROPDOWN POJOK KANAN)
   ============================================================================ */
function renderIdCardTab(el) {
  const cms = state.settings || {};
  const globalCfg = cms.idCardConfig || {};
  const targetUser = (state.isAdmin && state.selectedIdCardUid)
    ? (state.users.find(u => u.id === state.selectedIdCardUid) || state.profile)
    : (state.profile || {});
  const userCfg = targetUser.idCardConfig || {};

  const orient = userCfg.orientation || globalCfg.orientation || 'vertical';
  const primary = userCfg.primaryColor || globalCfg.primaryColor || '#082740';
  const accent = userCfg.accentColor || globalCfg.accentColor || '#c6a44e';
  const instTitle = globalCfg.institutionTitle || 'HAURA INSTITUTE';
  const subTitle = globalCfg.subtitle || 'KARTU TANDA ANGGOTA';
  const validity = globalCfg.validityText || 'Berlaku Selama Terdaftar Aktif';
  const showStr = userCfg.showStr !== false;
  const showBatch = userCfg.showBatch !== false;
  const showBlood = userCfg.showBlood === true;
  const memberCode = 'HI-' + String(targetUser.id || '000000').slice(0, 8).toUpperCase();

  el.innerHTML = `
    <div class="panel-heading">
      <h2>ID Card & Pengaturan</h2>
      <div class="row">
        <span class="pill">${orient === 'horizontal' ? 'Horizontal' : 'Vertikal'}</span>
        <button type="button" class="button small light" data-action="nav-tab" data-tab="hailink">← Kembali</button>
      </div>
    </div>

    ${state.isAdmin ? `
      <div class="field">
        <label>Pilih Anggota untuk Pratinjau / Cetak ID Card</label>
        <select id="admin-idcard-user-select">
          ${state.users.map(u => `<option value="${esc(u.id)}" ${u.id === targetUser.id ? 'selected' : ''}>${esc(u.fullTitleName || u.name)} (${esc(u.batch || 'Umum')})</option>`).join('')}
        </select>
      </div>
    ` : ''}

    <div class="grid-2" style="align-items:start">
      <div>
        <div class="idcard-stage">
          <div id="idcard-preview-box" class="idcard-sheet ${orient === 'horizontal' ? 'orient-horizontal' : ''}" style="--id-primary:${esc(primary)};--id-accent:${esc(accent)}" ${globalCfg.bgImagePath ? `data-img-path="${esc(globalCfg.bgImagePath)}"` : ''}>
            <div class="idcard-head">
              <img src="./assets/logo.png" alt="Logo" style="width:36px;height:36px;border-radius:8px;background:#fff;padding:2px;object-fit:contain">
              <div style="text-align:left;line-height:1.15">
                <strong style="font-size:14px;letter-spacing:.6px;display:block">${esc(instTitle)}</strong>
                <small style="font-size:10px;letter-spacing:1.1px;color:#e2e8f0">${esc(subTitle)}</small>
              </div>
            </div>

            ${orient === 'horizontal' ? `
              <div class="idcard-body-horiz">
                ${targetUser.photoPath
                  ? `<img data-img-path="${esc(targetUser.photoPath)}" src="./assets/logo.png" alt="Foto" class="idcard-photo">`
                  : `<div class="idcard-photo" style="display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;color:var(--navy)">${esc(initialsOf(targetUser.name))}</div>`}
                <div style="text-align:left;font-size:12.5px">
                  <div style="font-weight:800;font-size:15px;color:${esc(primary)};line-height:1.25">${esc(targetUser.fullTitleName || targetUser.name || 'Nama Anggota')}</div>
                  <div style="color:var(--muted);font-size:11.5px;margin:2px 0 8px">${esc(targetUser.institution || 'Haura Institute')}</div>
                  <div><b>ID:</b> ${esc(memberCode)}</div>
                  ${showStr && targetUser.strNumber ? `<div><b>STR/NIRA:</b> ${esc(targetUser.strNumber)}</div>` : ''}
                  ${showBatch && targetUser.batch ? `<div><b>Angkatan:</b> ${esc(targetUser.batch)}</div>` : ''}
                  ${showBlood && targetUser.bloodType ? `<div><b>Gol. Darah:</b> ${esc(targetUser.bloodType)}</div>` : ''}
                </div>
                <div style="text-align:center">
                  <div style="width:76px;height:76px;border:2px solid ${esc(primary)};border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:${esc(primary)};background:#f8fafc;margin:0 auto">QR<br>${esc(memberCode)}</div>
                </div>
              </div>
            ` : `
              <div class="idcard-body-vert">
                ${targetUser.photoPath
                  ? `<img data-img-path="${esc(targetUser.photoPath)}" src="./assets/logo.png" alt="Foto" class="idcard-photo">`
                  : `<div class="idcard-photo" style="display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;color:var(--navy)">${esc(initialsOf(targetUser.name))}</div>`}
                <div style="font-weight:800;font-size:16px;color:${esc(primary)};line-height:1.25;margin-top:4px">${esc(targetUser.fullTitleName || targetUser.name || 'Nama Anggota')}</div>
                <div style="font-size:12px;color:var(--muted)">${esc(targetUser.institution || 'Haura Institute')}</div>
                <div style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:8px 12px;width:100%;font-size:12px;text-align:left;margin-top:4px">
                  <div class="row spread"><span>No. Anggota</span><b>${esc(memberCode)}</b></div>
                  ${showStr && targetUser.strNumber ? `<div class="row spread"><span>STR / NIRA</span><b>${esc(targetUser.strNumber)}</b></div>` : ''}
                  ${showBatch && targetUser.batch ? `<div class="row spread"><span>Angkatan</span><b>${esc(targetUser.batch)}</b></div>` : ''}
                  ${showBlood && targetUser.bloodType ? `<div class="row spread"><span>Gol. Darah</span><b>${esc(targetUser.bloodType)}</b></div>` : ''}
                </div>
              </div>
            `}

            <div class="idcard-foot">
              <span>${esc(validity)}</span>
              <b>${esc(memberCode)}</b>
            </div>
          </div>
        </div>
        <div class="actions" style="justify-content:center;margin-top:12px">
          <button type="button" class="button green small" data-action="print-idcard">🖨️ Cetak / Simpan ID Card</button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:14px">
        <form data-form="save-personal-idcard" class="card">
          <h3 style="margin:0 0 10px;font-size:16px;color:var(--navy)">Pengaturan ID Card Pribadi</h3>
          <div class="grid-2">
            <div class="field">
              <label>Orientasi Kartu</label>
              <select name="orientation">
                <option value="vertical" ${orient === 'vertical' ? 'selected' : ''}>Vertikal</option>
                <option value="horizontal" ${orient === 'horizontal' ? 'selected' : ''}>Horizontal</option>
              </select>
            </div>
            <div class="field">
              <label>Golongan Darah</label>
              <input name="bloodType" value="${esc(targetUser.bloodType || '')}" placeholder="Contoh: O / A / B / AB" maxlength="10">
            </div>
            <div class="field"><label>Warna Utama</label><input type="color" name="primaryColor" value="${esc(primary)}"></div>
            <div class="field"><label>Warna Aksen</label><input type="color" name="accentColor" value="${esc(accent)}"></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;font-size:13px">
            <label><input type="checkbox" name="showStr" ${showStr ? 'checked' : ''}> Tampilkan Nomor STR / NIRA</label>
            <label><input type="checkbox" name="showBatch" ${showBatch ? 'checked' : ''}> Tampilkan Angkatan</label>
            <label><input type="checkbox" name="showBlood" ${showBlood ? 'checked' : ''}> Tampilkan Golongan Darah</label>
          </div>
          <button type="submit" class="button navy small">Simpan Pengaturan Pribadi</button>
        </form>

        ${state.isAdmin ? `
          <form data-form="save-admin-idcard-template" class="card" style="border-color:#bfdbfe;background:#f8fbff">
            <h3 style="margin:0 0 10px;font-size:16px;color:var(--navy)">Pengaturan Template ID Card (Admin)</h3>
            <div class="grid-2">
              <div class="field"><label>Judul Institusi</label><input name="institutionTitle" value="${esc(instTitle)}" required></div>
              <div class="field"><label>Subjudul Kartu</label><input name="subtitle" value="${esc(subTitle)}" required></div>
              <div class="field">
                <label>Orientasi Default</label>
                <select name="orientation">
                  <option value="vertical" ${globalCfg.orientation !== 'horizontal' ? 'selected' : ''}>Vertikal</option>
                  <option value="horizontal" ${globalCfg.orientation === 'horizontal' ? 'selected' : ''}>Horizontal</option>
                </select>
              </div>
              <div class="field"><label>Masa Berlaku</label><input name="validityText" value="${esc(validity)}"></div>
              <div class="field"><label>Warna Utama Default</label><input type="color" name="primaryColor" value="${esc(globalCfg.primaryColor || '#082740')}"></div>
              <div class="field"><label>Warna Aksen Default</label><input type="color" name="accentColor" value="${esc(globalCfg.accentColor || '#c6a44e')}"></div>
            </div>
            <button type="submit" class="button green small">Simpan Template Global</button>
          </form>
        ` : ''}
      </div>
    </div>
  `;

  const sel = $('#admin-idcard-user-select');
  if (sel) {
    sel.onchange = () => {
      state.selectedIdCardUid = sel.value;
      renderIdCardTab(el);
      hydrateImages(el);
    };
  }
}

/* ============================================================================
   BIODATA & PAS FOTO 3x4 (POIN 10 & 11: FOTO OTOMATIS MUNCUL DI POJOK KANAN)
   ============================================================================ */
function renderProfileTab(el) {
  const p = state.profile || {};
  el.innerHTML = `
    <div class="panel-heading">
      <h2>Biodata & Pas Foto 3×4</h2>
      <button type="button" class="button small light" data-action="nav-tab" data-tab="hailink">← Kembali</button>
    </div>
    <form data-form="update-profile">
      <div class="card" style="background:#f8fafc">
        <div class="row" style="flex-wrap:wrap">
          <div style="position:relative">
            ${p.photoPath
              ? `<img id="profile-photo-preview" data-img-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="Pas Foto 3x4" style="width:78px;height:104px;object-fit:cover;border-radius:8px;border:2px solid var(--navy);background:#fff">`
              : `<div id="profile-photo-preview" style="width:78px;height:104px;border-radius:8px;border:2px dashed var(--navy);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--navy);background:#fff">3×4</div>`}
          </div>
          <div style="flex:1;min-width:200px">
            <strong style="display:block;color:var(--navy);margin-bottom:4px">Pas Foto Formal 3×4 (Profil & Sertifikat)</strong>
            <label class="button small green" style="cursor:pointer;margin:0">
              📷 Pilih & Unggah Pas Foto 3×4
              <input type="file" name="photoFile" id="profile-photo-input" accept="image/*" hidden>
            </label>
            <div id="profile-photo-status" style="font-size:12px;color:var(--muted);margin-top:6px">Foto ini otomatis tampil di pojok kanan atas sebagai foto profil dan di tengah tanda tangan sertifikat Anda.</div>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="field"><label>Nama Lengkap & Gelar (Untuk Sertifikat & ID Card)</label><input name="fullTitleName" value="${esc(p.fullTitleName || p.name || '')}" required></div>
        <div class="field"><label>Nama Panggilan / Singkat</label><input name="name" value="${esc(p.name || '')}" required></div>
        <div class="field"><label>NIK</label><input name="nik" value="${esc(p.nik || '')}" maxlength="32"></div>
        <div class="field"><label>Nomor STR / NIRA</label><input name="strNumber" value="${esc(p.strNumber || '')}" maxlength="60"></div>
        <div class="field"><label>Tempat Lahir</label><input name="birthPlace" value="${esc(p.birthPlace || '')}"></div>
        <div class="field"><label>Tanggal Lahir</label><input type="date" name="birthDate" value="${esc(p.birthDate || '')}"></div>
        <div class="field"><label>No. WhatsApp</label><input name="phone" value="${esc(p.phone || '')}"></div>
        <div class="field"><label>Instansi / Rumah Sakit / Kampus</label><input name="institution" value="${esc(p.institution || '')}"></div>
        <div class="field"><label>Pendidikan Terakhir</label><input name="education" value="${esc(p.education || '')}"></div>
        <div class="field"><label>Golongan Darah</label><input name="bloodType" value="${esc(p.bloodType || '')}"></div>
      </div>
      <div class="field"><label>Alamat Domisili</label><textarea name="address" rows="2">${esc(p.address || '')}</textarea></div>
      <button type="submit" class="button green">Simpan Biodata</button>
    </form>
  `;

  const photoInput = $('#profile-photo-input', el);
  if (photoInput) {
    photoInput.onchange = () => {
      const f = photoInput.files?.[0];
      if (!f) return;
      const st = $('#profile-photo-status', el);
      if (st) st.innerHTML = `<span style="color:var(--green);font-weight:700">✓ File dipilih: ${esc(f.name)} — Klik "Simpan Biodata" untuk mengunggah.</span>`;
    };
  }
}

/* ============================================================================
   SERTIFIKAT 2 LEMBAR (POIN 1 & POIN 4)
   ============================================================================ */
function getProgramCompetenciesText(programId, cfg = {}) {
  if (programId && cfg.programCompetencies && typeof cfg.programCompetencies[programId] === 'string' && cfg.programCompetencies[programId].trim()) {
    return cfg.programCompetencies[programId];
  }
  return cfg.backCompetencies || '1. Konsep Dasar & Etik Keperawatan Klinis | 2 JP\n2. Pengkajian & Persiapan Tindakan Sesuai SOP | 4 JP\n3. Praktik & Simulasi Tindakan Terbimbing | 6 JP\n4. Evaluasi Hasil & Dokumentasi Klinis | 2 JP';
}

function buildCertificatePagesHtml(cert, user, cfg = {}, cms = {}) {
  const orient = cert.orientation || cfg.orientation || 'landscape';
  const isPortrait = orient === 'portrait';
  const primary = cfg.framePrimaryColor || '#082740';
  const accent = cfg.frameAccentColor || '#c6a44e';
  const frameClass = cfg.frameImagePath ? 'frame-custom-image' : `frame-${cfg.frameStyle || 'classic-gold'}`;
  const serial = cert.serial || 'HI/CERT/2026/0001';
  const dtStr = fmtDate(cert.issuedAt || cert.createdAt || new Date().toISOString());
  const rawComp = cert.competencies || getProgramCompetenciesText(cert.programId, cfg);
  const competencies = String(rawComp).split('\n').map(s => s.trim()).filter(Boolean);
  const photoPath = cert.photoPath || user?.photoPath || '';

  return `
    <div class="cert-scroll">
      <div class="cert-page-badge">Lembar 1 (Halaman Depan) · ${isPortrait ? 'Vertikal (Portrait)' : 'Horizontal (Landscape)'}</div>
      <div class="certificate ${isPortrait ? 'orient-portrait' : ''} ${esc(frameClass)}" style="--cert-primary:${esc(primary)};--cert-accent:${esc(accent)}" ${cfg.frameImagePath ? `data-img-path="${esc(cfg.frameImagePath)}"` : ''}>
        <div class="cert-header-logos">
          <img src="./assets/logo.png" alt="Logo Haura" style="height:64px;object-fit:contain">
          <div style="flex:1">
            <div style="font-size:21px;font-weight:800;color:${esc(primary)};letter-spacing:1.2px">${esc(cfg.institutionName || 'HAURA INSTITUTE')}</div>
            <div style="font-size:11.5px;color:#475569;letter-spacing:.7px">${esc(cfg.subtitle || 'Center of Medical Excellence')}</div>
            ${cfg.partnerName ? `<div style="font-size:11px;font-weight:700;color:#087b4b;margin-top:2px">Bekerja Sama Dengan: ${esc(cfg.partnerName)}</div>` : ''}
          </div>
          ${cfg.partnerLogoPath ? `<img data-img-path="${esc(cfg.partnerLogoPath)}" src="./assets/logo.png" alt="Logo Mitra" style="height:62px;object-fit:contain">` : '<div style="width:62px"></div>'}
        </div>

        <div style="margin:6px 0">
          <div style="font-size:${isPortrait ? '28px' : '31px'};font-weight:800;letter-spacing:3px;color:${esc(primary)}">SERTIFIKAT</div>
          <div style="font-size:12px;font-weight:700;color:#475569;margin-top:2px">Nomor: ${esc(serial)}</div>
        </div>

        <div style="max-width:92%;margin:0 auto">
          <div style="font-size:13px;color:#334155">${esc(cfg.intro || 'Diberikan kepada:')}</div>
          <div style="font-size:${isPortrait ? '23px' : '26px'};font-weight:800;color:${esc(primary)};border-bottom:2px solid ${esc(accent)};padding:4px 18px;margin:6px auto;display:inline-block">
            ${esc(cert.recipientName || user?.fullTitleName || user?.name || 'Nama Peserta')}
          </div>
          <div style="font-size:13px;color:#334155;margin-top:6px;line-height:1.5">${esc(cfg.bodyTemplate || 'Telah menyelesaikan pelatihan dan evaluasi kompetensi dengan baik pada program:')}</div>
          <div style="font-size:17.5px;font-weight:800;color:#087b4b;margin-top:4px">${esc(cert.programTitle || cert.title || 'Pelatihan Klinis Keperawatan')}</div>
          ${cert.score !== null && cert.score !== undefined && cert.score !== '' ? `<div style="font-size:13px;font-weight:700;margin-top:4px;color:#1e293b">Nilai Evaluasi: ${esc(cert.score)} (${esc(cert.predicate || '')})</div>` : ''}
        </div>

        <div class="cert-bottom-grid">
          <div class="cert-sign-col">
            ${cfg.leftSignerName ? `
              <div style="font-size:11px;color:#475569;margin-bottom:3px">${esc(cfg.partnerName ? cfg.partnerName : 'Mengetahui,')}</div>
              ${cfg.leftSignaturePath ? `<img class="sign-img" data-img-path="${esc(cfg.leftSignaturePath)}" src="./assets/logo.png" alt="TTD Kiri">` : '<div class="signature-space"></div>'}
              <b>${esc(cfg.leftSignerName)}</b>
              <span>${esc(cfg.leftSignerTitle || '')}</span>
            ` : '<div></div>'}
          </div>

          <div class="cert-center-col">
            <div class="cert-center-media">
              ${cfg.showParticipantPhoto !== false && photoPath ? `<img class="cert-photo-3x4" data-img-path="${esc(photoPath)}" src="./assets/logo.png" alt="Pas Foto 3x4">` : ''}
              <div style="width:74px;height:74px;border:1.5px solid ${esc(primary)};border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:800;color:${esc(primary)};background:#f8fafc">QR VERIFIKASI<br>${esc(serial.slice(-8))}</div>
            </div>
          </div>

          <div class="cert-sign-col">
            <div style="font-size:11px;color:#475569;margin-bottom:3px">${esc(cfg.city || 'Lombok Tengah')}, ${esc(dtStr)}</div>
            ${cfg.signaturePath ? `<img class="sign-img" data-img-path="${esc(cfg.signaturePath)}" src="./assets/logo.png" alt="TTD Kanan">` : '<div class="signature-space"></div>'}
            <b>${esc(cfg.signerName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}</b>
            <span>${esc(cfg.signerTitle || 'Direktur Haura Institute')}</span>
          </div>
        </div>
      </div>
    </div>

    ${cfg.backEnabled !== false ? `
      <div class="cert-scroll" style="margin-top:16px">
        <div class="cert-page-badge back">Lembar 2 (Halaman Belakang · Transkrip Materi & Kompetensi)</div>
        <div class="certificate certificate-back ${isPortrait ? 'orient-portrait' : ''} ${esc(frameClass)}" style="--cert-primary:${esc(primary)};--cert-accent:${esc(accent)}" ${cfg.frameImagePath ? `data-img-path="${esc(cfg.frameImagePath)}"` : ''}>
          <div class="cert-back-header">
            <div>
              <strong style="font-size:17px;color:${esc(primary)};display:block">${esc(cfg.backTitle || 'TRANSKRIP MATERI & KOMPETENSI')}</strong>
              <small style="color:#475569">${esc(cfg.backSubtitle || 'Lampiran Resmi Sertifikat Pelatihan')}</small>
            </div>
            <div style="text-align:right;font-size:12px">
              <b>No: ${esc(serial)}</b><br>
              <span>${esc(dtStr)}</span>
            </div>
          </div>
          <div class="cert-back-identity">
            <div><b>Nama Peserta:</b> ${esc(cert.recipientName || user?.fullTitleName || user?.name || '-')}</div>
            <div><b>Program Pelatihan:</b> ${esc(cert.programTitle || cert.title || '-')}</div>
            <div><b>Instansi:</b> ${esc(user?.institution || '-')}</div>
            <div><b>Hasil Evaluasi:</b> ${cert.score !== null && cert.score !== undefined && cert.score !== '' ? `${esc(cert.score)} (${esc(cert.predicate || '-')})` : 'Kompeten / Lulus'}</div>
          </div>
          <div class="cert-back-body" style="flex:1">
            <table class="cert-comp-table">
              <thead><tr><th style="width:45px">No</th><th>Materi / Kompetensi Pelatihan</th><th style="width:95px">Beban / JP</th></tr></thead>
              <tbody>
                ${competencies.map((line, i) => {
                  const parts = line.split('|');
                  return `<tr><td>${i + 1}</td><td>${esc(parts[0].trim())}</td><td>${esc((parts[1] || '2 JP').trim())}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:10px">
            <div class="cert-sign-col" style="min-width:210px">
              <div style="font-size:11px;color:#475569">${esc(cfg.city || 'Lombok Tengah')}, ${esc(dtStr)}</div>
              ${cfg.signaturePath ? `<img class="sign-img" data-img-path="${esc(cfg.signaturePath)}" src="./assets/logo.png" alt="TTD">` : '<div class="signature-space"></div>'}
              <b>${esc(cfg.signerName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}</b>
              <span>${esc(cfg.signerTitle || 'Direktur Haura Institute')}</span>
            </div>
          </div>
        </div>
      </div>
    ` : ''}
  `;
}

function renderMemberCertificatesTab(el) {
  const cms = state.settings || {};
  const cfg = cms.certConfig || {};
  const myCerts = state.certificates.filter(c => c.userId === state.user.uid);

  el.innerHTML = `
    <div class="panel-heading"><h2>Sertifikat Saya (2 Lembar)</h2><span>${myCerts.length} Dokumen</span></div>
    ${myCerts.length ? myCerts.map(c => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc(c.title || c.programTitle)}</strong>
            <div style="font-size:12.5px;color:var(--muted)">Nomor: ${esc(c.serial)} ${c.locked ? '· <span class="status rejected">Terkunci (Menunggu Pelunasan)</span>' : ''}</div>
          </div>
          ${!c.locked ? `<button type="button" class="button small green" data-action="print-cert-modal" data-id="${esc(c.id)}">🖨️ Lihat & Cetak 2 Lembar</button>` : ''}
        </div>
        ${!c.locked ? `<div style="margin-top:12px">${buildCertificatePagesHtml(c, state.profile, cfg, cms)}</div>` : ''}
      </div>
    `).join('') : '<p class="empty">Belum ada sertifikat yang diterbitkan untuk akun Anda.</p>'}
  `;
}

function renderAdminCertsTab(el) {
  const cms = state.settings || {};
  const cfg = cms.certConfig || {};
  const orient = cfg.orientation || 'landscape';
  const approvedUsers = state.users.filter(u => u.status === 'approved');
  const activeProgIdForConfig = state.certConfigProgramId || state.programs[0]?.id || '';
  const activeIssueProgId = state.certSelectedProgramId || state.programs[0]?.id || '';

  const filteredIssueUsers = state.certSelectedBatch
    ? approvedUsers.filter(u => String(u.batch || '').trim() === state.certSelectedBatch)
    : approvedUsers;
  const sampleUser = filteredIssueUsers[0] || approvedUsers[0] || state.profile || { name: 'Ns. Siti Aminah, S.Kep.', institution: 'RSUD Provinsi NTB' };

  el.innerHTML = `
    <div class="panel-heading"><h2>Manajemen Sertifikat 2 Lembar</h2><span>Permanen & Terintegrasi</span></div>

    <!-- PENGATURAN PERMANEN SERTIFIKAT DI ATAS (POIN 1 & POIN 4) -->
    <details class="card" style="border-color:#bfdbfe;background:#f8fbff" open>
      <summary style="font-weight:800;font-size:15.5px;color:var(--navy);cursor:pointer">⚙️ Pengaturan Permanen Sertifikat (Penanda Tangan, Logo Mitra, Bingkai & Kompetensi per Pelatihan)</summary>
      <form data-form="save-cert-config" style="margin-top:14px">
        <div class="grid-3">
          <div class="field">
            <label>Orientasi Sertifikat</label>
            <select name="orientation" id="cert-orient-select">
              <option value="landscape" ${orient === 'landscape' ? 'selected' : ''}>Horizontal (Landscape)</option>
              <option value="portrait" ${orient === 'portrait' ? 'selected' : ''}>Vertikal (Portrait)</option>
            </select>
          </div>
          <div class="field">
            <label>Gaya Bingkai / Border</label>
            <select name="frameStyle">
              <option value="classic-gold" ${cfg.frameStyle === 'classic-gold' ? 'selected' : ''}>Klasik Emas Ganda</option>
              <option value="emerald-med" ${cfg.frameStyle === 'emerald-med' ? 'selected' : ''}>Medis Hijau</option>
              <option value="royal-ornate" ${cfg.frameStyle === 'royal-ornate' ? 'selected' : ''}>Ornamen Royal</option>
              <option value="modern-clean" ${cfg.frameStyle === 'modern-clean' ? 'selected' : ''}>Modern Minimalis</option>
              <option value="custom-image" ${cfg.frameStyle === 'custom-image' ? 'selected' : ''}>Gambar Bingkai Kustom</option>
            </select>
          </div>
          <div class="field"><label>Kota Penerbitan</label><input name="city" value="${esc(cfg.city || 'Lombok Tengah')}"></div>
          <div class="field"><label>Nama Institusi Utama</label><input name="institutionName" value="${esc(cfg.institutionName || 'HAURA INSTITUTE')}"></div>
          <div class="field"><label>Subjudul Institusi</label><input name="subtitle" value="${esc(cfg.subtitle || 'Center of Medical Excellence')}"></div>
          <div class="field" style="display:flex;align-items:center;padding-top:22px">
            <label><input type="checkbox" name="showParticipantPhoto" ${cfg.showParticipantPhoto !== false ? 'checked' : ''}> Tampilkan Pas Foto 3×4 di Tengah TTD</label>
          </div>
        </div>

        <div class="grid-2" style="background:#fff;padding:12px;border-radius:10px;border:1px solid var(--border);margin-bottom:12px">
          <div>
            <strong style="font-size:13px;color:var(--navy);display:block;margin-bottom:8px">Penanda Tangan Kiri & Lembaga Kerja Sama</strong>
            <div class="field"><label>Nama Lembaga Kerja Sama / Mitra</label><input name="partnerName" value="${esc(cfg.partnerName || '')}" placeholder="Contoh: PPNI / RSUD Provinsi NTB"></div>
            <div class="field">
              <label>Upload Logo Kerja Sama (PNG/JPG)</label>
              <input type="file" name="partnerLogoFile" accept="image/*">
              ${cfg.partnerLogoPath ? `<div class="row" style="margin-top:4px"><img data-img-path="${esc(cfg.partnerLogoPath)}" src="./assets/logo.png" style="height:36px"><button type="button" class="text-button" data-action="clear-cert-asset" data-key="partnerLogoPath" style="color:var(--danger)">Hapus Logo</button></div>` : ''}
            </div>
            <div class="field"><label>Nama Penanda Tangan Kiri</label><input name="leftSignerName" value="${esc(cfg.leftSignerName || '')}" placeholder="Nama Ketua Mitra / Mengetahui"></div>
            <div class="field"><label>Jabatan Penanda Tangan Kiri</label><input name="leftSignerTitle" value="${esc(cfg.leftSignerTitle || '')}" placeholder="Contoh: Ketua DPD PPNI"></div>
            <div class="field">
              <label>Upload Tanda Tangan Kiri (PNG Transparan)</label>
              <input type="file" name="leftSignatureFile" accept="image/*">
              ${cfg.leftSignaturePath ? `<div class="row" style="margin-top:4px"><img data-img-path="${esc(cfg.leftSignaturePath)}" src="./assets/logo.png" style="height:36px"><button type="button" class="text-button" data-action="clear-cert-asset" data-key="leftSignaturePath" style="color:var(--danger)">Hapus TTD Kiri</button></div>` : ''}
            </div>
          </div>

          <div>
            <strong style="font-size:13px;color:var(--navy);display:block;margin-bottom:8px">Penanda Tangan Kanan (Utama) & Bingkai</strong>
            <div class="field"><label>Nama Penanda Tangan Kanan</label><input name="signerName" value="${esc(cfg.signerName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}"></div>
            <div class="field"><label>Jabatan Penanda Tangan Kanan</label><input name="signerTitle" value="${esc(cfg.signerTitle || 'Direktur Haura Institute')}"></div>
            <div class="field">
              <label>Upload Tanda Tangan Kanan (PNG Transparan)</label>
              <input type="file" name="signatureFile" accept="image/*">
              ${cfg.signaturePath ? `<div class="row" style="margin-top:4px"><img data-img-path="${esc(cfg.signaturePath)}" src="./assets/logo.png" style="height:36px"><button type="button" class="text-button" data-action="clear-cert-asset" data-key="signaturePath" style="color:var(--danger)">Hapus TTD Kanan</button></div>` : ''}
            </div>
            <div class="grid-2">
              <div class="field"><label>Warna Utama Border</label><input type="color" name="framePrimaryColor" value="${esc(cfg.framePrimaryColor || '#082740')}"></div>
              <div class="field"><label>Warna Aksen Border</label><input type="color" name="frameAccentColor" value="${esc(cfg.frameAccentColor || '#c6a44e')}"></div>
            </div>
            <div class="field">
              <label>Upload Gambar Bingkai / Background Sertifikat (Opsional)</label>
              <input type="file" name="frameImageFile" accept="image/*">
              ${cfg.frameImagePath ? `<div class="row" style="margin-top:4px"><small style="color:var(--green)">Gambar bingkai aktif</small><button type="button" class="text-button" data-action="clear-cert-asset" data-key="frameImagePath" style="color:var(--danger)">Hapus Gambar Bingkai</button></div>` : ''}
            </div>
          </div>
        </div>

        <div class="field"><label>Redaksi Kalimat Sertifikat (Lembar 1)</label><textarea name="bodyTemplate" rows="2">${esc(cfg.bodyTemplate || 'Telah menyelesaikan program pelatihan dan evaluasi kompetensi dengan baik pada:')}</textarea></div>

        <!-- SIMPAN KOMPETENSI PERMANEN BERDASARKAN PELATIHAN (POIN 1) -->
        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:12px;margin-bottom:12px">
          <strong style="font-size:13.5px;color:var(--navy);display:block;margin-bottom:6px">📋 Pengaturan Kompetensi Lembar ke-2 (Tersimpan Permanen per Pelatihan)</strong>
          <div class="field">
            <label>Pilih Pelatihan untuk Mengatur Daftar Kompetensi Lembar ke-2</label>
            <select name="configProgramId" id="cert-config-program-select">
              <option value="">-- Kompetensi Default Umum --</option>
              ${state.programs.map(p => `<option value="${esc(p.id)}" ${p.id === activeProgIdForConfig ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}
            </select>
          </div>
          <div class="field" style="margin-bottom:6px">
            <label>Daftar Materi & Kompetensi Lembar ke-2 (1 baris per materi, pisahkan JP dengan tanda | )</label>
            <textarea name="programCompetenciesText" id="cert-config-comp-text" rows="4">${esc(getProgramCompetenciesText(activeProgIdForConfig, cfg))}</textarea>
          </div>
          <small class="muted">Saat Anda menerbitkan sertifikat untuk pelatihan ini, isi lembar ke-2 otomatis menyesuaikan dengan daftar di atas.</small>
        </div>

        <button type="submit" class="button green">💾 Simpan Semua Pengaturan Permanen Sertifikat</button>
      </form>
    </details>

    <!-- PENERBITAN SERTIFIKAT PESERTA (PILIH ANGKATAN & PELATIHAN + NILAI OTOMATIS / MANUAL) -->
    <div class="card" style="border-color:#86efac">
      <h3 style="margin:0 0 10px;font-size:16px;color:var(--navy)">🎓 Terbitkan Sertifikat Peserta (2 Lembar)</h3>
      <form data-form="issue-certificate">
        <div class="grid-3">
          <div class="field">
            <label>1. Pilih Angkatan</label>
            <select name="batch" id="cert-issue-batch">
              ${renderBatchOptionsHtml(state.certSelectedBatch, '-- Semua Angkatan --')}
            </select>
          </div>
          <div class="field">
            <label>2. Pilih Pelatihan</label>
            <select name="programId" id="cert-issue-program" required>
              <option value="">-- Pilih Pelatihan --</option>
              ${state.programs.map(p => `<option value="${esc(p.id)}" ${p.id === activeIssueProgId ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>3. Pilih Peserta</label>
            <select name="userId" id="cert-issue-user" required>
              <option value="">-- Pilih Peserta --</option>
              ${filteredIssueUsers.map(u => `<option value="${esc(u.id)}">${esc(u.fullTitleName || u.name)} ${u.batch ? `(${esc(u.batch)})` : ''}</option>`).join('')}
            </select>
          </div>
        </div>

        <div id="cert-issue-meta-box" style="background:#f8fafc;border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:13px">
          Pilih peserta dan pelatihan untuk memuat nilai evaluasi otomatis & pas foto 3×4 biodata.
        </div>

        <div class="grid-3">
          <div class="field">
            <label>Sumber Nilai</label>
            <select name="scoreMode" id="cert-score-mode">
              <option value="auto">Otomatis dari Hasil Evaluasi Aplikasi</option>
              <option value="manual">Input Nilai Manual (Evaluasi Luar Aplikasi)</option>
            </select>
          </div>
          <div class="field">
            <label>Nilai Angka (0–100)</label>
            <input type="number" step="0.01" min="0" max="100" name="score" id="cert-issue-score" placeholder="Contoh: 90">
          </div>
          <div class="field">
            <label>Predikat (Otomatis / Bisa Diedit)</label>
            <input name="predicate" id="cert-issue-predicate" placeholder="Sangat Memuaskan">
          </div>
        </div>

        <div class="field">
          <label>Nomor Seri Sertifikat</label>
          <input name="serial" value="HI/CERT/${new Date().getFullYear()}/${String(state.certificates.length + 1).padStart(4, '0')}" required>
        </div>

        <details style="margin-bottom:12px">
          <summary style="font-size:13px;font-weight:700;color:var(--navy);cursor:pointer">📋 Sesuaikan Isi Transkrip Kompetensi Lembar ke-2 (Otomatis Terisi Sesuai Pelatihan)</summary>
          <div class="field" style="margin-top:8px">
            <textarea name="competencies" id="cert-issue-competencies" rows="4">${esc(getProgramCompetenciesText(activeIssueProgId, cfg))}</textarea>
          </div>
        </details>

        <button type="submit" class="button green">🎓 Terbitkan Sertifikat 2 Lembar</button>
      </form>
    </div>

    <!-- DAFTAR SERTIFIKAT TERBIT (EDIT NILAI / LIHAT / TARIK ULANG) -->
    <div class="card">
      <div class="row spread" style="margin-bottom:10px;flex-wrap:wrap">
        <h3 style="margin:0;font-size:16px;color:var(--navy)">Daftar Sertifikat Terbit (${state.certificates.length})</h3>
        <small class="muted">Gunakan "Edit Nilai" untuk ubah nilai langsung, atau "Tarik Ulang" untuk membatalkan & memperbaiki.</small>
      </div>
      ${state.certificates.length ? state.certificates.map(c => {
        const usr = state.users.find(u => u.id === c.userId) || {};
        return `
          <div class="row spread" style="padding:10px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap;gap:8px">
            <div>
              <strong>${esc(c.recipientName || usr.fullTitleName || usr.name || c.userId)}</strong>
              <div style="font-size:12px;color:var(--muted)">
                ${esc(c.programTitle || c.title)} · No: <b>${esc(c.serial)}</b>
                ${c.score !== null && c.score !== undefined && c.score !== '' ? ` · Nilai: <b>${esc(c.score)}</b> (${esc(c.predicate || '-')})` : ''}
              </div>
            </div>
            <div class="row" style="flex-wrap:wrap">
              <button type="button" class="button small light" data-action="admin-preview-cert" data-id="${esc(c.id)}">👁️ Lihat 2 Lembar</button>
              <button type="button" class="button small navy" data-action="edit-cert-modal" data-id="${esc(c.id)}">✏️ Edit Nilai & Data</button>
              <button type="button" class="button small danger" data-action="recall-cert" data-id="${esc(c.id)}">↩️ Tarik Ulang</button>
            </div>
          </div>
        `;
      }).join('') : '<p class="empty">Belum ada sertifikat yang diterbitkan.</p>'}
    </div>

    <details class="card">
      <summary style="font-weight:700;cursor:pointer;color:var(--navy)">👁️ Pratinjau Template Sertifikat 2 Lembar</summary>
      <div id="admin-cert-live-preview" style="margin-top:12px">
        ${buildCertificatePagesHtml({ serial: 'HI/CERT/2026/0001', programId: activeIssueProgId, title: state.programs.find(p => p.id === activeIssueProgId)?.title || 'Pelatihan Keperawatan Klinis', score: 92, predicate: 'Sangat Memuaskan', orientation: orient }, sampleUser, cfg, cms)}
      </div>
    </details>
  `;

  // Event listeners khusus tab Sertifikat
  const cfgProgSel = $('#cert-config-program-select', el);
  if (cfgProgSel) {
    cfgProgSel.onchange = () => {
      state.certConfigProgramId = cfgProgSel.value;
      const ta = $('#cert-config-comp-text', el);
      if (ta) ta.value = getProgramCompetenciesText(cfgProgSel.value, cfg);
    };
  }

  const issueBatchSel = $('#cert-issue-batch', el);
  const issueProgSel = $('#cert-issue-program', el);
  const issueUserSel = $('#cert-issue-user', el);
  const scoreModeSel = $('#cert-score-mode', el);
  const scoreInp = $('#cert-issue-score', el);
  const predInp = $('#cert-issue-predicate', el);
  const compTa = $('#cert-issue-competencies', el);
  const metaBox = $('#cert-issue-meta-box', el);

  const calcPred = (val) => {
    if (val === '' || val === null || val === undefined) return '';
    const n = Number(val);
    if (n >= 85) return 'Sangat Memuaskan';
    if (n >= 75) return 'Memuaskan';
    if (n >= 60) return 'Cukup';
    return 'Kurang';
  };

  if (scoreInp && predInp) {
    scoreInp.oninput = () => {
      predInp.value = calcPred(scoreInp.value);
    };
  }

  const syncIssueSelection = () => {
    const uid = issueUserSel?.value || '';
    const pid = issueProgSel?.value || '';
    state.certSelectedProgramId = pid;
    if (compTa) compTa.value = getProgramCompetenciesText(pid, cfg);

    const usr = state.users.find(u => u.id === uid);
    const enr = state.enrollments.find(e => e.userId === uid && e.programId === pid);
    const evalsForProg = state.evaluations.filter(ev => ev.programId === pid).map(ev => ev.id);
    const sub = state.evaluationSubmissions.find(s => s.userId === uid && evalsForProg.includes(s.evaluationId) && s.status === 'submitted');

    let autoScore = null;
    if (sub && sub.score !== undefined && sub.score !== null) autoScore = sub.score;
    else if (enr && enr.score !== undefined && enr.score !== null) autoScore = enr.score;

    if (scoreModeSel?.value === 'auto' && scoreInp && predInp) {
      if (autoScore !== null) {
        scoreInp.value = autoScore;
        predInp.value = calcPred(autoScore);
      } else {
        scoreInp.value = '';
        predInp.value = '';
      }
    }

    if (metaBox) {
      if (!usr) {
        metaBox.innerHTML = 'Pilih peserta untuk memeriksa status pelunasan, nilai evaluasi, dan foto 3×4.';
      } else {
        const lunas = enr ? HauraFinance.isPaidFull(enr) : false;
        metaBox.innerHTML = `
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <b>${esc(usr.fullTitleName || usr.name)}</b> · Angkatan: <b>${esc(usr.batch || '-')}</b><br>
              Status Biaya: ${enr ? (lunas ? '<span class="status approved">Lunas</span>' : '<span class="status rejected">Belum Lunas (Harap lunasi di Keuangan dulu)</span>') : '<span class="status pending">Belum terdaftar di pelatihan ini</span>'}
              · Nilai Evaluasi: <b>${autoScore !== null ? `${autoScore} (${calcPred(autoScore)})` : 'Belum ada (Gunakan Input Manual jika evaluasi di luar aplikasi)'}</b>
            </div>
            <div>${usr.photoPath ? '<span class="status approved">✓ Pas Foto 3×4 Tersedia</span>' : '<span class="status pending">⚠️ Belum Upload Foto 3×4</span>'}</div>
          </div>
        `;
      }
    }
  };

  if (issueBatchSel) {
    issueBatchSel.onchange = () => {
      state.certSelectedBatch = issueBatchSel.value;
      renderAdminCertsTab(el);
      hydrateImages(el);
    };
  }
  if (issueProgSel) issueProgSel.onchange = syncIssueSelection;
  if (issueUserSel) issueUserSel.onchange = syncIssueSelection;
  if (scoreModeSel) scoreModeSel.onchange = syncIssueSelection;
  syncIssueSelection();
}

/* ============================================================================
   KEUANGAN ADMIN (POIN 2: INPUT LANGSUNG LUNAS DIBAWAH TARIF + KOLEKTIF ANGKATAN)
   ============================================================================ */
function renderAdminFinanceTab(el) {
  const recap = HauraFinance.calculateRecap(state.enrollments, state.chatPayments, state.alkesOrders, state.expenses, 'ALL', state.accessPayments);
  const pendingChat = state.chatPayments.filter(c => c.status === 'pending');
  const pendingAlkes = state.alkesOrders.filter(o => o.status === 'pending');

  const selectedBatch = state.finSelectedBatch || getAllBatches()[0] || '';
  const batchMembers = selectedBatch
    ? state.users.filter(u => u.status === 'approved' && String(u.batch || '').trim() === selectedBatch)
    : [];

  el.innerHTML = `
    <div class="panel-heading"><h2>Manajemen Keuangan & Kuitansi</h2><span>Kas Bersih: ${money(recap.netCash)}</span></div>
    <div class="grid-3" style="margin-bottom:14px">
      <div class="card"><b>Total Pemasukan</b><div style="font-size:20px;font-weight:800;color:var(--green)">${money(recap.confirmedCashIn)}</div></div>
      <div class="card"><b>Total Pengeluaran</b><div style="font-size:20px;font-weight:800;color:var(--danger)">${money(recap.totalExpense)}</div></div>
      <div class="card"><b>Sisa Piutang</b><div style="font-size:20px;font-weight:800;color:var(--navy)">${money(recap.remainingReceivables)}</div></div>
    </div>

    <!-- 1. INPUT / PENDAFTARAN KOLEKTIF BERDASARKAN ANGKATAN (POIN 2) -->
    <div class="card" style="border-color:#86efac;background:#f0fdf4">
      <h3 style="margin:0 0 8px;font-size:15.5px;color:var(--navy)">👥 Pendaftaran & Pembayaran Kolektif Berdasarkan Angkatan</h3>
      <p class="muted" style="font-size:12.5px;margin:0 0 10px">Pilih Angkatan dan Pelatihan yang diikuti. Bisa diisi nominal khusus di bawah tarif dan langsung ditandai <b>LUNAS</b>.</p>
      <form data-form="admin-bulk-batch">
        <div class="grid-3">
          <div class="field">
            <label>Pilih Angkatan</label>
            <select name="batch" id="fin-bulk-batch-select" required>
              ${renderBatchOptionsHtml(selectedBatch, '-- Pilih Angkatan --')}
            </select>
          </div>
          <div class="field">
            <label>Pelatihan yang Diikuti</label>
            <select name="programId" required>
              ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)} (${money(HauraFinance.programFee(p))})</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Nominal Dibayar per Peserta (Rp)</label>
            <input type="number" name="amount" value="0" min="0" required>
          </div>
        </div>

        ${selectedBatch ? `
          <div style="background:#fff;border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:10px;max-height:180px;overflow-y:auto">
            <div style="font-size:12px;font-weight:700;color:var(--navy);margin-bottom:6px">Peserta pada ${esc(selectedBatch)} (${batchMembers.length} orang):</div>
            ${batchMembers.length ? batchMembers.map(u => `
              <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;padding:4px 0">
                <input type="checkbox" name="selectedUids" value="${esc(u.id)}" checked>
                <span>${esc(u.fullTitleName || u.name)} (${esc(u.institution || '-')})</span>
              </label>
            `).join('') : '<small class="muted">Belum ada peserta aktif di angkatan ini.</small>'}
          </div>
        ` : ''}

        <div class="row spread" style="flex-wrap:wrap">
          <label style="font-size:13px;font-weight:700;color:#166534;display:flex;align-items:center;gap:6px">
            <input type="checkbox" name="markAsPaidFull" checked>
            Tandai LUNAS (Meski pembayaran di bawah ketentuan biaya pelatihan)
          </label>
          <button type="submit" class="button green small">Proses Kolektif Angkatan</button>
        </div>
      </form>
    </div>

    <!-- 2. INPUT PEMBAYARAN LANGSUNG PER PESERTA (POIN 2) -->
    <div class="card">
      <h3 style="margin:0 0 8px;font-size:15.5px;color:var(--navy)">💵 Input Pembayaran Langsung Per Peserta</h3>
      <form data-form="admin-cash-payment">
        <div class="grid-3">
          <div class="field">
            <label>Peserta</label>
            <select name="userId" required>
              ${state.users.map(u => `<option value="${esc(u.id)}">${esc(u.fullTitleName || u.name)} ${u.batch ? `(${esc(u.batch)})` : ''}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Program Pelatihan</label>
            <select name="programId" required>
              ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)} (${money(HauraFinance.programFee(p))})</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Nominal Diterima (Rp)</label><input type="number" name="amount" min="0" required></div>
        </div>
        <div class="row spread" style="flex-wrap:wrap">
          <label style="font-size:13px;font-weight:700;color:var(--navy);display:flex;align-items:center;gap:6px">
            <input type="checkbox" name="markAsPaidFull">
            Tandai LUNAS (Meski bayar di bawah tarif pelatihan)
          </label>
          <button type="submit" class="button green small">Simpan & Terbitkan Kuitansi</button>
        </div>
      </form>
    </div>

    <!-- VERIFIKASI PEMBAYARAN MASUK (TRANSFER / SBAR / PO ALKES) -->
    ${(pendingChat.length || pendingAlkes.length) ? `
      <div class="card" style="border-color:#fde68a;background:#fffbeb">
        <h3 style="margin:0 0 10px;font-size:15px;color:#92400e">⏳ Konfirmasi Pembayaran Masuk</h3>
        ${pendingChat.map(cp => {
          const usr = state.users.find(u => u.id === cp.userId) || {};
          return `
            <div class="row spread" style="padding:8px 0;border-bottom:1px solid #fef3c7;flex-wrap:wrap">
              <div><b>Konsultasi SBAR:</b> ${esc(usr.fullTitleName || usr.name || cp.userId)} · ${money(cp.amount)}</div>
              <div class="row">
                ${cp.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(cp.proofPath)}">Bukti</button>` : ''}
                <button type="button" class="button small green" data-action="review-chat-pay" data-id="${esc(cp.id)}" data-decision="confirmed">Setujui</button>
                <button type="button" class="button small danger" data-action="review-chat-pay" data-id="${esc(cp.id)}" data-decision="rejected">Tolak</button>
              </div>
            </div>
          `;
        }).join('')}
        ${pendingAlkes.map(ord => {
          const usr = state.users.find(u => u.id === ord.userId) || {};
          return `
            <div class="row spread" style="padding:8px 0;border-bottom:1px solid #fef3c7;flex-wrap:wrap">
              <div><b>PO Alkes:</b> ${esc(usr.fullTitleName || usr.name || ord.userId)} · ${money(ord.totalAmount)}</div>
              <div class="row">
                ${ord.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(ord.proofPath)}">Bukti</button>` : ''}
                <button type="button" class="button small green" data-action="review-alkes-order" data-id="${esc(ord.id)}" data-decision="confirmed">Konfirmasi PO</button>
                <button type="button" class="button small danger" data-action="review-alkes-order" data-id="${esc(ord.id)}" data-decision="rejected">Tolak</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    <!-- DAFTAR TAGIHAN & STATUS PELUNASAN PESERTA -->
    <div class="card">
      <h3 style="margin:0 0 10px;font-size:15px;color:var(--navy)">Rekap Pembayaran Pelatihan Peserta (${state.enrollments.length})</h3>
      ${state.enrollments.slice(0, 40).map(e => {
        const usr = state.users.find(u => u.id === e.userId) || {};
        const st = HauraFinance.statusLabel(e);
        const sisa = HauraFinance.remainingBalance(e);
        const lastConfirmed = [...(e.payments || [])].reverse().find(p => p.status === 'confirmed' && p.receiptNumber);
        return `
          <div class="row spread" style="padding:8px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap">
            <div>
              <strong>${esc(usr.fullTitleName || usr.name || e.userId)}</strong> · ${esc(e.programTitle)}
              <div style="font-size:12px;color:var(--muted)">Bayar: ${money(e.paidAmount)} / Tarif: ${money(e.billedTotal)} · Sisa: ${money(sisa)}</div>
            </div>
            <div class="row">
              <span class="status ${st.code}">${esc(st.text)}</span>
              ${lastConfirmed ? `<button type="button" class="button small light" data-action="open-receipt" data-enr-id="${esc(e.id)}" data-pay-id="${esc(lastConfirmed.id)}">🖨️ Kuitansi</button>` : ''}
            </div>
          </div>
        `;
      }).join('') || '<p class="empty">Belum ada data pembayaran pelatihan.</p>'}
    </div>
  `;

  const bulkBatchSel = $('#fin-bulk-batch-select', el);
  if (bulkBatchSel) {
    bulkBatchSel.onchange = () => {
      state.finSelectedBatch = bulkBatchSel.value;
      renderAdminFinanceTab(el);
    };
  }
}

/* ============================================================================
   MODUL & E-BOOK + TEXT-TO-VOICE (POIN 3 & POIN 8)
   ============================================================================ */
function wrapTextAsDigitalBookHtml(title, rawText) {
  const paragraphs = String(rawText || '').split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean);
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  body{font-family:Georgia,'Times New Roman',serif;max-width:740px;margin:0 auto;padding:28px 20px 64px;line-height:1.85;font-size:18px;color:#1e293b;background:#fffdf9}
  h1{font-family:Arial,sans-serif;color:#082740;border-bottom:3px solid #c6a44e;padding-bottom:10px;font-size:24px;line-height:1.3}
  p{margin:0 0 16px;text-align:justify;padding:4px 8px;border-radius:8px;transition:background .2s}
  p.tts-active{background:#fef3c7;outline:2px solid #f59e0b}
</style></head><body>
<h1>${esc(title)}</h1>
${paragraphs.map((p, idx) => `<p data-para="${idx}">${esc(p)}</p>`).join('')}
</body></html>`;
}

function renderAdminEbooksTab(el) {
  // Kelompokkan modul berdasarkan judul + path/url agar tampilan distribusi rapi & tidak panjang ke bawah (Poin 3)
  const groupsMap = new Map();
  state.ebooks.forEach(b => {
    const key = `${b.title}__${b.htmlPath || b.url || ''}`;
    if (!groupsMap.has(key)) {
      groupsMap.set(key, {
        key,
        title: b.title,
        description: b.description || '',
        kind: b.kind || 'link',
        htmlPath: b.htmlPath || '',
        url: b.url || '',
        entries: []
      });
    }
    groupsMap.get(key).entries.push(b);
  });
  const groups = [...groupsMap.values()];

  el.innerHTML = `
    <div class="panel-heading"><h2>Modul, Buku Teks & Distribusi</h2><span>${groups.length} Judul Modul</span></div>

    <div class="grid-2" style="align-items:start">
      <!-- FORM INPUT BUKU BARU (TEKS LANGSUNG UNTUK TTS / HTML / LINK) -->
      <form data-form="create-ebook" class="card">
        <h3 style="margin:0 0 10px;font-size:15.5px;color:var(--navy)">📖 Input Modul / Buku Digital</h3>
        <div class="field"><label>Judul Modul / Buku</label><input name="title" required placeholder="Contoh: Modul Perawatan Luka Modern"></div>
        <div class="field"><label>Ringkasan Singkat</label><input name="description" placeholder="Deskripsi materi atau tujuan pembelajaran"></div>
        <div class="field">
          <label>Metode Input Materi</label>
          <select name="inputMode" id="ebook-input-mode">
            <option value="text">Tulis / Tempel Teks Buku (Otomatis Mendukung Baca Suara TTS)</option>
            <option value="html">Unggah File HTML (.html)</option>
            <option value="link">Tautan Eksternal (HTTPS / Google Drive)</option>
          </select>
        </div>
        <div id="ebook-mode-text" class="field">
          <label>Isi Teks Buku (Akan dibacakan oleh fitur Text-to-Voice)</label>
          <textarea name="bookText" rows="6" placeholder="Tempel atau ketik isi bab/materi buku di sini…"></textarea>
        </div>
        <div id="ebook-mode-html" class="field" hidden>
          <label>Pilih File HTML</label>
          <input type="file" name="htmlFile" accept=".html,text/html">
        </div>
        <div id="ebook-mode-link" class="field" hidden>
          <label>URL Tautan Modul (HTTPS)</label>
          <input name="url" placeholder="https://...">
        </div>
        <div class="field">
          <label>Target Akses Awal</label>
          <select name="initialTarget" id="ebook-init-target">
            <option value="all">Semua Peserta Aktif</option>
            <option value="batch">Berdasarkan Angkatan</option>
          </select>
        </div>
        <div id="ebook-init-batch-wrap" class="field" hidden>
          <label>Pilih Angkatan</label>
          <select name="batch">
            ${renderBatchOptionsHtml('', '-- Pilih Angkatan --')}
          </select>
        </div>
        <button type="submit" class="button green">Simpan & Publikasikan Modul</button>
      </form>

      <!-- FORM DISTRIBUSI KE ANGKATAN / PELATIHAN / PESERTA -->
      <form data-form="distribute-ebook-group" class="card" style="background:#f8fbff;border-color:#bfdbfe">
        <h3 style="margin:0 0 10px;font-size:15.5px;color:var(--navy)">🎯 Bagikan Akses Buku ke Peserta</h3>
        <div class="field">
          <label>Pilih Judul Modul</label>
          <select name="groupKey" required>
            ${groups.map(g => `<option value="${esc(g.key)}">${esc(g.title)}</option>`).join('') || '<option value="">Belum ada modul</option>'}
          </select>
        </div>
        <div class="field">
          <label>Target Penerima</label>
          <select name="targetType" id="dist-target-type">
            <option value="batch">Berdasarkan Angkatan (Dropdown)</option>
            <option value="program">Berdasarkan Peserta Pelatihan</option>
            <option value="all">Semua Peserta Aktif</option>
          </select>
        </div>
        <div id="dist-batch-box" class="field">
          <label>Pilih Angkatan</label>
          <select name="batch">
            ${renderBatchOptionsHtml('', '-- Pilih Angkatan --')}
          </select>
        </div>
        <div id="dist-program-box" class="field" hidden>
          <label>Pilih Program Pelatihan</label>
          <select name="programId">
            ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
          </select>
        </div>
        <button type="submit" class="button navy">Berikan Akses Modul</button>
      </form>
    </div>

    <!-- DAFTAR DISTRIBUSI BUKU TERKELOMPOK (PROFESSIONAL DROPDOWN / ACCORDION - POIN 3) -->
    <h3 style="font-size:15.5px;color:var(--navy);margin:14px 0 8px">📚 Daftar Distribusi Modul (Klik Judul untuk Lihat Penerima)</h3>
    ${groups.length ? groups.map(g => {
      const hasAll = g.entries.some(e => e.userId === 'all');
      const userEntries = g.entries.filter(e => e.userId !== 'all');
      return `
        <details class="ebook-group">
          <summary>
            <div class="row" style="min-width:0;flex:1">
              <span>📘</span>
              <div style="min-width:0">
                <div style="color:var(--navy);font-size:14.5px">${esc(g.title)}</div>
                <small class="muted" style="font-weight:400">${esc(g.description || (g.kind === 'html' ? 'Buku Digital (Mendukung Baca Suara)' : 'Tautan Modul'))}</small>
              </div>
            </div>
            <div class="row">
              <span class="pill">${hasAll ? '🌐 Semua Peserta' : `👥 ${userEntries.length} Peserta`}</span>
              <span style="font-size:12px;color:var(--muted)">▾ Rincian</span>
            </div>
          </summary>

          <div style="margin-top:10px;padding-top:10px;border-top:1px solid #f1f5f9">
            <div class="row spread" style="margin-bottom:8px;flex-wrap:wrap">
              <small class="muted">Kelola penerima akses modul ini:</small>
              <button type="button" class="button small danger" data-action="delete-ebook-group" data-key="${esc(g.key)}">🗑️ Hapus Seluruh Modul Ini</button>
            </div>
            ${hasAll ? `
              <div class="ebook-recipient-chip" style="background:#f0fdf4;border-color:#86efac">
                <span><b>🌐 Semua Peserta Aktif</b> memiliki akses penuh.</span>
                <button type="button" class="text-button" style="color:var(--danger)" data-action="delete-doc" data-col="ebooks" data-id="${esc(g.entries.find(e => e.userId === 'all').id)}">Cabut</button>
              </div>
            ` : ''}
            ${userEntries.length ? `
              <div class="ebook-recipient-grid">
                ${userEntries.map(entry => {
                  const usr = state.users.find(u => u.id === entry.userId) || {};
                  return `
                    <div class="ebook-recipient-chip">
                      <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                        <b>${esc(usr.fullTitleName || usr.name || entry.userId)}</b>
                        ${usr.batch ? `<small class="muted">(${esc(usr.batch)})</small>` : ''}
                      </span>
                      <button type="button" class="text-button" style="color:var(--danger);flex-shrink:0" data-action="delete-doc" data-col="ebooks" data-id="${esc(entry.id)}">Cabut</button>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : (!hasAll ? '<small class="muted">Belum ada peserta yang diberi akses.</small>' : '')}
          </div>
        </details>
      `;
    }).join('') : '<p class="empty">Belum ada modul yang dibuat.</p>'}
  `;

  const modeSel = $('#ebook-input-mode', el);
  if (modeSel) {
    modeSel.onchange = () => {
      $('#ebook-mode-text', el).hidden = modeSel.value !== 'text';
      $('#ebook-mode-html', el).hidden = modeSel.value !== 'html';
      $('#ebook-mode-link', el).hidden = modeSel.value !== 'link';
    };
  }
  const initTarget = $('#ebook-init-target', el);
  if (initTarget) {
    initTarget.onchange = () => {
      $('#ebook-init-batch-wrap', el).hidden = initTarget.value !== 'batch';
    };
  }
  const distType = $('#dist-target-type', el);
  if (distType) {
    distType.onchange = () => {
      $('#dist-batch-box', el).hidden = distType.value !== 'batch';
      $('#dist-program-box', el).hidden = distType.value !== 'program';
    };
  }
}

function renderMemberEbooksTab(el) {
  // Deduplikasi judul untuk peserta agar tidak tampil ganda
  const seen = new Set();
  const uniqueBooks = state.ebooks.filter(b => {
    const k = `${b.title}__${b.htmlPath || b.url || ''}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  el.innerHTML = `
    <div class="panel-heading"><h2>Modul & Buku Digital (Baca Suara)</h2><span>${uniqueBooks.length} Modul</span></div>
    ${uniqueBooks.map(b => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>📘 ${esc(b.title)}</strong>
            <div style="font-size:12.5px;color:var(--muted)">${esc(b.description || 'Modul Pembelajaran Haura Institute · Mendukung Fitur Baca Suara')}</div>
          </div>
          <button type="button" class="button small green" data-action="open-ebook" data-id="${esc(b.id)}">📖 Baca & Dengarkan</button>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada modul tersedia untuk akun Anda.</p>'}
  `;
}

/* ============================================================================
   TEXT-TO-VOICE / TEXT-TO-SPEECH BOOK READER ENGINE (POIN 8)
   ============================================================================ */
const ttsState = {
  active: false,
  paused: false,
  chunks: [],
  elements: [],
  idx: 0
};

function populateTtsVoices() {
  const sel = $('#tts-voice');
  if (!sel || !('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return;

  const idVoices = voices.filter(v => /id[-_]ID|indones/i.test(v.lang + ' ' + v.name));
  const otherVoices = voices.filter(v => !/id[-_]ID|indones/i.test(v.lang + ' ' + v.name)).slice(0, 12);
  const currentVal = sel.value;

  sel.innerHTML = `
    <option value="">Suara Indonesia Terbaik (${navigator.onLine ? 'Online Neural' : 'Lokal'})</option>
    ${idVoices.map(v => `<option value="${esc(v.name)}">🇮🇩 ${esc(v.name)}</option>`).join('')}
    ${otherVoices.map(v => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('')}
  `;
  if (currentVal) sel.value = currentVal;
}

if ('speechSynthesis' in window) {
  populateTtsVoices();
  window.speechSynthesis.onvoiceschanged = populateTtsVoices;
}

function stopTts() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  ttsState.elements.forEach(el => el?.classList?.remove('tts-active'));
  ttsState.active = false;
  ttsState.paused = false;
  ttsState.chunks = [];
  ttsState.elements = [];
  ttsState.idx = 0;
  const playBtn = $('#tts-play-btn');
  const pauseBtn = $('#tts-pause-btn');
  const stopBtn = $('#tts-stop-btn');
  const bar = $('#tts-status-bar');
  if (playBtn) playBtn.textContent = '🔊 Baca Suara';
  if (pauseBtn) { pauseBtn.hidden = true; pauseBtn.textContent = '⏸ Jeda'; }
  if (stopBtn) stopBtn.hidden = true;
  if (bar) bar.style.display = 'none';
}

function speakNextChunk() {
  if (!ttsState.active || ttsState.idx >= ttsState.chunks.length) {
    stopTts();
    toast('Pembacaan buku selesai.');
    return;
  }
  const text = ttsState.chunks[ttsState.idx];
  ttsState.elements.forEach(el => el?.classList?.remove('tts-active'));
  const activeEl = ttsState.elements[ttsState.idx];
  if (activeEl) {
    activeEl.classList.add('tts-active');
    activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const bar = $('#tts-status-bar');
  if (bar) {
    bar.style.display = 'block';
    bar.textContent = `🔊 Membacakan bagian ${ttsState.idx + 1} dari ${ttsState.chunks.length}: "${text.slice(0, 95)}${text.length > 95 ? '…' : ''}"`;
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'id-ID';
  utter.rate = Number($('#tts-rate')?.value || 1);

  const voices = window.speechSynthesis.getVoices() || [];
  const chosenName = $('#tts-voice')?.value || '';
  let voice = voices.find(v => v.name === chosenName);
  if (!voice) {
    // Prioritaskan suara Google/Microsoft Natural Bahasa Indonesia saat online
    voice = voices.find(v => /id[-_]ID|indones/i.test(v.lang + ' ' + v.name) && /google|natural|online|gadis|ardi/i.test(v.name))
         || voices.find(v => /id[-_]ID|indones/i.test(v.lang + ' ' + v.name));
  }
  if (voice) utter.voice = voice;

  utter.onend = () => {
    if (!ttsState.active) return;
    ttsState.idx++;
    speakNextChunk();
  };
  utter.onerror = () => {
    if (!ttsState.active) return;
    ttsState.idx++;
    speakNextChunk();
  };
  window.speechSynthesis.speak(utter);
}

function startBookTts() {
  if (!('speechSynthesis' in window)) {
    toast('Browser perangkat ini belum mendukung fitur Text-to-Voice.');
    return;
  }
  const frame = $('#ebook-reader-frame');
  let chunks = [];
  let elements = [];

  try {
    const doc = frame?.contentDocument;
    if (doc?.body) {
      const blocks = [...doc.body.querySelectorAll('h1, h2, h3, p, li')].filter(el => el.innerText.trim().length > 0);
      if (blocks.length) {
        blocks.forEach(el => {
          chunks.push(el.innerText.trim());
          elements.push(el);
        });
      } else {
        const raw = doc.body.innerText || '';
        chunks = raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
      }
    }
  } catch {
    toast('Tautan eksternal tidak mengizinkan pembacaan teks otomatis. Gunakan modul buku teks internal.');
    return;
  }

  if (!chunks.length) {
    toast('Tidak ada teks yang dapat dibaca pada modul ini.');
    return;
  }

  window.speechSynthesis.cancel();
  ttsState.active = true;
  ttsState.paused = false;
  ttsState.chunks = chunks;
  ttsState.elements = elements;
  ttsState.idx = 0;

  const playBtn = $('#tts-play-btn');
  const pauseBtn = $('#tts-pause-btn');
  const stopBtn = $('#tts-stop-btn');
  if (playBtn) playBtn.textContent = '🔄 Ulangi';
  if (pauseBtn) { pauseBtn.hidden = false; pauseBtn.textContent = '⏸ Jeda'; }
  if (stopBtn) stopBtn.hidden = false;

  speakNextChunk();
}

/* ============================================================================
   ALKES & PRE-ORDER (PO) — ADMIN & PESERTA (POIN 5)
   ============================================================================ */
function renderAdminAlkesTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Katalog Jualan Alkes & Pre-Order (PO)</h2><span>${state.alkes.length} Produk</span></div>

    <form data-form="create-alkes" class="card" style="border-color:#86efac;background:#f0fdf4">
      <h3 style="margin:0 0 10px;font-size:15.5px;color:var(--navy)">➕ Tambah Katalog Alkes / Produk Baru</h3>
      <div class="grid-3">
        <div class="field"><label>Nama Alkes / Produk</label><input name="name" required placeholder="Contoh: Set Instrumen Hecting Minor"></div>
        <div class="field"><label>Harga Jual (Rp)</label><input type="number" name="price" min="1000" required placeholder="250000"></div>
        <div class="field"><label>Satuan</label><input name="unit" value="Set" required placeholder="Set / Unit / Box / Pcs"></div>
        <div class="field">
          <label>Kategori</label>
          <select name="kind">
            <option value="alkes">Alat Kesehatan (Alkes)</option>
            <option value="book_physical">Buku Cetak / Modul</option>
            <option value="baju">Seragam / Atribut</option>
          </select>
        </div>
        <div class="field"><label>Status & Estimasi PO</label><input name="estimate" value="Pre-Order (PO 3–5 Hari)" placeholder="Ready Stock / PO 3–5 Hari"></div>
        <div class="field"><label>Foto Produk (Otomatis Kompres)</label><input type="file" name="imageFile" accept="image/*"></div>
      </div>
      <div class="field"><label>Spesifikasi & Keterangan Produk</label><textarea name="description" rows="2" placeholder="Kelengkapan isi paket, merek, garansi…"></textarea></div>
      <button type="submit" class="button green">Simpan ke Katalog Jualan</button>
    </form>

    <!-- PESANAN & PRE-ORDER (PO) MASUK -->
    <div class="card">
      <h3 style="margin:0 0 10px;font-size:15.5px;color:var(--navy)">📦 Pesanan & Pre-Order (PO) Masuk (${state.alkesOrders.length})</h3>
      ${state.alkesOrders.length ? state.alkesOrders.map(ord => {
        const usr = state.users.find(u => u.id === ord.userId) || {};
        const itemSummary = (ord.items || []).map(it => `${it.name} (${it.qty} ${it.unit})`).join(', ');
        return `
          <div class="row spread" style="padding:10px 0;border-bottom:1px solid #f1f5f9;flex-wrap:wrap;gap:8px">
            <div>
              <strong>${esc(usr.fullTitleName || usr.name || ord.userId)}</strong> · <span style="color:var(--green);font-weight:800">${money(ord.totalAmount)}</span>
              <div style="font-size:12.5px">${esc(itemSummary)}</div>
              <div style="font-size:12px;color:var(--muted)">Alamat/Catatan: ${esc(ord.shippingNote || '-')}</div>
            </div>
            <div class="row" style="flex-wrap:wrap">
              <span class="status ${ord.status === 'confirmed' ? 'approved' : ord.status === 'rejected' ? 'rejected' : 'pending'}">
                ${ord.status === 'confirmed' ? `PO Dikonfirmasi (${esc(ord.receiptNumber || 'Lunas')})` : ord.status === 'rejected' ? 'Ditolak' : 'Menunggu Konfirmasi'}
              </span>
              ${ord.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(ord.proofPath)}">Bukti Bayar</button>` : ''}
              ${ord.status === 'pending' ? `
                <button type="button" class="button small green" data-action="review-alkes-order" data-id="${esc(ord.id)}" data-decision="confirmed">Konfirmasi PO</button>
                <button type="button" class="button small danger" data-action="review-alkes-order" data-id="${esc(ord.id)}" data-decision="rejected">Tolak</button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('') : '<p class="empty">Belum ada pesanan / PO masuk.</p>'}
    </div>

    <!-- KATALOG TERPASANG -->
    <h3 style="font-size:15.5px;color:var(--navy);margin:14px 0 8px">Daftar Katalog Alkes (${state.alkes.length})</h3>
    <div class="grid-3">
      ${state.alkes.map(it => `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            ${it.imagePath ? `<img data-img-path="${esc(it.imagePath)}" src="./assets/logo.png" alt="${esc(it.name)}" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:8px">` : ''}
            <div class="row spread"><strong>${esc(it.name)}</strong><span class="pill">${esc(it.estimate || 'PO')}</span></div>
            <div style="color:var(--green);font-weight:800;margin:4px 0">${money(it.price)} / ${esc(it.unit)}</div>
            <p class="muted" style="font-size:12.5px">${esc(it.description || '')}</p>
          </div>
          <button type="button" class="button small danger" data-action="delete-doc" data-col="alkes" data-id="${esc(it.id)}">Hapus Produk</button>
        </div>
      `).join('') || '<p class="empty">Belum ada produk dalam katalog.</p>'}
    </div>
  `;
}

function renderMemberAlkesTab(el) {
  const items = state.alkes.filter(a => a.published && !a.archived);
  const myOrders = state.alkesOrders.filter(o => o.userId === state.user.uid);

  el.innerHTML = `
    <div class="panel-heading"><h2>Katalog Alkes & Pre-Order (PO)</h2><span>${items.length} Produk</span></div>
    <div class="grid-3">
      ${items.map(it => `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            ${it.imagePath ? `<img data-img-path="${esc(it.imagePath)}" src="./assets/logo.png" alt="${esc(it.name)}" style="width:100%;height:150px;object-fit:cover;border-radius:8px;margin-bottom:8px">` : ''}
            <div class="row spread">
              <strong>${esc(it.name)}</strong>
              <span class="pill">${esc(it.estimate || 'Pre-Order')}</span>
            </div>
            <div style="color:var(--green);font-weight:800;font-size:16px;margin:4px 0">${money(it.price)} / ${esc(it.unit)}</div>
            <p class="muted" style="font-size:12.5px">${esc(it.description || '')}</p>
          </div>
          <button type="button" class="button small green" data-action="order-alkes-modal" data-id="${esc(it.id)}">🛒 Pesan / PO Sekarang</button>
        </div>
      `).join('') || '<p class="empty">Belum ada produk alkes tersedia.</p>'}
    </div>

    <h3 style="font-size:15.5px;color:var(--navy);margin:18px 0 8px">Riwayat Pesanan & PO Saya (${myOrders.length})</h3>
    ${myOrders.length ? myOrders.map(ord => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc((ord.items || []).map(i => `${i.name} × ${i.qty}`).join(', '))}</strong>
            <div style="font-size:12.5px;color:var(--muted)">Total: <b>${money(ord.totalAmount)}</b> · ${esc(ord.shippingNote || '')}</div>
          </div>
          <span class="status ${ord.status === 'confirmed' ? 'approved' : ord.status === 'rejected' ? 'rejected' : 'pending'}">
            ${ord.status === 'confirmed' ? `PO Dikonfirmasi (${esc(ord.receiptNumber || 'Lunas')})` : ord.status === 'rejected' ? 'Ditolak' : 'Menunggu Konfirmasi Admin'}
          </span>
        </div>
      </div>
    `).join('') : '<p class="empty">Anda belum memiliki riwayat pesanan / PO.</p>'}
  `;
}

/* ============================================================================
   PESERTA & MASTER ANGKATAN (POIN 10: BUAT ANGKATAN DULU -> DROPDOWN)
   ============================================================================ */
function renderAdminUsersTab(el) {
  const cms = state.settings || {};
  const masterBatches = Array.isArray(cms.batches) ? cms.batches : [];
  const allBatchNames = getAllBatches();

  el.innerHTML = `
    <div class="panel-heading"><h2>Peserta & Master Angkatan</h2><span>${state.users.length} Akun</span></div>

    <!-- MANAJEMEN MASTER ANGKATAN (POIN 10) -->
    <div class="card" style="border-color:#bfdbfe;background:#f8fbff">
      <h3 style="margin:0 0 8px;font-size:15.5px;color:var(--navy)">🏷️ Manajemen Master Angkatan (Otomatis Jadi Dropdown di Semua Form)</h3>
      <form data-form="add-master-batch" class="row" style="flex-wrap:wrap;margin-bottom:10px">
        <input name="batchName" placeholder="Nama Angkatan Baru (Contoh: Angkatan 1 - 2026)" required style="flex:1;min-width:220px">
        <input name="batchNote" placeholder="Keterangan / Tahun (Opsional)" style="flex:1;min-width:180px">
        <button type="submit" class="button navy small">+ Buat Angkatan</button>
      </form>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${allBatchNames.length ? allBatchNames.map(bName => {
          const count = state.users.filter(u => String(u.batch || '').trim() === bName).length;
          const isMaster = masterBatches.some(x => (typeof x === 'string' ? x : x.name) === bName);
          return `
            <span class="pill" style="background:#fff;border:1px solid var(--border);color:var(--navy)">
              <b>${esc(bName)}</b> (${count} peserta)
              ${isMaster ? `<button type="button" class="text-button" style="color:var(--danger);margin-left:4px" data-action="remove-master-batch" data-name="${esc(bName)}" title="Hapus Angkatan">×</button>` : ''}
            </span>
          `;
        }).join('') : '<small class="muted">Belum ada angkatan dibuat. Buat angkatan pertama di atas.</small>'}
      </div>
    </div>

    ${state.users.map(u => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div class="row">
            ${avatarHtml(u, 44)}
            <div>
              <strong>${esc(u.fullTitleName || u.name)}</strong>
              <div style="font-size:12px;color:var(--muted)">${esc(u.email || '')} · ${esc(u.institution || '-')} · Angkatan: <b>${esc(u.batch || 'Belum diatur')}</b></div>
            </div>
          </div>
          <div class="row" style="flex-wrap:wrap">
            <span class="status ${u.status === 'approved' ? 'approved' : 'pending'}">${esc(u.status)}</span>
            <button type="button" class="button small light" data-action="edit-user-admin" data-uid="${esc(u.id)}">Kelola Akun & Angkatan</button>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

/* ============================================================================
   ADMIN PENGATURAN PORTAL, VIDEO BERANDA & BACKUP / RESTORE
   ============================================================================ */
function renderAdminCmsTab(el) {
  const cms = state.settings || {};
  el.innerHTML = `
    <div class="panel-heading"><h2>Pengaturan Portal & Backup</h2><span>Admin</span></div>

    <div class="card" style="border-color:#86efac;background:#f0fdf4">
      <h3 style="margin:0 0 6px;font-size:15.5px;color:var(--navy)">💾 Backup & Restore Data</h3>
      <p class="muted" style="font-size:13px;margin:0 0 10px">Unduh cadangan seluruh database dalam format JSON, atau unggah file backup untuk memulihkan data.</p>
      <div class="actions">
        <button type="button" class="button green small" data-action="download-backup-json">⬇️ Download Backup (.json)</button>
        <label class="button outline small" style="cursor:pointer;margin:0">
          ⬆️ Upload & Terapkan Backup (.json)
          <input type="file" accept=".json,application/json" data-action="upload-restore-json" hidden>
        </label>
      </div>
    </div>

    <form data-form="save-cms-settings" class="card">
      <h3 style="margin:0 0 12px;font-size:15.5px;color:var(--navy)">Identitas, Video Beranda & Rekening Pembayaran</h3>
      <div class="grid-2">
        <div class="field"><label>Nama Brand Header</label><input name="logoText" value="${esc(cms.logoText || 'HAURA')}" required></div>
        <div class="field"><label>Judul Utama Beranda</label><input name="welcomeTitle" value="${esc(cms.welcomeTitle || 'Tumbuh bersama. Merawat lebih baik.')}" required></div>
        <div class="field"><label>Biaya Langganan Konsultasi SBAR (Rp)</label><input type="number" name="chatFee" value="${Number(cms.chatFee || 50000)}" min="0"></div>
        <div class="field"><label>Durasi Langganan Konsultasi</label><input name="chatDurationLabel" value="${esc(cms.chatDurationLabel || '30 Hari')}"></div>
      </div>
      <div class="field"><label>Deskripsi Beranda</label><textarea name="welcomeText" rows="2" required>${esc(cms.welcomeText || '')}</textarea></div>
      <div class="grid-2">
        <div class="field">
          <label>Unggah Video Beranda (MP4 / WebM)</label>
          <input type="file" name="videoFile" accept="video/mp4,video/webm">
          ${cms.videoPath ? `<small style="color:#166534;display:block;margin-top:4px">Video terpasang <button type="button" class="text-button" data-action="remove-hero-video" style="color:var(--danger)">Hapus Video</button></small>` : ''}
        </div>
        <div class="field">
          <label>Atau Tautan Video (YouTube / Google Drive)</label>
          <input name="videoUrl" value="${esc(cms.videoUrl || '')}" placeholder="https://www.youtube.com/watch?v=...">
        </div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Unggah Gambar QRIS Pembayaran</label><input type="file" name="qrisFile" accept="image/*"></div>
        <div class="field"><label>Informasi Rekening Transfer</label><textarea name="paymentInfo" rows="2">${esc(cms.paymentInfo || '')}</textarea></div>
      </div>
      <button type="submit" class="button navy">Simpan Pengaturan</button>
    </form>
  `;
}

/* ============================================================================
   PROGRAM & EVALUASI
   ============================================================================ */
function renderMemberProgramsTab(el) {
  const progs = state.programs.filter(p => p.published && !p.archived);
  const myEnrs = state.enrollments.filter(e => e.userId === state.user.uid);
  el.innerHTML = `
    <div class="panel-heading"><h2>Pelatihan</h2><span>${progs.length} Program</span></div>
    ${myEnrs.length ? `
      <h3 style="font-size:15px;margin:0 0 8px">Pelatihan Saya</h3>
      ${myEnrs.map(e => {
        const st = HauraFinance.statusLabel(e);
        const sisa = HauraFinance.remainingBalance(e);
        return `
          <div class="card">
            <div class="row spread" style="flex-wrap:wrap">
              <div>
                <strong>${esc(e.programTitle)}</strong>
                <div style="font-size:12.5px;color:var(--muted)">Dibayar: ${money(e.paidAmount)} · Sisa: ${money(sisa)}</div>
              </div>
              <span class="status ${st.code}">${esc(st.text)}</span>
            </div>
            ${sisa > 0 ? `
              <form data-form="submit-installment" data-id="${esc(e.id)}" class="row" style="margin-top:10px;flex-wrap:wrap">
                <input type="number" name="amount" value="${sisa}" min="1000" max="${sisa}" required style="max-width:160px">
                <input type="file" name="proof" accept="image/*" required style="max-width:240px">
                <button type="submit" class="button small green">Kirim Pelunasan</button>
              </form>
            ` : ''}
          </div>
        `;
      }).join('')}
    ` : ''}
    <h3 style="font-size:15px;margin:16px 0 8px">Katalog Program</h3>
    ${progs.map(p => {
      const fee = HauraFinance.programFee(p);
      const dp = HauraFinance.programMinDp(p);
      const already = myEnrs.some(e => e.programId === p.id);
      return `
        <div class="card">
          <div class="row spread"><strong>${esc(p.title)}</strong><span class="pill">${fee > 0 ? money(fee) : 'Gratis'}</span></div>
          <p class="muted" style="font-size:13.5px;margin:6px 0">${esc(p.description)}</p>
          ${already ? '<span class="status approved">Sudah Terdaftar</span>' : `
            <form data-form="paid-enroll" data-program-id="${esc(p.id)}" class="row" style="margin-top:8px;flex-wrap:wrap">
              <input type="number" name="amount" value="${dp || fee}" min="${dp}" max="${fee}" required style="max-width:160px">
              <input type="file" name="proof" accept="image/*" required style="max-width:240px">
              <button type="submit" class="button small green">Daftar Sekarang</button>
            </form>
          `}
        </div>
      `;
    }).join('') || '<p class="empty">Belum ada program tersedia.</p>'}
  `;
}

function renderAdminProgramsTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Program Pelatihan</h2><span>${state.programs.length} Program</span></div>
    <form data-form="create-program" class="card">
      <h3 style="margin:0 0 10px;font-size:15px">Tambah Program Baru</h3>
      <div class="grid-3">
        <div class="field"><label>Judul Program</label><input name="title" required></div>
        <div class="field"><label>Biaya Total (Rp)</label><input type="number" name="totalFee" value="0" min="0" required></div>
        <div class="field"><label>DP Minimal (Rp)</label><input type="number" name="minDownPayment" value="0" min="0"></div>
      </div>
      <div class="field"><label>Deskripsi</label><textarea name="description" rows="2" required></textarea></div>
      <button type="submit" class="button green small">Simpan Program</button>
    </form>
    ${state.programs.map(p => `
      <div class="card">
        <div class="row spread">
          <div><strong>${esc(p.title)}</strong> · <span class="pill">${money(HauraFinance.programFee(p))}</span></div>
          <button type="button" class="button small danger" data-action="delete-doc" data-col="programs" data-id="${esc(p.id)}">Hapus</button>
        </div>
      </div>
    `).join('')}
  `;
}

function renderMemberEvaluationsTab(el) {
  if (state.activeExam) {
    const ev = state.activeExam;
    el.innerHTML = `
      <div class="panel-heading"><h2>${esc(ev.title)}</h2><span class="pill">Waktu Berjalan</span></div>
      <form data-form="submit-exam-answers" data-id="${esc(ev.id)}">
        ${(ev.questions || []).map((q, idx) => `
          <div class="card">
            <div style="font-weight:700;margin-bottom:8px">${idx + 1}. ${esc(q.text)}</div>
            ${(q.options || []).map((opt, oi) => `
              <label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;cursor:pointer;margin-bottom:4px;background:#f8fafc">
                <input type="radio" name="q_${esc(q.id)}" value="${oi}" ${Number(state.examAnswers[q.id]) === oi ? 'checked' : ''}>
                <span>${esc(opt)}</span>
              </label>
            `).join('')}
          </div>
        `).join('')}
        <div class="actions">
          <button type="submit" class="button green">Kumpulkan Jawaban</button>
          <button type="button" class="button light" data-action="cancel-exam">Batal</button>
        </div>
      </form>
    `;
    return;
  }

  const evals = state.evaluations.filter(ev => ev.active);
  el.innerHTML = `
    <div class="panel-heading"><h2>Evaluasi</h2><span>${evals.length} Paket</span></div>
    ${evals.map(ev => {
      const sub = state.evaluationSubmissions.find(s => s.evaluationId === ev.id && s.userId === state.user.uid);
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(ev.title)}</strong>
              <div style="font-size:12.5px;color:var(--muted)">${esc(ev.programTitle)} · Durasi ${ev.durationMinutes} Menit · ${ev.questions?.length || 0} Soal</div>
            </div>
            ${sub?.status === 'submitted'
              ? `<span class="status approved">Nilai: ${sub.score} (${esc(sub.predicate)})</span>`
              : `<button type="button" class="button small green" data-action="start-exam" data-id="${esc(ev.id)}">Mulai Evaluasi</button>`}
          </div>
        </div>
      `;
    }).join('') || '<p class="empty">Belum ada evaluasi aktif untuk angkatan Anda.</p>'}
  `;
}

function renderAdminEvalsTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Evaluasi</h2><span>${state.evaluations.length} Paket</span></div>
    ${state.evaluations.map(ev => `
      <div class="card">
        <div class="row spread">
          <div><strong>${esc(ev.title)}</strong> · ${esc(ev.programTitle)} · Angkatan: <b>${esc(ev.targetBatch || 'ALL')}</b> (${ev.questions?.length || 0} soal)</div>
          <span class="status ${ev.active ? 'approved' : 'pending'}">${ev.active ? 'Aktif' : 'Nonaktif'}</span>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada paket evaluasi.</p>'}
  `;
}

function renderSubscriptionLock(el, gate) {
  el.innerHTML = `
    <div class="panel" style="max-width:520px;margin:28px auto;text-align:center">
      <h2>Aktivasi Akses Portal</h2>
      <p class="muted">${esc(gate.packageName)} — ${money(gate.price)}</p>
      <form data-form="subscribe-access">
        <div class="field"><label>Unggah Bukti Pembayaran</label><input type="file" name="proof" accept="image/*" required></div>
        <button type="submit" class="button green">Kirim Bukti Pembayaran</button>
      </form>
    </div>
  `;
}

/* ============================================================================
   SUBSCRIPTIONS & REAL-TIME SYNC
   ============================================================================ */
let adminSbarUnsub = null;
function subscribeAdminSbar(uid) {
  if (adminSbarUnsub) adminSbarUnsub();
  adminSbarUnsub = B.onSnapshot(B.query(B.col(`conversations/${uid}/messages`), B.orderBy('createdAt', 'asc')), snap => {
    state.sbarMessages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (state.tab === 'chat') renderPortal();
  });
}

function bindCollections() {
  state.unsubs.forEach(fn => fn());
  state.unsubs = [];

  state.unsubs.push(B.onSnapshot(B.doc('settings', 'public'), snap => {
    state.settings = snap.data() || {};
    if (!state.user) renderPublic();
    else renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('programs'), snap => {
    state.programs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!state.user) renderPublic();
    else if (['programs', 'admin-programs', 'admin-certs', 'admin-finance', 'admin-ebooks'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('news'), snap => {
    state.news = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!state.user) renderPublic();
  }));
  state.unsubs.push(B.onSnapshot(B.col('donations'), snap => {
    state.donations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (!state.user) renderPublic();
  }));

  if (!state.user) return;

  state.unsubs.push(B.onSnapshot(B.col('users'), snap => {
    state.users = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const me = state.users.find(u => u.id === state.user.uid);
    if (me) {
      state.profile = me;
      state.isAdmin = me.role === 'admin';
    }
    renderAuthNav();
    renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('communityPosts'), snap => {
    state.communityPosts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (state.tab === 'hailink') renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('directMessages'), snap => {
    state.directMessages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAuthNav();
    if (state.tab === 'directchat') renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('enrollments'), snap => {
    state.enrollments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['programs', 'certificates', 'admin-finance', 'admin-certs'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('chatPayments'), snap => {
    state.chatPayments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['chat', 'admin-finance'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('accessPayments'), snap => {
    state.accessPayments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }));
  state.unsubs.push(B.onSnapshot(B.col('certificates'), snap => {
    state.certificates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['certificates', 'admin-certs'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('evaluations'), snap => {
    state.evaluations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['evaluations', 'admin-evals', 'admin-certs'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('evaluationSubmissions'), snap => {
    state.evaluationSubmissions = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }));
  state.unsubs.push(B.onSnapshot(B.col('ebooks'), snap => {
    state.ebooks = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['ebooks', 'admin-ebooks'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('alkes'), snap => {
    state.alkes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['alkes', 'admin-alkes'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('alkesOrders'), snap => {
    state.alkesOrders = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['alkes', 'admin-alkes', 'admin-finance'].includes(state.tab)) renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('expenses'), snap => {
    state.expenses = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }));
  state.unsubs.push(B.onSnapshot(B.query(B.col(`conversations/${state.user.uid}/messages`), B.orderBy('createdAt', 'asc')), snap => {
    state.sbarMessages = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (state.tab === 'chat' && !state.isAdmin) renderPortal();
  }));
}

/* ============================================================================
   GLOBAL CLICK & FORM HANDLERS
   ============================================================================ */
document.addEventListener('click', async e => {
  if (state.dropdownOpen && !e.target.closest('.account-dropdown')) {
    state.dropdownOpen = false;
    renderAuthNav();
  }

  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;

  try {
    if (action === 'toggle-account-menu') {
      state.dropdownOpen = !state.dropdownOpen;
      renderAuthNav();
    } else if (action === 'sync-now') {
      await withBusy('Menyinkronkan data terbaru…', () => B.refreshNow());
      toast('Data terbaru sudah tersinkron.');
    } else if (action === 'login') {
      await B.login();
    } else if (action === 'register') {
      await B.register();
    } else if (action === 'change-password') {
      state.dropdownOpen = false;
      renderAuthNav();
      await B.changePassword();
    } else if (action === 'logout') {
      state.dropdownOpen = false;
      await withBusy('Keluar dari sesi…', () => B.logout());
      toast('Anda telah keluar.');
    } else if (action === 'nav-tab') {
      state.dropdownOpen = false;
      state.tab = btn.dataset.tab;
      renderAuthNav();
      renderPortal();
    } else if (action === 'goto-programs') {
      state.tab = 'programs';
      renderPortal();
    } else if (action === 'install-help') {
      await installHelp();
    } else if (action === 'close-modal') {
      closeModal();
    } else if (action === 'banner-prev') {
      const len = (state.settings?.banners || []).length;
      if (len) { state.bannerIdx = (state.bannerIdx - 1 + len) % len; renderPublic(); }
    } else if (action === 'banner-next') {
      const len = (state.settings?.banners || []).length;
      if (len) { state.bannerIdx = (state.bannerIdx + 1) % len; renderPublic(); }
    } else if (action === 'banner-dot') {
      state.bannerIdx = Number(btn.dataset.idx || 0);
      renderPublic();
    } else if (action === 'edit-bio-modal') {
      showModal('Edit Bio Hai Link', `
        <form data-form="save-bio">
          <div class="field"><label>Bio / Status Singkat</label><input name="bio" value="${esc(state.profile?.bio || '')}" maxlength="180"></div>
          <button type="submit" class="button green">Simpan Bio</button>
        </form>
      `);
    } else if (action === 'open-story-composer') {
      showModal('Buat Story (24 Jam)', `
        <form data-form="create-story">
          <div class="field"><label>Foto Story (Otomatis Terkompres)</label><input type="file" name="photo" accept="image/*" required></div>
          <div class="field"><label>Keterangan Singkat</label><input name="text" maxlength="250"></div>
          <button type="submit" class="button green">Bagikan Story</button>
        </form>
      `);
    } else if (action === 'view-story') {
      const st = state.communityPosts.find(x => x.id === btn.dataset.id);
      if (!st) return;
      const canDel = state.isAdmin || st.userId === state.user.uid;
      showModal(st.authorName || 'Story', `
        <div style="text-align:center">
          ${st.imagePath ? `<img data-img-path="${esc(st.imagePath)}" src="./assets/logo.png" alt="Story" style="max-height:60vh;border-radius:12px;margin:0 auto 10px;display:block">` : ''}
          ${st.text ? `<p style="font-size:15px;font-weight:600;margin:8px 0">${esc(st.text)}</p>` : ''}
          <small class="muted">${fmtTimeAgo(st.createdAt)}</small>
          ${canDel ? `<div style="margin-top:12px"><button type="button" class="button small danger" data-action="delete-community-post" data-id="${esc(st.id)}">Hapus Story Ini</button></div>` : ''}
        </div>
      `);
    } else if (action === 'toggle-like') {
      await B.toggleLikePost(btn.dataset.id);
    } else if (action === 'focus-comment') {
      const form = document.querySelector(`form[data-form="comment-post"][data-id="${btn.dataset.id}"] input`);
      form?.focus();
    } else if (action === 'delete-community-post') {
      if (!confirm('Hapus konten ini?')) return;
      await withBusy('Menghapus konten…', () => B.deleteCommunityContent({ mode: 'single', postId: btn.dataset.id }));
      closeModal();
      toast('Konten dihapus.');
    } else if (action === 'start-direct-chat') {
      state.activeDirectPeerUid = btn.dataset.uid;
      state.tab = 'directchat';
      renderPortal();
    } else if (action === 'select-direct-peer') {
      state.activeDirectPeerUid = btn.dataset.uid;
      renderPortal();
    } else if (action === 'print-idcard') {
      const box = $('#idcard-preview-box');
      if (!box) return;
      const w = window.open('', '_blank', 'width=720,height=720');
      w.document.write(`<!doctype html><html><head><title>ID Card Haura Institute</title><link rel="stylesheet" href="./assets/app.css"><style>body{display:flex;justify-content:center;align-items:center;min-height:100vh;background:#fff;margin:0}</style></head><body>${box.outerHTML}<script>setTimeout(()=>window.print(),400);<\/script></body></html>`);
      w.document.close();
    } else if (action === 'open-backup-modal') {
      state.dropdownOpen = false;
      renderAuthNav();
      showModal('Backup & Restore Data', `
        <p class="muted" style="font-size:13.5px">Simpan cadangan database ke perangkat atau unggah file backup JSON untuk diterapkan kembali.</p>
        <div class="actions" style="margin-top:12px">
          <button type="button" class="button green" data-action="download-backup-json">⬇️ Download Backup (.json)</button>
          <label class="button outline" style="cursor:pointer;margin:0">
            ⬆️ Upload & Terapkan Backup (.json)
            <input type="file" accept=".json,application/json" data-action="upload-restore-json" hidden>
          </label>
        </div>
      `);
    } else if (action === 'download-backup-json') {
      const data = await withBusy('Menyiapkan file backup…', () => B.exportBackup());
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-haura-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Backup berhasil diunduh.');
    } else if (action === 'remove-hero-video') {
      if (!confirm('Hapus video beranda?')) return;
      const next = Object.assign({}, state.settings, { videoPath: '', videoUrl: '' });
      await withBusy('Menghapus video…', () => B.setDoc(B.doc('settings', 'public'), next, { merge: true }));
      toast('Video beranda dihapus.');
    } else if (action === 'clear-cert-asset') {
      const key = btn.dataset.key;
      if (!key) return;
      const cfg = Object.assign({}, state.settings?.certConfig || {}, { [key]: '' });
      await withBusy('Menghapus aset sertifikat…', () => B.saveCertConfig(cfg));
      toast('Aset sertifikat dihapus.');
    } else if (action === 'admin-preview-cert') {
      const cert = state.certificates.find(c => c.id === btn.dataset.id);
      if (!cert) return;
      const usr = state.users.find(u => u.id === cert.userId) || {};
      const html = buildCertificatePagesHtml(cert, usr, state.settings?.certConfig || {}, state.settings || {});
      showModal('Pratinjau Sertifikat 2 Lembar', `<div style="margin-bottom:10px"><button type="button" class="button small green" onclick="window.print()">🖨️ Cetak / Simpan PDF 2 Lembar</button></div>${html}`);
    } else if (action === 'edit-cert-modal') {
      const cert = state.certificates.find(c => c.id === btn.dataset.id);
      if (!cert) return;
      showModal('Edit Nilai & Data Sertifikat', `
        <form data-form="edit-certificate" data-id="${esc(cert.id)}">
          <div class="field"><label>Nama Penerima Sertifikat</label><input name="recipientName" value="${esc(cert.recipientName || '')}" required></div>
          <div class="grid-2">
            <div class="field"><label>Nilai Angka (0–100)</label><input type="number" step="0.01" min="0" max="100" name="score" value="${esc(cert.score ?? '')}"></div>
            <div class="field"><label>Predikat</label><input name="predicate" value="${esc(cert.predicate || '')}"></div>
          </div>
          <div class="field"><label>Nomor Seri</label><input name="serial" value="${esc(cert.serial || '')}" required></div>
          <div class="field"><label>Kompetensi Lembar ke-2 (Materi | JP)</label><textarea name="competencies" rows="5">${esc(cert.competencies || getProgramCompetenciesText(cert.programId, state.settings?.certConfig || {}))}</textarea></div>
          <button type="submit" class="button green">Simpan Perubahan Sertifikat</button>
        </form>
      `);
    } else if (action === 'recall-cert') {
      if (!confirm('Tarik ulang sertifikat ini agar bisa diperbaiki dan diterbitkan kembali?')) return;
      await withBusy('Menarik ulang sertifikat…', () => B.recallCertificate(btn.dataset.id));
      toast('Sertifikat berhasil ditarik ulang.');
    } else if (action === 'review-chat-pay') {
      await withBusy('Memproses konfirmasi…', () => B.reviewChatPayment(btn.dataset.id, btn.dataset.decision));
      toast('Status langganan konsultasi diperbarui.');
    } else if (action === 'review-alkes-order') {
      await withBusy('Memproses pesanan PO…', () => B.reviewAlkesOrder(btn.dataset.id, btn.dataset.decision));
      toast('Status pesanan PO diperbarui.');
    } else if (action === 'open-receipt') {
      const enr = state.enrollments.find(e => e.id === btn.dataset.enrId);
      const pay = (enr?.payments || []).find(p => p.id === btn.dataset.payId);
      if (!enr || !pay) return;
      const usr = state.users.find(u => u.id === enr.userId) || {};
      const html = HauraFinance.buildReceiptHtml({
        receiptNumber: pay.receiptNumber,
        participantName: usr.fullTitleName || usr.name || enr.userId,
        institution: usr.institution || '-',
        programTitle: enr.programTitle,
        label: pay.label || 'Pembayaran Pelatihan',
        method: pay.method || 'cash',
        amount: pay.amount,
        billedTotal: enr.billedTotal,
        paidAmount: enr.paidAmount,
        remainingBalance: HauraFinance.remainingBalance(enr),
        isPaidFull: HauraFinance.isPaidFull(enr),
        confirmedAt: pay.confirmedAt
      }, state.settings || {});
      const w = window.open('', '_blank', 'width=820,height=720');
      w.document.write(html);
      w.document.close();
    } else if (action === 'view-proof') {
      const url = await withBusy('Memuat bukti pembayaran…', () => resolveImg(btn.dataset.path));
      showModal('Bukti Pembayaran', url ? `<img src="${esc(url)}" alt="Bukti" style="max-height:72vh;margin:0 auto;display:block;border-radius:10px">` : '<p class="empty">Berkas tidak ditemukan.</p>');
    } else if (action === 'remove-master-batch') {
      const targetName = btn.dataset.name;
      if (!confirm(`Hapus "${targetName}" dari daftar Master Angkatan?`)) return;
      const current = Array.isArray(state.settings?.batches) ? state.settings.batches : [];
      const next = current.filter(x => (typeof x === 'string' ? x : x.name) !== targetName);
      await withBusy('Menyimpan Master Angkatan…', () => B.setDoc(B.doc('settings', 'public'), { batches: next }, { merge: true }));
      toast('Angkatan dihapus dari daftar.');
    } else if (action === 'edit-user-admin') {
      const u = state.users.find(x => x.id === btn.dataset.uid);
      if (!u) return;
      showModal('Kelola Akun & Angkatan Peserta', `
        <form data-form="admin-update-user" data-uid="${esc(u.id)}">
          <div class="field">
            <label>Status Akun</label>
            <select name="status">
              <option value="approved" ${u.status === 'approved' ? 'selected' : ''}>Disetujui (Aktif)</option>
              <option value="pending" ${u.status === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="rejected" ${u.status === 'rejected' ? 'selected' : ''}>Ditolak</option>
            </select>
          </div>
          <div class="field">
            <label>Pilih Angkatan (Dropdown Master Angkatan)</label>
            <select name="batch">
              ${renderBatchOptionsHtml(u.batch || '', '-- Tanpa Angkatan --')}
            </select>
          </div>
          <div class="field"><label><input type="checkbox" name="chatAccess" ${u.chatAccess ? 'checked' : ''}> Aktifkan Akses Konsultasi SBAR</label></div>
          <button type="submit" class="button green">Simpan Perubahan</button>
        </form>
      `);
    } else if (action === 'delete-ebook-group') {
      if (!confirm('Hapus seluruh akses dan file untuk judul modul ini?')) return;
      const parts = String(btn.dataset.key || '').split('__');
      const toDel = state.ebooks.filter(b => `${b.title}__${b.htmlPath || b.url || ''}` === btn.dataset.key);
      await withBusy('Menghapus modul…', async () => {
        for (const item of toDel) {
          await B.deleteDoc(B.doc('ebooks', item.id));
        }
      });
      toast('Modul berhasil dihapus.');
    } else if (action === 'delete-doc') {
      if (!confirm('Hapus data ini?')) return;
      await withBusy('Menghapus data…', () => B.deleteDoc(B.doc(btn.dataset.col, btn.dataset.id)));
      toast('Data dihapus.');
    } else if (action === 'start-exam') {
      const ev = state.evaluations.find(x => x.id === btn.dataset.id);
      if (!ev) return;
      const started = await withBusy('Memulai evaluasi…', () => B.startEvaluation(ev.id));
      if (started?.alreadySubmitted) {
        toast('Anda sudah menyelesaikan evaluasi ini.');
        return;
      }
      state.activeExam = ev;
      state.examAnswers = {};
      renderPortal();
    } else if (action === 'cancel-exam') {
      state.activeExam = null;
      state.examAnswers = {};
      renderPortal();
    } else if (action === 'order-alkes-modal') {
      const item = state.alkes.find(x => x.id === btn.dataset.id);
      if (!item) return;
      const cms = state.settings || {};
      showModal(`Pre-Order / Pesan ${item.name}`, `
        <form data-form="submit-alkes-order" data-id="${esc(item.id)}" data-price="${Number(item.price || 0)}">
          <div style="background:#f8fafc;padding:10px;border-radius:10px;margin-bottom:10px;font-size:13px">
            Harga Satuan: <b>${money(item.price)} / ${esc(item.unit)}</b> · Estimasi: <b>${esc(item.estimate || 'Pre-Order')}</b>
          </div>
          <div class="grid-2">
            <div class="field"><label>Jumlah (${esc(item.unit)})</label><input type="number" name="qty" id="po-qty-input" value="1" min="1" max="500" required></div>
            <div class="field"><label>Total Pembayaran</label><input id="po-total-display" value="${money(item.price)}" readonly style="font-weight:800;color:var(--green);background:#f0fdf4"></div>
          </div>
          ${cms.paymentInfo ? `<div style="background:#eff6ff;padding:9px;border-radius:8px;font-size:12.5px;margin-bottom:10px;white-space:pre-line"><b>Info Transfer:</b>\n${esc(cms.paymentInfo)}</div>` : ''}
          <div class="field"><label>Alamat Pengiriman Lengkap & Catatan (Ukuran/Varian)</label><textarea name="shippingNote" rows="2" required placeholder="Nama penerima, alamat lengkap, nomor WA, ukuran/varian…"></textarea></div>
          <div class="field"><label>Unggah Bukti Transfer</label><input type="file" name="proof" accept="image/*" required></div>
          <button type="submit" class="button green">Kirim Pesanan / PO</button>
        </form>
      `);
      const qtyInp = $('#po-qty-input');
      const totDisp = $('#po-total-display');
      if (qtyInp && totDisp) {
        qtyInp.oninput = () => {
          totDisp.value = money(Math.max(1, Number(qtyInp.value || 1)) * Number(item.price || 0));
        };
      }
    } else if (action === 'print-cert-modal') {
      const cert = state.certificates.find(c => c.id === btn.dataset.id);
      if (!cert) return;
      const html = buildCertificatePagesHtml(cert, state.profile, state.settings?.certConfig || {}, state.settings || {});
      showModal('Sertifikat 2 Lembar', `<div style="margin-bottom:10px"><button type="button" class="button small green" onclick="window.print()">🖨️ Cetak / Simpan PDF 2 Lembar</button></div>${html}`);
    } else if (action === 'open-charity') {
      const cms = state.settings || {};
      showModal(cms.charity?.title || 'Celengan Amal Haura', `
        <p class="muted" style="font-size:13.5px">${esc(cms.charity?.description || 'Salurkan donasi terbaik Anda.')}</p>
        ${cms.charity?.qrisPath ? `<img data-img-path="${esc(cms.charity.qrisPath)}" src="./assets/logo.png" alt="QRIS Amal" style="max-width:210px;margin:0 auto 12px;display:block;border-radius:10px">` : ''}
        <form data-form="submit-donation">
          <div class="field"><label>Nama Donatur</label><input name="donorName" value="${esc(state.profile?.fullTitleName || state.profile?.name || 'Hamba Allah')}" required></div>
          <div class="field"><label>Nominal (Rp)</label><input type="number" name="amount" min="1000" value="50000" required></div>
          <div class="field"><label>Doa / Keterangan</label><input name="note" maxlength="300"></div>
          <button type="submit" class="button green">Kirim Donasi</button>
        </form>
      `);
    } else if (action === 'verify-cert-modal') {
      showModal('Cek Keaslian Sertifikat', `
        <form data-form="verify-cert">
          <div class="field"><label>Nomor Seri Sertifikat</label><input name="serial" required placeholder="Contoh: HI/CERT/2026/0001"></div>
          <button type="submit" class="button navy">Periksa</button>
        </form>
        <div id="verify-cert-result" style="margin-top:12px"></div>
      `);
    } else if (action === 'verify-receipt-modal') {
      showModal('Cek Kuitansi', `
        <form data-form="verify-receipt">
          <div class="field"><label>Nomor Kuitansi</label><input name="receiptNumber" required placeholder="Contoh: KWT/HI/2026/00001"></div>
          <button type="submit" class="button navy">Periksa</button>
        </form>
        <div id="verify-receipt-result" style="margin-top:12px"></div>
      `);
    } else if (action === 'privacy') {
      showModal('Ketentuan Layanan', '<p style="font-size:14px">Seluruh data peserta, evaluasi, sertifikat, dan aktivitas komunitas Hai Link dikelola secara aman oleh Haura Institute untuk keperluan pendidikan dan pengembangan kompetensi keperawatan.</p>');
    } else if (action === 'open-ebook') {
      const eb = state.ebooks.find(x => x.id === btn.dataset.id);
      if (!eb) return;
      stopTts();
      $('#ebook-reader').style.display = 'flex';
      $('#ebook-reader-title').textContent = eb.title;
      populateTtsVoices();
      const frame = $('#ebook-reader-frame');
      if (eb.kind === 'html' && eb.htmlPath) {
        const html = await withBusy('Membuka buku digital…', () => B.readHtmlFile(eb.htmlPath));
        frame.srcdoc = html || '<p>Modul tidak ditemukan.</p>';
      } else if (eb.url) {
        frame.removeAttribute('srcdoc');
        frame.src = eb.url;
      }
    } else if (action === 'tts-toggle') {
      startBookTts();
    } else if (action === 'tts-pause') {
      if (!('speechSynthesis' in window)) return;
      const pauseBtn = $('#tts-pause-btn');
      if (ttsState.paused) {
        window.speechSynthesis.resume();
        ttsState.paused = false;
        if (pauseBtn) pauseBtn.textContent = '⏸ Jeda';
      } else {
        window.speechSynthesis.pause();
        ttsState.paused = true;
        if (pauseBtn) pauseBtn.textContent = '▶️ Lanjut';
      }
    } else if (action === 'tts-stop') {
      stopTts();
    } else if (action === 'toggle-fullscreen-ebook') {
      const elR = $('#ebook-reader');
      if (!document.fullscreenElement) elR?.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    } else if (action === 'close-ebook') {
      stopTts();
      $('#ebook-reader').style.display = 'none';
      $('#ebook-reader-frame').srcdoc = '';
    }
  } catch (err) {
    toast(B.errorMessage(err));
  }
});

// Upload file input langsung (Banner Cover FB & Restore Backup JSON)
document.addEventListener('change', async e => {
  const input = e.target;
  const action = input.dataset?.action;
  if (!action) return;

  try {
    if (action === 'upload-cover' && input.files?.[0]) {
      await withBusy('⏳ Mengompres & mengunggah banner…', async () => {
        const path = `covers/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(path, input.files[0]);
        await B.updateDoc(B.doc('users', state.user.uid), { coverPath: path, updatedAt: new Date().toISOString() });
      });
      toast('Banner profil diperbarui.');
    } else if (action === 'upload-restore-json' && input.files?.[0]) {
      const text = await input.files[0].text();
      const parsed = JSON.parse(text);
      const dbObj = parsed.db || parsed;
      const usersN = Object.keys(dbObj?.collections?.users || {}).length;
      const progsN = Object.keys(dbObj?.collections?.programs || {}).length;
      if (!confirm(`Terapkan backup ini?\nBerisi ${usersN} akun dan ${progsN} program.\nData saat ini akan diganti dengan isi file backup.`)) {
        input.value = '';
        return;
      }
      const res = await withBusy('⏳ Memulihkan database dari backup…', () => B.restoreBackup(parsed));
      closeModal();
      toast(`Backup diterapkan (${res.usersCount} akun, ${res.programsCount} program).`);
    }
  } catch (err) {
    toast(B.errorMessage(err));
  } finally {
    input.value = '';
  }
});

// Form Submissions dengan Indikator Proses Jelas (Poin 10)
document.addEventListener('submit', async e => {
  const form = e.target;
  const type = form.dataset?.form;
  if (!type) return;
  e.preventDefault();
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    const fd = new FormData(form);
    if (type === 'save-bio') {
      await withBusy('Menyimpan bio…', () => B.updateDoc(B.doc('users', state.user.uid), { bio: String(fd.get('bio') || '').trim(), updatedAt: new Date().toISOString() }));
      closeModal();
      toast('Bio diperbarui.');
    } else if (type === 'hailink-post') {
      const text = String(fd.get('text') || '').trim();
      const file = fd.get('photo');
      const asStory = fd.get('asStory') === 'on';
      await withBusy(file && file.size > 0 ? '⏳ Mengompres & mengunggah foto…' : 'Mengirim kiriman…', async () => {
        let imagePath = '';
        if (file && file.size > 0) {
          imagePath = `community/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(imagePath, file);
        }
        await B.createCommunityPost({
          kind: asStory ? 'story' : 'post',
          text,
          imagePath,
          authorName: state.profile?.fullTitleName || state.profile?.name || 'Anggota',
          authorInstitution: state.profile?.institution || '',
          authorBatch: state.profile?.batch || '',
          authorPhotoPath: state.profile?.photoPath || ''
        });
      });
      form.reset();
      toast(asStory ? 'Story dibagikan (aktif 24 jam).' : 'Kiriman dibagikan ke Hai Link.');
    } else if (type === 'create-story') {
      const file = fd.get('photo');
      const text = String(fd.get('text') || '').trim();
      if (!file || !file.size) throw new Error('Pilih foto story terlebih dahulu.');
      await withBusy('⏳ Mengompres & mengunggah story…', async () => {
        const imagePath = `community/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(imagePath, file);
        await B.createCommunityPost({
          kind: 'story',
          text,
          imagePath,
          authorName: state.profile?.fullTitleName || state.profile?.name || 'Anggota',
          authorPhotoPath: state.profile?.photoPath || ''
        });
      });
      closeModal();
      toast('Story berhasil dibagikan.');
    } else if (type === 'comment-post') {
      const txt = String(fd.get('text') || '').trim();
      if (!txt) return;
      await B.commentPost(form.dataset.id, txt, {
        name: state.profile?.fullTitleName || state.profile?.name || 'Anggota',
        photoPath: state.profile?.photoPath || ''
      });
      form.reset();
    } else if (type === 'send-direct-msg') {
      const text = String(fd.get('text') || '').trim();
      const file = fd.get('photo');
      let imagePath = '';
      if (file && file.size > 0) {
        imagePath = await withBusy('⏳ Mengunggah foto pesan…', async () => {
          const p = `community/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(p, file);
          return p;
        });
      }
      if (!text && !imagePath) return;
      await B.sendDirectMessage({ toUid: state.activeDirectPeerUid, text, imagePath });
      form.reset();
    } else if (type === 'subscribe-chat') {
      const file = fd.get('proof');
      if (!file || !file.size) throw new Error('Unggah bukti pembayaran.');
      await withBusy('⏳ Mengunggah bukti pembayaran…', async () => {
        const path = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(path, file);
        await B.subscribeChat(path);
      });
      toast('Bukti pembayaran terkirim. Menunggu konfirmasi Admin.');
    } else if (type === 'send-sbar') {
      const threadUid = form.dataset.threadUid;
      await withBusy('Mengirim konsultasi SBAR…', async () => {
        if (state.isAdmin) {
          await B.addDoc(B.col(`conversations/${threadUid}/messages`), {
            senderId: state.user.uid,
            senderRole: 'admin',
            kind: 'text',
            text: String(fd.get('text') || '').trim(),
            createdAt: B.serverTimestamp()
          });
        } else {
          await B.addDoc(B.col(`conversations/${threadUid}/messages`), {
            senderId: state.user.uid,
            senderRole: 'peserta',
            kind: 'sbar',
            text: '',
            sbar: {
              s: String(fd.get('s') || '').trim(),
              b: String(fd.get('b') || '').trim(),
              a: String(fd.get('a') || '').trim(),
              r: String(fd.get('r') || '').trim()
            },
            createdAt: B.serverTimestamp()
          });
        }
      });
      form.reset();
      toast('Konsultasi terkirim.');
    } else if (type === 'save-personal-idcard') {
      const cfg = {
        orientation: String(fd.get('orientation') || 'vertical'),
        primaryColor: String(fd.get('primaryColor') || '#082740'),
        accentColor: String(fd.get('accentColor') || '#c6a44e'),
        showStr: fd.get('showStr') === 'on',
        showBatch: fd.get('showBatch') === 'on',
        showBlood: fd.get('showBlood') === 'on'
      };
      await withBusy('Menyimpan pengaturan ID Card…', () => B.updateDoc(B.doc('users', state.user.uid), {
        bloodType: String(fd.get('bloodType') || '').trim(),
        idCardConfig: cfg,
        updatedAt: new Date().toISOString()
      }));
      toast('Pengaturan ID Card disimpan.');
    } else if (type === 'save-admin-idcard-template') {
      const nextCms = Object.assign({}, state.settings, {
        idCardConfig: {
          institutionTitle: String(fd.get('institutionTitle') || 'HAURA INSTITUTE').trim(),
          subtitle: String(fd.get('subtitle') || 'KARTU TANDA ANGGOTA').trim(),
          orientation: String(fd.get('orientation') || 'vertical'),
          validityText: String(fd.get('validityText') || 'Berlaku Selama Terdaftar Aktif').trim(),
          primaryColor: String(fd.get('primaryColor') || '#082740'),
          accentColor: String(fd.get('accentColor') || '#c6a44e')
        }
      });
      await withBusy('Menyimpan template ID Card…', () => B.setDoc(B.doc('settings', 'public'), nextCms, { merge: true }));
      toast('Template ID Card global disimpan.');
    } else if (type === 'update-profile') {
      const photoFile = fd.get('photoFile');
      await withBusy(photoFile && photoFile.size > 0 ? '⏳ Mengompres & mengunggah pas foto 3×4…' : 'Menyimpan biodata…', async () => {
        const patch = {
          fullTitleName: String(fd.get('fullTitleName') || '').trim(),
          name: String(fd.get('name') || '').trim(),
          nik: String(fd.get('nik') || '').trim(),
          strNumber: String(fd.get('strNumber') || '').trim(),
          birthPlace: String(fd.get('birthPlace') || '').trim(),
          birthDate: String(fd.get('birthDate') || '').trim(),
          phone: String(fd.get('phone') || '').trim(),
          institution: String(fd.get('institution') || '').trim(),
          education: String(fd.get('education') || '').trim(),
          bloodType: String(fd.get('bloodType') || '').trim(),
          address: String(fd.get('address') || '').trim(),
          updatedAt: new Date().toISOString()
        };
        if (photoFile && photoFile.size > 0) {
          const pPath = `profiles/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(pPath, photoFile);
          resolvedUrlCache.delete(pPath);
          patch.photoPath = pPath;
        }
        await B.updateDoc(B.doc('users', state.user.uid), patch);
      });
      renderAuthNav();
      toast('Biodata & foto profil berhasil disimpan.');
    } else if (type === 'save-cert-config') {
      await withBusy('⏳ Menyimpan pengaturan permanen sertifikat…', async () => {
        const prevCfg = state.settings?.certConfig || {};
        const progId = String(fd.get('configProgramId') || '').trim();
        const compText = String(fd.get('programCompetenciesText') || '').trim();
        const progCompMap = Object.assign({}, prevCfg.programCompetencies || {});
        if (progId) progCompMap[progId] = compText;

        const cfg = Object.assign({}, prevCfg, {
          orientation: String(fd.get('orientation') || 'landscape'),
          frameStyle: String(fd.get('frameStyle') || 'classic-gold'),
          city: String(fd.get('city') || 'Lombok Tengah').trim(),
          institutionName: String(fd.get('institutionName') || 'HAURA INSTITUTE').trim(),
          subtitle: String(fd.get('subtitle') || '').trim(),
          partnerName: String(fd.get('partnerName') || '').trim(),
          signerName: String(fd.get('signerName') || '').trim(),
          signerTitle: String(fd.get('signerTitle') || '').trim(),
          leftSignerName: String(fd.get('leftSignerName') || '').trim(),
          leftSignerTitle: String(fd.get('leftSignerTitle') || '').trim(),
          framePrimaryColor: String(fd.get('framePrimaryColor') || '#082740'),
          frameAccentColor: String(fd.get('frameAccentColor') || '#c6a44e'),
          showParticipantPhoto: fd.get('showParticipantPhoto') === 'on',
          bodyTemplate: String(fd.get('bodyTemplate') || '').trim(),
          backCompetencies: progId ? (prevCfg.backCompetencies || compText) : compText,
          programCompetencies: progCompMap
        });

        const partnerLogoFile = fd.get('partnerLogoFile');
        if (partnerLogoFile && partnerLogoFile.size > 0) {
          const p = `public/partners/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(p, partnerLogoFile);
          cfg.partnerLogoPath = p;
        }
        const leftSigFile = fd.get('leftSignatureFile');
        if (leftSigFile && leftSigFile.size > 0) {
          const p = `public/sign/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(p, leftSigFile);
          cfg.leftSignaturePath = p;
        }
        const rightSigFile = fd.get('signatureFile');
        if (rightSigFile && rightSigFile.size > 0) {
          const p = `public/sign/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(p, rightSigFile);
          cfg.signaturePath = p;
        }
        const frameFile = fd.get('frameImageFile');
        if (frameFile && frameFile.size > 0) {
          const p = `public/frames/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(p, frameFile);
          cfg.frameImagePath = p;
          cfg.frameStyle = 'custom-image';
        }
        await B.saveCertConfig(cfg);
      });
      toast('Pengaturan permanen sertifikat & kompetensi pelatihan disimpan.');
    } else if (type === 'issue-certificate') {
      const uid = String(fd.get('userId') || '').trim();
      const pid = String(fd.get('programId') || '').trim();
      const usr = state.users.find(u => u.id === uid);
      const prog = state.programs.find(p => p.id === pid);
      if (!usr || !prog) throw new Error('Pilih peserta dan pelatihan terlebih dahulu.');
      const scoreRaw = String(fd.get('score') || '').trim();
      const scoreVal = scoreRaw !== '' ? Number(scoreRaw) : null;

      await withBusy('⏳ Menerbitkan sertifikat 2 lembar…', () => B.addDoc(B.col('certificates'), {
        userId: uid,
        programId: pid,
        programTitle: prog.title,
        title: prog.title,
        recipientName: usr.fullTitleName || usr.name,
        photoPath: usr.photoPath || '',
        serial: String(fd.get('serial') || '').trim(),
        score: scoreVal,
        predicate: String(fd.get('predicate') || '').trim(),
        competencies: String(fd.get('competencies') || '').trim(),
        orientation: state.settings?.certConfig?.orientation || 'landscape',
        imagePath: '',
        issuedAt: new Date().toISOString(),
        createdAt: B.serverTimestamp()
      }));
      toast(`Sertifikat 2 lembar berhasil diterbitkan untuk ${usr.fullTitleName || usr.name}.`);
    } else if (type === 'edit-certificate') {
      const scoreRaw = String(fd.get('score') || '').trim();
      await withBusy('Menyimpan perubahan sertifikat…', () => B.updateDoc(B.doc('certificates', form.dataset.id), {
        recipientName: String(fd.get('recipientName') || '').trim(),
        score: scoreRaw !== '' ? Number(scoreRaw) : null,
        predicate: String(fd.get('predicate') || '').trim(),
        serial: String(fd.get('serial') || '').trim(),
        competencies: String(fd.get('competencies') || '').trim(),
        updatedAt: new Date().toISOString()
      }));
      closeModal();
      toast('Nilai & data sertifikat berhasil diperbarui.');
    } else if (type === 'admin-bulk-batch') {
      const batch = String(fd.get('batch') || '').trim();
      const programId = String(fd.get('programId') || '').trim();
      const amount = Number(fd.get('amount') || 0);
      const markAsPaidFull = fd.get('markAsPaidFull') === 'on';
      const userIds = fd.getAll('selectedUids').map(String);
      const res = await withBusy('⏳ Memproses pendaftaran & keuangan kolektif angkatan…', () => B.bulkEnrollBatch({
        batch,
        programId,
        amount,
        markAsPaidFull,
        userIds
      }));
      toast(`Berhasil memproses ${res.enrolledCount || userIds.length} peserta pada ${batch}.`);
    } else if (type === 'admin-cash-payment') {
      const res = await withBusy('Mencatat pembayaran & membuat kuitansi…', () => B.recordCashPayment({
        userId: String(fd.get('userId')),
        programId: String(fd.get('programId')),
        amount: Number(fd.get('amount') || 0),
        markAsPaidFull: fd.get('markAsPaidFull') === 'on'
      }));
      toast(`Pembayaran dicatat · No. Kuitansi: ${res.receiptNumber}`);
    } else if (type === 'add-master-batch') {
      const name = String(fd.get('batchName') || '').trim();
      const note = String(fd.get('batchNote') || '').trim();
      if (!name) return;
      const current = Array.isArray(state.settings?.batches) ? [...state.settings.batches] : [];
      if (!current.some(x => (typeof x === 'string' ? x : x.name).toLowerCase() === name.toLowerCase())) {
        current.push({ name, note });
        await withBusy('Menyimpan Master Angkatan…', () => B.setDoc(B.doc('settings', 'public'), { batches: current }, { merge: true }));
      }
      form.reset();
      toast(`Angkatan "${name}" ditambahkan ke daftar dropdown.`);
    } else if (type === 'create-ebook') {
      const title = String(fd.get('title') || '').trim();
      const description = String(fd.get('description') || '').trim();
      const mode = String(fd.get('inputMode') || 'text');
      const initTarget = String(fd.get('initialTarget') || 'all');
      const batch = String(fd.get('batch') || '').trim();

      await withBusy('⏳ Menyimpan & mengunggah buku digital…', async () => {
        let kind = 'html';
        let htmlPath = '';
        let url = '';

        if (mode === 'text') {
          const bookText = String(fd.get('bookText') || '').trim();
          if (!bookText) throw new Error('Isi teks buku tidak boleh kosong.');
          const htmlStr = wrapTextAsDigitalBookHtml(title, bookText);
          htmlPath = `ebooks/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadHtmlFile(htmlPath, htmlStr);
        } else if (mode === 'html') {
          const f = fd.get('htmlFile');
          if (!f || !f.size) throw new Error('Pilih file HTML terlebih dahulu.');
          const htmlStr = await f.text();
          htmlPath = `ebooks/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadHtmlFile(htmlPath, htmlStr);
        } else {
          kind = 'link';
          url = String(fd.get('url') || '').trim();
          if (!/^https:\/\//.test(url)) throw new Error('Tautan modul wajib diawali https://');
        }

        const targets = initTarget === 'batch'
          ? state.users.filter(u => u.status === 'approved' && String(u.batch || '').trim() === batch).map(u => u.id)
          : ['all'];

        if (!targets.length) throw new Error('Tidak ada peserta aktif pada angkatan yang dipilih.');

        for (const uid of targets) {
          await B.addDoc(B.col('ebooks'), {
            title,
            description,
            kind,
            htmlPath,
            url,
            userId: uid,
            createdAt: B.serverTimestamp()
          });
        }
      });
      form.reset();
      toast('Modul buku digital berhasil disimpan & didistribusikan.');
    } else if (type === 'distribute-ebook-group') {
      const groupKey = String(fd.get('groupKey') || '');
      const sample = state.ebooks.find(b => `${b.title}__${b.htmlPath || b.url || ''}` === groupKey);
      if (!sample) throw new Error('Pilih judul modul terlebih dahulu.');
      const targetType = String(fd.get('targetType') || 'batch');
      let targetUids = [];

      if (targetType === 'all') {
        targetUids = ['all'];
      } else if (targetType === 'batch') {
        const bName = String(fd.get('batch') || '').trim();
        targetUids = state.users.filter(u => u.status === 'approved' && String(u.batch || '').trim() === bName).map(u => u.id);
      } else if (targetType === 'program') {
        const pid = String(fd.get('programId') || '').trim();
        targetUids = state.enrollments.filter(e => e.programId === pid).map(e => e.userId);
      }

      if (!targetUids.length) throw new Error('Tidak ada peserta ditemukan pada target yang dipilih.');

      await withBusy(`⏳ Membagikan modul ke ${targetUids.length} target…`, async () => {
        for (const uid of targetUids) {
          const exists = state.ebooks.some(b => `${b.title}__${b.htmlPath || b.url || ''}` === groupKey && b.userId === uid);
          if (!exists) {
            await B.addDoc(B.col('ebooks'), {
              title: sample.title,
              description: sample.description || '',
              kind: sample.kind || 'html',
              htmlPath: sample.htmlPath || '',
              url: sample.url || '',
              userId: uid,
              createdAt: B.serverTimestamp()
            });
          }
        }
      });
      toast('Akses modul berhasil dibagikan.');
    } else if (type === 'create-alkes') {
      const imgFile = fd.get('imageFile');
      await withBusy(imgFile && imgFile.size > 0 ? '⏳ Mengompres & mengunggah foto alkes…' : 'Menyimpan produk katalog…', async () => {
        let imagePath = '';
        if (imgFile && imgFile.size > 0) {
          imagePath = `public/alkes/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(imagePath, imgFile);
        }
        await B.addDoc(B.col('alkes'), {
          name: String(fd.get('name') || '').trim(),
          price: Number(fd.get('price') || 0),
          unit: String(fd.get('unit') || 'Unit').trim(),
          kind: String(fd.get('kind') || 'alkes'),
          estimate: String(fd.get('estimate') || 'Pre-Order (PO)').trim(),
          description: String(fd.get('description') || '').trim(),
          imagePath,
          published: true,
          archived: false,
          createdAt: B.serverTimestamp()
        });
      });
      form.reset();
      toast('Produk alkes berhasil ditambahkan ke katalog.');
    } else if (type === 'save-cms-settings') {
      const vFile = fd.get('videoFile');
      const qFile = fd.get('qrisFile');
      await withBusy('⏳ Menyimpan pengaturan portal…', async () => {
        const next = Object.assign({}, state.settings, {
          logoText: String(fd.get('logoText') || 'HAURA').trim(),
          welcomeTitle: String(fd.get('welcomeTitle') || '').trim(),
          welcomeText: String(fd.get('welcomeText') || '').trim(),
          chatFee: Number(fd.get('chatFee') || 50000),
          chatDurationLabel: String(fd.get('chatDurationLabel') || '30 Hari').trim(),
          videoUrl: String(fd.get('videoUrl') || '').trim(),
          paymentInfo: String(fd.get('paymentInfo') || '').trim()
        });
        if (vFile && vFile.size > 0) {
          const vPath = `public/videos/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(vPath, vFile);
          next.videoPath = vPath;
        }
        if (qFile && qFile.size > 0) {
          const qPath = `public/qris/${crypto.randomUUID().slice(0, 12)}`;
          await B.uploadFile(qPath, qFile);
          next.qrisPath = qPath;
        }
        await B.setDoc(B.doc('settings', 'public'), next, { merge: true });
      });
      toast('Pengaturan portal disimpan.');
    } else if (type === 'admin-update-user') {
      await withBusy('Menyimpan perubahan akun…', () => B.updateDoc(B.doc('users', form.dataset.uid), {
        status: String(fd.get('status') || 'approved'),
        batch: String(fd.get('batch') || '').trim(),
        chatAccess: fd.get('chatAccess') === 'on'
      }));
      closeModal();
      toast('Data peserta & angkatan diperbarui.');
    } else if (type === 'create-program') {
      await withBusy('Menyimpan program…', () => B.addDoc(B.col('programs'), {
        title: String(fd.get('title') || '').trim(),
        description: String(fd.get('description') || '').trim(),
        totalFee: Number(fd.get('totalFee') || 0),
        minDownPayment: Number(fd.get('minDownPayment') || 0),
        published: true,
        archived: false,
        createdAt: B.serverTimestamp()
      }));
      form.reset();
      toast('Program ditambahkan.');
    } else if (type === 'paid-enroll') {
      const file = fd.get('proof');
      await withBusy('⏳ Mengunggah bukti & mendaftar program…', async () => {
        const pPath = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(pPath, file);
        await B.paidEnroll(form.dataset.programId, Number(fd.get('amount') || 0), pPath);
      });
      toast('Pendaftaran program terkirim.');
    } else if (type === 'submit-installment') {
      const file = fd.get('proof');
      await withBusy('⏳ Mengunggah bukti pelunasan…', async () => {
        const pPath = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(pPath, file);
        await B.submitPayment(form.dataset.id, Number(fd.get('amount') || 0), pPath);
      });
      toast('Bukti pelunasan terkirim.');
    } else if (type === 'submit-exam-answers') {
      const answers = {};
      (state.activeExam?.questions || []).forEach(q => {
        const val = fd.get(`q_${q.id}`);
        if (val !== null) answers[q.id] = Number(val);
      });
      const sub = await withBusy('Mengirim jawaban evaluasi…', () => B.submitEvaluation(form.dataset.id, answers));
      state.activeExam = null;
      state.examAnswers = {};
      renderPortal();
      toast(`Evaluasi selesai · Nilai: ${sub.score} (${sub.predicate})`);
    } else if (type === 'submit-alkes-order') {
      const file = fd.get('proof');
      await withBusy('⏳ Mengunggah bukti & mengirim PO…', async () => {
        const pPath = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(pPath, file);
        await B.orderAlkes([{ alkesId: form.dataset.id, qty: Number(fd.get('qty') || 1) }], String(fd.get('shippingNote') || ''), pPath);
      });
      closeModal();
      toast('Pesanan / PO berhasil dikirim.');
    } else if (type === 'verify-cert') {
      const serial = String(fd.get('serial') || '').trim().toUpperCase();
      const idx = state.settings?.certIndex || {};
      const found = idx[serial] || Object.values(idx).find(x => String(x?.serial || '').toUpperCase() === serial);
      $('#verify-cert-result').innerHTML = found
        ? `<div class="card" style="background:#f0fdf4;border-color:#86efac"><b>Sertifikat Sah</b><br>Nama: ${esc(found.recipientName)}<br>Program: ${esc(found.programTitle)}</div>`
        : `<div class="status rejected">Nomor sertifikat tidak ditemukan.</div>`;
    } else if (type === 'verify-receipt') {
      const res = await withBusy('Memeriksa kuitansi…', () => B.verifyReceipt(String(fd.get('receiptNumber') || '')));
      $('#verify-receipt-result').innerHTML = res?.valid
        ? `<div class="card" style="background:#f0fdf4;border-color:#86efac"><b>Kuitansi Sah</b><br>Nama: ${esc(res.receipt.participantName)}<br>Nominal: ${money(res.receipt.amount)}</div>`
        : `<div class="status rejected">Nomor kuitansi tidak ditemukan.</div>`;
    } else if (type === 'submit-donation') {
      await withBusy('Mencatat donasi…', () => B.donate({
        donorName: String(fd.get('donorName') || 'Hamba Allah'),
        amount: Number(fd.get('amount') || 0),
        note: String(fd.get('note') || '')
      }));
      closeModal();
      toast('Terima kasih. Donasi Anda tercatat.');
    }
  } catch (err) {
    toast(B.errorMessage(err));
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
});

// Boot
B.onAuth(user => {
  state.user = user;
  if (!user) {
    state.profile = null;
    state.isAdmin = false;
  }
  renderAuthNav();
  bindCollections();
  renderPortal();
});
