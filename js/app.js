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
  bannerIdx: 0,
  dropdownOpen: false,
  activeExam: null,
  examAnswers: {},
  examTimer: null,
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
   TOP NAVIGATION BAR (FACEBOOK-STYLE DROPDOWN + MASUK / DAFTAR)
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
          ? `<img data-img-path="${esc(p.photoPath)}" src="./assets/logo.png" alt="" class="account-avatar-mini">`
          : `<span class="account-avatar-mini">${esc(initialsOf(displayName))}</span>`}
        <span class="account-trigger-name">${esc(shortName)}</span>
        <span style="font-size:11px;opacity:.85">▾</span>
      </button>
      <div id="account-dropdown-menu" class="account-menu" ${state.dropdownOpen ? '' : 'hidden'}>
        <div class="account-menu-header">
          ${avatarHtml(p, 44, 'avatar-fallback')}
          <div style="min-width:0;flex:1">
            <div style="font-weight:800;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(displayName)}</div>
            <div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.institution || (state.isAdmin ? 'Administrator' : 'Peserta'))}</div>
          </div>
        </div>
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="hailink">🌐 Hai Link (Komunitas)</button>
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="directchat">💬 Pesan ${unreadDm ? `<span class="badge">${unreadDm}</span>` : ''}</button>
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="profile">👤 Biodata & Foto</button>
        <button type="button" class="account-menu-item" data-action="nav-tab" data-tab="idcard">🪪 ID Card & Pengaturan</button>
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
      <div style="position:relative;height:260px;background:#082740">
        ${bUrl ? `<img src="${esc(bUrl)}" alt="${esc(activeB.title || '')}" style="width:100%;height:100%;object-fit:cover;opacity:.85">` : ''}
        <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,39,64,.82),rgba(8,39,64,.25));display:flex;flex-direction:column;justify-content:center;padding:24px 52px;color:#fff">
          <h3 style="margin:0 0 6px;font-size:22px">${esc(activeB.title || 'Haura Institute')}</h3>
          <p style="margin:0;max-width:520px;font-size:14px;color:#e2e8f0">${esc(activeB.caption || '')}</p>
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
   PORTAL UTAMA & TABS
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
    <div class="panel" style="margin-top:14px;padding:16px 20px">
      <div class="row spread" style="flex-wrap:wrap">
        <div class="row">
          ${avatarHtml(p, 52)}
          <div>
            <h2 style="margin:0;font-size:18px;color:var(--navy)">${esc(p.fullTitleName || p.name || state.user.email)}</h2>
            <div style="font-size:12.5px;color:var(--muted)">${esc(p.institution || 'Haura Institute')} ${p.batch ? `· Angkatan ${esc(p.batch)}` : ''} · <span class="status ${isApproved ? 'approved' : 'pending'}">${state.isAdmin ? 'Admin' : (isApproved ? 'Aktif' : 'Menunggu Persetujuan')}</span></div>
          </div>
        </div>
        <div class="row" style="flex-wrap:wrap">
          <span class="pill" style="background:#dcfce7;color:#166534">● ${onlineCount} Online</span>
          <button type="button" class="button small outline" data-action="nav-tab" data-tab="idcard">🪪 ID Card</button>
          <button type="button" class="button small light" data-action="nav-tab" data-tab="profile">👤 Biodata</button>
        </div>
      </div>
    </div>
  `;
  hydrateImages($('#portal-heading'));

  if (!isApproved) {
    $('#tabs').innerHTML = `<button type="button" aria-selected="true">Menunggu Verifikasi</button>`;
    $('#portal-content').innerHTML = `
      <div class="card" style="text-align:center;padding:28px">
        <h3>Akun Sedang Diverifikasi</h3>
        <p class="muted">Pendaftaran Anda telah diterima dan sedang ditinjau oleh Admin Haura Institute. Silakan lengkapi biodata sambil menunggu aktivasi akun.</p>
        <div style="max-width:480px;margin:18px auto;text-align:left" id="pending-profile-box"></div>
      </div>
    `;
    renderProfileTab($('#pending-profile-box'));
    return;
  }

  const tabs = state.isAdmin ? [
    { id: 'hailink', label: '🌐 Hai Link' },
    { id: 'directchat', label: `💬 Pesan${unreadDm ? ` (${unreadDm})` : ''}` },
    { id: 'admin-users', label: '👥 Peserta & Angkatan' },
    { id: 'admin-programs', label: '📚 Program' },
    { id: 'admin-finance', label: '💰 Keuangan' },
    { id: 'admin-certs', label: '🎓 Sertifikat' },
    { id: 'idcard', label: '🪪 ID Card' },
    { id: 'admin-evals', label: '📝 Evaluasi' },
    { id: 'admin-ebooks', label: '📖 Modul & E-Book' },
    { id: 'admin-alkes', label: '🩺 Alkes & Produk' },
    { id: 'chat', label: '🏥 Konsultasi SBAR' },
    { id: 'admin-cms', label: '⚙️ Pengaturan & Backup' }
  ] : [
    { id: 'hailink', label: '🌐 Hai Link' },
    { id: 'directchat', label: `💬 Pesan${unreadDm ? ` (${unreadDm})` : ''}` },
    { id: 'programs', label: '📚 Pelatihan' },
    { id: 'evaluations', label: '📝 Evaluasi' },
    { id: 'ebooks', label: '📖 Modul & E-Book' },
    { id: 'certificates', label: '🎓 Sertifikat' },
    { id: 'idcard', label: '🪪 ID Card' },
    { id: 'alkes', label: '🩺 Alkes & Produk' },
    { id: 'chat', label: '🏥 Konsultasi SBAR' },
    { id: 'profile', label: '👤 Biodata' }
  ];

  if (!tabs.some(t => t.id === state.tab)) state.tab = tabs[0].id;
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
   HAI LINK — KOMUNITAS SOSIAL MEDIA (BANNER FB, STORY 24 JAM, STATUS & FEED)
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
  const batches = [...new Set(approvedPeers.map(u => String(u.batch || '').trim()).filter(Boolean))];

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
            <h2 style="margin:0;font-size:20px;color:var(--navy)">${esc(p.fullTitleName || p.name || 'Anggota Haura')}</h2>
            <div style="font-size:13px;color:var(--muted)">${esc(p.institution || 'Haura Institute')} ${p.batch ? `· Angkatan ${esc(p.batch)}` : ''}</div>
            <div style="font-size:13.5px;margin-top:4px;color:var(--text)">${esc(p.bio || 'Anggota komunitas Hai Link — Haura Institute')}</div>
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
          <strong style="font-size:12.5px;display:block">Buat Story</strong>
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

    <div class="card" style="padding:10px 14px;margin-bottom:14px">
      <div style="font-size:12.5px;font-weight:700;color:var(--navy);margin-bottom:8px">Anggota Aktif (${onlinePeers.length} Online)</div>
      <div style="display:flex;gap:10px;overflow-x:auto;padding-bottom:4px">
        ${approvedPeers.slice(0, 24).map(peer => {
          const isOn = B.isUserOnline(peer.id);
          return `
            <button type="button" data-action="start-direct-chat" data-uid="${esc(peer.id)}" style="background:none;border:0;cursor:pointer;text-align:center;min-width:68px;padding:2px">
              <div style="position:relative;display:inline-block">
                ${avatarHtml(peer, 42)}
                <span class="online-dot ${isOn ? 'on' : ''}" style="position:absolute;right:0;bottom:0"></span>
              </div>
              <div style="font-size:11px;font-weight:600;color:var(--text);max-width:68px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px">${esc(String(peer.name || '').split(' ')[0])}</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    ${state.isAdmin ? `
      <details style="margin-bottom:14px;border-color:#fecaca;background:#fff5f5">
        <summary style="color:#991b1b">🛡️ Moderasi Konten Hai Link (Admin)</summary>
        <div class="grid-3" style="margin-top:12px">
          <form data-form="admin-del-user-posts" class="card" style="margin:0">
            <label style="font-size:12px;font-weight:700">Hapus Per Akun</label>
            <select name="targetUid" required style="margin:6px 0">
              <option value="">-- Pilih Akun --</option>
              ${approvedPeers.map(u => `<option value="${esc(u.id)}">${esc(u.fullTitleName || u.name)}</option>`).join('')}
            </select>
            <label style="font-size:12px;display:flex;align-items:center;gap:6px;margin-bottom:8px"><input type="checkbox" name="onlyStories"> Hanya Story saja</label>
            <button type="submit" class="button small danger" style="width:100%">Hapus Konten Akun</button>
          </form>
          <form data-form="admin-del-batch-posts" class="card" style="margin:0">
            <label style="font-size:12px;font-weight:700">Hapus Per Angkatan</label>
            <select name="batch" required style="margin:6px 0">
              <option value="">-- Pilih Angkatan --</option>
              ${batches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}
            </select>
            <label style="font-size:12px;display:flex;align-items:center;gap:6px;margin-bottom:8px"><input type="checkbox" name="onlyStories"> Hanya Story saja</label>
            <button type="submit" class="button small danger" style="width:100%">Hapus Konten Angkatan</button>
          </form>
          <div class="card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between">
            <div>
              <strong style="font-size:12px">Hapus Kolektif</strong>
              <p class="muted" style="font-size:11.5px;margin:4px 0 8px">Bersihkan seluruh story atau seluruh kiriman komunitas.</p>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px">
              <button type="button" class="button small outline" data-action="admin-del-collective-stories">Hapus Semua Story</button>
              <button type="button" class="button small danger" data-action="admin-del-collective-all">Hapus Semua Post & Story</button>
            </div>
          </div>
        </div>
      </details>
    ` : ''}

    <form data-form="hailink-post" class="card" style="margin-bottom:16px">
      <div class="row" style="align-items:flex-start">
        ${avatarHtml(p, 42)}
        <div style="flex:1">
          <textarea name="text" rows="2" placeholder="Bagikan informasi klinis, pengalaman praktik, atau status hari ini…" style="min-height:68px"></textarea>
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
                ${avatarHtml({ name: post.authorName, photoPath: post.authorPhotoPath }, 42)}
                <div>
                  <strong style="font-size:14.5px;color:var(--navy)">${esc(post.authorName)}</strong>
                  <div style="font-size:12px;color:var(--muted)">${esc(post.authorInstitution || 'Haura Institute')} ${post.authorBatch ? `· ${esc(post.authorBatch)}` : ''} · ${fmtTimeAgo(post.createdAt)}</div>
                </div>
              </div>
              <div class="row">
                ${post.userId !== state.user.uid ? `<button type="button" class="button small light" data-action="start-direct-chat" data-uid="${esc(post.userId)}">💬 Chat</button>` : ''}
                ${canDel ? `<button type="button" class="button small danger" data-action="delete-community-post" data-id="${esc(post.id)}" title="Hapus">🗑️</button>` : ''}
              </div>
            </div>
            ${post.text ? `<p style="margin:12px 0 0;white-space:pre-line;font-size:14.5px">${esc(post.text)}</p>` : ''}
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
                  <div style="background:#f8fafc;padding:8px 12px;border-radius:10px;font-size:13px">
                    <strong style="color:var(--navy)">${esc(c.authorName)}</strong> <small class="muted">· ${fmtTimeAgo(c.createdAt)}</small>
                    <div style="margin-top:2px">${esc(c.text)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <form data-form="comment-post" data-id="${esc(post.id)}" class="row" style="margin-top:10px">
              <input name="text" placeholder="Tulis komentar…" required maxlength="1000" style="min-height:38px;padding:7px 12px;font-size:13.5px">
              <button type="submit" class="button small navy" style="min-height:38px">Kirim</button>
            </form>
          </article>
        `;
      }).join('') : '<p class="empty">Belum ada kiriman di Hai Link. Jadilah yang pertama berbagi informasi hari ini.</p>'}
    </div>
  `;
}

/* ============================================================================
   PESAN ANTAR AKUN (ONLINE STATUS + READ RECEIPTS ✓✓)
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

  if (!state.activeDirectPeerUid && peers.length) {
    state.activeDirectPeerUid = peers[0].id;
  }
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
                  ${avatarHtml(peer, 38)}
                  <span class="online-dot ${isOn ? 'on' : ''}" style="position:absolute;right:0;bottom:0"></span>
                </div>
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(peer.fullTitleName || peer.name)}</div>
                  <div style="font-size:11px;color:${isOn ? '#16a34a' : 'var(--muted)'}">${isOn ? 'Online' : (peer.lastSeenMs ? `Aktif ${fmtTimeAgo(new Date(peer.lastSeenMs))}` : (peer.institution || 'Offline'))}</div>
                </div>
                ${unread ? `<span class="badge">${unread}</span>` : ''}
              </button>
            `;
          }).join('') || '<p class="empty">Belum ada anggota lain.</p>'}
        </div>
      </div>

      <div class="chat-thread-box">
        ${activePeer ? `
          <div style="padding:12px 14px;border-bottom:1px solid var(--border);background:#fff;display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div class="row">
              ${avatarHtml(activePeer, 38)}
              <div>
                <strong style="font-size:14.5px;display:block">${esc(activePeer.fullTitleName || activePeer.name)}</strong>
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
                  ${m.imagePath ? `<img data-img-path="${esc(m.imagePath)}" src="./assets/logo.png" alt="Lampiran" style="max-width:220px;border-radius:8px;margin-top:6px">` : ''}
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
   KONSULTASI SBAR (TERKUNCI SAMPAI BERLANGGANAN)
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
      <div class="card" style="max-width:560px;margin:16px auto;text-align:center;padding:24px">
        <div style="font-size:40px;margin-bottom:8px">🔒</div>
        <h3 style="margin:0 0 8px;color:var(--navy)">Layanan Konsultasi Terkunci</h3>
        <p class="muted" style="margin:0 0 16px">Aktifkan paket langganan konsultasi klinis SBAR bersama instruktur Haura Institute untuk membuka akses diskusi.</p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px;margin-bottom:16px">
          <div style="font-size:13px;color:var(--muted)">Biaya Langganan (${esc(dur)})</div>
          <div style="font-size:24px;font-weight:800;color:var(--green)">${money(fee)}</div>
        </div>
        ${cms.qrisPath ? `<img data-img-path="${esc(cms.qrisPath)}" src="./assets/logo.png" alt="QRIS Pembayaran" style="max-width:220px;border-radius:12px;border:1px solid var(--border);margin:0 auto 12px;display:block">` : ''}
        ${cms.paymentInfo ? `<div style="background:#f8fafc;padding:10px;border-radius:10px;font-size:13px;margin-bottom:14px;white-space:pre-line">${esc(cms.paymentInfo)}</div>` : ''}
        ${pendingPay ? `
          <div class="status pending" style="padding:10px 16px;font-size:13px">Bukti pembayaran Anda sedang diverifikasi Admin.</div>
        ` : `
          <form data-form="subscribe-chat" style="text-align:left">
            <div class="field">
              <label>Unggah Bukti Pembayaran (JPG/PNG)</label>
              <input type="file" name="proof" accept="image/*" required>
            </div>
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
    <div style="background:#f1f5f9;border:1px solid var(--border);border-radius:12px;padding:14px;max-height:360px;overflow-y:auto;margin-bottom:14px;display:flex;flex-direction:column;gap:10px">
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
   ID CARD & PENGATURAN ID CARD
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
    <div class="panel-heading"><h2>ID Card & Pengaturan</h2><span class="pill">${orient === 'horizontal' ? 'Horizontal' : 'Vertikal'}</span></div>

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
            <div class="field">
              <label>Warna Utama</label>
              <input type="color" name="primaryColor" value="${esc(primary)}">
            </div>
            <div class="field">
              <label>Warna Aksen</label>
              <input type="color" name="accentColor" value="${esc(accent)}">
            </div>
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
   BIODATA & FOTO PROFIL
   ============================================================================ */
function renderProfileTab(el) {
  const p = state.profile || {};
  el.innerHTML = `
    <div class="panel-heading"><h2>Biodata & Pas Foto</h2><span>Profil</span></div>
    <form data-form="update-profile">
      <div class="row" style="margin-bottom:14px;flex-wrap:wrap">
        ${avatarHtml(p, 76)}
        <div>
          <label class="button small light" style="cursor:pointer;margin:0">
            📷 Unggah Pas Foto 3×4
            <input type="file" name="photoFile" accept="image/*" hidden>
          </label>
          <div style="font-size:12px;color:var(--muted);margin-top:4px">Foto dikompres otomatis agar ringan dan cepat dimuat.</div>
        </div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Nama Lengkap & Gelar</label><input name="fullTitleName" value="${esc(p.fullTitleName || p.name || '')}" required></div>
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
}

/* ============================================================================
   SERTIFIKAT (ORIENTASI HORIZONTAL & VERTIKAL)
   ============================================================================ */
function buildCertificatePagesHtml(cert, user, cfg = {}, cms = {}) {
  const orient = cert.orientation || cfg.orientation || 'landscape';
  const isPortrait = orient === 'portrait';
  const primary = cfg.framePrimaryColor || '#082740';
  const accent = cfg.frameAccentColor || '#c6a44e';
  const frameClass = cfg.frameImagePath ? 'frame-custom-image' : `frame-${cfg.frameStyle || 'classic-gold'}`;
  const serial = cert.serial || 'HI/CERT/2026/0001';
  const dtStr = fmtDate(cert.issuedAt || cert.createdAt || new Date().toISOString());
  const competencies = String(cert.competencies || cfg.backCompetencies || '').split('\n').map(s => s.trim()).filter(Boolean);

  return `
    <div class="cert-scroll">
      <div class="cert-page-badge">Halaman Depan · ${isPortrait ? 'Vertikal (Portrait)' : 'Horizontal (Landscape)'}</div>
      <div class="certificate ${isPortrait ? 'orient-portrait' : ''} ${esc(frameClass)}" style="--cert-primary:${esc(primary)};--cert-accent:${esc(accent)}" ${cfg.frameImagePath ? `data-img-path="${esc(cfg.frameImagePath)}"` : ''}>
        <div class="cert-header-logos">
          <img src="./assets/logo.png" alt="Logo" style="height:64px;object-fit:contain">
          <div>
            <div style="font-size:22px;font-weight:800;color:${esc(primary)};letter-spacing:1.2px">${esc(cfg.institutionName || 'HAURA INSTITUTE')}</div>
            <div style="font-size:12px;color:#475569;letter-spacing:.8px">${esc(cfg.subtitle || 'Center of Medical Excellence')}</div>
          </div>
          ${cfg.partnerLogoPath ? `<img data-img-path="${esc(cfg.partnerLogoPath)}" src="./assets/logo.png" alt="Mitra" style="height:60px;object-fit:contain">` : ''}
        </div>

        <div style="margin:6px 0">
          <div style="font-size:${isPortrait ? '30px' : '32px'};font-weight:800;letter-spacing:3px;color:${esc(primary)}">SERTIFIKAT</div>
          <div style="font-size:12.5px;font-weight:700;color:#475569;margin-top:2px">Nomor: ${esc(serial)}</div>
        </div>

        <div style="max-width:90%">
          <div style="font-size:13.5px;color:#334155">${esc(cfg.intro || 'Diberikan kepada:')}</div>
          <div style="font-size:${isPortrait ? '24px' : '27px'};font-weight:800;color:${esc(primary)};border-bottom:2px solid ${esc(accent)};padding:4px 18px;margin:6px auto;display:inline-block">
            ${esc(cert.recipientName || user?.fullTitleName || user?.name || 'Nama Peserta')}
          </div>
          <div style="font-size:13.5px;color:#334155;margin-top:6px;line-height:1.5">${esc(cfg.bodyTemplate || 'Telah menyelesaikan pelatihan dan evaluasi kompetensi dengan baik pada program:')}</div>
          <div style="font-size:18px;font-weight:800;color:#087b4b;margin-top:4px">${esc(cert.programTitle || cert.title || 'Pelatihan Klinis Keperawatan')}</div>
          ${cert.score !== null && cert.score !== undefined ? `<div style="font-size:13px;font-weight:700;margin-top:4px;color:#1e293b">Nilai: ${esc(cert.score)} (${esc(cert.predicate || '')})</div>` : ''}
        </div>

        <div class="cert-bottom-grid">
          <div class="cert-sign-col">
            ${cfg.leftSignerName ? `
              <div style="font-size:11px;color:#475569;margin-bottom:4px">Mengetahui,</div>
              ${cfg.leftSignaturePath ? `<img class="sign-img" data-img-path="${esc(cfg.leftSignaturePath)}" src="./assets/logo.png" alt="TTD Kiri">` : '<div class="signature-space"></div>'}
              <b>${esc(cfg.leftSignerName)}</b>
              <span>${esc(cfg.leftSignerTitle || '')}</span>
            ` : '<div></div>'}
          </div>

          <div class="cert-center-col">
            <div class="cert-center-media">
              ${cfg.showParticipantPhoto !== false && user?.photoPath ? `<img class="cert-photo-3x4" data-img-path="${esc(user.photoPath)}" src="./assets/logo.png" alt="Foto 3x4">` : ''}
              <div style="width:74px;height:74px;border:1.5px solid ${esc(primary)};border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:800;color:${esc(primary)};background:#f8fafc">QR VERIFIKASI<br>${esc(serial.slice(-8))}</div>
            </div>
          </div>

          <div class="cert-sign-col">
            <div style="font-size:11px;color:#475569;margin-bottom:4px">${esc(cfg.city || 'Lombok Tengah')}, ${esc(dtStr)}</div>
            ${cfg.signaturePath ? `<img class="sign-img" data-img-path="${esc(cfg.signaturePath)}" src="./assets/logo.png" alt="TTD">` : '<div class="signature-space"></div>'}
            <b>${esc(cfg.signerName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}</b>
            <span>${esc(cfg.signerTitle || 'Direktur Haura Institute')}</span>
          </div>
        </div>
      </div>
    </div>

    ${cfg.backEnabled !== false ? `
      <div class="cert-scroll" style="margin-top:16px">
        <div class="cert-page-badge back">Lampiran Transkrip · ${isPortrait ? 'Vertikal (Portrait)' : 'Horizontal (Landscape)'}</div>
        <div class="certificate certificate-back ${isPortrait ? 'orient-portrait' : ''} ${esc(frameClass)}" style="--cert-primary:${esc(primary)};--cert-accent:${esc(accent)}">
          <div class="cert-back-header">
            <div>
              <strong style="font-size:17px;color:${esc(primary)};display:block">${esc(cfg.backTitle || 'TRANSKRIP MATERI & KOMPETENSI')}</strong>
              <small style="color:#475569">${esc(cfg.backSubtitle || 'Lampiran Sertifikat Pelatihan')}</small>
            </div>
            <div style="text-align:right;font-size:12px">
              <b>No: ${esc(serial)}</b><br>
              <span>${esc(dtStr)}</span>
            </div>
          </div>
          <div class="cert-back-identity">
            <div><b>Nama:</b> ${esc(cert.recipientName || user?.fullTitleName || user?.name || '-')}</div>
            <div><b>Program:</b> ${esc(cert.programTitle || cert.title || '-')}</div>
            <div><b>Instansi:</b> ${esc(user?.institution || '-')}</div>
            <div><b>Hasil Evaluasi:</b> ${cert.score !== null && cert.score !== undefined ? `${esc(cert.score)} (${esc(cert.predicate || '-')})` : 'Lulus'}</div>
          </div>
          <div class="cert-back-body">
            <table class="cert-comp-table">
              <thead><tr><th style="width:45px">No</th><th>Materi / Kompetensi</th><th style="width:90px">Beban</th></tr></thead>
              <tbody>
                ${competencies.map((line, i) => {
                  const parts = line.split('|');
                  return `<tr><td>${i + 1}</td><td>${esc(parts[0].trim())}</td><td>${esc((parts[1] || '2 JP').trim())}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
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
    <div class="panel-heading"><h2>Sertifikat</h2><span>${myCerts.length} Dokumen</span></div>
    ${myCerts.length ? myCerts.map(c => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc(c.title || c.programTitle)}</strong>
            <div style="font-size:12.5px;color:var(--muted)">Nomor: ${esc(c.serial)} ${c.locked ? '· <span class="status rejected">Terkunci (Menunggu Pelunasan)</span>' : ''}</div>
          </div>
          ${!c.locked ? `<button type="button" class="button small green" data-action="print-cert-modal" data-id="${esc(c.id)}">Lihat & Cetak</button>` : ''}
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
  const sampleUser = approvedUsers[0] || state.profile || { name: 'Ns. Siti Aminah, S.Kep.', institution: 'RSUD Provinsi NTB' };

  el.innerHTML = `
    <div class="panel-heading"><h2>Sertifikat</h2><span>Pengaturan & Terbit</span></div>

    <form data-form="save-cert-config" class="card">
      <h3 style="margin:0 0 12px;font-size:16px;color:var(--navy)">Pengaturan Template Sertifikat</h3>
      <div class="grid-3">
        <div class="field">
          <label>Orientasi Sertifikat</label>
          <select name="orientation" id="cert-orient-select">
            <option value="landscape" ${orient === 'landscape' ? 'selected' : ''}>Horizontal (Landscape)</option>
            <option value="portrait" ${orient === 'portrait' ? 'selected' : ''}>Vertikal (Portrait)</option>
          </select>
        </div>
        <div class="field">
          <label>Gaya Bingkai</label>
          <select name="frameStyle">
            <option value="classic-gold" ${cfg.frameStyle === 'classic-gold' ? 'selected' : ''}>Klasik Emas</option>
            <option value="emerald-med" ${cfg.frameStyle === 'emerald-med' ? 'selected' : ''}>Medis Hijau</option>
            <option value="royal-ornate" ${cfg.frameStyle === 'royal-ornate' ? 'selected' : ''}>Ornamen Ganda</option>
            <option value="modern-clean" ${cfg.frameStyle === 'modern-clean' ? 'selected' : ''}>Modern Minimalis</option>
          </select>
        </div>
        <div class="field"><label>Kota Penerbitan</label><input name="city" value="${esc(cfg.city || 'Lombok Tengah')}"></div>
        <div class="field"><label>Nama Institusi</label><input name="institutionName" value="${esc(cfg.institutionName || 'HAURA INSTITUTE')}"></div>
        <div class="field"><label>Subjudul</label><input name="subtitle" value="${esc(cfg.subtitle || 'Center of Medical Excellence')}"></div>
        <div class="field"><label>Penandatangan Utama</label><input name="signerName" value="${esc(cfg.signerName || 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.')}"></div>
        <div class="field"><label>Jabatan Penandatangan</label><input name="signerTitle" value="${esc(cfg.signerTitle || 'Direktur Haura Institute')}"></div>
        <div class="field"><label>Penandatangan Kiri (Opsional)</label><input name="leftSignerName" value="${esc(cfg.leftSignerName || '')}"></div>
        <div class="field"><label>Jabatan Kiri (Opsional)</label><input name="leftSignerTitle" value="${esc(cfg.leftSignerTitle || '')}"></div>
        <div class="field"><label>Warna Utama</label><input type="color" name="framePrimaryColor" value="${esc(cfg.framePrimaryColor || '#082740')}"></div>
        <div class="field"><label>Warna Aksen</label><input type="color" name="frameAccentColor" value="${esc(cfg.frameAccentColor || '#c6a44e')}"></div>
        <div class="field" style="display:flex;align-items:center;padding-top:22px">
          <label><input type="checkbox" name="showParticipantPhoto" ${cfg.showParticipantPhoto !== false ? 'checked' : ''}> Tampilkan Foto 3×4 Peserta</label>
        </div>
      </div>
      <div class="field"><label>Redaksi Sertifikat</label><textarea name="bodyTemplate" rows="2">${esc(cfg.bodyTemplate || 'Telah menyelesaikan program pelatihan dan evaluasi kompetensi dengan baik:')}</textarea></div>
      <div class="field"><label>Daftar Materi Transkrip (1 baris per materi, pisahkan JP dengan | )</label><textarea name="backCompetencies" rows="4">${esc(cfg.backCompetencies || '1. Konsep Dasar & Etik Keperawatan Klinis | 2 JP\n2. Pengkajian & Persiapan Tindakan Sesuai SOP | 4 JP\n3. Praktik & Simulasi Tindakan Terbimbing | 6 JP')}</textarea></div>
      <div class="actions">
        <button type="submit" class="button green">Simpan Pengaturan Sertifikat</button>
        <button type="button" class="button outline" onclick="window.print()">🖨️ Cetak Pratinjau</button>
      </div>
    </form>

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:16px;color:var(--navy)">Pratinjau Sertifikat</h3>
      <div id="admin-cert-live-preview">
        ${buildCertificatePagesHtml({ serial: 'HI/CERT/2026/0001', title: 'Pelatihan Keperawatan Klinis', score: 92, predicate: 'Sangat Memuaskan', orientation: orient }, sampleUser, cfg, cms)}
      </div>
    </div>

    ${state.certificates.length ? `
      <div class="card">
        <h3 style="margin:0 0 10px;font-size:16px;color:var(--navy)">Sertifikat Terbit (${state.certificates.length})</h3>
        ${state.certificates.map(c => `
          <div class="row spread" style="padding:8px 0;border-bottom:1px solid #f1f5f9">
            <div><b>${esc(c.recipientName || c.userId)}</b> · ${esc(c.serial)}</div>
            <button type="button" class="button small danger" data-action="recall-cert" data-id="${esc(c.id)}">Tarik Sertifikat</button>
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;

  const orientSel = $('#cert-orient-select');
  if (orientSel) {
    orientSel.onchange = () => {
      const nextCfg = Object.assign({}, cfg, { orientation: orientSel.value });
      $('#admin-cert-live-preview').innerHTML = buildCertificatePagesHtml({ serial: 'HI/CERT/2026/0001', title: 'Pelatihan Keperawatan Klinis', score: 92, predicate: 'Sangat Memuaskan', orientation: orientSel.value }, sampleUser, nextCfg, cms);
      hydrateImages($('#admin-cert-live-preview'));
    };
  }
}

/* ============================================================================
   ADMIN PENGATURAN, VIDEO BERANDA & BACKUP / RESTORE DATA
   ============================================================================ */
function renderAdminCmsTab(el) {
  const cms = state.settings || {};
  el.innerHTML = `
    <div class="panel-heading"><h2>Pengaturan Portal & Backup</h2><span>Admin</span></div>

    <div class="card" style="border-color:#86efac;background:#f0fdf4">
      <h3 style="margin:0 0 6px;font-size:16px;color:var(--navy)">💾 Backup & Restore Data</h3>
      <p class="muted" style="font-size:13px;margin:0 0 12px">Unduh cadangan seluruh database dalam format JSON, atau unggah file backup untuk memulihkan data aplikasi.</p>
      <div class="actions">
        <button type="button" class="button green" data-action="download-backup-json">⬇️ Download Backup (.json)</button>
        <label class="button outline" style="cursor:pointer;margin:0">
          ⬆️ Upload & Terapkan Backup (.json)
          <input type="file" accept=".json,application/json" data-action="upload-restore-json" hidden>
        </label>
      </div>
    </div>

    <form data-form="save-cms-settings" class="card">
      <h3 style="margin:0 0 12px;font-size:16px;color:var(--navy)">Identitas, Video Beranda & Konsultasi</h3>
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
          ${cms.videoPath ? `<small style="color:#166534;display:block;margin-top:4px">Video terpasang: ${esc(cms.videoPath)} <button type="button" class="text-button" data-action="remove-hero-video" style="color:#b91c1c">Hapus Video</button></small>` : ''}
        </div>
        <div class="field">
          <label>Atau Tautan Video (YouTube / Google Drive)</label>
          <input name="videoUrl" value="${esc(cms.videoUrl || '')}" placeholder="https://www.youtube.com/watch?v=...">
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>Unggah Gambar QRIS Pembayaran</label>
          <input type="file" name="qrisFile" accept="image/*">
        </div>
        <div class="field">
          <label>Informasi Rekening Transfer</label>
          <textarea name="paymentInfo" rows="2">${esc(cms.paymentInfo || '')}</textarea>
        </div>
      </div>
      <button type="submit" class="button navy">Simpan Pengaturan</button>
    </form>
  `;
}

/* ============================================================================
   TAB PELATIHAN, EVALUASI INTERAKTIF, MODUL & ALKES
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

function renderMemberEvaluationsTab(el) {
  if (state.activeExam) {
    const ev = state.activeExam;
    el.innerHTML = `
      <div class="panel-heading"><h2>${esc(ev.title)}</h2><span id="exam-timer-badge" class="pill">Waktu Berjalan</span></div>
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

function renderMemberEbooksTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Modul & E-Book</h2><span>${state.ebooks.length} Modul</span></div>
    ${state.ebooks.map(b => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc(b.title)}</strong>
            <div style="font-size:12.5px;color:var(--muted)">${esc(b.description || 'Modul Pembelajaran Haura Institute')}</div>
          </div>
          <button type="button" class="button small navy" data-action="open-ebook" data-id="${esc(b.id)}">Baca Modul</button>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada modul tersedia.</p>'}
  `;
}

function renderMemberAlkesTab(el) {
  const items = state.alkes.filter(a => a.published && !a.archived);
  el.innerHTML = `
    <div class="panel-heading"><h2>Alkes & Produk</h2><span>${items.length} Item</span></div>
    <div class="grid-3">
      ${items.map(it => `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            ${it.imagePath ? `<img data-img-path="${esc(it.imagePath)}" src="./assets/logo.png" alt="${esc(it.name)}" style="width:100%;height:150px;object-fit:cover;border-radius:8px;margin-bottom:8px">` : ''}
            <strong>${esc(it.name)}</strong>
            <div style="color:var(--green);font-weight:800;margin:4px 0">${money(it.price)} / ${esc(it.unit)}</div>
            <p class="muted" style="font-size:12.5px">${esc(it.description || '')}</p>
          </div>
          <button type="button" class="button small green" data-action="order-alkes-modal" data-id="${esc(it.id)}">Pesan</button>
        </div>
      `).join('') || '<p class="empty">Belum ada produk tersedia.</p>'}
    </div>
  `;
}

function renderAdminUsersTab(el) {
  const batches = [...new Set(state.users.map(u => String(u.batch || '').trim()).filter(Boolean))];
  el.innerHTML = `
    <div class="panel-heading"><h2>Peserta & Angkatan</h2><span>${state.users.length} Akun</span></div>

    <details style="margin-bottom:14px">
      <summary>🌐 Kelola Story & Postingan Komunitas (Per Akun / Per Angkatan / Kolektif)</summary>
      <div class="grid-3" style="margin-top:10px">
        <form data-form="admin-del-user-posts" class="card" style="margin:0">
          <label style="font-size:12px;font-weight:700">Hapus Per Akun</label>
          <select name="targetUid" required style="margin:6px 0">
            <option value="">-- Pilih Akun --</option>
            ${state.users.map(u => `<option value="${esc(u.id)}">${esc(u.fullTitleName || u.name)}</option>`).join('')}
          </select>
          <label style="font-size:12px"><input type="checkbox" name="onlyStories"> Hanya Story</label>
          <button type="submit" class="button small danger" style="width:100%;margin-top:6px">Hapus</button>
        </form>
        <form data-form="admin-del-batch-posts" class="card" style="margin:0">
          <label style="font-size:12px;font-weight:700">Hapus Per Angkatan</label>
          <select name="batch" required style="margin:6px 0">
            <option value="">-- Pilih Angkatan --</option>
            ${batches.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('')}
          </select>
          <label style="font-size:12px"><input type="checkbox" name="onlyStories"> Hanya Story</label>
          <button type="submit" class="button small danger" style="width:100%;margin-top:6px">Hapus</button>
        </form>
        <div class="card" style="margin:0;display:flex;flex-direction:column;justify-content:space-between">
          <strong style="font-size:12px">Hapus Kolektif</strong>
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px">
            <button type="button" class="button small outline" data-action="admin-del-collective-stories">Hapus Semua Story</button>
            <button type="button" class="button small danger" data-action="admin-del-collective-all">Hapus Semua Post & Story</button>
          </div>
        </div>
      </div>
    </details>

    ${state.users.map(u => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div class="row">
            ${avatarHtml(u, 44)}
            <div>
              <strong>${esc(u.fullTitleName || u.name)}</strong>
              <div style="font-size:12px;color:var(--muted)">${esc(u.email || '')} · ${esc(u.institution || '-')} · Angkatan: <b>${esc(u.batch || '-')}</b></div>
            </div>
          </div>
          <div class="row" style="flex-wrap:wrap">
            <span class="status ${u.status === 'approved' ? 'approved' : 'pending'}">${esc(u.status)}</span>
            <button type="button" class="button small light" data-action="edit-user-admin" data-uid="${esc(u.id)}">Kelola Akun</button>
          </div>
        </div>
      </div>
    `).join('')}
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

function renderAdminFinanceTab(el) {
  const recap = HauraFinance.calculateRecap(state.enrollments, state.chatPayments, state.alkesOrders, state.expenses, 'ALL', state.accessPayments);
  const pendingChat = state.chatPayments.filter(c => c.status === 'pending');

  el.innerHTML = `
    <div class="panel-heading"><h2>Keuangan</h2><span>Kas Bersih: ${money(recap.netCash)}</span></div>
    <div class="grid-3" style="margin-bottom:14px">
      <div class="card"><b>Total Pemasukan</b><div style="font-size:20px;font-weight:800;color:var(--green)">${money(recap.confirmedCashIn)}</div></div>
      <div class="card"><b>Total Pengeluaran</b><div style="font-size:20px;font-weight:800;color:var(--danger)">${money(recap.totalExpense)}</div></div>
      <div class="card"><b>Sisa Piutang</b><div style="font-size:20px;font-weight:800;color:var(--navy)">${money(recap.remainingReceivables)}</div></div>
    </div>

    ${pendingChat.length ? `
      <h3 style="font-size:15px;margin:10px 0">Verifikasi Langganan Konsultasi SBAR (${pendingChat.length})</h3>
      ${pendingChat.map(cp => {
        const usr = state.users.find(u => u.id === cp.userId) || {};
        return `
          <div class="card">
            <div class="row spread" style="flex-wrap:wrap">
              <div>
                <strong>${esc(usr.fullTitleName || usr.name || cp.userId)}</strong> · ${money(cp.amount)} (${esc(cp.durationLabel)})
              </div>
              <div class="row">
                ${cp.proofPath ? `<button type="button" class="button small light" data-action="view-proof" data-path="${esc(cp.proofPath)}">Lihat Bukti</button>` : ''}
                <button type="button" class="button small green" data-action="review-chat-pay" data-id="${esc(cp.id)}" data-decision="confirmed">Setujui</button>
                <button type="button" class="button small danger" data-action="review-chat-pay" data-id="${esc(cp.id)}" data-decision="rejected">Tolak</button>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    ` : ''}

    <div class="card">
      <h3 style="margin:0 0 10px;font-size:15px">Input Pembayaran Tunai Peserta</h3>
      <form data-form="admin-cash-payment" class="grid-3">
        <div class="field">
          <label>Peserta</label>
          <select name="userId" required>
            ${state.users.map(u => `<option value="${esc(u.id)}">${esc(u.fullTitleName || u.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Program</label>
          <select name="programId" required>
            ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Nominal (Rp)</label><input type="number" name="amount" min="0" required></div>
        <div class="field" style="grid-column:1/-1">
          <label><input type="checkbox" name="markAsPaidFull"> Tandai Lunas</label>
          <button type="submit" class="button small green" style="margin-left:12px">Simpan & Terbitkan Kuitansi</button>
        </div>
      </form>
    </div>
  `;
}

function renderAdminEvalsTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Evaluasi</h2><span>${state.evaluations.length} Paket</span></div>
    ${state.evaluations.map(ev => `
      <div class="card">
        <div class="row spread">
          <div><strong>${esc(ev.title)}</strong> · ${esc(ev.programTitle)} (${ev.questions?.length || 0} soal)</div>
          <span class="status ${ev.active ? 'approved' : 'pending'}">${ev.active ? 'Aktif' : 'Nonaktif'}</span>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada paket evaluasi.</p>'}
  `;
}

function renderAdminEbooksTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Modul & E-Book</h2><span>${state.ebooks.length} Modul</span></div>
    ${state.ebooks.map(b => `
      <div class="card">
        <div class="row spread">
          <strong>${esc(b.title)}</strong>
          <button type="button" class="button small danger" data-action="delete-doc" data-col="ebooks" data-id="${esc(b.id)}">Hapus</button>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada modul.</p>'}
  `;
}

function renderAdminAlkesTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Alkes & Produk</h2><span>${state.alkes.length} Item</span></div>
    ${state.alkes.map(it => `
      <div class="card">
        <div class="row spread">
          <strong>${esc(it.name)} — ${money(it.price)}</strong>
          <button type="button" class="button small danger" data-action="delete-doc" data-col="alkes" data-id="${esc(it.id)}">Hapus</button>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada item katalog.</p>'}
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
    else if (state.tab === 'programs' || state.tab === 'admin-programs') renderPortal();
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
    if (['programs', 'certificates', 'admin-finance'].includes(state.tab)) renderPortal();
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
    if (state.tab === 'certificates') renderPortal();
  }));
  state.unsubs.push(B.onSnapshot(B.col('evaluations'), snap => {
    state.evaluations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (['evaluations', 'admin-evals'].includes(state.tab)) renderPortal();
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
      await B.logout();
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
          <div class="field"><label>Bio / Status Singkat</label><input name="bio" value="${esc(state.profile?.bio || '')}" maxlength="180" placeholder="Contoh: Perawat Klinis · Peserta Pelatihan Haura"></div>
          <button type="submit" class="button green">Simpan Bio</button>
        </form>
      `);
    } else if (action === 'open-story-composer') {
      showModal('Buat Story (24 Jam)', `
        <form data-form="create-story">
          <div class="field"><label>Foto Story (Otomatis Terkompres)</label><input type="file" name="photo" accept="image/*" required></div>
          <div class="field"><label>Keterangan Singkat</label><input name="text" maxlength="250" placeholder="Tulis keterangan story…"></div>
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
      await B.deleteCommunityContent({ mode: 'single', postId: btn.dataset.id });
      closeModal();
      toast('Konten dihapus.');
    } else if (action === 'admin-del-collective-stories') {
      if (!confirm('Hapus semua story aktif di Hai Link?')) return;
      const res = await B.deleteCommunityContent({ mode: 'collective', onlyStories: true });
      toast(`${res.deletedCount || 0} story dihapus.`);
    } else if (action === 'admin-del-collective-all') {
      if (!confirm('Hapus seluruh postingan dan story di Hai Link?')) return;
      const res = await B.deleteCommunityContent({ mode: 'collective', onlyStories: false });
      toast(`${res.deletedCount || 0} konten dihapus.`);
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
      toast('Menyiapkan file backup…');
      const data = await B.exportBackup();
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
      await B.setDoc(B.doc('settings', 'public'), next, { merge: true });
      toast('Video beranda dihapus.');
    } else if (action === 'review-chat-pay') {
      await B.reviewChatPayment(btn.dataset.id, btn.dataset.decision);
      toast('Status langganan konsultasi diperbarui.');
    } else if (action === 'view-proof') {
      const url = await resolveImg(btn.dataset.path);
      showModal('Bukti Pembayaran', url ? `<img src="${esc(url)}" alt="Bukti" style="max-height:72vh;margin:0 auto;display:block;border-radius:10px">` : '<p class="empty">Berkas tidak ditemukan.</p>');
    } else if (action === 'edit-user-admin') {
      const u = state.users.find(x => x.id === btn.dataset.uid);
      if (!u) return;
      showModal('Kelola Akun Peserta', `
        <form data-form="admin-update-user" data-uid="${esc(u.id)}">
          <div class="field">
            <label>Status Akun</label>
            <select name="status">
              <option value="approved" ${u.status === 'approved' ? 'selected' : ''}>Disetujui (Aktif)</option>
              <option value="pending" ${u.status === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="rejected" ${u.status === 'rejected' ? 'selected' : ''}>Ditolak</option>
            </select>
          </div>
          <div class="field"><label>Angkatan / Kelas</label><input name="batch" value="${esc(u.batch || '')}" placeholder="Contoh: Angkatan 1"></div>
          <div class="field"><label><input type="checkbox" name="chatAccess" ${u.chatAccess ? 'checked' : ''}> Aktifkan Akses Konsultasi SBAR</label></div>
          <button type="submit" class="button green">Simpan Perubahan</button>
        </form>
      `);
    } else if (action === 'recall-cert') {
      if (!confirm('Tarik dan batalkan sertifikat ini?')) return;
      await B.recallCertificate(btn.dataset.id);
      toast('Sertifikat ditarik.');
    } else if (action === 'delete-doc') {
      if (!confirm('Hapus data ini?')) return;
      await B.deleteDoc(B.doc(btn.dataset.col, btn.dataset.id));
      toast('Data dihapus.');
    } else if (action === 'start-exam') {
      const ev = state.evaluations.find(x => x.id === btn.dataset.id);
      if (!ev) return;
      const started = await B.startEvaluation(ev.id);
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
      showModal(`Pesan ${item.name}`, `
        <form data-form="submit-alkes-order" data-id="${esc(item.id)}">
          <div class="field"><label>Jumlah (${esc(item.unit)})</label><input type="number" name="qty" value="1" min="1" max="500" required></div>
          <div class="field"><label>Alamat Pengiriman / Catatan</label><textarea name="shippingNote" rows="2" required></textarea></div>
          <div class="field"><label>Bukti Transfer</label><input type="file" name="proof" accept="image/*" required></div>
          <button type="submit" class="button green">Kirim Pesanan</button>
        </form>
      `);
    } else if (action === 'print-cert-modal') {
      const cert = state.certificates.find(c => c.id === btn.dataset.id);
      if (!cert) return;
      const html = buildCertificatePagesHtml(cert, state.profile, state.settings?.certConfig || {}, state.settings || {});
      showModal('Sertifikat', `<div style="margin-bottom:10px"><button type="button" class="button small green" onclick="window.print()">🖨️ Cetak / Simpan PDF</button></div>${html}`);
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
      $('#ebook-reader').style.display = 'flex';
      $('#ebook-reader-title').textContent = eb.title;
      const frame = $('#ebook-reader-frame');
      if (eb.kind === 'html' && eb.htmlPath) {
        const html = await B.readHtmlFile(eb.htmlPath);
        frame.srcdoc = html || '<p>Modul tidak ditemukan.</p>';
      } else if (eb.url) {
        frame.removeAttribute('srcdoc');
        frame.src = eb.url;
      }
    } else if (action === 'close-ebook') {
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
      toast('Mengompres & mengunggah banner…');
      const path = `covers/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
      await B.uploadFile(path, input.files[0]);
      await B.updateDoc(B.doc('users', state.user.uid), { coverPath: path, updatedAt: new Date().toISOString() });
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
      toast('Menerapkan backup database…');
      const res = await B.restoreBackup(parsed);
      closeModal();
      toast(`Backup diterapkan (${res.usersCount} akun, ${res.programsCount} program).`);
    }
  } catch (err) {
    toast(B.errorMessage(err));
  } finally {
    input.value = '';
  }
});

// Form Submissions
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
      await B.updateDoc(B.doc('users', state.user.uid), { bio: String(fd.get('bio') || '').trim(), updatedAt: new Date().toISOString() });
      closeModal();
      toast('Bio diperbarui.');
    } else if (type === 'hailink-post') {
      const text = String(fd.get('text') || '').trim();
      const file = fd.get('photo');
      const asStory = fd.get('asStory') === 'on';
      let imagePath = '';
      if (file && file.size > 0) {
        toast('Mengompres foto…');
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
      form.reset();
      toast(asStory ? 'Story dibagikan (aktif 24 jam).' : 'Kiriman dibagikan ke Hai Link.');
    } else if (type === 'create-story') {
      const file = fd.get('photo');
      const text = String(fd.get('text') || '').trim();
      if (!file || !file.size) throw new Error('Pilih foto story terlebih dahulu.');
      toast('Mengompres & mengunggah story…');
      const imagePath = `community/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
      await B.uploadFile(imagePath, file);
      await B.createCommunityPost({
        kind: 'story',
        text,
        imagePath,
        authorName: state.profile?.fullTitleName || state.profile?.name || 'Anggota',
        authorPhotoPath: state.profile?.photoPath || ''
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
    } else if (type === 'admin-del-user-posts') {
      const res = await B.deleteCommunityContent({
        mode: 'user',
        targetUid: String(fd.get('targetUid')),
        onlyStories: fd.get('onlyStories') === 'on'
      });
      toast(`${res.deletedCount || 0} konten akun dihapus.`);
    } else if (type === 'admin-del-batch-posts') {
      const res = await B.deleteCommunityContent({
        mode: 'batch',
        batch: String(fd.get('batch')),
        onlyStories: fd.get('onlyStories') === 'on'
      });
      toast(`${res.deletedCount || 0} konten angkatan dihapus.`);
    } else if (type === 'send-direct-msg') {
      const text = String(fd.get('text') || '').trim();
      const file = fd.get('photo');
      let imagePath = '';
      if (file && file.size > 0) {
        imagePath = `community/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(imagePath, file);
      }
      if (!text && !imagePath) return;
      await B.sendDirectMessage({ toUid: state.activeDirectPeerUid, text, imagePath });
      form.reset();
    } else if (type === 'subscribe-chat') {
      const file = fd.get('proof');
      if (!file || !file.size) throw new Error('Unggah bukti pembayaran.');
      const path = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
      await B.uploadFile(path, file);
      await B.subscribeChat(path);
      toast('Bukti pembayaran terkirim. Menunggu konfirmasi Admin.');
    } else if (type === 'send-sbar') {
      const threadUid = form.dataset.threadUid;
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
      await B.updateDoc(B.doc('users', state.user.uid), {
        bloodType: String(fd.get('bloodType') || '').trim(),
        idCardConfig: cfg,
        updatedAt: new Date().toISOString()
      });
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
      await B.setDoc(B.doc('settings', 'public'), nextCms, { merge: true });
      toast('Template ID Card global disimpan.');
    } else if (type === 'update-profile') {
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
      const photoFile = fd.get('photoFile');
      if (photoFile && photoFile.size > 0) {
        toast('Mengompres & mengunggah pas foto…');
        const pPath = `profiles/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(pPath, photoFile);
        patch.photoPath = pPath;
      }
      await B.updateDoc(B.doc('users', state.user.uid), patch);
      toast('Biodata berhasil disimpan.');
    } else if (type === 'save-cert-config') {
      const cfg = Object.assign({}, state.settings?.certConfig || {}, {
        orientation: String(fd.get('orientation') || 'landscape'),
        frameStyle: String(fd.get('frameStyle') || 'classic-gold'),
        city: String(fd.get('city') || 'Lombok Tengah').trim(),
        institutionName: String(fd.get('institutionName') || 'HAURA INSTITUTE').trim(),
        subtitle: String(fd.get('subtitle') || '').trim(),
        signerName: String(fd.get('signerName') || '').trim(),
        signerTitle: String(fd.get('signerTitle') || '').trim(),
        leftSignerName: String(fd.get('leftSignerName') || '').trim(),
        leftSignerTitle: String(fd.get('leftSignerTitle') || '').trim(),
        framePrimaryColor: String(fd.get('framePrimaryColor') || '#082740'),
        frameAccentColor: String(fd.get('frameAccentColor') || '#c6a44e'),
        showParticipantPhoto: fd.get('showParticipantPhoto') === 'on',
        bodyTemplate: String(fd.get('bodyTemplate') || '').trim(),
        backCompetencies: String(fd.get('backCompetencies') || '').trim()
      });
      await B.saveCertConfig(cfg);
      toast('Pengaturan sertifikat disimpan.');
    } else if (type === 'save-cms-settings') {
      const next = Object.assign({}, state.settings, {
        logoText: String(fd.get('logoText') || 'HAURA').trim(),
        welcomeTitle: String(fd.get('welcomeTitle') || '').trim(),
        welcomeText: String(fd.get('welcomeText') || '').trim(),
        chatFee: Number(fd.get('chatFee') || 50000),
        chatDurationLabel: String(fd.get('chatDurationLabel') || '30 Hari').trim(),
        videoUrl: String(fd.get('videoUrl') || '').trim(),
        paymentInfo: String(fd.get('paymentInfo') || '').trim()
      });
      const vFile = fd.get('videoFile');
      if (vFile && vFile.size > 0) {
        toast('Mengunggah video beranda…');
        const vPath = `public/videos/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(vPath, vFile);
        next.videoPath = vPath;
      }
      const qFile = fd.get('qrisFile');
      if (qFile && qFile.size > 0) {
        const qPath = `public/qris/${crypto.randomUUID().slice(0, 12)}`;
        await B.uploadFile(qPath, qFile);
        next.qrisPath = qPath;
      }
      await B.setDoc(B.doc('settings', 'public'), next, { merge: true });
      toast('Pengaturan portal disimpan.');
    } else if (type === 'admin-update-user') {
      await B.updateDoc(B.doc('users', form.dataset.uid), {
        status: String(fd.get('status') || 'approved'),
        batch: String(fd.get('batch') || '').trim(),
        chatAccess: fd.get('chatAccess') === 'on'
      });
      closeModal();
      toast('Data peserta diperbarui.');
    } else if (type === 'create-program') {
      await B.addDoc(B.col('programs'), {
        title: String(fd.get('title') || '').trim(),
        description: String(fd.get('description') || '').trim(),
        totalFee: Number(fd.get('totalFee') || 0),
        minDownPayment: Number(fd.get('minDownPayment') || 0),
        published: true,
        archived: false,
        createdAt: B.serverTimestamp()
      });
      form.reset();
      toast('Program ditambahkan.');
    } else if (type === 'paid-enroll') {
      const file = fd.get('proof');
      const pPath = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
      await B.uploadFile(pPath, file);
      await B.paidEnroll(form.dataset.programId, Number(fd.get('amount') || 0), pPath);
      toast('Pendaftaran program terkirim.');
    } else if (type === 'submit-installment') {
      const file = fd.get('proof');
      const pPath = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
      await B.uploadFile(pPath, file);
      await B.submitPayment(form.dataset.id, Number(fd.get('amount') || 0), pPath);
      toast('Bukti pelunasan terkirim.');
    } else if (type === 'submit-exam-answers') {
      const answers = {};
      (state.activeExam?.questions || []).forEach(q => {
        const val = fd.get(`q_${q.id}`);
        if (val !== null) answers[q.id] = Number(val);
      });
      const sub = await B.submitEvaluation(form.dataset.id, answers);
      state.activeExam = null;
      state.examAnswers = {};
      renderPortal();
      toast(`Evaluasi selesai · Nilai: ${sub.score} (${sub.predicate})`);
    } else if (type === 'submit-alkes-order') {
      const file = fd.get('proof');
      const pPath = `proofs/${state.user.uid}/${crypto.randomUUID().slice(0, 12)}`;
      await B.uploadFile(pPath, file);
      await B.orderAlkes([{ alkesId: form.dataset.id, qty: Number(fd.get('qty') || 1) }], String(fd.get('shippingNote') || ''), pPath);
      closeModal();
      toast('Pesanan terkirim.');
    } else if (type === 'admin-cash-payment') {
      const res = await B.recordCashPayment({
        userId: String(fd.get('userId')),
        programId: String(fd.get('programId')),
        amount: Number(fd.get('amount') || 0),
        markAsPaidFull: fd.get('markAsPaidFull') === 'on'
      });
      toast(`Pembayaran dicatat · No. Kuitansi: ${res.receiptNumber}`);
    } else if (type === 'verify-cert') {
      const serial = String(fd.get('serial') || '').trim().toUpperCase();
      const idx = state.settings?.certIndex || {};
      const found = idx[serial] || Object.values(idx).find(x => String(x?.serial || '').toUpperCase() === serial);
      $('#verify-cert-result').innerHTML = found
        ? `<div class="card" style="background:#f0fdf4;border-color:#86efac"><b>Sertifikat Sah</b><br>Nama: ${esc(found.recipientName)}<br>Program: ${esc(found.programTitle)}</div>`
        : `<div class="status rejected">Nomor sertifikat tidak ditemukan.</div>`;
    } else if (type === 'verify-receipt') {
      const res = await B.verifyReceipt(String(fd.get('receiptNumber') || ''));
      $('#verify-receipt-result').innerHTML = res?.valid
        ? `<div class="card" style="background:#f0fdf4;border-color:#86efac"><b>Kuitansi Sah</b><br>Nama: ${esc(res.receipt.participantName)}<br>Nominal: ${money(res.receipt.amount)}</div>`
        : `<div class="status rejected">Nomor kuitansi tidak ditemukan.</div>`;
    } else if (type === 'submit-donation') {
      await B.donate({
        donorName: String(fd.get('donorName') || 'Hamba Allah'),
        amount: Number(fd.get('amount') || 0),
        note: String(fd.get('note') || '')
      });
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
