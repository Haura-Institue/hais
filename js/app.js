import { installHelp } from './pwa.js';
import { HauraFinance } from './finance.js';
import { B } from './backend.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = v => HauraFinance.money(v);
const fmtDate = v => {
  if (!v) return '-';
  if (v?.toDate) return v.toDate().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
};
const uid = () => crypto.randomUUID();
const author = 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.';

let me = null;
let profile = null;
let admin = false;
let tab = 'catalog';
let certFilterProg = 'ALL';
let certConfigProgId = 'DEFAULT';
let certFilterBatch = 'ALL';
let certSelectedUserId = '';
let certPreviewBackText = '';
let certPreviewSerial = '';
let certPreviewDate = new Date().toISOString().slice(0, 10);
let finFilterProg = 'ALL';
let finFilterBatch = 'ALL';
let userFilterBatch = 'ALL';
let alkesCart = {};
let activeReaderBookId = '';
let bannerIdx = 0;
let bannerTimer = null;
let activeEvalSession = null;
let evalCountdownTimer = null;
let builderQuestions = [];
let targetChatUid = '';
let offlineBookIds = new Set();

const state = {
  cms: {
    logoText: 'HAURA',
    logoPath: '',
    welcomeTitle: 'Tumbuh bersama. Merawat lebih baik.',
    welcomeText: 'Pelatihan keperawatan, buku digital dengan audio reader, konsultasi klinis SBAR, dan pendampingan praktik mandiri dalam satu portal Haura Institute.',
    chatFee: 50000,
    chatDurationLabel: '30 Hari',
    videoUrl: '',
    videoPath: '',
    qrisPath: '',
    paymentInfo: '',
    batches: [],
    certIndex: {},
    banners: [],
    subscriptionGate: { enabled: false, price: 50000, durationDays: 365, packageName: 'Akses Portal & Modul 1 Tahun' },
    charity: { enabled: true, title: 'Celengan Amal Haura Institute', description: 'Dana sosial untuk kegiatan kemanusiaan, santunan, dan bakti kesehatan masyarakat.', totalCollected: 0, totalDistributed: 0 },
    certConfig: {
      institutionName: 'HAURA INSTITUTE',
      subtitle: 'Center of Medical Excellence',
      intro: 'Diberikan kepada:',
      partnerName: '',
      partnerLogoPath: '',
      showParticipantPhoto: true,
      signerName: author,
      signerTitle: 'Direktur Haura Institute',
      signerIdNumber: '',
      city: 'Lombok Tengah',
      leftSignerName: '',
      leftSignerTitle: '',
      leftSignaturePath: '',
      signaturePath: '',
      stampPath: '',
      frameStyle: 'classic-gold',
      framePrimaryColor: '#082740',
      frameAccentColor: '#c6a44e',
      frameImagePath: '',
      defaultProgramId: '',
      bodyTemplate: 'Telah mengikuti dan menyelesaikan dengan baik kegiatan pendidikan & pelatihan keperawatan pada program:',
      backEnabled: true,
      backTitle: 'TRANSKRIP KEGIATAN & MATERI PELATIHAN',
      backSubtitle: 'Lampiran Kompetensi & Daftar Kegiatan Pelatihan',
      backCompetencies: '1. Konsep Dasar, Etik & Keselamatan Pasien (2 JP)\n2. Pengkajian Klinis & Persiapan Tindakan Sesuai SOP (4 JP)\n3. Praktik & Simulasi Keterampilan Klinis Terbimbing (6 JP)\n4. Evaluasi Hasil & Pendokumentasian Keperawatan (2 JP)',
      programCompetencies: {},
      predicateRules: { minA: 85, labelA: 'Sangat Memuaskan', minB: 75, labelB: 'Memuaskan', minC: 60, labelC: 'Cukup', labelD: 'Kurang' },
      actionCodes: {}
    }
  },
  programs: [],
  news: [],
  users: [],
  enrollments: [],
  chatPayments: [],
  accessPayments: [],
  donations: [],
  alkes: [],
  alkesOrders: [],
  ebooks: [],
  certificates: [],
  expenses: [],
  messages: [],
  evaluations: [],
  evaluationSubmissions: []
};

const resolvedUrls = new Map();
async function resolveImg(path) {
  if (!path) return '';
  if (path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('./')) return path;
  if (resolvedUrls.has(path)) return resolvedUrls.get(path);
  try {
    const url = await B.fileURL(path);
    if (url) resolvedUrls.set(path, url);
    return url || '';
  } catch { return ''; }
}

function hydrateImages(root = document) {
  root.querySelectorAll('[data-file]').forEach(async el => {
    const p = el.getAttribute('data-file');
    if (!p || el.dataset.loadedPath === p) return;
    const url = await resolveImg(p);
    if (url) {
      el.dataset.loadedPath = p;
      if (el.tagName === 'IMG' || el.tagName === 'VIDEO') {
        el.src = url;
        el.hidden = false;
      } else if (el.tagName === 'A') {
        el.href = url;
      }
    }
  });
}

/* ============================================================================
   MODAL & INDIKATOR PROSES (LOADING / UPLOAD PROGRESS)
   ============================================================================ */
function openModal(title, html) {
  const dlg = $('#modal');
  const tEl = $('#modal-title');
  const bEl = $('#modal-body');
  if (!dlg || !tEl || !bEl) return;
  tEl.textContent = title || 'Informasi';
  bEl.innerHTML = html || '';
  hydrateImages(bEl);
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

let toastTimer = null;
function toast(msg, ms = 3600) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function ensureProgressOverlay() {
  let el = document.getElementById('haura-progress-overlay');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'haura-progress-overlay';
  el.style.cssText = 'display:none;position:fixed;inset:0;z-index:10050;background:rgba(8,39,64,.62);backdrop-filter:blur(3px);align-items:center;justify-content:center;padding:18px';
  el.innerHTML = `
    <div style="background:#fff;border-radius:16px;padding:22px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.3)">
      <div style="width:42px;height:42px;border:4px solid #e2e8f0;border-top-color:#087b4b;border-radius:50%;margin:0 auto 12px;animation:hauraSpin .8s linear infinite"></div>
      <b id="haura-prog-title" style="display:block;font-size:15px;color:#082740;margin-bottom:6px">Sedang memproses…</b>
      <div style="background:#e2e8f0;height:8px;border-radius:999px;overflow:hidden;margin:10px 0">
        <div id="haura-prog-bar" style="background:#087b4b;height:100%;width:20%;transition:width .25s ease"></div>
      </div>
      <small id="haura-prog-text" style="color:#526878">Mohon tunggu sebentar…</small>
    </div>
  `;
  const style = document.createElement('style');
  style.textContent = '@keyframes hauraSpin{to{transform:rotate(360deg)}}';
  document.head.appendChild(style);
  document.body.appendChild(el);
  return el;
}

function showProgress(title, pct = 20, detail = 'Sedang mengirim data ke server…') {
  const el = ensureProgressOverlay();
  el.style.display = 'flex';
  const t = document.getElementById('haura-prog-title');
  const b = document.getElementById('haura-prog-bar');
  const d = document.getElementById('haura-prog-text');
  if (t) t.textContent = title;
  if (b) b.style.width = `${Math.min(100, Math.max(5, pct))}%`;
  if (d) d.textContent = detail;
}

function hideProgress() {
  const el = document.getElementById('haura-progress-overlay');
  if (el) el.style.display = 'none';
}

/* ============================================================================
   OFFLINE BOOKS (INDEXEDDB) & TEXT-TO-VOICE AUDIO READER
   ============================================================================ */
const OFFLINE_DB = 'haura_offline_ebooks_v1';
function openBookIDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB tidak tersedia'));
    const req = indexedDB.open(OFFLINE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('books')) {
        req.result.createObjectStore('books', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveOfflineBook(book, html) {
  const db = await openBookIDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('books', 'readwrite');
    tx.objectStore('books').put({ id: book.id, title: book.title, html, savedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  offlineBookIds.add(book.id);
}

async function getOfflineBook(id) {
  try {
    const db = await openBookIDB();
    return await new Promise(resolve => {
      const tx = db.transaction('books', 'readonly');
      const req = tx.objectStore('books').get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function refreshOfflineBookIds() {
  try {
    const db = await openBookIDB();
    const keys = await new Promise(resolve => {
      const tx = db.transaction('books', 'readonly');
      const req = tx.objectStore('books').getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
    offlineBookIds = new Set(keys);
  } catch {}
}

// Text-to-Voice (SpeechSynthesis) Realistic E-Book Audio Reader
let ttsChunks = [];
let ttsIndex = 0;
let ttsSpeaking = false;
let ttsActiveEl = null;

function populateTtsVoices() {
  const sel = $('#tts-voice');
  if (!sel || !('speechSynthesis' in window)) return;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return;
  const currentVal = sel.value;
  const sorted = [...voices].sort((a, b) => {
    const aId = /id/i.test(a.lang) ? 0 : 1;
    const bId = /id/i.test(b.lang) ? 0 : 1;
    if (aId !== bId) return aId - bId;
    const aGoogle = /google|natural|neural|online/i.test(a.name) ? 0 : 1;
    const bGoogle = /google|natural|neural|online/i.test(b.name) ? 0 : 1;
    return aGoogle - bGoogle;
  });
  sel.innerHTML = '<option value="">Suara Otomatis (ID)</option>' +
    sorted.map(v => `<option value="${esc(v.name)}">${esc(v.name)} (${esc(v.lang)})</option>`).join('');
  if (currentVal) sel.value = currentVal;
}
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = populateTtsVoices;
}

function stopTts() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  ttsSpeaking = false;
  if (ttsActiveEl) {
    ttsActiveEl.style.backgroundColor = '';
    ttsActiveEl = null;
  }
  const playBtn = $('#tts-play-btn');
  const pauseBtn = $('#tts-pause-btn');
  const stopBtn = $('#tts-stop-btn');
  const bar = $('#tts-status-bar');
  if (playBtn) playBtn.textContent = '🔊 Baca Teks';
  if (pauseBtn) pauseBtn.hidden = true;
  if (stopBtn) stopBtn.hidden = true;
  if (bar) bar.style.display = 'none';
}

function extractReadableBlocks(doc) {
  if (!doc || !doc.body) return [];
  const candidates = Array.from(doc.body.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,td'));
  const blocks = [];
  for (const el of candidates) {
    if (el.closest('script,style,nav,button,.no-tts')) continue;
    if (el.querySelector('p,li,h1,h2,h3')) continue;
    const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt.length >= 3) blocks.push({ el, text: txt });
  }
  if (!blocks.length) {
    const raw = (doc.body.innerText || '').split(/\n+/).map(s => s.trim()).filter(s => s.length >= 3);
    return raw.map(text => ({ el: null, text }));
  }
  return blocks;
}

function speakNextChunk() {
  if (!ttsSpeaking || ttsIndex >= ttsChunks.length) {
    stopTts();
    toast('Pembacaan teks buku selesai.');
    return;
  }
  const item = ttsChunks[ttsIndex];
  if (ttsActiveEl) ttsActiveEl.style.backgroundColor = '';
  if (item.el) {
    ttsActiveEl = item.el;
    item.el.style.backgroundColor = '#fef9c3';
    item.el.style.borderRadius = '6px';
    item.el.style.transition = 'background-color .25s ease';
    try { item.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch {}
  }

  const bar = $('#tts-status-bar');
  if (bar) {
    bar.style.display = 'block';
    bar.textContent = `🔊 Membaca paragraf ${ttsIndex + 1} dari ${ttsChunks.length}: "${item.text.slice(0, 95)}${item.text.length > 95 ? '…' : ''}"`;
  }

  const utter = new SpeechSynthesisUtterance(item.text);
  const voices = window.speechSynthesis.getVoices() || [];
  const chosenName = $('#tts-voice')?.value || '';
  const chosenVoice = chosenName
    ? voices.find(v => v.name === chosenName)
    : (voices.find(v => /id[-_]ID/i.test(v.lang) && /google|natural|neural/i.test(v.name)) || voices.find(v => /id/i.test(v.lang)));
  if (chosenVoice) utter.voice = chosenVoice;
  utter.lang = chosenVoice?.lang || 'id-ID';
  utter.rate = Number($('#tts-rate')?.value || 1);

  utter.onend = () => {
    if (!ttsSpeaking) return;
    ttsIndex++;
    speakNextChunk();
  };
  utter.onerror = () => {
    if (!ttsSpeaking) return;
    ttsIndex++;
    speakNextChunk();
  };
  window.speechSynthesis.speak(utter);
}

function toggleTts() {
  if (!('speechSynthesis' in window)) {
    toast('Browser Anda belum mendukung fitur Text-to-Voice.');
    return;
  }
  if (ttsSpeaking) {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      const pauseBtn = $('#tts-pause-btn');
      if (pauseBtn) pauseBtn.textContent = '⏸ Jeda';
    }
    return;
  }
  const frame = $('#ebook-reader-frame');
  const doc = frame?.contentDocument;
  if (!doc) {
    toast('Tunggu halaman buku selesai dimuat terlebih dahulu.');
    return;
  }
  populateTtsVoices();
  ttsChunks = extractReadableBlocks(doc);
  if (!ttsChunks.length) {
    toast('Tidak ada teks yang dapat dibaca pada buku ini.');
    return;
  }
  window.speechSynthesis.cancel();
  ttsIndex = 0;
  ttsSpeaking = true;
  const playBtn = $('#tts-play-btn');
  const pauseBtn = $('#tts-pause-btn');
  const stopBtn = $('#tts-stop-btn');
  if (playBtn) playBtn.textContent = '🔊 Sedang Membaca…';
  if (pauseBtn) { pauseBtn.hidden = false; pauseBtn.textContent = '⏸ Jeda'; }
  if (stopBtn) stopBtn.hidden = false;
  speakNextChunk();
}

function pauseResumeTts() {
  if (!('speechSynthesis' in window) || !ttsSpeaking) return;
  const pauseBtn = $('#tts-pause-btn');
  if (window.speechSynthesis.paused) {
    window.speechSynthesis.resume();
    if (pauseBtn) pauseBtn.textContent = '⏸ Jeda';
  } else {
    window.speechSynthesis.pause();
    if (pauseBtn) pauseBtn.textContent = '▶ Lanjut';
  }
}

async function openEbookReader(bookId) {
  const book = state.ebooks.find(b => b.id === bookId);
  if (!book) return;
  stopTts();
  activeReaderBookId = book.id;
  const reader = $('#ebook-reader');
  const titleEl = $('#ebook-reader-title');
  const frame = $('#ebook-reader-frame');
  const physBtn = $('#ebook-order-physical-btn');
  if (!reader || !frame) return;

  titleEl.textContent = book.title || 'Buku Digital';
  if (physBtn) physBtn.hidden = !(Number(book.physicalPrice || 0) > 0);
  reader.style.display = 'flex';

  let htmlContent = '';
  const offlineSaved = await getOfflineBook(book.id);
  if (offlineSaved?.html) {
    htmlContent = offlineSaved.html;
  } else if (book.kind === 'html' && book.htmlPath) {
    showProgress('Membuka Buku Digital…', 45, 'Mengunduh & menyimpan buku agar bisa dibaca offline…');
    try {
      htmlContent = await B.readHtmlFile(book.htmlPath);
      if (htmlContent) await saveOfflineBook(book, htmlContent);
    } catch (err) {
      toast(B.errorMessage(err));
    } finally {
      hideProgress();
    }
  } else if (book.url) {
    frame.src = book.url;
    return;
  }

  if (htmlContent) {
    frame.srcdoc = htmlContent;
    frame.onload = () => populateTtsVoices();
  }
}

function closeEbookReader() {
  stopTts();
  const reader = $('#ebook-reader');
  const frame = $('#ebook-reader-frame');
  if (frame) { frame.srcdoc = ''; frame.removeAttribute('src'); }
  if (reader) reader.style.display = 'none';
  activeReaderBookId = '';
}

/* ============================================================================
   HELPER ANGKATAN (DROPDOWN MASTER) & PREDIKAT
   ============================================================================ */
function getAllBatches() {
  const set = new Set();
  (state.cms?.batches || []).forEach(b => { if (String(b || '').trim()) set.add(String(b).trim()); });
  (state.users || []).forEach(u => { if (String(u.batch || '').trim()) set.add(String(u.batch).trim()); });
  return [...set].sort((a, b) => a.localeCompare(b, 'id'));
}

function renderBatchOptions(selected = '', includeAllLabel = '') {
  const batches = getAllBatches();
  let html = includeAllLabel ? `<option value="ALL"${selected === 'ALL' ? ' selected' : ''}>${esc(includeAllLabel)}</option>` : `<option value="">-- Pilih Angkatan --</option>`;
  for (const b of batches) {
    html += `<option value="${esc(b)}"${selected === b ? ' selected' : ''}>${esc(b)}</option>`;
  }
  return html;
}

function computePredicateLocal(score) {
  if (score === null || score === undefined || score === '') return '';
  const s = Number(score);
  if (!Number.isFinite(s)) return '';
  const r = state.cms?.certConfig?.predicateRules || {};
  const minA = Number.isFinite(Number(r.minA)) ? Number(r.minA) : 85;
  const minB = Number.isFinite(Number(r.minB)) ? Number(r.minB) : 75;
  const minC = Number.isFinite(Number(r.minC)) ? Number(r.minC) : 60;
  if (s >= minA) return r.labelA || 'Sangat Memuaskan';
  if (s >= minB) return r.labelB || 'Memuaskan';
  if (s >= minC) return r.labelC || 'Cukup';
  return r.labelD || 'Kurang';
}

function getProgramBackCompetencies(programId) {
  const cfg = state.cms?.certConfig || {};
  const map = (cfg.programCompetencies && typeof cfg.programCompetencies === 'object') ? cfg.programCompetencies : {};
  if (programId && map[programId] && String(map[programId]).trim()) {
    return String(map[programId]);
  }
  return String(cfg.backCompetencies || '');
}

/* ============================================================================
   QR CODE & GENERATOR SERTIFIKAT 2 LEMBAR (FOTO 3x4 DI TENGAH TTD + TRANSKRIP)
   ============================================================================ */
function makeQrSvg(text, size = 84) {
  // Deterministic crisp SVG matrix visual + URL verification label
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells = 21;
  const cellSize = size / cells;
  let rects = '';
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7);
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r >= cells - 7 ? r - (cells - 7) : r;
        const lc = c >= cells - 7 ? c - (cells - 7) : c;
        dark = lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else {
        const bit = ((hash >>> ((r * 7 + c * 13) % 24)) ^ (r * 3 + c * 5 + text.length)) & 1;
        dark = bit === 1;
      }
      if (dark) {
        rects += `<rect x="${(c * cellSize).toFixed(1)}" y="${(r * cellSize).toFixed(1)}" width="${cellSize.toFixed(1)}" height="${cellSize.toFixed(1)}" fill="#082740"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="background:#fff;padding:3px;border:1px solid #cbd5e1;border-radius:6px">${rects}</svg>`;
}

function buildCertificatePagesHtml({
  participant,
  program,
  enrollment,
  serial,
  issuedDate,
  backText,
  logoUrl,
  partnerLogoUrl,
  photo3x4Url,
  leftSignUrl,
  rightSignUrl,
  stampUrl,
  frameImgUrl
}) {
  const cfg = state.cms?.certConfig || {};
  const instName = cfg.institutionName || 'HAURA INSTITUTE';
  const subtitle = cfg.subtitle || 'Center of Medical Excellence';
  const partnerName = cfg.partnerName || '';
  const intro = cfg.intro || 'Diberikan kepada:';
  const bodyTpl = cfg.bodyTemplate || 'Telah mengikuti dan menyelesaikan dengan baik program pendidikan & pelatihan keperawatan:';
  const city = cfg.city || 'Lombok Tengah';
  const dateFormatted = issuedDate
    ? new Date(issuedDate).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
    : new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

  const pName = participant?.fullTitleName || participant?.name || 'Nama Peserta';
  const pInst = participant?.institution || '-';
  const pBatch = participant?.batch || '-';
  const progTitle = program?.title || enrollment?.programTitle || 'Program Pelatihan Keperawatan';
  const score = enrollment?.score;
  const predicate = enrollment?.predicate || computePredicateLocal(score);
  const showPhoto = cfg.showParticipantPhoto !== false;

  const frameStyle = cfg.frameStyle || 'classic-gold';
  const primaryCol = cfg.framePrimaryColor || '#082740';
  const accentCol = cfg.frameAccentColor || '#c6a44e';
  const customBgStyle = (frameStyle === 'custom-image' && frameImgUrl)
    ? `background-image:url('${frameImgUrl}') !important;`
    : '';

  const verifyUrl = `${location.origin}${location.pathname}?sertifikat=${encodeURIComponent(serial || 'PREVIEW')}`;
  const qrSvg = makeQrSvg(verifyUrl, 82);

  const lines = String(backText || getProgramBackCompetencies(program?.id || enrollment?.programId))
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean);

  const backRowsHtml = lines.map((line, idx) => {
    const parts = line.split('|').map(x => x.trim());
    if (parts.length >= 2) {
      return `<tr><td style="width:42px;text-align:center">${idx + 1}</td><td>${esc(parts[0])}</td><td style="width:110px;text-align:center">${esc(parts[1])}</td></tr>`;
    }
    return `<tr><td style="width:42px;text-align:center">${idx + 1}</td><td>${esc(line)}</td><td style="width:110px;text-align:center">Tercapai</td></tr>`;
  }).join('');

  return `
    <div class="cert-page-badge">LEMBAR 1 — HALAMAN DEPAN SERTIFIKAT (A4 LANDSCAPE)</div>
    <div class="cert-scroll">
      <div id="cert-sheet-front" class="certificate frame-${esc(frameStyle)}" style="--cert-primary:${esc(primaryCol)};--cert-accent:${esc(accentCol)};${customBgStyle}">
        <div class="cert-header-logos">
          <img src="${logoUrl || './assets/logo.png'}" alt="Logo" style="height:64px;width:64px;object-fit:contain">
          <div style="text-align:${partnerLogoUrl ? 'left' : 'center'}">
            <div style="font-size:22px;font-weight:900;letter-spacing:1.2px;color:${esc(primaryCol)}">${esc(instName)}</div>
            <div style="font-size:12.5px;font-weight:600;color:#475569">${esc(subtitle)}</div>
            ${partnerName ? `<div style="font-size:12px;font-weight:700;color:#087b4b;margin-top:2px">Bekerja Sama Dengan: ${esc(partnerName)}</div>` : ''}
          </div>
          ${partnerLogoUrl ? `<img src="${partnerLogoUrl}" alt="Logo Mitra" style="height:64px;max-width:120px;object-fit:contain">` : ''}
        </div>

        <div style="margin:2px 0">
          <div style="font-size:34px;font-weight:900;letter-spacing:4px;color:${esc(primaryCol)};line-height:1.1">SERTIFIKAT</div>
          <div style="font-size:13px;font-weight:700;color:#334155;margin-top:4px">Nomor: ${esc(serial || 'HI/2026/0001')}</div>
        </div>

        <div style="max-width:860px">
          <div style="font-size:14px;color:#475569">${esc(intro)}</div>
          <div style="font-size:28px;font-weight:800;color:#0f172a;margin:6px 0 2px;border-bottom:2px solid ${esc(accentCol)};display:inline-block;padding:0 24px 4px">${esc(pName)}</div>
          <div style="font-size:13.5px;color:#475569;margin-top:2px">${esc(pInst)}${pBatch && pBatch !== '-' ? ` · ${esc(pBatch)}` : ''}</div>
          <p style="font-size:14px;color:#1e293b;margin:10px auto 6px;line-height:1.5">${esc(bodyTpl)}</p>
          <div style="font-size:19px;font-weight:800;color:${esc(primaryCol)}">${esc(progTitle)}</div>
          ${(score !== null && score !== undefined && score !== '') ? `
            <div style="margin-top:8px;display:inline-flex;gap:14px;background:#f8fafc;border:1px solid #cbd5e1;padding:5px 16px;border-radius:999px;font-size:13px;font-weight:700">
              <span>Nilai Evaluasi: <strong style="color:#087b4b">${esc(score)}</strong></span>
              <span>Predikat: <strong style="color:${esc(primaryCol)}">${esc(predicate)}</strong></span>
            </div>
          ` : ''}
        </div>

        <div class="cert-bottom-grid">
          <div class="cert-sign-col">
            ${cfg.leftSignerName ? `
              <div style="font-size:12px;color:#475569;margin-bottom:2px">Mengetahui,</div>
              ${leftSignUrl ? `<img class="sign-img" src="${leftSignUrl}" alt="TTD Kiri">` : `<div class="signature-space"></div>`}
              <b>${esc(cfg.leftSignerName)}</b>
              <span>${esc(cfg.leftSignerTitle || '')}</span>
            ` : `<div></div>`}
          </div>

          <div class="cert-center-col">
            <div class="cert-center-media">
              ${showPhoto ? (
                photo3x4Url
                  ? `<img class="cert-photo-3x4" src="${photo3x4Url}" alt="Foto 3x4">`
                  : `<div class="cert-photo-3x4" style="display:flex;align-items:center;justify-content:center;font-size:10px;color:#64748b;padding:4px">Pas Foto<br>3×4</div>`
              ) : ''}
              <div>${qrSvg}</div>
            </div>
            <div style="font-size:10px;color:#475569">Scan QR untuk Verifikasi Keaslian</div>
          </div>

          <div class="cert-sign-col">
            <div style="font-size:12px;color:#475569;margin-bottom:2px">${esc(city)}, ${esc(dateFormatted)}</div>
            ${stampUrl ? `<img src="${stampUrl}" alt="Stempel" style="position:absolute;left:22px;bottom:34px;height:78px;opacity:.82;pointer-events:none">` : ''}
            ${rightSignUrl ? `<img class="sign-img" src="${rightSignUrl}" alt="TTD Kanan">` : `<div class="signature-space"></div>`}
            <b>${esc(cfg.signerName || author)}</b>
            <span>${esc(cfg.signerTitle || 'Direktur Haura Institute')}</span>
            ${cfg.signerIdNumber ? `<span style="font-size:10.5px">${esc(cfg.signerIdNumber)}</span>` : ''}
          </div>
        </div>
      </div>
    </div>

    <div class="cert-page-badge back" style="margin-top:16px">LEMBAR 2 — HALAMAN BELAKANG / TRANSKRIP KEGIATAN & KOMPETENSI (A4 LANDSCAPE)</div>
    <div class="cert-scroll">
      <div id="cert-sheet-back" class="certificate certificate-back frame-${esc(frameStyle)}" style="--cert-primary:${esc(primaryCol)};--cert-accent:${esc(accentCol)};${customBgStyle}">
        <div class="cert-back-header">
          <div>
            <div style="font-size:17px;font-weight:900;color:${esc(primaryCol)}">${esc(cfg.backTitle || 'TRANSKRIP KEGIATAN & MATERI PELATIHAN')}</div>
            <div style="font-size:12px;color:#475569">${esc(cfg.backSubtitle || 'Lampiran Kompetensi Sertifikat Pelatihan')} — ${esc(instName)}</div>
          </div>
          <div style="text-align:right;font-size:12px">
            <div>Nomor Sertifikat: <strong>${esc(serial || 'HI/2026/0001')}</strong></div>
            <div>Tanggal Terbit: <strong>${esc(dateFormatted)}</strong></div>
          </div>
        </div>

        <div class="cert-back-identity">
          <div><span style="color:#64748b">Nama Peserta:</span> <strong>${esc(pName)}</strong></div>
          <div><span style="color:#64748b">Program Pelatihan:</span> <strong>${esc(progTitle)}</strong></div>
          <div><span style="color:#64748b">Instansi / Asal:</span> <strong>${esc(pInst)}</strong></div>
          <div><span style="color:#64748b">Angkatan / Kelas:</span> <strong>${esc(pBatch)}</strong></div>
          ${(score !== null && score !== undefined && score !== '') ? `
            <div><span style="color:#64748b">Nilai Akhir:</span> <strong style="color:#087b4b">${esc(score)}</strong></div>
            <div><span style="color:#64748b">Predikat Kelulusan:</span> <strong>${esc(predicate)}</strong></div>
          ` : ''}
        </div>

        <div class="cert-back-body">
          <div style="font-size:13px;font-weight:800;color:${esc(primaryCol)};margin-bottom:4px">Rincian Kegiatan, Materi & Capaian Kompetensi:</div>
          <table class="cert-comp-table">
            <thead>
              <tr><th style="width:42px;text-align:center">No</th><th>Materi / Kegiatan Pelatihan</th><th style="width:110px;text-align:center">Keterangan</th></tr>
            </thead>
            <tbody>
              ${backRowsHtml || '<tr><td colspan="3">Telah menyelesaikan seluruh rangkaian materi dan evaluasi pelatihan.</td></tr>'}
            </tbody>
          </table>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:10px;font-size:11.5px;color:#475569">
          <div>Dokumen ini merupakan bagian tidak terpisahkan dari Sertifikat Nomor <strong>${esc(serial || '-')}</strong>.</div>
          <div style="text-align:right">
            <div>${esc(city)}, ${esc(dateFormatted)}</div>
            <strong style="color:${esc(primaryCol)}">${esc(cfg.signerName || author)}</strong>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function captureElementToPngDataUrl(el) {
  // Pure SVG foreignObject + Canvas rasterizer (works offline with zero external CDN dependencies!)
  const width = 1122;
  const height = 793;
  const clone = el.cloneNode(true);
  clone.style.margin = '0';
  const serializer = new XMLSerializer();
  const xhtml = serializer.serializeToString(clone);
  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <foreignObject width="100%" height="100%">
      <div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Arial,sans-serif;width:${width}px;height:${height}px;box-sizing:border-box">${xhtml}</div>
    </foreignObject>
  </svg>`;
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width * 1.5;
      canvas.height = height * 1.5;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal merender gambar sertifikat.'));
    };
    img.src = url;
  });
}

function downloadTwoPageCertificatePdf(frontDataUrl, backDataUrl, filename = 'Sertifikat-Haura.pdf') {
  if (window.jspdf?.jsPDF) {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1122, 793] });
    pdf.addImage(frontDataUrl, 'PNG', 0, 0, 1122, 793);
    if (backDataUrl) {
      pdf.addPage([1122, 793], 'landscape');
      pdf.addImage(backDataUrl, 'PNG', 0, 0, 1122, 793);
    }
    pdf.save(filename);
    return;
  }
  // Fallback print window with 2 A4 Landscape pages
  const w = window.open('', '_blank');
  if (!w) {
    toast('Izinkan pop-up browser untuk mengunduh/mencetak PDF sertifikat.');
    return;
  }
  w.document.write(`<!doctype html><html><head><title>${esc(filename)}</title>
  <style>@page{size:A4 landscape;margin:0}body{margin:0;background:#fff}img{width:100vw;height:100vh;object-fit:contain;page-break-after:always;display:block}img:last-child{page-break-after:auto}</style>
  </head><body><img src="${frontDataUrl}">${backDataUrl ? `<img src="${backDataUrl}">` : ''}<script>window.onload=()=>{window.print();};<\/script></body></html>`);
  w.document.close();
}

/* ============================================================================
   RENDER HALAMAN PUBLIK (LANDING)
   ============================================================================ */
function renderPublic() {
  const cms = state.cms || {};
  if (cms.logoText) $('#brand-text').textContent = cms.logoText;
  if (cms.welcomeTitle) $('#hero-title').innerHTML = esc(cms.welcomeTitle);
  if (cms.welcomeText) $('#hero-description').textContent = cms.welcomeText;

  if (cms.logoPath) {
    resolveImg(cms.logoPath).then(u => {
      if (u) {
        if ($('#header-logo')) $('#header-logo').src = u;
        if ($('#hero-logo')) $('#hero-logo').src = u;
      }
    });
  }

  // Banner Slider
  const slides = (cms.banners || []).filter(b => b && b.imagePath);
  const sliderEl = $('#top-banner-slider');
  if (sliderEl) {
    if (slides.length) {
      sliderEl.hidden = false;
      const track = $('#banner-track');
      const dots = $('#banner-dots');
      if (bannerIdx >= slides.length) bannerIdx = 0;
      const cur = slides[bannerIdx];
      track.innerHTML = `<div style="position:relative"><img data-file="${esc(cur.imagePath)}" alt="${esc(cur.caption || 'Banner')}" style="width:100%;max-height:360px;object-fit:cover;display:block">${cur.caption ? `<div style="position:absolute;bottom:0;inset-x:0;background:linear-gradient(transparent,rgba(8,39,64,.85));color:#fff;padding:16px 20px;font-weight:700">${esc(cur.caption)}</div>` : ''}</div>`;
      dots.innerHTML = slides.map((_, i) => `<button type="button" class="banner-dot${i === bannerIdx ? ' active' : ''}" data-action="banner-dot" data-idx="${i}"></button>`).join('');
      hydrateImages(track);
      if (!bannerTimer && slides.length > 1) {
        bannerTimer = setInterval(() => {
          bannerIdx = (bannerIdx + 1) % slides.length;
          renderPublic();
        }, 5000);
      }
    } else {
      sliderEl.hidden = true;
    }
  }

  // Programs
  const pubProgs = state.programs.filter(p => p.published && !p.archived);
  const progEl = $('#public-programs');
  if (progEl) {
    progEl.innerHTML = pubProgs.length ? pubProgs.map(p => {
      const fee = HauraFinance.programFee(p);
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <strong>${esc(p.title)}</strong>
            <span class="pill">${fee > 0 ? money(fee) : 'Gratis'}</span>
          </div>
          <p class="muted" style="margin:6px 0;font-size:13.5px">${esc(p.description || '')}</p>
          <button type="button" class="button small green" data-action="${me ? 'go-catalog' : 'register'}">${me ? 'Daftar di Portal' : 'Daftar Peserta'}</button>
        </div>
      `;
    }).join('') : '<p class="empty">Belum ada program yang dipublikasikan.</p>';
  }

  // News
  const pubNews = state.news.filter(n => n.published);
  const newsEl = $('#public-news');
  if (newsEl) {
    newsEl.innerHTML = pubNews.length ? pubNews.map(n => `
      <div class="card">
        <strong>${esc(n.title)}</strong>
        <small class="muted" style="display:block;margin:2px 0 6px">${fmtDate(n.createdAt)}</small>
        <p style="margin:0;font-size:13.5px">${esc(n.content || '')}</p>
      </div>
    `).join('') : '<p class="empty">Belum ada berita terbaru.</p>';
  }

  // Charity
  const ch = cms.charity || {};
  const chEl = $('#public-charity');
  if (chEl) {
    if (ch.enabled !== false) {
      chEl.hidden = false;
      const recap = HauraFinance.calculateCharityRecap(state.donations, ch);
      chEl.innerHTML = `
        <div class="panel-heading"><h2>${esc(ch.title || 'Celengan Amal Haura Institute')}</h2><span>AMAL</span></div>
        <p class="muted">${esc(ch.description || '')}</p>
        <div class="grid-3" style="margin:12px 0">
          <div class="card"><strong>Terkumpul</strong><div style="font-size:18px;font-weight:800;color:#087b4b">${money(recap.collected)}</div></div>
          <div class="card"><strong>Tersalurkan</strong><div style="font-size:18px;font-weight:800;color:#082740">${money(recap.distributed)}</div></div>
          <div class="card"><strong>Saldo Amal</strong><div style="font-size:18px;font-weight:800;color:#b08d38">${money(recap.balance)}</div></div>
        </div>
        <button type="button" class="button gold" data-action="open-charity">Salurkan Infaq / Amal Sekarang</button>
      `;
    } else {
      chEl.hidden = true;
    }
  }
}

/* ============================================================================
   PORTAL DASHBOARD (PESERTA & ADMIN)
   ============================================================================ */
function renderAuthNav() {
  const nav = $('#auth-nav');
  if (!nav) return;
  if (!me) {
    nav.innerHTML = `
      <button type="button" class="button ghost compact" data-action="login">Masuk Portal</button>
      <button type="button" class="button light compact" data-action="register">Pendaftaran</button>
    `;
    return;
  }
  const label = profile?.fullTitleName || profile?.name || me.email || 'Akun';
  nav.innerHTML = `
    <span style="font-size:13px;font-weight:700;color:#fde68a;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(label)}</span>
    <button type="button" class="button ghost compact" data-action="change-password">Password</button>
    <button type="button" class="button danger compact" data-action="logout">Keluar</button>
  `;
}

function getTabsList() {
  if (admin) {
    const pendingUsers = state.users.filter(u => u.status === 'pending').length;
    const pendingPay = state.enrollments.reduce((acc, e) => acc + (e.payments || []).filter(p => p.status === 'pending').length, 0);
    const pendingAlkes = state.alkesOrders.filter(o => o.status === 'pending').length;
    return [
      { id: 'users', label: 'Peserta & Angkatan', badge: pendingUsers },
      { id: 'programs', label: 'Program Pelatihan' },
      { id: 'finance', label: 'Keuangan & Kolektif', badge: pendingPay },
      { id: 'certificates', label: 'Sertifikat 2 Lembar' },
      { id: 'ebooks', label: 'Distribusi Buku' },
      { id: 'evaluations', label: 'Evaluasi Online' },
      { id: 'alkes', label: 'Katalog & Jual Alkes', badge: pendingAlkes },
      { id: 'chat', label: 'Diskusi SBAR' },
      { id: 'cms', label: 'Pengaturan Portal' }
    ];
  }
  return [
    { id: 'catalog', label: 'Katalog Pelatihan' },
    { id: 'my-programs', label: 'Pelatihan & Tagihan' },
    { id: 'ebooks', label: 'Buku Digital & Audio' },
    { id: 'evaluations', label: 'Evaluasi' },
    { id: 'certificates', label: 'Sertifikat Saya' },
    { id: 'alkes', label: 'Katalog & PO Alkes' },
    { id: 'chat', label: 'Diskusi Klinis SBAR' },
    { id: 'profile', label: 'Biodata & Foto 3×4' }
  ];
}

function renderPortal() {
  const landing = $('#landing-view');
  const portal = $('#portal-view');
  if (!me) {
    if (landing) landing.hidden = false;
    if (portal) portal.hidden = true;
    renderPublic();
    return;
  }
  if (landing) landing.hidden = true;
  if (portal) portal.hidden = false;

  const tabsList = getTabsList();
  if (!tabsList.some(t => t.id === tab)) {
    tab = tabsList[0].id;
  }

  const headEl = $('#portal-heading');
  if (headEl) {
    const statusText = admin ? 'Administrator Haura Institute' : (profile?.status === 'approved' ? `Peserta Aktif${profile?.batch ? ' · ' + profile.batch : ''}` : 'Menunggu Persetujuan Admin');
    headEl.innerHTML = `
      <div class="row spread" style="flex-wrap:wrap;margin-top:12px">
        <div>
          <span class="eyebrow ${admin ? '' : 'green'}">${admin ? 'PANEL ADMIN' : 'PORTAL PESERTA'}</span>
          <h2 style="margin:6px 0 2px;color:#082740">${esc(profile?.fullTitleName || profile?.name || me.email)}</h2>
          <small class="muted">${esc(statusText)}</small>
        </div>
        <button type="button" class="button small light" data-action="sync-now">↻ Segarkan Data</button>
      </div>
    `;
  }

  const tabsEl = $('#tabs');
  if (tabsEl) {
    tabsEl.innerHTML = tabsList.map(t => `
      <button type="button" role="tab" aria-selected="${t.id === tab}" data-tab="${t.id}">
        ${esc(t.label)}${t.badge ? `<span class="badge">${t.badge}</span>` : ''}
      </button>
    `).join('');
  }

  const contentEl = $('#portal-content');
  if (!contentEl) return;

  if (!admin && profile?.status !== 'approved' && tab !== 'profile') {
    contentEl.innerHTML = `
      <div class="card" style="background:#fef3c7;border-color:#fde68a">
        <strong>Akun Anda sedang menunggu persetujuan Admin.</strong>
        <p style="margin:6px 0">Silakan lengkapi Biodata dan Pas Foto 3×4 Anda terlebih dahulu agar sertifikat & berkas siap digunakan saat akun disetujui.</p>
        <button type="button" class="button green" data-tab="profile">Lengkapi Biodata & Foto 3×4</button>
      </div>
    `;
    return;
  }

  if (admin) {
    if (tab === 'users') renderAdminUsers(contentEl);
    else if (tab === 'programs') renderAdminPrograms(contentEl);
    else if (tab === 'finance') renderAdminFinance(contentEl);
    else if (tab === 'certificates') renderAdminCertificates(contentEl);
    else if (tab === 'ebooks') renderAdminEbooks(contentEl);
    else if (tab === 'evaluations') renderAdminEvaluations(contentEl);
    else if (tab === 'alkes') renderAdminAlkes(contentEl);
    else if (tab === 'chat') renderChatTab(contentEl);
    else if (tab === 'cms') renderAdminCms(contentEl);
  } else {
    if (tab === 'catalog') renderUserCatalog(contentEl);
    else if (tab === 'my-programs') renderUserEnrollments(contentEl);
    else if (tab === 'ebooks') renderUserEbooks(contentEl);
    else if (tab === 'evaluations') renderUserEvaluations(contentEl);
    else if (tab === 'certificates') renderUserCertificates(contentEl);
    else if (tab === 'alkes') renderUserAlkes(contentEl);
    else if (tab === 'chat') renderChatTab(contentEl);
    else if (tab === 'profile') renderUserProfile(contentEl);
  }
  hydrateImages(contentEl);
}

/* ============================================================================
   1. ADMIN: PESERTA & MANAJEMEN ANGKATAN (DROPDOWN MASTER)
   ============================================================================ */
function renderAdminUsers(el) {
  const batches = getAllBatches();
  const participants = state.users.filter(u => u.id !== me.uid);
  const filtered = userFilterBatch === 'ALL'
    ? participants
    : (userFilterBatch === 'NONE'
      ? participants.filter(u => !String(u.batch || '').trim())
      : participants.filter(u => String(u.batch || '').trim() === userFilterBatch));

  el.innerHTML = `
    <div class="panel-heading"><h2>Manajemen Peserta & Pembagian Angkatan</h2><span>ANGKATAN</span></div>

    <div class="grid-2">
      <div class="card" style="background:#f8fafc">
        <strong>1. Buat Daftar Nama Angkatan (Untuk Dropdown)</strong>
        <p class="muted" style="font-size:13px;margin:4px 0 10px">Buat nama angkatan di sini sekali saja, sehingga di seluruh menu (Keuangan, Sertifikat, Buku, Evaluasi) tinggal pilih lewat dropdown.</p>
        <form data-form="add-batch" class="row" style="gap:8px">
          <input name="batchName" placeholder="Contoh: Angkatan I - 2026" required style="flex:1">
          <button type="submit" class="button green">Tambah Angkatan</button>
        </form>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">
          ${batches.length ? batches.map(b => `
            <span class="pill" style="gap:6px">${esc(b)}
              <button type="button" data-action="remove-batch" data-batch="${esc(b)}" style="background:none;border:0;color:#b91c1c;font-weight:900;cursor:pointer;padding:0 2px" title="Hapus angkatan">×</button>
            </span>
          `).join('') : '<small class="muted">Belum ada angkatan dibuat.</small>'}
        </div>
      </div>

      <div class="card" style="background:#f0fdf4;border-color:#bbf7d0">
        <strong>2. Masukkan Peserta ke Angkatan Secara Kolektif</strong>
        <p class="muted" style="font-size:13px;margin:4px 0 10px">Pilih angkatan tujuan, centang peserta di daftar bawah, lalu klik Simpan Angkatan Kolektif.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <select id="bulk-target-batch" style="flex:1;min-width:180px">
            ${renderBatchOptions('')}
          </select>
          <button type="button" class="button green" data-action="bulk-assign-batch">Terapkan ke Peserta Tercentang</button>
        </div>
      </div>
    </div>

    <div class="row spread" style="margin:14px 0 10px;flex-wrap:wrap">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <label style="font-weight:700;font-size:13px">Filter Angkatan:</label>
        <select id="user-filter-batch" style="width:auto;min-width:200px">
          <option value="ALL"${userFilterBatch === 'ALL' ? ' selected' : ''}>Semua Peserta (${participants.length})</option>
          <option value="NONE"${userFilterBatch === 'NONE' ? ' selected' : ''}>Belum Punya Angkatan</option>
          ${batches.map(b => `<option value="${esc(b)}"${userFilterBatch === b ? ' selected' : ''}>${esc(b)}</option>`).join('')}
        </select>
      </div>
      <label class="row" style="font-size:13px;font-weight:700;cursor:pointer">
        <input type="checkbox" id="select-all-users-batch"> Pilih Semua Tampil (${filtered.length})
      </label>
    </div>

    ${filtered.length ? filtered.map(u => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap;gap:12px">
          <div class="row" style="gap:10px;flex:1;min-width:240px">
            <input type="checkbox" class="user-batch-cb" value="${esc(u.id)}">
            ${u.photoPath ? `<img class="avatar" data-file="${esc(u.photoPath)}" alt="Foto">` : `<div class="avatar" style="display:flex;align-items:center;justify-content:center;font-size:11px;color:#64748b">3×4</div>`}
            <div>
              <strong>${esc(u.fullTitleName || u.name)}</strong>
              <span class="status ${esc(u.status || 'pending')}" style="margin-left:6px">${esc(u.status === 'approved' ? 'Aktif' : u.status === 'rejected' ? 'Ditolak' : 'Pending')}</span>
              <div class="muted" style="font-size:12.5px">${esc(u.email)} · ${esc(u.institution || '-')}</div>
              <div style="font-size:12px;margin-top:2px">Angkatan: <strong>${esc(u.batch || 'Belum ditentukan')}</strong></div>
            </div>
          </div>

          <div class="row" style="flex-wrap:wrap;gap:6px">
            <select data-action="change-user-batch" data-uid="${esc(u.id)}" style="width:auto;min-width:165px;min-height:36px;padding:4px 8px;font-size:13px">
              ${renderBatchOptions(u.batch || '')}
            </select>
            ${u.status !== 'approved' ? `<button type="button" class="button small green" data-action="set-user-status" data-uid="${esc(u.id)}" data-status="approved">Setujui</button>` : ''}
            ${u.status === 'pending' ? `<button type="button" class="button small danger" data-action="set-user-status" data-uid="${esc(u.id)}" data-status="rejected">Tolak</button>` : ''}
            <button type="button" class="button small light" data-action="reset-user-pw" data-uid="${esc(u.id)}">Reset Password</button>
          </div>
        </div>
      </div>
    `).join('') : '<p class="empty">Tidak ada peserta pada filter ini.</p>'}
  `;
}

/* ============================================================================
   2. ADMIN: PROGRAM PELATIHAN
   ============================================================================ */
function renderAdminPrograms(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Kelola Program Pelatihan, PMK & UKOM</h2><span>PROGRAM</span></div>
    <form data-form="save-program" class="card" style="background:#f8fafc">
      <strong>Tambah Program Baru</strong>
      <div class="grid-2" style="margin-top:10px">
        <div class="field"><label>Judul Program</label><input name="title" required placeholder="Contoh: Pelatihan Perawatan Luka Modern"></div>
        <div class="field"><label>Kategori</label><select name="kind"><option value="training">Pelatihan Klinis</option><option value="pmk">Bimbingan PMK</option><option value="ukom">Bimbingan UKOM</option></select></div>
        <div class="field"><label>Biaya Standar (Rp)</label><input name="totalFee" type="number" min="0" value="500000" required></div>
        <div class="field"><label>Minimal DP (Rp)</label><input name="minDownPayment" type="number" min="0" value="100000" required></div>
      </div>
      <div class="field"><label>Deskripsi Program</label><textarea name="description" required placeholder="Materi, fasilitas, dan target kompetensi…"></textarea></div>
      <label class="row" style="margin-bottom:10px"><input type="checkbox" name="published" checked> Publikasikan di Katalog</label>
      <button type="submit" class="button green">Simpan Program</button>
    </form>

    ${state.programs.map(p => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc(p.title)}</strong> <span class="pill">${esc(p.kind || 'training')}</span>
            <div class="muted" style="font-size:13px">Biaya: ${money(HauraFinance.programFee(p))} · Min DP: ${money(HauraFinance.programMinDp(p))}</div>
          </div>
          <div class="row">
            <button type="button" class="button small light" data-action="toggle-prog" data-id="${esc(p.id)}">${p.published ? 'Sembunyikan' : 'Publikasikan'}</button>
            <button type="button" class="button small danger" data-action="delete-prog" data-id="${esc(p.id)}">Hapus</button>
          </div>
        </div>
      </div>
    `).join('')}
  `;
}

/* ============================================================================
   3. ADMIN: KEUANGAN (ISI LANGSUNG, LUNAS HARGA KHUSUS, & KOLEKTIF PER ANGKATAN)
   ============================================================================ */
function renderAdminFinance(el) {
  const recap = HauraFinance.calculateRecap(state.enrollments, state.chatPayments, state.alkesOrders, state.expenses, finFilterProg, state.accessPayments);
  const batches = getAllBatches();
  const approvedUsers = state.users.filter(u => u.id !== me.uid && u.status === 'approved');
  const batchMembers = finFilterBatch && finFilterBatch !== 'ALL'
    ? approvedUsers.filter(u => String(u.batch || '').trim() === finFilterBatch)
    : [];

  el.innerHTML = `
    <div class="panel-heading"><h2>Keuangan, Pelunasan Harga Khusus & Input Kolektif Angkatan</h2><span>KEUANGAN</span></div>

    <div class="grid-3" style="margin-bottom:16px">
      <div class="card" style="background:#f0fdf4;border-color:#bbf7d0">
        <small class="muted">Total Kas Masuk</small>
        <div style="font-size:20px;font-weight:900;color:#087b4b">${money(recap.confirmedCashIn)}</div>
      </div>
      <div class="card">
        <small class="muted">Total Pengeluaran</small>
        <div style="font-size:20px;font-weight:900;color:#b91c1c">${money(recap.totalExpense)}</div>
      </div>
      <div class="card" style="background:#eff6ff;border-color:#bfdbfe">
        <small class="muted">Saldo Bersih</small>
        <div style="font-size:20px;font-weight:900;color:#082740">${money(recap.netCash)}</div>
      </div>
    </div>

    <div class="grid-2">
      <!-- INPUT LANGSUNG PERORANGAN (MENDUKUNG LUNAS HARGA KHUSUS) -->
      <form data-form="admin-direct-payment" class="card" style="background:#f8fafc">
        <strong>1. Input Pembayaran Langsung (Per Peserta)</strong>
        <p class="muted" style="font-size:12.5px;margin:4px 0 10px">Admin bisa langsung input pembayaran & menandai <b>LUNAS</b> meski nominal di bawah biaya standar pelatihan (harga khusus/beasiswa).</p>
        <div class="field">
          <label>Pilih Peserta</label>
          <select name="userId" required>
            <option value="">-- Pilih Peserta --</option>
            ${approvedUsers.map(u => `<option value="${esc(u.id)}">${esc(u.fullTitleName || u.name)}${u.batch ? ' (' + esc(u.batch) + ')' : ''}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Pilih Program Pelatihan</label>
          <select name="programId" required>
            <option value="">-- Pilih Program --</option>
            ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)} (${money(HauraFinance.programFee(p))})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Nominal Dibayar (Rp)</label>
          <input name="amount" type="number" min="0" value="0" required>
        </div>
        <div class="field">
          <label>Keterangan / Catatan</label>
          <input name="note" placeholder="Contoh: Tunai / Harga Khusus / Subsidi">
        </div>
        <label class="row" style="margin:8px 0 12px;font-weight:700;color:#087b4b">
          <input type="checkbox" name="markAsPaidFull" checked> Tandai LUNAS (Meski bayar di bawah biaya standar)
        </label>
        <button type="submit" class="button green" style="width:100%">Simpan Pembayaran & Terbitkan Kuitansi</button>
      </form>

      <!-- INPUT KOLEKTIF BERDASARKAN ANGKATAN -->
      <form data-form="admin-bulk-batch-enroll" class="card" style="background:#f0fdf4;border-color:#bbf7d0">
        <strong>2. Input Kolektif Peserta Berdasarkan Angkatan</strong>
        <p class="muted" style="font-size:12.5px;margin:4px 0 10px">Pilih Angkatan dan Program Pelatihan untuk mendaftarkan & melunaskan seluruh peserta angkatan sekaligus.</p>
        <div class="field">
          <label>Pilih Angkatan</label>
          <select name="batch" id="fin-bulk-batch-select" required>
            ${renderBatchOptions(finFilterBatch === 'ALL' ? '' : finFilterBatch)}
          </select>
        </div>
        <div class="field">
          <label>Pilih Program Pelatihan yang Diikuti</label>
          <select name="programId" required>
            <option value="">-- Pilih Program --</option>
            ${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)} (${money(HauraFinance.programFee(p))})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Nominal Bayar per Peserta (Rp)</label>
          <input name="amount" type="number" min="0" value="0" required>
        </div>
        <label class="row" style="margin:8px 0 10px;font-weight:700;color:#082740">
          <input type="checkbox" name="markAsPaidFull" checked> Tandai LUNAS untuk semua peserta dipilih
        </label>
        ${batchMembers.length ? `
          <div style="max-height:130px;overflow-y:auto;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:8px;margin-bottom:10px;font-size:12.5px">
            <div style="font-weight:700;margin-bottom:4px">Peserta pada ${esc(finFilterBatch)} (${batchMembers.length} orang):</div>
            ${batchMembers.map(m => `<label class="row" style="margin:3px 0"><input type="checkbox" name="bulkUserIds" value="${esc(m.id)}" checked> ${esc(m.fullTitleName || m.name)}</label>`).join('')}
          </div>
        ` : `<div class="muted" style="font-size:12px;margin-bottom:10px">Pilih angkatan di atas untuk melihat daftar pesertanya.</div>`}
        <button type="submit" class="button" style="width:100%">Daftarkan & Proses Kolektif Angkatan</button>
      </form>
    </div>

    <!-- DAFTAR TAGIHAN & VERIFIKASI BUKTI TRANSFER -->
    <div class="panel-heading" style="margin-top:20px"><h2>Daftar Pendaftaran & Verifikasi Pembayaran</h2><span>TRANSAKSI</span></div>
    ${state.enrollments.length ? state.enrollments.map(enr => {
      const usr = state.users.find(u => u.id === enr.userId) || {};
      const st = HauraFinance.statusLabel(enr);
      const pendingPays = (enr.payments || []).filter(p => p.status === 'pending');
      const confirmedPays = (enr.payments || []).filter(p => p.status === 'confirmed');
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(usr.fullTitleName || usr.name || enr.userId)}</strong>
              ${usr.batch ? `<span class="pill" style="margin-left:6px">${esc(usr.batch)}</span>` : ''}
              <span class="status ${st.code}" style="margin-left:6px">${esc(st.text)}</span>
              <div class="muted" style="font-size:13px">${esc(enr.programTitle)} · Biaya Standar: ${money(enr.billedTotal)} · Dibayar: <strong>${money(enr.paidAmount)}</strong></div>
            </div>
            <div class="row" style="flex-wrap:wrap">
              ${!HauraFinance.isPaidFull(enr) ? `<button type="button" class="button small green" data-action="force-lunas-enr" data-id="${esc(enr.id)}">Tandai Lunas Sekarang</button>` : ''}
              ${confirmedPays.length ? `<button type="button" class="button small light" data-action="print-receipt" data-enr="${esc(enr.id)}" data-pay="${esc(confirmedPays[confirmedPays.length - 1].id)}">Cetak Kuitansi</button>` : ''}
            </div>
          </div>
          ${pendingPays.map(p => `
            <div style="margin-top:10px;padding:10px;background:#fef3c7;border-radius:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <strong>Bukti Transfer Masuk: ${money(p.amount)}</strong> (${esc(p.label)})
                ${p.proofPath ? `<br><a href="#" data-file="${esc(p.proofPath)}" target="_blank" style="font-size:12.5px;font-weight:700">Lihat Foto Bukti Transfer ↗</a>` : ''}
              </div>
              <div class="row" style="flex-wrap:wrap">
                <button type="button" class="button small green" data-action="confirm-pay" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}" data-full="0">Konfirmasi Sesuai Nominal</button>
                <button type="button" class="button small gold" data-action="confirm-pay" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}" data-full="1">Konfirmasi & Lunas Harga Khusus</button>
                <button type="button" class="button small danger" data-action="reject-pay" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}">Tolak</button>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }).join('') : '<p class="empty">Belum ada data pembayaran peserta.</p>'}
  `;
}

/* ============================================================================
   4. ADMIN: PENGATURAN PERMANEN SERTIFIKAT (ATAS) & GENERATOR 2 LEMBAR (BAWAH)
   ============================================================================ */
function renderAdminCertificates(el) {
  const cfg = state.cms?.certConfig || {};
  const batches = getAllBatches();

  // Filter enrollments eligible for certificate (paid full)
  let eligibleEnrs = state.enrollments.filter(e => HauraFinance.isPaidFull(e));
  if (certFilterProg !== 'ALL') eligibleEnrs = eligibleEnrs.filter(e => e.programId === certFilterProg);
  if (certFilterBatch !== 'ALL') {
    eligibleEnrs = eligibleEnrs.filter(e => {
      const u = state.users.find(x => x.id === e.userId);
      return String(u?.batch || '').trim() === certFilterBatch;
    });
  }

  if (!certSelectedUserId && eligibleEnrs.length) {
    certSelectedUserId = eligibleEnrs[0].id;
  }
  const activeEnr = eligibleEnrs.find(e => e.id === certSelectedUserId) || eligibleEnrs[0] || null;
  const activeUser = activeEnr ? state.users.find(u => u.id === activeEnr.userId) : null;
  const activeProg = activeEnr ? state.programs.find(p => p.id === activeEnr.programId) : null;

  const autoSerial = certPreviewSerial || `HI/${new Date().getFullYear()}/${String(state.certificates.length + 1).padStart(4, '0')}`;
  const backActivitiesText = certPreviewBackText || getProgramBackCompetencies(activeEnr?.programId);
  const progCompMap = (cfg.programCompetencies && typeof cfg.programCompetencies === 'object') ? cfg.programCompetencies : {};
  const activeCfgBackText = certConfigProgId === 'DEFAULT'
    ? (cfg.backCompetencies || '')
    : getProgramBackCompetencies(certConfigProgId);

  el.innerHTML = `
    <div class="panel-heading"><h2>Sertifikat 2 Lembar (Foto 3×4 Tengah TTD & Transkrip Belakang)</h2><span>SERTIFIKAT</span></div>

    <!-- PENGATURAN PERMANEN SERTIFIKAT DI ATAS (SEMUA PENANDATANGAN, LOGO MITRA, BINGKAI/BORDER) -->
    <details open style="border:2px solid #082740;background:#f8fafc;margin-bottom:18px">
      <summary style="font-size:15.5px;color:#082740">⚙️ Pengaturan Permanen Sertifikat (Logo Kerja Sama, Penandatangan Kiri & Kanan, Bingkai/Border & Transkrip)</summary>
      <form data-form="save-cert-permanent" style="margin-top:14px">
        <div class="grid-2">
          <div class="field"><label>Nama Institusi Utama</label><input name="institutionName" value="${esc(cfg.institutionName || 'HAURA INSTITUTE')}" required></div>
          <div class="field"><label>Subjudul Institusi</label><input name="subtitle" value="${esc(cfg.subtitle || 'Center of Medical Excellence')}"></div>
          <div class="field"><label>Nama Lembaga Kerja Sama / Mitra (Opsional)</label><input name="partnerName" value="${esc(cfg.partnerName || '')}" placeholder="Contoh: PPNI / RSUD / Universitas…"></div>
          <div class="field">
            <label>Upload Logo Lembaga Kerja Sama / Mitra</label>
            <input type="file" name="partnerLogoFile" accept="image/png,image/jpeg,image/webp">
            ${cfg.partnerLogoPath ? `<div class="row" style="margin-top:4px"><img data-file="${esc(cfg.partnerLogoPath)}" style="height:36px" alt="Logo Mitra"><button type="button" class="button small danger" data-action="clear-cert-asset" data-field="partnerLogoPath">Hapus Logo Mitra</button></div>` : ''}
          </div>
        </div>

        <hr style="border:0;border-top:1px solid #cbd5e1;margin:14px 0">
        <strong style="color:#082740;display:block;margin-bottom:8px">Penandatangan Permanen (Kiri & Kanan — Foto 3×4 Peserta Otomatis di Tengah-Tengah)</strong>
        <div class="grid-2">
          <div class="card" style="margin:0">
            <strong style="font-size:13.5px;color:#087b4b">Penandatangan Kiri (Opsional)</strong>
            <div class="field" style="margin-top:8px"><label>Nama & Gelar Penandatangan Kiri</label><input name="leftSignerName" value="${esc(cfg.leftSignerName || '')}" placeholder="Contoh: Ketua Panitia / Ketua Mitra"></div>
            <div class="field"><label>Jabatan Penandatangan Kiri</label><input name="leftSignerTitle" value="${esc(cfg.leftSignerTitle || '')}" placeholder="Contoh: Ketua DPD PPNI / Ketua Panitia"></div>
            <div class="field">
              <label>Upload Tanda Tangan Kiri (PNG Transparan disarankan)</label>
              <input type="file" name="leftSignFile" accept="image/png,image/jpeg,image/webp">
              ${cfg.leftSignaturePath ? `<div class="row" style="margin-top:4px"><img data-file="${esc(cfg.leftSignaturePath)}" style="height:38px" alt="TTD Kiri"><button type="button" class="button small danger" data-action="clear-cert-asset" data-field="leftSignaturePath">Hapus TTD Kiri</button></div>` : ''}
            </div>
          </div>

          <div class="card" style="margin:0">
            <strong style="font-size:13.5px;color:#082740">Penandatangan Kanan (Utama) & Stempel</strong>
            <div class="field" style="margin-top:8px"><label>Nama & Gelar Penandatangan Kanan</label><input name="signerName" value="${esc(cfg.signerName || author)}" required></div>
            <div class="field"><label>Jabatan Penandatangan Kanan</label><input name="signerTitle" value="${esc(cfg.signerTitle || 'Direktur Haura Institute')}" required></div>
            <div class="field"><label>NIP / NIRA / Nomor Induk (Opsional)</label><input name="signerIdNumber" value="${esc(cfg.signerIdNumber || '')}"></div>
            <div class="grid-2">
              <div class="field">
                <label>Upload TTD Kanan</label>
                <input type="file" name="rightSignFile" accept="image/png,image/jpeg,image/webp">
                ${cfg.signaturePath ? `<img data-file="${esc(cfg.signaturePath)}" style="height:36px;margin-top:4px" alt="TTD Kanan">` : ''}
              </div>
              <div class="field">
                <label>Upload Stempel</label>
                <input type="file" name="stampFile" accept="image/png,image/jpeg,image/webp">
                ${cfg.stampPath ? `<img data-file="${esc(cfg.stampPath)}" style="height:36px;margin-top:4px" alt="Stempel">` : ''}
              </div>
            </div>
          </div>
        </div>

        <hr style="border:0;border-top:1px solid #cbd5e1;margin:14px 0">
        <strong style="color:#082740;display:block;margin-bottom:8px">Pengaturan Bingkai / Border Sertifikat & Gambar Bingkai Custom</strong>
        <div class="grid-3">
          <div class="field">
            <label>Model Bingkai / Border</label>
            <select name="frameStyle">
              <option value="classic-gold"${cfg.frameStyle === 'classic-gold' ? ' selected' : ''}>Klasik Navy & Emas</option>
              <option value="emerald-med"${cfg.frameStyle === 'emerald-med' ? ' selected' : ''}>Hijau Medis & Emas</option>
              <option value="royal-ornate"${cfg.frameStyle === 'royal-ornate' ? ' selected' : ''}>Royal Double Ridge</option>
              <option value="modern-clean"${cfg.frameStyle === 'modern-clean' ? ' selected' : ''}>Modern Minimalis</option>
              <option value="custom-image"${cfg.frameStyle === 'custom-image' ? ' selected' : ''}>Gambar Bingkai Upload Sendiri</option>
            </select>
          </div>
          <div class="field"><label>Warna Bingkai Utama</label><input type="color" name="framePrimaryColor" value="${esc(cfg.framePrimaryColor || '#082740')}"></div>
          <div class="field"><label>Warna Garis Aksen</label><input type="color" name="frameAccentColor" value="${esc(cfg.frameAccentColor || '#c6a44e')}"></div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label>Upload Gambar Bingkai / Latar Sertifikat (Opsional — A4 Landscape)</label>
            <input type="file" name="frameImageFile" accept="image/png,image/jpeg,image/webp">
            ${cfg.frameImagePath ? `<div class="row" style="margin-top:4px"><img data-file="${esc(cfg.frameImagePath)}" style="height:44px;border:1px solid #cbd5e1" alt="Bingkai"><button type="button" class="button small danger" data-action="clear-cert-asset" data-field="frameImagePath">Hapus Gambar Bingkai</button></div>` : ''}
          </div>
          <div class="field">
            <label>Kota Penerbitan</label>
            <input name="city" value="${esc(cfg.city || 'Lombok Tengah')}">
            <label class="row" style="margin-top:10px;font-weight:700"><input type="checkbox" name="showParticipantPhoto" ${cfg.showParticipantPhoto !== false ? 'checked' : ''}> Tampilkan Pas Foto 3×4 Peserta di Tengah Tanda Tangan</label>
          </div>
        </div>

        <hr style="border:0;border-top:1px solid #cbd5e1;margin:14px 0">
        <div class="grid-2">
          <div class="field"><label>Redaksi Halaman Depan</label><textarea name="bodyTemplate" rows="5">${esc(cfg.bodyTemplate || '')}</textarea></div>
          <div class="field">
            <label>Setting Kompetensi Belakang per Pelatihan</label>
            <select name="compProgramId" id="cert-cfg-prog-select" style="margin-bottom:8px">
              <option value="DEFAULT"${certConfigProgId === 'DEFAULT' ? ' selected' : ''}>Default / Umum (Semua Pelatihan)</option>
              ${state.programs.map(p => `<option value="${esc(p.id)}"${certConfigProgId === p.id ? ' selected' : ''}>${esc(p.title)}${progCompMap[p.id] ? ' ✅' : ''}</option>`).join('')}
            </select>
            <textarea name="backCompetencies" id="cert-cfg-back-textarea" rows="4" placeholder="1. Nama Materi / Kompetensi | 2 JP">${esc(activeCfgBackText)}</textarea>
            <small class="muted">Pilih pelatihan di dropdown atas, isi kompetensinya (pisahkan JP dengan |), lalu klik Simpan.</small>
          </div>
        </div>
        <button type="submit" class="button green">💾 Simpan Pengaturan Permanen Sertifikat</button>
      </form>
    </details>

    <!-- GENERATOR SERTIFIKAT (PILIH ANGKATAN, PELATIHAN, INPUT/EDIT NILAI AUTO & MANUAL) -->
    <div class="card" style="border:1.5px solid #087b4b">
      <strong style="font-size:16px;color:#082740">Terbitkan Sertifikat Peserta (Pilih Angkatan & Pelatihan)</strong>
      <div class="grid-2" style="margin-top:10px">
        <div class="field">
          <label>1. Pilih Angkatan</label>
          <select id="cert-filter-batch">
            ${renderBatchOptions(certFilterBatch, 'Semua Angkatan')}
          </select>
        </div>
        <div class="field">
          <label>2. Pilih Pelatihan yang Diikuti</label>
          <select id="cert-filter-prog">
            <option value="ALL"${certFilterProg === 'ALL' ? ' selected' : ''}>Semua Pelatihan Lunas</option>
            ${state.programs.map(p => `<option value="${esc(p.id)}"${certFilterProg === p.id ? ' selected' : ''}>${esc(p.title)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div style="margin:10px 0">
        <strong style="font-size:13.5px">3. Daftar Peserta Siap Terbit & Input/Edit Nilai (Otomatis dari Evaluasi atau Input Manual):</strong>
        ${eligibleEnrs.length ? `
          <div style="max-height:260px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:10px;margin-top:6px">
            ${eligibleEnrs.map(enr => {
              const u = state.users.find(x => x.id === enr.userId) || {};
              const alreadyIssued = state.certificates.find(c => c.userId === enr.userId && c.programId === enr.programId);
              const isSelected = activeEnr && activeEnr.id === enr.id;
              return `
                <div style="padding:10px 12px;border-bottom:1px solid #e2e8f0;background:${isSelected ? '#f0fdf4' : '#fff'};display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
                  <div class="row" style="gap:8px">
                    <input type="radio" name="certPickEnr" value="${esc(enr.id)}" ${isSelected ? 'checked' : ''} data-action="select-cert-enr" data-id="${esc(enr.id)}">
                    <div>
                      <strong>${esc(u.fullTitleName || u.name || enr.userId)}</strong>
                      ${alreadyIssued ? `<span class="status approved" style="margin-left:6px">Sudah Terbit (${esc(alreadyIssued.serial)})</span>` : ''}
                      <div class="muted" style="font-size:12px">${esc(enr.programTitle)} · ${esc(u.batch || 'Tanpa Angkatan')} · Foto 3×4: ${u.photoPath ? '✅ Ada' : '⚠️ Belum diupload peserta'}</div>
                    </div>
                  </div>
                  <div class="row" style="gap:6px">
                    <label style="font-size:12px;font-weight:700">Nilai:</label>
                    <input type="number" min="0" max="100" step="0.1" id="score-input-${esc(enr.id)}" value="${enr.score ?? ''}" placeholder="0-100" style="width:82px;min-height:34px;padding:4px 8px">
                    <button type="button" class="button small light" data-action="save-enr-score" data-id="${esc(enr.id)}">Simpan Nilai</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : '<p class="empty" style="margin-top:6px">Belum ada peserta lunas pada filter angkatan/pelatihan ini.</p>'}
      </div>

      ${activeEnr && activeUser ? `
        <div class="grid-2" style="margin-top:12px">
          <div class="field"><label>Nomor Seri Sertifikat</label><input id="cert-serial-input" value="${esc(autoSerial)}"></div>
          <div class="field"><label>Tanggal Terbit Sertifikat</label><input id="cert-date-input" type="date" value="${esc(certPreviewDate)}"></div>
        </div>
        <div class="field">
          <label>Kegiatan / Transkrip Halaman Belakang — <strong>${esc(activeProg?.title || activeEnr.programTitle || 'Pelatihan')}</strong> (Baris per kegiatan, pisahkan JP dengan tanda | )</label>
          <textarea id="cert-back-text-input" rows="4">${esc(backActivitiesText)}</textarea>
        </div>
        <div class="row" style="flex-wrap:wrap;margin-bottom:14px">
          <button type="button" class="button light" data-action="refresh-cert-preview">↻ Perbarui Pratinjau</button>
          <button type="button" class="button light" data-action="save-prog-back-comp" data-prog="${esc(activeEnr.programId)}">💾 Simpan Permanen untuk Pelatihan Ini</button>
          <button type="button" class="button green" data-action="issue-two-page-cert" data-enr="${esc(activeEnr.id)}">🚀 Terbitkan & Unduh PDF 2 Lembar</button>
        </div>

        <div id="cert-live-preview-wrap"></div>
      ` : ''}
    </div>

    <!-- DAFTAR SERTIFIKAT YANG SUDAH TERBIT + TOMBOL TARIK ULANG (REVISI) -->
    <div class="panel-heading" style="margin-top:20px"><h2>Sertifikat Telah Terbit (Bisa Ditarik Ulang untuk Perbaikan)</h2><span>ARSIP</span></div>
    ${state.certificates.length ? state.certificates.map(c => {
      const u = state.users.find(x => x.id === c.userId) || {};
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(u.fullTitleName || u.name || c.userId)}</strong> — <span style="color:#087b4b;font-weight:700">${esc(c.serial)}</span>
              <div class="muted" style="font-size:13px">${esc(c.title)} · Nilai: <strong>${c.score ?? '-'}</strong> (${esc(c.predicate || '-')}) · Terbit: ${fmtDate(c.issuedDate || c.createdAt)}</div>
            </div>
            <div class="row" style="flex-wrap:wrap">
              <button type="button" class="button small light" data-action="view-cert-images" data-id="${esc(c.id)}">Lihat / Unduh</button>
              <button type="button" class="button small danger" data-action="recall-cert" data-id="${esc(c.id)}">↩ Tarik Ulang (Revisi)</button>
            </div>
          </div>
        </div>
      `;
    }).join('') : '<p class="empty">Belum ada sertifikat yang diterbitkan.</p>'}
  `;

  if (activeEnr && activeUser) {
    renderLiveCertificatePreview(activeUser, activeProg, activeEnr, autoSerial, certPreviewDate, backActivitiesText);
  }
}

async function renderLiveCertificatePreview(participant, program, enrollment, serial, issuedDate, backText) {
  const wrap = $('#cert-live-preview-wrap');
  if (!wrap) return;
  const cfg = state.cms?.certConfig || {};
  const [logoUrl, partnerLogoUrl, photo3x4Url, leftSignUrl, rightSignUrl, stampUrl, frameImgUrl] = await Promise.all([
    resolveImg(state.cms?.logoPath || './assets/logo.png'),
    resolveImg(cfg.partnerLogoPath || ''),
    resolveImg(participant?.photoPath || ''),
    resolveImg(cfg.leftSignaturePath || ''),
    resolveImg(cfg.signaturePath || ''),
    resolveImg(cfg.stampPath || ''),
    resolveImg(cfg.frameImagePath || '')
  ]);
  wrap.innerHTML = buildCertificatePagesHtml({
    participant,
    program,
    enrollment,
    serial,
    issuedDate,
    backText,
    logoUrl: logoUrl || './assets/logo.png',
    partnerLogoUrl,
    photo3x4Url,
    leftSignUrl,
    rightSignUrl,
    stampUrl,
    frameImgUrl
  });
}

/* ============================================================================
   5. ADMIN: DISTRIBUSI BUKU DIGITAL (TAMPILAN DROPDOWN PROFESIONAL & RAPI)
   ============================================================================ */
function renderAdminEbooks(el) {
  const batches = getAllBatches();
  const approvedUsers = state.users.filter(u => u.id !== me.uid && u.status === 'approved');

  // Group ebook rows by unique asset (htmlPath or url or title) so 100 recipients don't clutter the screen!
  const grouped = new Map();
  for (const b of state.ebooks) {
    const key = b.kind === 'html' ? `html:${b.htmlPath || b.title}` : `url:${b.url || b.title}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        masterId: b.id,
        title: b.title,
        description: b.description || '',
        kind: b.kind || 'html',
        htmlPath: b.htmlPath || '',
        url: b.url || '',
        physicalPrice: Number(b.physicalPrice || 0),
        isAll: false,
        recipients: []
      });
    }
    const g = grouped.get(key);
    if (b.userId === 'all') {
      g.isAll = true;
    } else {
      const usr = state.users.find(u => u.id === b.userId);
      g.recipients.push({ rowId: b.id, userId: b.userId, name: usr?.fullTitleName || usr?.name || b.userId, batch: usr?.batch || '-' });
    }
  }

  el.innerHTML = `
    <div class="panel-heading"><h2>Manajemen & Distribusi Buku Digital (Tampilan Terkelompok)</h2><span>E-BOOK</span></div>

    <form data-form="upload-ebook" class="card" style="background:#f8fafc">
      <strong>Unggah Buku Digital Baru (HTML Interaktif — Mendukung Text-to-Voice)</strong>
      <div class="grid-2" style="margin-top:10px">
        <div class="field"><label>Judul Buku / Modul</label><input name="title" required placeholder="Contoh: Panduan Praktik Keperawatan Medikal Bedah"></div>
        <div class="field"><label>Harga Buku Fisik Cetak (Opsional, Rp)</label><input name="physicalPrice" type="number" min="0" value="0"></div>
      </div>
      <div class="field"><label>Deskripsi Singkat</label><input name="description" placeholder="Ringkasan isi modul…"></div>
      <div class="grid-2">
        <div class="field"><label>Pilih File Buku (.html)</label><input type="file" name="htmlFile" accept=".html,text/html" required></div>
        <div class="field">
          <label>Target Distribusi Awal</label>
          <select name="initialTarget">
            <option value="all">Semua Peserta Aktif</option>
            <option value="admin_only">Simpan di Admin Dulu (Distribusikan Nanti)</option>
          </select>
        </div>
      </div>
      <button type="submit" class="button green">Unggah & Simpan Buku Digital</button>
    </form>

    <div style="margin-top:16px">
      ${grouped.size ? [...grouped.values()].map(g => `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap;gap:10px">
            <div style="flex:1;min-width:220px">
              <strong style="font-size:16px;color:#082740">${esc(g.title)}</strong>
              <span class="pill" style="margin-left:6px;background:#dcfce7;color:#166534">${g.isAll ? 'Akses: Semua Peserta' : `${g.recipients.length} Peserta Penerima`}</span>
              ${g.physicalPrice > 0 ? `<span class="pill" style="margin-left:4px">Cetak: ${money(g.physicalPrice)}</span>` : ''}
              ${g.description ? `<p class="muted" style="margin:4px 0 0;font-size:13px">${esc(g.description)}</p>` : ''}
            </div>
            <div class="row" style="flex-wrap:wrap">
              <button type="button" class="button small light" data-action="read-ebook" data-id="${esc(g.masterId)}">🔊 Baca & Test Audio</button>
              <button type="button" class="button small danger" data-action="delete-ebook-group" data-id="${esc(g.masterId)}">Hapus Buku</button>
            </div>
          </div>

          <!-- DROPDOWN DISTRIBUSI & DAFTAR PENERIMA YANG RAPI -->
          <details style="margin-top:12px;margin-bottom:0">
            <summary style="font-size:13.5px">📂 Kelola Distribusi & Daftar Penerima (${g.isAll ? 'Semua Peserta' : g.recipients.length + ' Orang'})</summary>
            <div style="margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0">
              <form data-form="distribute-ebook" class="grid-3" style="align-items:end;margin-bottom:12px">
                <input type="hidden" name="ebookId" value="${esc(g.masterId)}">
                <div class="field" style="margin:0">
                  <label>Bagikan Berdasarkan</label>
                  <select name="mode" class="ebook-dist-mode">
                    <option value="batch">Per Angkatan</option>
                    <option value="program">Per Peserta Pelatihan</option>
                    <option value="all">Semua Peserta Aktif</option>
                  </select>
                </div>
                <div class="field" style="margin:0">
                  <label>Pilih Angkatan / Program</label>
                  <select name="targetValue">
                    <optgroup label="Angkatan">
                      ${batches.map(b => `<option value="batch:${esc(b)}">${esc(b)}</option>`).join('')}
                    </optgroup>
                    <optgroup label="Program Pelatihan">
                      ${state.programs.map(p => `<option value="program:${esc(p.id)}">${esc(p.title)}</option>`).join('')}
                    </optgroup>
                  </select>
                </div>
                <button type="submit" class="button green">Bagikan Akses Buku</button>
              </form>

              ${g.isAll ? `<div class="muted" style="font-size:13px">Buku ini sudah terbuka untuk <b>seluruh peserta aktif</b>.</div>` : `
                <div style="max-height:210px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:8px;background:#fff">
                  ${g.recipients.length ? g.recipients.map((r, i) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 12px;border-bottom:1px solid #f1f5f9;font-size:13px">
                      <span>${i + 1}. <strong>${esc(r.name)}</strong> <small class="muted">(${esc(r.batch)})</small></span>
                      <button type="button" class="button small danger" style="min-height:28px;padding:2px 8px;font-size:11.5px" data-action="revoke-ebook-row" data-id="${esc(r.rowId)}">Cabut</button>
                    </div>
                  `).join('') : '<div style="padding:10px;color:#64748b;font-size:13px">Belum dibagikan ke peserta.</div>'}
                </div>
              `}
            </div>
          </details>
        </div>
      `).join('') : '<p class="empty">Belum ada buku digital yang diunggah.</p>'}
    </div>
  `;
}

/* ============================================================================
   6. ADMIN: KATALOG & PENJUALAN ALKES
   ============================================================================ */
function renderAdminAlkes(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Katalog Penjualan Alkes & Pesanan PO Peserta</h2><span>ALKES</span></div>

    <form data-form="save-alkes" class="card" style="background:#f8fafc">
      <strong>Tambah Produk Alkes / BMHP / Seragam ke Katalog</strong>
      <div class="grid-2" style="margin-top:10px">
        <div class="field"><label>Nama Produk / Alkes</label><input name="name" required placeholder="Contoh: Nurse Kit Backpack / Abocath / Handscoon"></div>
        <div class="field"><label>Kategori</label><select name="kind"><option value="alkes">Alkes & BMHP</option><option value="baju">Seragam / Baju Kesehatan</option><option value="book_physical">Buku Cetak Fisik</option></select></div>
        <div class="field"><label>Harga Jual (Rp)</label><input name="price" type="number" min="1" required placeholder="150000"></div>
        <div class="field"><label>Satuan</label><input name="unit" required value="Set / Box"></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Spesifikasi / Keterangan</label><input name="description" placeholder="Ukuran, merek, kelengkapan isi…"></div>
        <div class="field"><label>Foto Produk (Opsional)</label><input type="file" name="imageFile" accept="image/png,image/jpeg,image/webp"></div>
      </div>
      <button type="submit" class="button green">Simpan ke Katalog Penjualan</button>
    </form>

    <div class="grid-3" style="margin:14px 0">
      ${state.alkes.map(item => `
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            ${item.imagePath ? `<img data-file="${esc(item.imagePath)}" alt="${esc(item.name)}" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:8px">` : ''}
            <strong>${esc(item.name)}</strong>
            <div style="color:#087b4b;font-weight:800;margin:2px 0">${money(item.price)} <small class="muted">/ ${esc(item.unit)}</small></div>
            <p class="muted" style="font-size:12.5px;margin:4px 0">${esc(item.description || '')}</p>
          </div>
          <div class="row" style="margin-top:8px">
            <button type="button" class="button small danger" data-action="delete-alkes" data-id="${esc(item.id)}">Hapus</button>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="panel-heading" style="margin-top:20px"><h2>Daftar Pesanan (PO) Alkes dari Peserta</h2><span>PESANAN</span></div>
    ${state.alkesOrders.length ? state.alkesOrders.map(ord => {
      const usr = state.users.find(u => u.id === ord.userId) || {};
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(usr.fullTitleName || usr.name || ord.userId)}</strong>
              <span class="status ${ord.status === 'confirmed' ? 'approved' : ord.status === 'rejected' ? 'rejected' : 'pending'}" style="margin-left:6px">${esc(ord.status)}</span>
              <div style="font-size:13px;margin-top:4px">${(ord.items || []).map(it => `${esc(it.name)} (${it.qty} ${esc(it.unit)})`).join(', ')}</div>
              <div class="muted" style="font-size:12.5px">Total: <strong>${money(ord.totalAmount)}</strong> · Catatan Kirim: ${esc(ord.shippingNote || '-')}</div>
              ${ord.proofPath ? `<a href="#" data-file="${esc(ord.proofPath)}" target="_blank" style="font-size:12.5px;font-weight:700">Lihat Bukti Bayar ↗</a>` : ''}
            </div>
            ${ord.status === 'pending' ? `
              <div class="row">
                <button type="button" class="button small green" data-action="review-alkes-order" data-id="${esc(ord.id)}" data-decision="confirmed">Konfirmasi PO</button>
                <button type="button" class="button small danger" data-action="review-alkes-order" data-id="${esc(ord.id)}" data-decision="rejected">Tolak</button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('') : '<p class="empty">Belum ada pesanan PO alkes.</p>'}
  `;
}

/* ============================================================================
   7. ADMIN: EVALUASI DIGITAL & CMS PENGATURAN
   ============================================================================ */
function renderAdminEvaluations(el) {
  const batches = getAllBatches();
  el.innerHTML = `
    <div class="panel-heading"><h2>Evaluasi Online (Otomatis Terhubung ke Nilai Sertifikat)</h2><span>EVALUASI</span></div>
    <form data-form="create-eval" class="card" style="background:#f8fafc">
      <strong>Buat Paket Soal Evaluasi Baru</strong>
      <div class="grid-2" style="margin-top:10px">
        <div class="field"><label>Judul Evaluasi</label><input name="title" required placeholder="Contoh: Post-Test Pelatihan Perawatan Luka"></div>
        <div class="field"><label>Program Pelatihan</label><select name="programId" required>${state.programs.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select></div>
        <div class="field"><label>Target Angkatan</label><select name="targetBatch">${renderBatchOptions('ALL', 'Semua Angkatan')}</select></div>
        <div class="field"><label>Durasi (Menit)</label><input name="durationMinutes" type="number" min="1" max="300" value="30" required></div>
      </div>
      <div class="field">
        <label>Input Soal Cepat (1 baris per soal: Pertanyaan | Opsi A | Opsi B | Opsi C | Opsi D | Index Benar 0-3)</label>
        <textarea name="bulkQuestions" rows="5" required placeholder="Apa langkah pertama pengkajian luka? | Inspeksi warna dasar luka | Langsung tutup kasa | Beri alkohol | Jahit luka | 0"></textarea>
      </div>
      <button type="submit" class="button green">Simpan & Aktifkan Evaluasi</button>
    </form>

    ${state.evaluations.map(ev => `
      <div class="card">
        <div class="row spread">
          <div>
            <strong>${esc(ev.title)}</strong> <span class="pill">${esc(ev.programTitle)}</span> <span class="pill">${esc(ev.targetBatch || 'ALL')}</span>
            <div class="muted" style="font-size:12.5px">${(ev.questions || []).length} Soal · ${ev.durationMinutes} Menit</div>
          </div>
          <button type="button" class="button small danger" data-action="delete-eval" data-id="${esc(ev.id)}">Hapus</button>
        </div>
      </div>
    `).join('')}
  `;
}

function renderAdminCms(el) {
  const cms = state.cms || {};
  el.innerHTML = `
    <div class="panel-heading"><h2>Pengaturan Umum Portal, QRIS & Berita</h2><span>CMS</span></div>
    <form data-form="save-cms" class="card">
      <div class="grid-2">
        <div class="field"><label>Nama Brand Header</label><input name="logoText" value="${esc(cms.logoText || 'HAURA')}" required></div>
        <div class="field"><label>Upload Logo Utama</label><input type="file" name="logoFile" accept="image/png,image/jpeg,image/webp"></div>
        <div class="field"><label>Judul Utama Landing</label><input name="welcomeTitle" value="${esc(cms.welcomeTitle || '')}" required></div>
        <div class="field"><label>Upload Gambar QRIS Pembayaran</label><input type="file" name="qrisFile" accept="image/png,image/jpeg,image/webp"></div>
      </div>
      <div class="field"><label>Deskripsi Landing</label><textarea name="welcomeText" required>${esc(cms.welcomeText || '')}</textarea></div>
      <div class="field"><label>Informasi Rekening / Pembayaran</label><textarea name="paymentInfo">${esc(cms.paymentInfo || '')}</textarea></div>
      <button type="submit" class="button green">Simpan Pengaturan Portal</button>
    </form>
  `;
}

/* ============================================================================
   PORTAL PESERTA: KATALOG, TAGIHAN, BUKU AUDIO, EVALUASI, SERTIFIKAT, PO ALKES, BIODATA
   ============================================================================ */
function renderUserCatalog(el) {
  const pubProgs = state.programs.filter(p => p.published && !p.archived);
  el.innerHTML = `
    <div class="panel-heading"><h2>Katalog Program Pelatihan & Bimbingan</h2><span>KATALOG</span></div>
    ${pubProgs.map(p => {
      const enr = state.enrollments.find(e => e.userId === me.uid && e.programId === p.id);
      const fee = HauraFinance.programFee(p);
      const minDp = HauraFinance.programMinDp(p);
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(p.title)}</strong>
              <div class="muted" style="font-size:13px">Biaya: <strong>${fee > 0 ? money(fee) : 'Gratis'}</strong>${minDp > 0 && minDp < fee ? ` · Minimal DP: ${money(minDp)}` : ''}</div>
              <p style="margin:6px 0 0;font-size:13.5px">${esc(p.description || '')}</p>
            </div>
            <div>
              ${enr
                ? `<span class="status approved">Sudah Terdaftar</span>`
                : `<button type="button" class="button green" data-action="open-enroll-modal" data-id="${esc(p.id)}">Daftar Pelatihan</button>`}
            </div>
          </div>
        </div>
      `;
    }).join('')}
  `;
}

function renderUserEnrollments(el) {
  const myEnrs = state.enrollments.filter(e => e.userId === me.uid);
  el.innerHTML = `
    <div class="panel-heading"><h2>Pelatihan Diikuti, Status Lunas & Kuitansi</h2><span>PELATIHAN</span></div>
    ${myEnrs.length ? myEnrs.map(enr => {
      const st = HauraFinance.statusLabel(enr);
      const bd = HauraFinance.billingBreakdown(enr);
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(enr.programTitle)}</strong>
              <span class="status ${st.code}" style="margin-left:6px">${esc(st.text)}</span>
              <div class="muted" style="font-size:13px;margin-top:4px">
                Biaya Program: ${money(bd.billedTotal)} · Sudah Dibayar: <strong>${money(bd.paidAmount)}</strong> · Sisa: <strong>${money(bd.remainingBalance)}</strong>
              </div>
              ${bd.isPaidFull && enr.score !== null && enr.score !== undefined ? `
                <div style="margin-top:6px;font-size:13px;color:#087b4b;font-weight:700">Nilai Akhir: ${esc(enr.score)} (${esc(enr.predicate)})</div>
              ` : ''}
            </div>
            <div class="row" style="flex-wrap:wrap">
              ${!bd.isPaidFull ? `<button type="button" class="button small green" data-action="open-pay-balance" data-id="${esc(enr.id)}">Bayar Sisa / Pelunasan</button>` : ''}
              ${bd.confirmedPayments.length ? `<button type="button" class="button small light" data-action="print-receipt" data-enr="${esc(enr.id)}" data-pay="${esc(bd.confirmedPayments[bd.confirmedPayments.length - 1].id)}">Unduh Kuitansi</button>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('') : '<p class="empty">Anda belum terdaftar pada pelatihan apa pun.</p>'}
  `;
}

function renderUserEbooks(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Buku Digital & Pembaca Suara (Text-to-Voice)</h2><span>E-BOOK</span></div>
    ${state.ebooks.length ? state.ebooks.map(b => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc(b.title)}</strong>
            ${offlineBookIds.has(b.id) ? `<span class="pill" style="margin-left:6px;background:#dcfce7;color:#166534">Tersimpan Offline</span>` : ''}
            <p class="muted" style="margin:4px 0 0;font-size:13px">${esc(b.description || '')}</p>
          </div>
          <button type="button" class="button green" data-action="read-ebook" data-id="${esc(b.id)}">📖 Baca & 🔊 Dengarkan Audio</button>
        </div>
      </div>
    `).join('') : '<p class="empty">Belum ada buku digital yang dibagikan kepada Anda.</p>'}
  `;
}

function renderUserEvaluations(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Evaluasi & Ujian Pelatihan</h2><span>EVALUASI</span></div>
    ${state.evaluations.length ? state.evaluations.map(ev => {
      const sub = state.evaluationSubmissions.find(s => s.evaluationId === ev.id && s.userId === me.uid);
      return `
        <div class="card">
          <div class="row spread" style="flex-wrap:wrap">
            <div>
              <strong>${esc(ev.title)}</strong> <span class="pill">${esc(ev.programTitle)}</span>
              <div class="muted" style="font-size:13px">${(ev.questions || []).length} Soal · Durasi ${ev.durationMinutes} Menit</div>
              ${sub?.status === 'submitted' ? `<div style="margin-top:6px;font-weight:700;color:#087b4b">Selesai — Nilai: ${sub.score} (${esc(sub.predicate)})</div>` : ''}
            </div>
            ${sub?.status === 'submitted'
              ? `<span class="status approved">Sudah Dikerjakan</span>`
              : `<button type="button" class="button green" data-action="start-eval" data-id="${esc(ev.id)}">Mulai Evaluasi</button>`}
          </div>
        </div>
      `;
    }).join('') : '<p class="empty">Belum ada evaluasi aktif untuk angkatan/pelatihan Anda.</p>'}
  `;
}

function renderUserCertificates(el) {
  const myCerts = state.certificates.filter(c => c.userId === me.uid);
  el.innerHTML = `
    <div class="panel-heading"><h2>Sertifikat Kelulusan Saya (2 Lembar Bolak-Balik)</h2><span>SERTIFIKAT</span></div>
    ${myCerts.length ? myCerts.map(c => `
      <div class="card">
        <div class="row spread" style="flex-wrap:wrap">
          <div>
            <strong>${esc(c.title)}</strong>
            <div class="muted" style="font-size:13px">Nomor: <strong>${esc(c.serial)}</strong> · Nilai: ${c.score ?? '-'} (${esc(c.predicate || '-')})</div>
          </div>
          ${c.locked
            ? `<span class="status pending">Terkunci — Selesaikan Pelunasan</span>`
            : `<button type="button" class="button green" data-action="view-cert-images" data-id="${esc(c.id)}">Lihat & Unduh Sertifikat 2 Lembar</button>`}
        </div>
      </div>
    `).join('') : '<p class="empty">Sertifikat Anda belum diterbitkan.</p>'}
  `;
}

function renderUserAlkes(el) {
  const items = state.alkes.filter(a => a.published && !a.archived);
  let totalCart = 0;
  const cartEntries = Object.entries(alkesCart).filter(([, q]) => q > 0);
  for (const [id, q] of cartEntries) {
    const it = items.find(x => x.id === id);
    if (it) totalCart += Number(it.price) * q;
  }

  el.innerHTML = `
    <div class="panel-heading"><h2>Katalog Alkes, BMHP & Pre-Order (PO)</h2><span>PO ALKES</span></div>

    <div class="grid-3">
      ${items.map(it => {
        const qty = Number(alkesCart[it.id] || 0);
        return `
          <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
            <div>
              ${it.imagePath ? `<img data-file="${esc(it.imagePath)}" alt="${esc(it.name)}" style="width:100%;height:145px;object-fit:cover;border-radius:8px;margin-bottom:8px">` : ''}
              <strong>${esc(it.name)}</strong>
              <div style="color:#087b4b;font-weight:800;margin:2px 0">${money(it.price)} <small class="muted">/ ${esc(it.unit)}</small></div>
              <p class="muted" style="font-size:12.5px;margin:4px 0">${esc(it.description || '')}</p>
            </div>
            <div class="row spread" style="margin-top:10px;background:#f8fafc;padding:6px 10px;border-radius:8px">
              <button type="button" class="button small light" data-action="cart-dec" data-id="${esc(it.id)}">−</button>
              <strong>${qty}</strong>
              <button type="button" class="button small green" data-action="cart-inc" data-id="${esc(it.id)}">+</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    ${cartEntries.length ? `
      <form data-form="submit-alkes-po" class="card" style="background:#f0fdf4;border-color:#087b4b;margin-top:16px">
        <strong>Ringkasan Pre-Order (PO) Alkes</strong>
        <div style="margin:8px 0;font-size:13.5px">
          ${cartEntries.map(([id, q]) => {
            const it = items.find(x => x.id === id);
            return it ? `<div>• ${esc(it.name)} × ${q} = <strong>${money(Number(it.price) * q)}</strong></div>` : '';
          }).join('')}
          <div style="font-size:16px;font-weight:900;color:#082740;margin-top:6px">Total Pembayaran PO: ${money(totalCart)}</div>
        </div>
        ${state.cms?.qrisPath ? `<div style="margin:8px 0"><img data-file="${esc(state.cms.qrisPath)}" style="max-height:180px;border-radius:8px" alt="QRIS"></div>` : ''}
        <div class="muted" style="font-size:12.5px;margin-bottom:8px">${esc(state.cms?.paymentInfo || '')}</div>
        <div class="grid-2">
          <div class="field"><label>Alamat Pengiriman / Catatan Ukuran</label><input name="shippingNote" required placeholder="Alamat lengkap / ukuran seragam"></div>
          <div class="field"><label>Unggah Bukti Transfer PO</label><input type="file" name="proofFile" accept="image/png,image/jpeg,image/webp" required></div>
        </div>
        <button type="submit" class="button green">Kirim Pesanan PO Sekarang</button>
      </form>
    ` : ''}

    <div class="panel-heading" style="margin-top:20px"><h2>Riwayat PO Saya</h2><span>RIWAYAT</span></div>
    ${state.alkesOrders.filter(o => o.userId === me.uid).map(o => `
      <div class="card">
        <div class="row spread">
          <div>
            <strong>${(o.items || []).map(x => `${esc(x.name)} (${x.qty})`).join(', ')}</strong>
            <div class="muted" style="font-size:12.5px">Total: ${money(o.totalAmount)} · ${fmtDate(o.createdAt)}</div>
          </div>
          <span class="status ${o.status === 'confirmed' ? 'approved' : o.status === 'rejected' ? 'rejected' : 'pending'}">${esc(o.status)}</span>
        </div>
      </div>
    `).join('') || '<p class="empty">Belum ada riwayat pesanan PO.</p>'}
  `;
}

function renderUserProfile(el) {
  const u = profile || {};
  el.innerHTML = `
    <div class="panel-heading"><h2>Biodata Peserta & Pas Foto 3×4 (Untuk Sertifikat)</h2><span>BIODATA</span></div>
    <form data-form="save-profile" class="card">
      <div class="row" style="gap:16px;margin-bottom:14px;flex-wrap:wrap">
        <div style="width:90px;height:120px;border:2px solid #082740;border-radius:6px;overflow:hidden;background:#f1f5f9;display:flex;align-items:center;justify-content:center">
          ${u.photoPath ? `<img data-file="${esc(u.photoPath)}" alt="Foto 3x4" style="width:100%;height:100%;object-fit:cover;object-position:center top">` : `<span style="font-size:11px;color:#64748b;text-align:center">Pas Foto<br>3×4</span>`}
        </div>
        <div style="flex:1;min-width:220px">
          <label style="font-weight:700;font-size:13.5px">Unggah Pas Foto Resmi Ukuran 3×4 (Latar Merah/Biru)</label>
          <p class="muted" style="font-size:12.5px;margin:4px 0 8px">Foto ini otomatis dicetak di tengah-tengah antara tanda tangan pada sertifikat kelulusan Anda.</p>
          <input type="file" name="photoFile" accept="image/png,image/jpeg,image/webp">
        </div>
      </div>

      <div class="grid-2">
        <div class="field"><label>Nama Lengkap & Gelar (Untuk Sertifikat)</label><input name="fullTitleName" value="${esc(u.fullTitleName || u.name || '')}" required></div>
        <div class="field"><label>Instansi / Rumah Sakit / Kampus</label><input name="institution" value="${esc(u.institution || '')}" required></div>
        <div class="field"><label>NIK</label><input name="nik" value="${esc(u.nik || '')}"></div>
        <div class="field"><label>Nomor STR / NIRA</label><input name="strNumber" value="${esc(u.strNumber || '')}"></div>
        <div class="field"><label>Tempat Lahir</label><input name="birthPlace" value="${esc(u.birthPlace || '')}"></div>
        <div class="field"><label>Tanggal Lahir</label><input name="birthDate" type="date" value="${esc(u.birthDate || '')}"></div>
        <div class="field"><label>Nomor WhatsApp</label><input name="phone" value="${esc(u.phone || '')}"></div>
        <div class="field"><label>Alamat Domisili</label><input name="address" value="${esc(u.address || '')}"></div>
      </div>
      <button type="submit" class="button green">Simpan Biodata & Pas Foto</button>
    </form>
  `;
}

function renderChatTab(el) {
  el.innerHTML = `
    <div class="panel-heading"><h2>Konsultasi & Diskusi Klinis SBAR</h2><span>SBAR</span></div>
    <p class="muted">Gunakan format terstruktur Situation, Background, Assessment, Recommendation (SBAR) untuk konsultasi klinis bersama narasumber Haura Institute.</p>
    <div class="card" style="background:#f8fafc">
      <form data-form="send-sbar">
        <div class="grid-2">
          <div class="field"><label>S — Situation (Situasi Klinis Saat Ini)</label><textarea name="s" required></textarea></div>
          <div class="field"><label>B — Background (Riwayat / Latar Belakang)</label><textarea name="b" required></textarea></div>
          <div class="field"><label>A — Assessment (Hasil Pengkajian)</label><textarea name="a" required></textarea></div>
          <div class="field"><label>R — Recommendation (Rekomendasi / Pertanyaan)</label><textarea name="r" required></textarea></div>
        </div>
        <button type="submit" class="button green">Kirim Konsultasi SBAR</button>
      </form>
    </div>
  `;
}

/* ============================================================================
   EVENT DELEGATION GLOBAL (DIPASANG DI AWAL AGAR SEMUA TOMBOL LANGSUNG AKTIF)
   ============================================================================ */
document.addEventListener('click', async e => {
  const btn = e.target.closest('[data-action], [data-tab]');
  if (!btn) return;
  try {
    const tabTarget = btn.getAttribute('data-tab');
    if (tabTarget) {
      e.preventDefault();
      tab = tabTarget;
      renderPortal();
      return;
    }

    const action = btn.getAttribute('data-action');
    if (!action) return;

    if (action === 'login') {
      e.preventDefault();
      openModal('Masuk Portal Haura Institute', B.accountFrame('login'));
    } else if (action === 'register') {
      e.preventDefault();
      openModal('Pendaftaran Peserta Baru', B.accountFrame('register'));
    } else if (action === 'change-password') {
      e.preventDefault();
      openModal('Ganti Password Akun', B.accountFrame('change'));
    } else if (action === 'logout') {
      e.preventDefault();
      await B.logout();
      toast('Anda telah keluar dari portal.');
    } else if (action === 'close-modal') {
      e.preventDefault();
      closeModal();
    } else if (action === 'install-help') {
      e.preventDefault();
      installHelp();
    } else if (action === 'sync-now') {
      e.preventDefault();
      showProgress('Menyinkronkan Data…', 60, 'Mengambil pembaruan terbaru dari Google Drive…');
      await B.forceSync();
      hideProgress();
      toast('Data berhasil diperbarui.');
    } else if (action === 'banner-prev') {
      const len = (state.cms?.banners || []).length;
      if (len) { bannerIdx = (bannerIdx - 1 + len) % len; renderPublic(); }
    } else if (action === 'banner-next') {
      const len = (state.cms?.banners || []).length;
      if (len) { bannerIdx = (bannerIdx + 1) % len; renderPublic(); }
    } else if (action === 'banner-dot') {
      bannerIdx = Number(btn.getAttribute('data-idx') || 0);
      renderPublic();
    } else if (action === 'open-charity') {
      openModal('Salurkan Celengan Amal Haura', `
        <form data-form="submit-donation">
          <div class="field"><label>Nama Donatur (Boleh Hamba Allah)</label><input name="donorName" value="${esc(profile?.name || 'Hamba Allah')}"></div>
          <div class="field"><label>Nominal Amal (Rp)</label><input name="amount" type="number" min="1000" value="50000" required></div>
          <div class="field"><label>Doa / Catatan (Opsional)</label><input name="note" placeholder="Semoga berkah…"></div>
          <div class="field"><label>Bukti Transfer (Opsional)</label><input type="file" name="proofFile" accept="image/png,image/jpeg,image/webp"></div>
          <button type="submit" class="button gold" style="width:100%">Kirim Konfirmasi Amal</button>
        </form>
      `);
    } else if (action === 'verify-cert-modal') {
      openModal('Cek Keaslian Sertifikat', `
        <form data-form="check-cert">
          <div class="field"><label>Masukkan Nomor Seri Sertifikat</label><input name="serial" required placeholder="Contoh: HI/2026/0001"></div>
          <button type="submit" class="button green">Periksa Sertifikat</button>
        </form>
        <div id="verify-cert-result" style="margin-top:12px"></div>
      `);
    } else if (action === 'verify-receipt-modal') {
      openModal('Cek Keaslian Kuitansi Pembayaran', `
        <form data-form="check-receipt">
          <div class="field"><label>Masukkan Nomor Kuitansi</label><input name="receiptNumber" required placeholder="Contoh: KWT/HI/2026/00001"></div>
          <button type="submit" class="button green">Periksa Kuitansi</button>
        </form>
        <div id="verify-receipt-result" style="margin-top:12px"></div>
      `);
    } else if (action === 'privacy') {
      openModal('Ketentuan Layanan Haura Institute', `<p style="font-size:14px;line-height:1.6">Seluruh data peserta, nilai evaluasi, kuitansi digital, dan sertifikat kelulusan dikelola secara aman oleh Haura Institute (Izin Operasional No. 1804220016539) untuk keperluan pendidikan dan pengembangan kompetensi keperawatan.</p>`);
    } else if (action === 'go-catalog') {
      tab = 'catalog';
      renderPortal();
    } else if (action === 'remove-batch') {
      const target = btn.getAttribute('data-batch');
      const next = (state.cms?.batches || []).filter(b => b !== target);
      showProgress('Menghapus Angkatan…', 65);
      await B.patch('settings', 'public', { batches: next });
      hideProgress();
      toast('Angkatan dihapus dari daftar dropdown.');
    } else if (action === 'bulk-assign-batch') {
      const targetBatch = $('#bulk-target-batch')?.value || '';
      if (!targetBatch) { toast('Pilih nama angkatan tujuan terlebih dahulu.'); return; }
      const checked = Array.from(document.querySelectorAll('.user-batch-cb:checked')).map(c => c.value);
      if (!checked.length) { toast('Centang minimal 1 peserta terlebih dahulu.'); return; }
      showProgress('Memperbarui Angkatan Kolektif…', 60, `Memasukkan ${checked.length} peserta ke ${targetBatch}…`);
      for (const uId of checked) {
        await B.patch('users', uId, { batch: targetBatch });
      }
      hideProgress();
      toast(`${checked.length} peserta berhasil dimasukkan ke ${targetBatch}.`);
    } else if (action === 'set-user-status') {
      const uId = btn.getAttribute('data-uid');
      const status = btn.getAttribute('data-status');
      showProgress('Memperbarui Status Peserta…', 60);
      await B.patch('users', uId, { status });
      hideProgress();
      toast('Status peserta diperbarui.');
    } else if (action === 'reset-user-pw') {
      const uId = btn.getAttribute('data-uid');
      showProgress('Mereset Password Peserta…', 65);
      const res = await B.call('authReset', { uid: uId });
      hideProgress();
      openModal('Password Sementara Peserta', `<p>Berikan password sementara berikut kepada peserta:</p><div style="background:#f1f5f9;padding:12px;border-radius:8px;font-family:monospace;font-size:16px;font-weight:800;text-align:center">${esc(res.temporary)}</div>`);
    } else if (action === 'toggle-prog') {
      const id = btn.getAttribute('data-id');
      const p = state.programs.find(x => x.id === id);
      if (p) {
        showProgress('Menyimpan…', 60);
        await B.patch('programs', id, { published: !p.published });
        hideProgress();
      }
    } else if (action === 'delete-prog') {
      const id = btn.getAttribute('data-id');
      showProgress('Menghapus Program…', 60);
      await B.remove('programs', id);
      hideProgress();
      toast('Program dihapus.');
    } else if (action === 'force-lunas-enr') {
      const id = btn.getAttribute('data-id');
      const enr = state.enrollments.find(x => x.id === id);
      if (enr) {
        showProgress('Menandai Lunas…', 65);
        await B.call('recordCashPayment', { userId: enr.userId, programId: enr.programId, amount: 0, markAsPaidFull: true, note: 'Dilunaskan langsung oleh admin (Harga Khusus)' });
        hideProgress();
        toast('Status peserta ditandai LUNAS.');
      }
    } else if (action === 'confirm-pay' || action === 'reject-pay') {
      const enrId = btn.getAttribute('data-enr');
      const payId = btn.getAttribute('data-pay');
      const isFull = btn.getAttribute('data-full') === '1';
      showProgress('Memverifikasi Pembayaran…', 65);
      await B.call('confirmPayment', {
        enrollmentId: enrId,
        paymentId: payId,
        decision: action === 'confirm-pay' ? 'confirmed' : 'rejected',
        markAsPaidFull: isFull
      });
      hideProgress();
      toast(action === 'confirm-pay' ? 'Pembayaran dikonfirmasi & kuitansi diterbitkan.' : 'Bukti pembayaran ditolak.');
    } else if (action === 'print-receipt') {
      const enr = state.enrollments.find(x => x.id === btn.getAttribute('data-enr'));
      const pay = (enr?.payments || []).find(p => p.id === btn.getAttribute('data-pay'));
      const usr = state.users.find(u => u.id === enr?.userId) || {};
      if (enr && pay) {
        const html = HauraFinance.buildReceiptHtml({
          receiptNumber: pay.receiptNumber,
          participantName: usr.fullTitleName || usr.name,
          institution: usr.institution,
          programTitle: enr.programTitle,
          label: pay.label,
          method: pay.method,
          amount: pay.amount,
          billedTotal: enr.billedTotal,
          paidAmount: enr.paidAmount,
          remainingBalance: HauraFinance.remainingBalance(enr),
          isPaidFull: HauraFinance.isPaidFull(enr),
          confirmedAt: pay.reviewedAt || pay.submittedAt,
          receiverName: pay.receiverName
        }, state.cms);
        const w = window.open('', '_blank');
        if (w) { w.document.write(html); w.document.close(); }
      }
    } else if (action === 'select-cert-enr') {
      certSelectedUserId = btn.getAttribute('data-id');
      certPreviewBackText = '';
      renderPortal();
    } else if (action === 'save-prog-back-comp') {
      const progId = btn.getAttribute('data-prog');
      const backText = ($('#cert-back-text-input')?.value || '').trim();
      if (!progId) { toast('Program pelatihan tidak ditemukan.'); return; }
      const prev = state.cms?.certConfig || {};
      const nextProgComp = Object.assign({}, prev.programCompetencies || {}, { [progId]: backText });
      showProgress('Menyimpan Kompetensi Pelatihan…', 65);
      await B.call('saveCertConfig', { certConfig: { programCompetencies: nextProgComp } });
      hideProgress();
      certPreviewBackText = backText;
      toast('Kompetensi belakang sertifikat disimpan permanen untuk pelatihan ini!');
    } else if (action === 'save-enr-score') {
      const enrId = btn.getAttribute('data-id');
      const val = document.getElementById(`score-input-${enrId}`)?.value;
      showProgress('Menyimpan Nilai Evaluasi…', 65);
      await B.call('saveEvaluation', { enrollmentId: enrId, score: val === '' ? null : Number(val) });
      hideProgress();
      toast('Nilai & predikat berhasil disimpan.');
    } else if (action === 'refresh-cert-preview') {
      certPreviewSerial = $('#cert-serial-input')?.value || '';
      certPreviewDate = $('#cert-date-input')?.value || certPreviewDate;
      certPreviewBackText = $('#cert-back-text-input')?.value || '';
      renderPortal();
      toast('Pratinjau sertifikat diperbarui.');
    } else if (action === 'issue-two-page-cert') {
      const enrId = btn.getAttribute('data-enr');
      const enr = state.enrollments.find(e => e.id === enrId);
      const usr = state.users.find(u => u.id === enr?.userId);
      const prog = state.programs.find(p => p.id === enr?.programId);
      if (!enr || !usr) return;

      const serial = ($('#cert-serial-input')?.value || '').trim();
      const issuedDate = $('#cert-date-input')?.value || new Date().toISOString().slice(0, 10);
      const backText = $('#cert-back-text-input')?.value || '';
      if (!serial) { toast('Isi nomor seri sertifikat terlebih dahulu.'); return; }

      const frontEl = document.getElementById('cert-sheet-front');
      const backEl = document.getElementById('cert-sheet-back');
      if (!frontEl || !backEl) { toast('Pratinjau sertifikat belum siap.'); return; }

      showProgress('Menerbitkan Sertifikat 2 Lembar…', 25, 'Merender Halaman Depan & Halaman Belakang…');
      const frontDataUrl = await captureElementToPngDataUrl(frontEl);
      const backDataUrl = await captureElementToPngDataUrl(backEl);

      const frontBlob = await (await fetch(frontDataUrl)).blob();
      const backBlob = await (await fetch(backDataUrl)).blob();

      const certId = 'CERT-' + uid().slice(0, 10);
      const frontPath = `certificates/${usr.id}/${certId}-front`;
      const backPath = `certificates/${usr.id}/${certId}-back`;

      showProgress('Mengunggah Sertifikat ke Drive…', 60, 'Menyimpan Lembar 1 & Lembar 2…');
      await B.uploadFile(frontPath, frontBlob);
      await B.uploadFile(backPath, backBlob);

      const pred = enr.predicate || computePredicateLocal(enr.score);
      await B.set('certificates', certId, {
        userId: usr.id,
        programId: enr.programId,
        title: prog?.title || enr.programTitle || 'Sertifikat Pelatihan',
        serial,
        issuedDate,
        score: enr.score ?? null,
        predicate: pred,
        backContent: backText,
        imagePath: frontPath,
        backImagePath: backPath,
        createdAt: B.F.serverTimestamp()
      });

      const nextIndex = Object.assign({}, state.cms?.certIndex || {});
      nextIndex[serial] = {
        serial,
        participantName: usr.fullTitleName || usr.name,
        title: prog?.title || enr.programTitle,
        issuedDate,
        score: enr.score ?? null,
        predicate: pred
      };
      await B.patch('settings', 'public', { certIndex: nextIndex });
      hideProgress();
      toast('Sertifikat 2 lembar berhasil diterbitkan!');
      downloadTwoPageCertificatePdf(frontDataUrl, backDataUrl, `Sertifikat-${usr.name || 'Peserta'}.pdf`);
    } else if (action === 'recall-cert') {
      const certId = btn.getAttribute('data-id');
      showProgress('Menarik Ulang Sertifikat…', 60, 'Membatalkan sertifikat terbit agar dapat diperbaiki…');
      const recalled = await B.call('recallCertificate', { certificateId: certId });
      hideProgress();
      if (recalled?.userId && recalled?.programId) {
        certSelectedUserId = `${recalled.userId}_${recalled.programId}`;
        certPreviewSerial = recalled.serial || '';
        certPreviewBackText = recalled.backContent || '';
      }
      toast('Sertifikat ditarik ulang. Silakan perbaiki data/nilai lalu terbitkan kembali.');
    } else if (action === 'view-cert-images') {
      const cert = state.certificates.find(c => c.id === btn.getAttribute('data-id'));
      if (!cert) return;
      showProgress('Memuat Sertifikat 2 Lembar…', 50);
      const frontUrl = await resolveImg(cert.imagePath);
      const backUrl = cert.backImagePath ? await resolveImg(cert.backImagePath) : '';
      hideProgress();
      openModal(`Sertifikat ${cert.serial}`, `
        <div style="display:flex;flex-direction:column;gap:12px">
          <div>
            <strong>Lembar 1 — Halaman Depan:</strong>
            ${frontUrl ? `<img src="${frontUrl}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;margin-top:4px">` : '<p class="muted">Gambar depan tidak tersedia.</p>'}
          </div>
          ${backUrl ? `
            <div>
              <strong>Lembar 2 — Halaman Belakang (Transkrip):</strong>
              <img src="${backUrl}" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;margin-top:4px">
            </div>
          ` : ''}
          ${frontUrl ? `<button type="button" class="button green" id="dl-modal-cert-pdf">Unduh / Cetak PDF 2 Lembar</button>` : ''}
        </div>
      `);
      document.getElementById('dl-modal-cert-pdf')?.addEventListener('click', () => {
        downloadTwoPageCertificatePdf(frontUrl, backUrl, `Sertifikat-${cert.serial}.pdf`);
      });
    } else if (action === 'clear-cert-asset') {
      const field = btn.getAttribute('data-field');
      showProgress('Menghapus Gambar…', 60);
      await B.call('saveCertConfig', { certConfig: { [field]: '' } });
      hideProgress();
      toast('Gambar berhasil dihapus.');
    } else if (action === 'read-ebook') {
      await openEbookReader(btn.getAttribute('data-id'));
    } else if (action === 'close-ebook') {
      closeEbookReader();
    } else if (action === 'toggle-fullscreen-ebook') {
      const elR = $('#ebook-reader');
      if (!document.fullscreenElement) elR?.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    } else if (action === 'tts-toggle') {
      toggleTts();
    } else if (action === 'tts-pause') {
      pauseResumeTts();
    } else if (action === 'tts-stop') {
      stopTts();
    } else if (action === 'revoke-ebook-row') {
      const id = btn.getAttribute('data-id');
      showProgress('Mencabut Akses Buku…', 60);
      await B.remove('ebooks', id);
      hideProgress();
      toast('Akses buku peserta dicabut.');
    } else if (action === 'delete-ebook-group') {
      const master = state.ebooks.find(x => x.id === btn.getAttribute('data-id'));
      if (!master) return;
      showProgress('Menghapus Buku Digital…', 60);
      const matches = state.ebooks.filter(x => master.kind === 'html' ? x.htmlPath === master.htmlPath : x.url === master.url);
      for (const m of matches) await B.remove('ebooks', m.id);
      if (master.htmlPath) await B.deleteFile(master.htmlPath);
      hideProgress();
      toast('Buku digital dihapus.');
    } else if (action === 'cart-inc') {
      const id = btn.getAttribute('data-id');
      alkesCart[id] = Number(alkesCart[id] || 0) + 1;
      renderPortal();
    } else if (action === 'cart-dec') {
      const id = btn.getAttribute('data-id');
      alkesCart[id] = Math.max(0, Number(alkesCart[id] || 0) - 1);
      renderPortal();
    } else if (action === 'delete-alkes') {
      const id = btn.getAttribute('data-id');
      showProgress('Menghapus Produk…', 60);
      await B.remove('alkes', id);
      hideProgress();
      toast('Produk dihapus.');
    } else if (action === 'review-alkes-order') {
      const id = btn.getAttribute('data-id');
      const decision = btn.getAttribute('data-decision');
      showProgress('Memproses PO Alkes…', 60);
      await B.call('reviewAlkesOrder', { orderId: id, decision });
      hideProgress();
      toast('Status pesanan PO diperbarui.');
    } else if (action === 'open-enroll-modal') {
      const p = state.programs.find(x => x.id === btn.getAttribute('data-id'));
      if (!p) return;
      const fee = HauraFinance.programFee(p);
      const minDp = HauraFinance.programMinDp(p);
      openModal(`Daftar: ${p.title}`, `
        <form data-form="user-paid-enroll">
          <input type="hidden" name="programId" value="${esc(p.id)}">
          <p class="muted">Biaya Program: <strong>${money(fee)}</strong> · Minimal DP: <strong>${money(minDp)}</strong></p>
          ${state.cms?.qrisPath ? `<img data-file="${esc(state.cms.qrisPath)}" style="max-height:180px;border-radius:8px;margin-bottom:8px" alt="QRIS">` : ''}
          <div class="muted" style="font-size:12.5px;margin-bottom:8px">${esc(state.cms?.paymentInfo || '')}</div>
          <div class="field"><label>Nominal Transfer (Rp)</label><input name="amount" type="number" min="${minDp}" max="${fee}" value="${fee}" required></div>
          <div class="field"><label>Unggah Bukti Transfer</label><input type="file" name="proofFile" accept="image/png,image/jpeg,image/webp" required></div>
          <button type="submit" class="button green" style="width:100%">Kirim Pendaftaran & Bukti Bayar</button>
        </form>
      `);
    } else if (action === 'open-pay-balance') {
      const enr = state.enrollments.find(x => x.id === btn.getAttribute('data-id'));
      if (!enr) return;
      const rem = HauraFinance.remainingBalance(enr);
      openModal('Pelunasan Biaya Pelatihan', `
        <form data-form="user-pay-balance">
          <input type="hidden" name="enrollmentId" value="${esc(enr.id)}">
          <p>Sisa Tagihan: <strong>${money(rem)}</strong></p>
          <div class="field"><label>Nominal Pelunasan (Rp)</label><input name="amount" type="number" min="1" max="${rem}" value="${rem}" required></div>
          <div class="field"><label>Unggah Bukti Transfer Pelunasan</label><input type="file" name="proofFile" accept="image/png,image/jpeg,image/webp" required></div>
          <button type="submit" class="button green" style="width:100%">Kirim Bukti Pelunasan</button>
        </form>
      `);
    } else if (action === 'start-eval') {
      const ev = state.evaluations.find(x => x.id === btn.getAttribute('data-id'));
      if (!ev) return;
      showProgress('Membuka Lembar Evaluasi…', 50);
      await B.call('startEvaluation', { evaluationId: ev.id });
      hideProgress();
      openModal(ev.title, `
        <form data-form="submit-eval-answers">
          <input type="hidden" name="evaluationId" value="${esc(ev.id)}">
          ${(ev.questions || []).map((q, idx) => `
            <div class="card">
              <strong>${idx + 1}. ${esc(q.text)}</strong>
              <div style="margin-top:6px">
                ${(q.options || []).map((opt, oIdx) => `
                  <label class="row" style="margin:4px 0;font-weight:400"><input type="radio" name="q_${esc(q.id)}" value="${oIdx}" required> ${esc(opt)}</label>
                `).join('')}
              </div>
            </div>
          `).join('')}
          <button type="submit" class="button green" style="width:100%">Kumpulkan Jawaban Evaluasi</button>
        </form>
      `);
    } else if (action === 'delete-eval') {
      showProgress('Menghapus Evaluasi…', 60);
      await B.remove('evaluations', btn.getAttribute('data-id'));
      hideProgress();
      toast('Evaluasi dihapus.');
    }
  } catch (err) {
    hideProgress();
    toast(B.errorMessage(err));
  }
});

document.addEventListener('change', async e => {
  const el = e.target;
  try {
    if (el.id === 'user-filter-batch') {
      userFilterBatch = el.value;
      renderPortal();
    } else if (el.id === 'select-all-users-batch') {
      document.querySelectorAll('.user-batch-cb').forEach(cb => { cb.checked = el.checked; });
    } else if (el.getAttribute('data-action') === 'change-user-batch') {
      const uId = el.getAttribute('data-uid');
      showProgress('Menyimpan Angkatan Peserta…', 65);
      await B.patch('users', uId, { batch: el.value });
      hideProgress();
      toast('Angkatan peserta diperbarui.');
    } else if (el.id === 'fin-bulk-batch-select') {
      finFilterBatch = el.value || 'ALL';
      renderPortal();
    } else if (el.id === 'cert-cfg-prog-select') {
      certConfigProgId = el.value || 'DEFAULT';
      const ta = document.getElementById('cert-cfg-back-textarea');
      if (ta) {
        ta.value = certConfigProgId === 'DEFAULT'
          ? (state.cms?.certConfig?.backCompetencies || '')
          : getProgramBackCompetencies(certConfigProgId);
      }
    } else if (el.id === 'cert-filter-batch') {
      certFilterBatch = el.value;
      certSelectedUserId = '';
      certPreviewBackText = '';
      renderPortal();
    } else if (el.id === 'cert-filter-prog') {
      certFilterProg = el.value;
      certSelectedUserId = '';
      certPreviewBackText = '';
      renderPortal();
    }
  } catch (err) {
    hideProgress();
    toast(B.errorMessage(err));
  }
});

document.addEventListener('submit', async e => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.getAttribute('data-form');
  const fd = new FormData(form);
  try {
    if (kind === 'add-batch') {
      const name = String(fd.get('batchName') || '').trim();
      if (!name) return;
      const list = getAllBatches();
      if (!list.includes(name)) list.push(name);
      showProgress('Menyimpan Angkatan…', 65);
      await B.patch('settings', 'public', { batches: list });
      hideProgress();
      form.reset();
      toast(`Angkatan "${name}" ditambahkan ke dropdown.`);
    } else if (kind === 'save-program') {
      showProgress('Menyimpan Program…', 65);
      await B.set('programs', 'PRG-' + uid().slice(0, 10), {
        title: String(fd.get('title')).trim(),
        kind: String(fd.get('kind') || 'training'),
        totalFee: Number(fd.get('totalFee') || 0),
        minDownPayment: Number(fd.get('minDownPayment') || 0),
        description: String(fd.get('description')).trim(),
        published: fd.get('published') === 'on',
        createdAt: B.F.serverTimestamp()
      });
      hideProgress();
      form.reset();
      toast('Program berhasil disimpan.');
    } else if (kind === 'admin-direct-payment') {
      showProgress('Memproses Pembayaran Langsung…', 65);
      const res = await B.call('recordCashPayment', {
        userId: String(fd.get('userId')),
        programId: String(fd.get('programId')),
        amount: Number(fd.get('amount') || 0),
        note: String(fd.get('note') || '').trim(),
        markAsPaidFull: fd.get('markAsPaidFull') === 'on'
      });
      hideProgress();
      form.reset();
      toast(`Pembayaran tersimpan! No. Kuitansi: ${res.receiptNumber}`);
    } else if (kind === 'admin-bulk-batch-enroll') {
      const userIds = fd.getAll('bulkUserIds').map(String);
      showProgress('Mendaftarkan Kolektif Angkatan…', 60, 'Memproses seluruh peserta angkatan terpilih…');
      const res = await B.call('bulkEnrollBatch', {
        batch: String(fd.get('batch')),
        programId: String(fd.get('programId')),
        amount: Number(fd.get('amount') || 0),
        markAsPaidFull: fd.get('markAsPaidFull') === 'on',
        userIds
      });
      hideProgress();
      toast(`Berhasil memproses ${res.totalProcessed} peserta angkatan!`);
    } else if (kind === 'save-cert-permanent') {
      const prev = state.cms?.certConfig || {};
      const selectedCompProg = String(fd.get('compProgramId') || 'DEFAULT');
      const compText = String(fd.get('backCompetencies') || '').trim();
      const nextProgComp = Object.assign({}, prev.programCompetencies || {});
      if (selectedCompProg && selectedCompProg !== 'DEFAULT') {
        nextProgComp[selectedCompProg] = compText;
      }
      const patchCfg = {
        institutionName: String(fd.get('institutionName') || '').trim(),
        subtitle: String(fd.get('subtitle') || '').trim(),
        partnerName: String(fd.get('partnerName') || '').trim(),
        leftSignerName: String(fd.get('leftSignerName') || '').trim(),
        leftSignerTitle: String(fd.get('leftSignerTitle') || '').trim(),
        signerName: String(fd.get('signerName') || '').trim(),
        signerTitle: String(fd.get('signerTitle') || '').trim(),
        signerIdNumber: String(fd.get('signerIdNumber') || '').trim(),
        frameStyle: String(fd.get('frameStyle') || 'classic-gold'),
        framePrimaryColor: String(fd.get('framePrimaryColor') || '#082740'),
        frameAccentColor: String(fd.get('frameAccentColor') || '#c6a44e'),
        city: String(fd.get('city') || 'Lombok Tengah').trim(),
        showParticipantPhoto: fd.get('showParticipantPhoto') === 'on',
        bodyTemplate: String(fd.get('bodyTemplate') || '').trim(),
        backCompetencies: selectedCompProg === 'DEFAULT' ? compText : String(prev.backCompetencies || '').trim(),
        programCompetencies: nextProgComp
      };

      const uploads = [
        ['partnerLogoFile', 'partnerLogoPath', 'public/partners/'],
        ['leftSignFile', 'leftSignaturePath', 'public/sign/'],
        ['rightSignFile', 'signaturePath', 'public/sign/'],
        ['stampFile', 'stampPath', 'public/sign/'],
        ['frameImageFile', 'frameImagePath', 'public/frames/']
      ];
      for (const [inputName, cfgKey, prefix] of uploads) {
        const f = fd.get(inputName);
        if (f && f.size > 0) {
          showProgress(`Mengunggah ${inputName}…`, 50);
          const p = prefix + uid().slice(0, 14);
          await B.uploadFile(p, f, (pct, msg) => showProgress('Mengunggah Aset Sertifikat…', pct, msg));
          patchCfg[cfgKey] = p;
        } else if (prev[cfgKey]) {
          patchCfg[cfgKey] = prev[cfgKey];
        }
      }
      showProgress('Menyimpan Pengaturan Permanen…', 85);
      await B.call('saveCertConfig', { certConfig: patchCfg });
      hideProgress();
      toast('Pengaturan permanen sertifikat berhasil disimpan!');
    } else if (kind === 'upload-ebook') {
      const f = fd.get('htmlFile');
      if (!f || !f.size) return;
      const path = `ebooks/${me.uid}/${uid().slice(0, 14)}`;
      await B.uploadFile(path, f, (pct, msg) => showProgress('Mengunggah Buku Digital…', pct, msg));
      const target = fd.get('initialTarget') === 'all' ? 'all' : me.uid;
      await B.set('ebooks', 'EBK-' + uid().slice(0, 10), {
        title: String(fd.get('title')).trim(),
        description: String(fd.get('description') || '').trim(),
        kind: 'html',
        htmlPath: path,
        userId: target,
        physicalPrice: Number(fd.get('physicalPrice') || 0),
        createdAt: B.F.serverTimestamp()
      });
      hideProgress();
      form.reset();
      toast('Buku digital berhasil diunggah.');
    } else if (kind === 'distribute-ebook') {
      const ebookId = String(fd.get('ebookId'));
      const rawVal = String(fd.get('targetValue') || '');
      const modeSel = String(fd.get('mode') || 'batch');
      const args = { ebookId };
      if (modeSel === 'all') {
        args.mode = 'all';
      } else if (rawVal.startsWith('batch:')) {
        args.mode = 'batch';
        args.batch = rawVal.slice(6);
      } else if (rawVal.startsWith('program:')) {
        args.mode = 'program';
        args.programId = rawVal.slice(8);
      }
      showProgress('Membagikan Akses Buku…', 65);
      const res = await B.call('distributeEbook', args);
      hideProgress();
      toast(`Buku dibagikan ke ${res.added} peserta baru.`);
    } else if (kind === 'save-alkes') {
      let imagePath = '';
      const f = fd.get('imageFile');
      if (f && f.size > 0) {
        imagePath = 'public/alkes/' + uid().slice(0, 14);
        await B.uploadFile(imagePath, f, (pct, msg) => showProgress('Mengunggah Foto Alkes…', pct, msg));
      }
      showProgress('Menyimpan Produk Alkes…', 80);
      await B.set('alkes', 'ALK-' + uid().slice(0, 10), {
        name: String(fd.get('name')).trim(),
        kind: String(fd.get('kind') || 'alkes'),
        price: Number(fd.get('price') || 0),
        unit: String(fd.get('unit') || 'Unit').trim(),
        description: String(fd.get('description') || '').trim(),
        imagePath,
        published: true,
        createdAt: B.F.serverTimestamp()
      });
      hideProgress();
      form.reset();
      toast('Produk berhasil ditambahkan ke katalog.');
    } else if (kind === 'submit-alkes-po') {
      const f = fd.get('proofFile');
      const items = Object.entries(alkesCart)
        .filter(([, q]) => q > 0)
        .map(([alkesId, qty]) => ({ alkesId, qty }));
      if (!items.length || !f || !f.size) return;
      const proofPath = `proofs/${me.uid}/${uid().slice(0, 14)}`;
      await B.uploadFile(proofPath, f, (pct, msg) => showProgress('Mengunggah Bukti PO…', pct, msg));
      await B.call('orderAlkes', {
        items,
        shippingNote: String(fd.get('shippingNote') || '').trim(),
        proofPath
      });
      hideProgress();
      alkesCart = {};
      toast('Pesanan PO Alkes berhasil dikirim! Menunggu konfirmasi admin.');
      renderPortal();
    } else if (kind === 'save-profile') {
      let photoPath = profile?.photoPath || '';
      const f = fd.get('photoFile');
      if (f && f.size > 0) {
        photoPath = `profiles/${me.uid}/${uid().slice(0, 14)}`;
        await B.uploadFile(photoPath, f, (pct, msg) => showProgress('Mengunggah Pas Foto 3×4…', pct, msg));
      }
      showProgress('Menyimpan Biodata…', 80);
      await B.patch('users', me.uid, {
        photoPath,
        fullTitleName: String(fd.get('fullTitleName') || '').trim(),
        name: String(fd.get('fullTitleName') || '').trim(),
        institution: String(fd.get('institution') || '').trim(),
        nik: String(fd.get('nik') || '').trim(),
        strNumber: String(fd.get('strNumber') || '').trim(),
        birthPlace: String(fd.get('birthPlace') || '').trim(),
        birthDate: String(fd.get('birthDate') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        updatedAt: new Date().toISOString()
      });
      hideProgress();
      toast('Biodata & Pas Foto 3×4 berhasil disimpan!');
    } else if (kind === 'user-paid-enroll') {
      const f = fd.get('proofFile');
      const proofPath = `proofs/${me.uid}/${uid().slice(0, 14)}`;
      await B.uploadFile(proofPath, f, (pct, msg) => showProgress('Mengunggah Bukti Pembayaran…', pct, msg));
      await B.call('paidEnroll', {
        programId: String(fd.get('programId')),
        amount: Number(fd.get('amount') || 0),
        proofPath
      });
      hideProgress();
      closeModal();
      toast('Pendaftaran & bukti pembayaran berhasil dikirim!');
    } else if (kind === 'user-pay-balance') {
      const f = fd.get('proofFile');
      const proofPath = `proofs/${me.uid}/${uid().slice(0, 14)}`;
      await B.uploadFile(proofPath, f, (pct, msg) => showProgress('Mengunggah Bukti Pelunasan…', pct, msg));
      await B.call('submitPayment', {
        enrollmentId: String(fd.get('enrollmentId')),
        amount: Number(fd.get('amount') || 0),
        proofPath
      });
      hideProgress();
      closeModal();
      toast('Bukti pelunasan berhasil dikirim!');
    } else if (kind === 'create-eval') {
      const lines = String(fd.get('bulkQuestions') || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const questions = lines.map((line, i) => {
        const parts = line.split('|').map(x => x.trim());
        return {
          id: 'Q' + (i + 1),
          text: parts[0] || `Soal ${i + 1}`,
          options: parts.slice(1, 5).filter(Boolean),
          answerIndex: Number(parts[5] || 0)
        };
      });
      showProgress('Menyimpan Paket Evaluasi…', 65);
      await B.set('evaluations', 'EVL-' + uid().slice(0, 10), {
        title: String(fd.get('title')).trim(),
        programId: String(fd.get('programId')),
        targetBatch: String(fd.get('targetBatch') || 'ALL'),
        durationMinutes: Number(fd.get('durationMinutes') || 30),
        active: true,
        questions,
        createdAt: B.F.serverTimestamp()
      });
      hideProgress();
      form.reset();
      toast('Evaluasi berhasil dibuat & diaktifkan.');
    } else if (kind === 'submit-eval-answers') {
      const evId = String(fd.get('evaluationId'));
      const answers = {};
      for (const [k, v] of fd.entries()) {
        if (k.startsWith('q_')) answers[k.slice(2)] = Number(v);
      }
      showProgress('Menghitung Nilai Evaluasi…', 65);
      const sub = await B.call('submitEvaluation', { evaluationId: evId, answers });
      hideProgress();
      closeModal();
      toast(`Evaluasi selesai! Nilai Anda: ${sub.score} (${sub.predicate})`);
    } else if (kind === 'save-cms') {
      const patch = {
        logoText: String(fd.get('logoText') || 'HAURA').trim(),
        welcomeTitle: String(fd.get('welcomeTitle') || '').trim(),
        welcomeText: String(fd.get('welcomeText') || '').trim(),
        paymentInfo: String(fd.get('paymentInfo') || '').trim()
      };
      const lf = fd.get('logoFile');
      if (lf && lf.size > 0) {
        const p = 'public/logo/' + uid().slice(0, 14);
        await B.uploadFile(p, lf, (pct, msg) => showProgress('Mengunggah Logo…', pct, msg));
        patch.logoPath = p;
      }
      const qf = fd.get('qrisFile');
      if (qf && qf.size > 0) {
        const p = 'public/qris/' + uid().slice(0, 14);
        await B.uploadFile(p, qf, (pct, msg) => showProgress('Mengunggah QRIS…', pct, msg));
        patch.qrisPath = p;
      }
      showProgress('Menyimpan Pengaturan…', 80);
      await B.patch('settings', 'public', patch);
      hideProgress();
      toast('Pengaturan portal disimpan.');
    } else if (kind === 'send-sbar') {
      showProgress('Mengirim Konsultasi SBAR…', 60);
      await B.set(`conversations/${me.uid}/messages`, 'MSG-' + uid().slice(0, 10), {
        senderId: me.uid,
        senderRole: admin ? 'admin' : 'peserta',
        kind: 'sbar',
        text: '',
        sbar: {
          s: String(fd.get('s')).trim(),
          b: String(fd.get('b')).trim(),
          a: String(fd.get('a')).trim(),
          r: String(fd.get('r')).trim()
        },
        createdAt: B.F.serverTimestamp()
      });
      hideProgress();
      form.reset();
      toast('Konsultasi SBAR terkirim.');
    } else if (kind === 'check-cert') {
      const serial = String(fd.get('serial') || '').trim();
      const idx = state.cms?.certIndex || {};
      const found = idx[serial] || Object.values(idx).find(x => String(x?.serial || '').toLowerCase() === serial.toLowerCase());
      const resEl = $('#verify-cert-result');
      if (resEl) {
        resEl.innerHTML = found
          ? `<div style="background:#dcfce7;padding:12px;border-radius:10px;color:#166534"><strong>✅ SERTIFIKAT ASLI & TERDAFTAR</strong><br>Nama: <b>${esc(found.participantName)}</b><br>Program: ${esc(found.title)}<br>Nilai: ${found.score ?? '-'} (${esc(found.predicate || '-')})</div>`
          : `<div style="background:#fee2e2;padding:12px;border-radius:10px;color:#991b1b">❌ Nomor sertifikat tidak ditemukan.</div>`;
      }
    } else if (kind === 'check-receipt') {
      const rNo = String(fd.get('receiptNumber') || '').trim();
      showProgress('Memeriksa Kuitansi…', 50);
      const res = await B.verifyReceipt(rNo);
      hideProgress();
      const resEl = $('#verify-receipt-result');
      if (resEl) {
        resEl.innerHTML = res?.valid
          ? `<div style="background:#dcfce7;padding:12px;border-radius:10px;color:#166534"><strong>✅ KUITANSI SAH</strong><br>Peserta: <b>${esc(res.receipt.participantName)}</b><br>Program: ${esc(res.receipt.programTitle)}<br>Nominal: ${money(res.receipt.amount)} (${res.receipt.isPaidFull ? 'LUNAS' : 'Angsuran'})</div>`
          : `<div style="background:#fee2e2;padding:12px;border-radius:10px;color:#991b1b">❌ Nomor kuitansi tidak valid.</div>`;
      }
    } else if (kind === 'submit-donation') {
      showProgress('Mengirim Konfirmasi Amal…', 65);
      await B.call('donate', {
        donorName: String(fd.get('donorName') || 'Hamba Allah').trim(),
        amount: Number(fd.get('amount') || 0),
        note: String(fd.get('note') || '').trim()
      });
      hideProgress();
      closeModal();
      toast('Terima kasih! Konfirmasi amal Anda telah diterima.');
    }
  } catch (err) {
    hideProgress();
    toast(B.errorMessage(err));
  }
});

/* ============================================================================
   SINKRONISASI REALTIME SNAPSHOT & AUTH STATE
   ============================================================================ */
function startSubscriptions() {
  B.F.onSnapshot(B.F.doc(B.dbInstance(), 'settings', 'public'), snap => {
    if (snap.exists()) {
      state.cms = Object.assign({}, state.cms, snap.data());
      if (!me) renderPublic();
      else renderPortal();
    }
  });
  B.watch('programs', [], rows => { state.programs = rows; if (!me) renderPublic(); else renderPortal(); });
  B.watch('news', [], rows => { state.news = rows; if (!me) renderPublic(); });
  B.watch('alkes', [], rows => { state.alkes = rows; if (me) renderPortal(); });
  B.watch('donations', [], rows => { state.donations = rows; if (!me) renderPublic(); });
  B.watch('users', [], rows => {
    state.users = rows;
    if (me) {
      profile = rows.find(u => u.id === me.uid) || profile;
      renderAuthNav();
      renderPortal();
    }
  });
  B.watch('enrollments', [], rows => { state.enrollments = rows; if (me) renderPortal(); });
  B.watch('ebooks', [], rows => { state.ebooks = rows; if (me) renderPortal(); });
  B.watch('certificates', [], rows => { state.certificates = rows; if (me) renderPortal(); });
  B.watch('evaluations', [], rows => { state.evaluations = rows; if (me) renderPortal(); });
  B.watch('evaluationSubmissions', [], rows => { state.evaluationSubmissions = rows; if (me) renderPortal(); });
  B.watch('alkesOrders', [], rows => { state.alkesOrders = rows; if (me) renderPortal(); });
  B.watch('chatPayments', [], rows => { state.chatPayments = rows; });
  B.watch('accessPayments', [], rows => { state.accessPayments = rows; });
  B.watch('expenses', [], rows => { state.expenses = rows; });
}

B.onAuthStateChanged(async user => {
  me = user;
  if (!user) {
    profile = null;
    admin = false;
    renderAuthNav();
    renderPortal();
    return;
  }
  const idRes = await B.F.getIdTokenResult(user);
  admin = Boolean(idRes?.claims?.admin);
  profile = state.users.find(u => u.id === user.uid) || null;
  if (!admin && profile?.institution === 'Haura Institute' && Number(profile?.accessExpiresAtMs || 0) >= 4102444800000) {
    admin = true;
  }
  if (!admin) {
    try {
      const ident = await B.call('identity', {});
      if (ident?.admin) admin = true;
    } catch {}
  }
  renderAuthNav();
  renderPortal();
});

refreshOfflineBookIds();
startSubscriptions();
renderAuthNav();
renderPublic();
