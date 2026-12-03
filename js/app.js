import {installHelp} from './pwa.js';
import {HauraFinance} from './finance.js';
const $ = s => document.querySelector(s);
function ensureToastEl(){
  let el = $('#toast');
  if(!el && document.body){
    el = document.createElement('div');
    el.id = 'toast';
    el.hidden = true;
    el.style.cssText = 'position:fixed;bottom:18px;right:18px;z-index:10050;background:#082740;color:#fff;padding:12px 16px;border-radius:10px;box-shadow:0 10px 26px rgba(0,0,0,.28);max-width:420px;font-size:13.5px;line-height:1.45';
    document.body.appendChild(el);
  }
  return el;
}
function ensureModalEl(){
  let dlg = $('#modal');
  if(!dlg && document.body){
    dlg = document.createElement('dialog');
    dlg.id = 'modal';
    dlg.style.cssText = 'border:none;border-radius:14px;padding:0;max-width:560px;width:calc(100% - 24px);box-shadow:0 20px 50px rgba(0,0,0,.3);background:#fff;color:#0f172a';
    dlg.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid #e2e8f0;background:#082740;color:#fff">
      <h3 id="modal-title" style="margin:0;font-size:16px"></h3>
      <button type="button" id="modal-close" aria-label="Tutup" style="background:none;border:none;color:#fff;font-size:22px;cursor:pointer;line-height:1">&times;</button>
    </div><div id="modal-body" style="padding:18px;max-height:80vh;overflow-y:auto"></div>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#modal-close').onclick = close;
    dlg.addEventListener('click', ev => { if(ev.target === dlg) close(); });
  }
  return dlg;
}
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => HauraFinance.money(v);
const date = v => v?.toDate ? v.toDate().toLocaleString('id-ID') : (typeof v === 'string' && v ? new Date(v).toLocaleString('id-ID') : '');
const uid = () => crypto.randomUUID();
const author = 'Ns. Ahmad Fudhali, S.Kep.M.Tr.Kep.';
let B, me=null, profile=null, admin=false, registering=false, session=0, tab='catalog', chatSubTab='consult', targetChat='', chatStop=null, ownStop=null, subscriptions=[], publicSubscriptions=[], messageLimit=100, toastTimer;
let financeFilterProgram='ALL';
let certFilterProg='ALL', certFilterBatch='ALL';
let valFilterBatch='ALL';
let alkesCart={}, bajuCart={};
let activeReaderBookId='';
let verifyHandled=false;
let offlineBookIds=new Set();
let bannerIdx=0, bannerTimer=null;

let evalFilterProg='ALL', evalFilterBatch='ALL';
let activeEvalSession=null, evalCountdownTimer=null;
let builderQuestions=[];

let state={
  cms:{
    logoText:'HAURA',logoPath:'',welcomeTitle:'Tumbuh bersama. Merawat lebih baik.',
    welcomeText:'Pelatihan keperawatan, buku digital, konsultasi klinis, dan pendampingan praktik mandiri dalam satu portal.',
    chatFee:50000,chatDurationLabel:'30 Hari',videoUrl:'',videoPath:'',qrisPath:'',paymentInfo:'',
    certIndex:{},banners:[],subscriptionGate:{enabled:false,price:50000,durationDays:365,packageName:'Akses Portal & Modul 1 Tahun'},
    charity:{enabled:true,title:'Celengan Amal Haura Institute',description:'Dana sosial untuk kegiatan kemanusiaan, santunan, dan bakti kesehatan masyarakat.',totalCollected:0,totalDistributed:0},
    certConfig:{
      institutionName:'HAURA INSTITUTE',subtitle:'Center of Medical Excellence',intro:'Diberikan kepada:',
      partnerName:'',partnerLogoPath:'',showParticipantPhoto:true,
      signerName:author,signerTitle:'Direktur Haura Institute',signerIdNumber:'',city:'Lombok Tengah',
      leftSignerName:'',leftSignerTitle:'',leftSignaturePath:'',
      signaturePath:'',stampPath:'',defaultProgramId:'',
      bodyTemplate:'Diberikan kepada peserta yang telah menyelesaikan program dan evaluasi dengan baik:',
      backEnabled:true,
      backTitle:'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN',
      backSubtitle:'Lampiran Transkrip Kompetensi Sertifikat Pelatihan',
      backCompetencies:'1. Mampu memahami konsep dasar, prinsip etik, dan keselamatan pasien sesuai standar prosedur klinis.\n2. Mampu melakukan pengkajian, perencanaan, dan tindakan keperawatan secara tepat dan terukur.\n3. Mampu melakukan evaluasi hasil tindakan serta pendokumentasian klinis secara profesional.',
      programCompetencies:{},
      predicateRules:{minA:85,labelA:'Sangat Memuaskan',minB:75,labelB:'Memuaskan',minC:60,labelC:'Cukup',labelD:'Kurang'},
      actionCodes:{}
    }
  },
  programs:[],news:[],users:[],enrollments:[],chatPayments:[],accessPayments:[],donations:[],alkes:[],alkesOrders:[],ebooks:[],certificates:[],expenses:[],messages:[],
  evaluations:[],evaluationSubmissions:[]
};
let certImages={main:'./assets/logo.png',partner:'',left:'',right:'',stamp:''};
const blobData = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(reader.error || new Error('Gagal membaca file gambar.'));
  reader.readAsDataURL(blob);
});
const storageDataUrlCache=new Map();
const storageDataUrlPending=new Map();
async function ensureStorageDataUrl(filePath){
  if(!filePath)return '';
  if(filePath.startsWith('data:')||filePath.startsWith('blob:')||filePath.startsWith('./'))return filePath;
  if(!B?.storageConfigured||isOffline())return '';
  if(storageDataUrlCache.has(filePath))return storageDataUrlCache.get(filePath);
  if(storageDataUrlPending.has(filePath))return storageDataUrlPending.get(filePath);
  const p=(async()=>{
    try{
      const url=await B.fileURL(filePath);
      try{
        const resp=await fetch(url);
        if(resp.ok){
          const blob=await resp.blob();
          const dUrl=await blobData(blob);
          storageDataUrlCache.set(filePath,dUrl);
          return dUrl;
        }
      }catch{}
      storageDataUrlCache.set(filePath,url);
      return url;
    }catch{
      return '';
    }finally{
      storageDataUrlPending.delete(filePath);
    }
  })();
  storageDataUrlPending.set(filePath,p);
  return p;
}

const isOffline = () => !navigator.onLine;
const isOfflineSession = () => Boolean(me?.offline || isOffline());
const nowServerMs = () => B?.getServerTime ? B.getServerTime() : Date.now();

/* ============================================================================
   ANTI-FREEZE / SMART RENDER SCHEDULER
   ============================================================================ */
let lastUserInputAt = 0;
let pendingRefresh = false;
let refreshDebounceTimer = null;
let publicDebounceTimer = null;
const renderHashes = {};

function markUserActivity(){ lastUserInputAt = Date.now(); }

function isUserBusy(){
  if(activeEvalSession) return true;
  const reader = $('#ebook-reader');
  if(reader && reader.style.display === 'flex') return true;
  if($('#modal')?.open) return true;
  if(Date.now() - lastUserInputAt < 2500) return true;
  const active = document.activeElement;
  const portal = $('#portal-content');
  if(active && portal && portal.contains(active) && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return true;
  if(portal && portal.querySelector('details[open]')) return true;
  return false;
}

function shouldRender(key, payload, force=false){
  const sig = typeof payload === 'string' ? payload : JSON.stringify(payload);
  if(!force && renderHashes[key] === sig) return false;
  renderHashes[key] = sig;
  return true;
}

function resetRenderHashes(){
  for(const k of Object.keys(renderHashes)) delete renderHashes[k];
}

function schedulePublicRender(){
  clearTimeout(publicDebounceTimer);
  publicDebounceTimer = setTimeout(() => {
    if($('#ebook-reader')?.style.display === 'flex') return;
    publicRender();
  }, 300);
}

function scheduleRefreshSection(){
  clearTimeout(refreshDebounceTimer);
  refreshDebounceTimer = setTimeout(() => {
    if(isUserBusy()){
      pendingRefresh = true;
      return;
    }
    pendingRefresh = false;
    refreshSection(false);
  }, 350);
}

setInterval(() => {
  if(pendingRefresh && !isUserBusy()){
    pendingRefresh = false;
    refreshSection(false);
  }
}, 1500);

/* ============================================================================
   PENYIMPANAN OFFLINE (INDEXEDDB BUKU DIGITAL & LOCALSTORAGE AKUN + WAKTU)
   ============================================================================ */
const OFFLINE_ACCOUNTS_KEY = 'haura_offline_accounts_v1';
const OFFLINE_ACTIVE_KEY = 'haura_offline_active_uid_v1';
const OFFLINE_TIME_GUARD_KEY = 'haura_server_time_guard_v1';
const OFFLINE_DB_NAME = 'haura_offline_books_db';
const OFFLINE_DB_VER = 1;
let offlineDbPromise = null;
let cachingQueueRunning = false;

function recordTrustedTime(ms){
  const n = Number(ms || 0);
  if(!Number.isFinite(n) || n <= 0) return;
  try{
    const prev = Number(localStorage.getItem(OFFLINE_TIME_GUARD_KEY) || 0);
    if(n > prev) localStorage.setItem(OFFLINE_TIME_GUARD_KEY, String(n));
  }catch{}
}
function getTrustedTimeMs(){
  let guard = 0;
  try{ guard = Number(localStorage.getItem(OFFLINE_TIME_GUARD_KEY) || 0); }catch{}
  return Math.max(nowServerMs(), guard, Date.now());
}
document.addEventListener('haura-server-time', e => recordTrustedTime(e?.detail?.serverTime));

function openOfflineDB(){
  if(offlineDbPromise) return offlineDbPromise;
  offlineDbPromise = new Promise((resolve, reject) => {
    if(!('indexedDB' in window)) return reject(new Error('IndexedDB tidak didukung.'));
    const timer = setTimeout(() => reject(new Error('Timeout membuka IndexedDB.')), 2500);
    const req = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if(!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', {keyPath: 'userId'});
      if(!db.objectStoreNames.contains('html')) db.createObjectStore('html', {keyPath: 'id'});
    };
    req.onsuccess = () => { clearTimeout(timer); resolve(req.result); };
    req.onerror = () => { clearTimeout(timer); reject(req.error); };
    req.onblocked = () => { clearTimeout(timer); reject(new Error('IndexedDB terblokir.')); };
  });
  return offlineDbPromise;
}

async function idbPut(storeName, value){
  const db = await openOfflineDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbGet(storeName, key){
  const db = await openOfflineDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAllKeys(storeName){
  const db = await openOfflineDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAllKeys();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function refreshOfflineBookIndex(){
  try{
    const keys = await idbGetAllKeys('html');
    offlineBookIds = new Set(keys.map(String));
  }catch{}
}

async function saveOfflineEbookHtml(book, htmlContent){
  if(!book?.id || !htmlContent) return;
  try{
    await idbPut('html', {
      id: String(book.id),
      htmlPath: book.htmlPath || '',
      title: book.title || '',
      html: String(htmlContent),
      savedAt: Date.now()
    });
    offlineBookIds.add(String(book.id));
  }catch(e){ console.warn('Gagal menyimpan cache buku offline:', e); }
}

async function getOfflineEbookHtml(bookId){
  try{
    const rec = await idbGet('html', String(bookId));
    return rec?.html || '';
  }catch{ return ''; }
}

async function syncOfflineEbooks(userId, books){
  if(!userId || isOffline()) return;
  try{
    await idbPut('meta', {userId: String(userId), ebooks: books, updatedAt: Date.now()});
    await refreshOfflineBookIndex();
  }catch{}
  if(cachingQueueRunning || !B?.configured) return;
  cachingQueueRunning = true;
  try{
    for(const b of books){
      if(isOffline() || !me || me.uid !== userId) break;
      if(b.kind !== 'html' || !b.htmlPath) continue;
      const existing = await idbGet('html', String(b.id));
      if(existing && existing.htmlPath === b.htmlPath && existing.html) continue;
      while(isUserBusy() && !isOffline()){
        await new Promise(r => setTimeout(r, 1500));
      }
      if(isOffline()) break;
      try{
        const html = await B.readHtmlFile(b.htmlPath);
        if(html) await saveOfflineEbookHtml(b, html);
      }catch{}
      await new Promise(r => setTimeout(r, 900));
    }
    if(tab === 'modules') scheduleRefreshSection();
  }finally{
    cachingQueueRunning = false;
  }
}

async function loadOfflineEbooks(userId){
  await refreshOfflineBookIndex();
  try{
    const rec = await idbGet('meta', String(userId));
    return Array.isArray(rec?.ebooks) ? rec.ebooks : [];
  }catch{ return []; }
}

async function sha256Hex(text){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const OfflineAuth = {
  all(){
    try{ return JSON.parse(localStorage.getItem(OFFLINE_ACCOUNTS_KEY) || '{}'); }catch{ return {}; }
  },
  writeAll(map){
    try{ localStorage.setItem(OFFLINE_ACCOUNTS_KEY, JSON.stringify(map)); }catch{}
  },
  saveSession({uid: userId, email, profile: prof, admin: isAdm, gate}){
    if(!userId || !prof) return;
    if(!isAdm && prof.status !== 'approved') return;
    const map = this.all();
    const prev = map[userId] || {};
    const normEmail = String(email || prof.email || prev.email || '').trim().toLowerCase();
    map[userId] = {
      uid: userId,
      email: normEmail,
      admin: Boolean(isAdm),
      profile: {...prof},
      gate: gate || prev.gate || state.cms.subscriptionGate || {enabled:false},
      passHash: prev.passHash || '',
      passSalt: prev.passSalt || '',
      savedAt: Date.now()
    };
    this.writeAll(map);
    try{ localStorage.setItem(OFFLINE_ACTIVE_KEY, userId); }catch{}
  },
  async setOfflinePassword(userId, plainPassword){
    const map = this.all();
    const rec = map[userId];
    if(!rec) throw new Error('Sesi akun belum tersimpan di perangkat.');
    const salt = uid();
    const passHash = await sha256Hex(`${salt}:${plainPassword}`);
    rec.passSalt = salt;
    rec.passHash = passHash;
    map[userId] = rec;
    this.writeAll(map);
  },
  clearActive(){
    try{ localStorage.removeItem(OFFLINE_ACTIVE_KEY); }catch{}
  },
  getActiveAccount(){
    try{
      const activeId = localStorage.getItem(OFFLINE_ACTIVE_KEY);
      if(!activeId) return null;
      return this.all()[activeId] || null;
    }catch{ return null; }
  },
  listAccounts(){
    return Object.values(this.all()).filter(a => a && (a.admin || a.profile?.status === 'approved'));
  },
  async verifyLogin(identifier, password=''){
    const clean = String(identifier || '').trim().toLowerCase();
    const accounts = this.listAccounts();
    const acc = accounts.find(a => a.email === clean || a.uid === clean) || (accounts.length === 1 && !clean ? accounts[0] : null);
    if(!acc) throw new Error('Akun tidak ditemukan di penyimpanan offline perangkat ini. Silakan masuk saat online terlebih dahulu.');
    if(acc.passHash){
      if(!password) throw new Error('Masukkan Password Offline akun Anda.');
      const check = await sha256Hex(`${acc.passSalt}:${password}`);
      if(check !== acc.passHash) throw new Error('Password Offline salah.');
    }
    try{ localStorage.setItem(OFFLINE_ACTIVE_KEY, acc.uid); }catch{}
    return acc;
  }
};

function toast(message){
  const el = ensureToastEl();
  if(!el){ console.warn('[HAURA]', message); return; }
  el.textContent = String(message || '');
  el.hidden = false;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; el.style.display = ''; }, 5500);
}
function setBuffering(active, text = 'Sedang memproses data, mohon tunggu…') {
  let box = document.getElementById('haura-buffering-bar');
  if (!box) {
    box = document.createElement('div');
    box.id = 'haura-buffering-bar';
    box.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(8,39,64,0.45);backdrop-filter:blur(2px);display:none;align-items:center;justify-content:center;padding:16px';
    box.innerHTML = `<div style="background:#fff;color:#082740;padding:18px 24px;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.22);display:flex;align-items:center;gap:14px;max-width:420px;width:100%;border-left:5px solid #087b4b">
      <div style="width:26px;height:26px;border:3.5px solid #cbd5e1;border-top-color:#087b4b;border-radius:50%;animation:hauraSpin .8s linear infinite;flex-shrink:0"></div>
      <div><b style="display:block;font-size:14px">Memproses...</b><span id="haura-buffering-text" style="font-size:13px;color:#475569"></span></div>
    </div>`;
    const st = document.createElement('style');
    st.textContent = '@keyframes hauraSpin{to{transform:rotate(360deg)}}';
    document.head.appendChild(st);
    document.body.appendChild(box);
  }
  const label = document.getElementById('haura-buffering-text');
  if (label) label.textContent = text;
  box.style.display = active ? 'flex' : 'none';
}
function fail(error){ console.error(error); toast(B?.errorMessage(error)||error.message||'Terjadi kesalahan.'); }
function modal(title,body){
  const dlg = ensureModalEl();
  if(!dlg) return;
  const titleEl = $('#modal-title');
  const bodyEl = $('#modal-body');
  if(titleEl) titleEl.textContent = title;
  if(bodyEl) bodyEl.innerHTML = body;
  if(typeof dlg.showModal === 'function'){
    if(!dlg.open){
      try{ dlg.showModal(); }catch{ dlg.setAttribute('open',''); }
    }
  }else{
    dlg.setAttribute('open','');
  }
  hydrate();
}
function close(){
  const dlg = $('#modal');
  if(!dlg) return;
  if(typeof dlg.close === 'function' && dlg.open){
    try{ dlg.close(); }catch{ dlg.removeAttribute('open'); }
  }else{
    dlg.removeAttribute('open');
  }
  const bodyEl = $('#modal-body');
  if(bodyEl) bodyEl.innerHTML = '';
}
function field(label,name,type='text',value='',extra=''){return `<div class="field"><label for="${esc(name)}">${label}</label><input id="${esc(name)}" name="${esc(name)}" type="${type}" value="${esc(value)}" ${extra}></div>`;}
function area(label,name,value='',extra=''){return `<div class="field"><label for="${esc(name)}">${label}</label><textarea id="${esc(name)}" name="${esc(name)}" ${extra}>${esc(value)}</textarea></div>`;}
const submit = (text='Simpan',klass='') => `<button class="button ${klass}" type="submit">${text}</button>`;
const empty = text => `<p class="empty">${text}</p>`;
const img = (path,klass='avatar',alt='Foto') => `<img src="./assets/logo.png" ${path&&!isOffline()?`data-file="${esc(path)}"`:''} class="${klass}" alt="${esc(alt)}" loading="lazy">`;
const status = value => `<span class="status ${esc(value)}">${({pending:'Menunggu validasi',approved:'Aktif',rejected:'Nonaktif'})[value]||esc(value)}</span>`;

function safeURL(v){ try{const u=new URL(v);return u.protocol==='https:'?u.href:'';}catch{return '';}}
function youtubeEmbedURL(v){
  const u=safeURL(v);
  if(!u)return '';
  const parsed=new URL(u);
  let id='';
  if(parsed.hostname==='youtu.be')id=parsed.pathname.slice(1).split('/')[0];
  else if(/^(?:www\.|m\.)?youtube\.com$/.test(parsed.hostname)){
    if(parsed.pathname==='/watch')id=parsed.searchParams.get('v')||'';
    else if(parsed.pathname.startsWith('/embed/'))id=parsed.pathname.split('/')[2]||'';
    else if(parsed.pathname.startsWith('/shorts/'))id=parsed.pathname.split('/')[2]||'';
  }
  return /^[A-Za-z0-9_-]{11}$/.test(id)?`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&rel=0`:'';
}
/* Google Drive: tautan /file/d/ID/view, /open?id=ID, uc?id=ID, dan /file/d/ID/preview
   TIDAK dapat dipakai langsung di <video src>. Drive hanya memutar video lewat
   iframe preview. Tanpa ini, menempel tautan Drive di kolom "URL Video Beranda"
   menghasilkan <video> kosong yang tidak pernah berputar. */
function driveEmbedURL(v){
  const u=safeURL(v);
  if(!u)return '';
  const parsed=new URL(u);
  if(!/(^|\.)google\.com$/.test(parsed.hostname))return '';
  let id='';
  const m1=parsed.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,})/);
  if(m1)id=m1[1];
  if(!id)id=parsed.searchParams.get('id')||'';
  if(!id){const m2=parsed.pathname.match(/\/d\/([A-Za-z0-9_-]{10,})/);if(m2)id=m2[1];}
  return /^[A-Za-z0-9_-]{10,}$/.test(id)?`https://drive.google.com/file/d/${id}/preview`:''; 
}

/* ============================================================================
   PREDIKAT OTOMATIS DARI NILAI EVALUASI & KONFIGURASI SERTIFIKAT
   ============================================================================ */
function getPredicateRules(){
  const cfg = state.cms?.certConfig || {};
  const r = cfg.predicateRules || {};
  const minA = Number.isFinite(Number(r.minA)) ? Number(r.minA) : 85;
  const minB = Number.isFinite(Number(r.minB)) ? Number(r.minB) : 75;
  const minC = Number.isFinite(Number(r.minC)) ? Number(r.minC) : 60;
  return {
    minA,
    labelA: String(r.labelA || 'Sangat Memuaskan').trim() || 'Sangat Memuaskan',
    minB,
    labelB: String(r.labelB || 'Memuaskan').trim() || 'Memuaskan',
    minC,
    labelC: String(r.labelC || 'Cukup').trim() || 'Cukup',
    labelD: String(r.labelD || 'Kurang').trim() || 'Kurang'
  };
}

function computeAutoPredicate(score){
  if(score === null || score === undefined || score === '') return '';
  const n = Number(score);
  if(!Number.isFinite(n)) return '';
  const rules = getPredicateRules();
  if(n >= rules.minA) return rules.labelA;
  if(n >= rules.minB) return rules.labelB;
  if(n >= rules.minC) return rules.labelC;
  return rules.labelD;
}

function resolveParticipantScoreAndPredicate(enr, cert=null){
  const sub = (state.evaluationSubmissions || []).find(s =>
    s && s.status === 'submitted' && s.userId === enr?.userId &&
    (!enr.programId || s.programId === enr.programId)
  );
  let rawScore = null;
  const hasEnrScore = enr && enr.score !== null && enr.score !== undefined && enr.score !== '';
  const hasSubScore = sub && sub.score !== null && sub.score !== undefined && sub.score !== '';
  const hasCertScore = cert && cert.score !== null && cert.score !== undefined && cert.score !== '';

  if(enr?.manualGradeOverride && hasEnrScore){
    rawScore = Number(enr.score);
  }else if(hasEnrScore){
    rawScore = Number(enr.score);
  }else if(hasSubScore){
    rawScore = Number(sub.score);
  }else if(hasCertScore){
    rawScore = Number(cert.score);
  }

  const hasScore = rawScore !== null && Number.isFinite(rawScore);
  const autoPred = hasScore ? computeAutoPredicate(rawScore) : (enr?.predicate || cert?.predicate || '');
  return {
    score: hasScore ? rawScore : null,
    predicate: autoPred,
    fromDigitalEval: Boolean(sub && !enr?.manualGradeOverride)
  };
}

function getEffectiveGate(){
  if(state.cms?.subscriptionGate && typeof state.cms.subscriptionGate.enabled === 'boolean'){
    return state.cms.subscriptionGate;
  }
  const acc = me?.uid ? OfflineAuth.all()[me.uid] : null;
  return acc?.gate || {enabled:false};
}

function getAccessCheck(){
  if(!me || !profile) return {blocked:false};
  return HauraFinance.checkSubscriptionGate(profile, {subscriptionGate: getEffectiveGate()}, getTrustedTimeMs(), admin);
}

function hasEffectiveChatAccess(){
  return HauraFinance.canAccessChat(profile, state.enrollments, admin);
}

function ready(){
  if(isOffline()) throw new Error('Mode offline aktif. Fitur ini memerlukan koneksi internet (hanya Login & Buku Digital yang tersedia offline).');
  if(!B?.configured) throw new Error('Konfigurasi server belum diisi.');
}
function member(){
  ready();
  if(!me||!profile) throw new Error('Silakan masuk terlebih dahulu.');
  if(!admin&&(profile.status!=='approved')) throw new Error('Akun menunggu aktivasi admin.');
  const gate = getAccessCheck();
  if(gate.blocked) throw new Error('Paket akses portal Anda belum aktif atau masa aktifnya telah berakhir.');
}
function memberBooksAccess(){
  if(!me||!profile) throw new Error('Silakan masuk terlebih dahulu.');
  if(!admin&&(profile.status!=='approved')) throw new Error('Akun menunggu aktivasi admin.');
  const gate = getAccessCheck();
  if(gate.blocked) throw new Error('Masa aktif paket akses Anda telah habis. Silakan perpanjang akses saat online.');
}
function adminOnly(){member();if(!admin)throw new Error('Akses khusus admin.');}

async function hydrate(){
  if(!B?.configured || isOffline()) return;
  if($('#ebook-reader')?.style.display === 'flex') return;
  document.querySelectorAll('[data-file]').forEach(async el=>{
    const path=el.dataset.file;
    el.removeAttribute('data-file');
    try{
      const u=await B.fileURL(path);
      if(el.isConnected) el.src=u;
    }catch(e){
      if(el.isConnected) el.title=B.errorMessage(e);
    }
  });
}

/* ============================================================================
   GENERATOR QR CODE MANDIRI
   ============================================================================ */
const QR_EXP=new Uint8Array(512), QR_LOG=new Uint8Array(256);
(()=>{let x=1;for(let i=0;i<255;i++){QR_EXP[i]=x;QR_EXP[i+255]=x;QR_LOG[x]=i;x=(x<<1)^(x&128?0x11d:0);}})();
function qrRsEncode(data,ecLen){
  let poly=[1];
  for(let i=0;i<ecLen;i++){
    const next=new Array(poly.length+1).fill(0);
    for(let j=0;j<poly.length;j++){next[j]^=poly[j];next[j+1]^=QR_EXP[(QR_LOG[poly[j]]+i)%255];}
    poly=next;
  }
  const res=new Uint8Array(data.length+ecLen);res.set(data);
  for(let i=0;i<data.length;i++){
    const f=res[i];
    if(f!==0)for(let j=0;j<poly.length;j++)res[i+j]^=QR_EXP[(QR_LOG[poly[j]]+QR_LOG[f])%255];
  }
  return res.slice(data.length);
}
const QR_VERS=[
  null,
  {size:21,data:19,ec:7,blocks:1,align:[]},
  {size:25,data:34,ec:10,blocks:1,align:[6,18]},
  {size:29,data:55,ec:15,blocks:1,align:[6,22]},
  {size:33,data:80,ec:20,blocks:1,align:[6,26]},
  {size:37,data:108,ec:26,blocks:1,align:[6,30]},
  {size:41,data:136,ec:18,blocks:2,align:[6,34]},
  {size:45,data:156,ec:20,blocks:2,align:[6,22,38],vbits:0x07c94},
  {size:49,data:194,ec:24,blocks:2,align:[6,24,42],vbits:0x085bc}
];
function makeQrDataUrl(text){
  const bytes=new TextEncoder().encode(String(text||'HAURA'));
  let v=1;
  while(v<QR_VERS.length && bytes.length+2>QR_VERS[v].data)v++;
  if(v>=QR_VERS.length)v=QR_VERS.length-1;
  const spec=QR_VERS[v], size=spec.size;
  const maxBytes=Math.min(bytes.length,spec.data-2);
  const bits=[];
  const pushBits=(val,len)=>{for(let i=len-1;i>=0;i--)bits.push((val>>>i)&1);};
  pushBits(0b0100,4);
  pushBits(maxBytes,8);
  for(let i=0;i<maxBytes;i++)pushBits(bytes[i],8);
  pushBits(0,Math.min(4,spec.data*8-bits.length));
  while(bits.length%8!==0)bits.push(0);
  const codewords=[];
  for(let i=0;i<bits.length;i+=8){
    let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];
    codewords.push(b);
  }
  let padToggle=0;
  while(codewords.length<spec.data){codewords.push(padToggle?0x11:0xec);padToggle^=1;}
  let stream=[];
  if(spec.blocks===1){
    const ec=qrRsEncode(codewords,spec.ec);
    stream=[...codewords,...ec];
  }else{
    const half=spec.data/2;
    const b1=codewords.slice(0,half), b2=codewords.slice(half);
    const e1=qrRsEncode(b1,spec.ec), e2=qrRsEncode(b2,spec.ec);
    for(let i=0;i<half;i++){stream.push(b1[i],b2[i]);}
    for(let i=0;i<spec.ec;i++){stream.push(e1[i],e2[i]);}
  }
  const mod=Array.from({length:size},()=>new Uint8Array(size));
  const res=Array.from({length:size},()=>new Uint8Array(size));
  const set=(r,c,val)=>{if(r>=0&&r<size&&c>=0&&c<size){mod[r][c]=val?1:0;res[r][c]=1;}};
  const finder=(r0,c0)=>{
    for(let r=-1;r<=7;r++)for(let c=-1;c<=7;c++){
      const inOuter=r>=0&&r<=6&&c>=0&&c<=6;
      const inInner=r>=2&&r<=4&&c>=2&&c<=4;
      const onEdge=r===0||r===6||c===0||c===6;
      set(r0+r,c0+c,inOuter&&(onEdge||inInner)?1:0);
    }
  };
  finder(0,0);finder(0,size-7);finder(size-7,0);
  for(const r0 of spec.align)for(const c0 of spec.align){
    if(res[r0][c0])continue;
    for(let r=-2;r<=2;r++)for(let c=-2;c<=2;c++){
      set(r0+r,c0+c,(Math.abs(r)===2||Math.abs(c)===2||(r===0&&c===0))?1:0);
    }
  }
  for(let i=8;i<size-8;i++){set(6,i,i%2===0?1:0);set(i,6,i%2===0?1:0);}
  set(size-8,8,1);
  for(let i=0;i<9;i++){if(i!==6){res[8][i]=1;res[i][8]=1;}}
  for(let i=0;i<8;i++){res[8][size-1-i]=1;res[size-1-i][8]=1;}
  if(spec.vbits){
    for(let i=0;i<18;i++){
      const bit=(spec.vbits>>>i)&1;
      const r=Math.floor(i/3), c=size-11+(i%3);
      set(r,c,bit);set(c,r,bit);
    }
  }
  const bitStream=[];
  for(const b of stream)for(let i=7;i>=0;i--)bitStream.push((b>>>i)&1);
  let idx=0, dir=-1;
  for(let col=size-1;col>0;col-=2){
    if(col===6)col--;
    for(let step=0;step<size;step++){
      const r=dir===-1?(size-1-step):step;
      for(let dx=0;dx<2;dx++){
        const c=col-dx;
        if(!res[r][c]){
          const raw=idx<bitStream.length?bitStream[idx++]:0;
          mod[r][c]=raw^(((r+c)%2===0)?1:0);
        }
      }
    }
    dir*=-1;
  }
  const fmt=0x77c4;
  const fCoords1=[[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  const fCoords2=[[size-1,8],[size-2,8],[size-3,8],[size-4,8],[size-5,8],[size-6,8],[size-7,8],[8,size-8],[8,size-7],[8,size-6],[8,size-5],[8,size-4],[8,size-3],[8,size-2],[8,size-1]];
  for(let i=0;i<15;i++){
    const bit=(fmt>>>(14-i))&1;
    mod[fCoords1[i][0]][fCoords1[i][1]]=bit;
    mod[fCoords2[i][0]][fCoords2[i][1]]=bit;
  }
  const scale=6, margin=4, dim=(size+margin*2)*scale;
  const cv=document.createElement('canvas');
  cv.width=dim;cv.height=dim;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,dim,dim);
  ctx.fillStyle='#082740';
  for(let r=0;r<size;r++)for(let c=0;c<size;c++){
    if(mod[r][c])ctx.fillRect((c+margin)*scale,(r+margin)*scale,scale,scale);
  }
  return cv.toDataURL('image/png');
}

function certVerifyURL(serial){
  const base=location.origin+location.pathname;
  return `${base}?verify=${encodeURIComponent(serial)}`;
}

/* ============================================================================
   VERIFIKASI PUBLIK SERTIFIKAT & KUITANSI DIGITAL (URL PARAMETER)
   ============================================================================ */
async function checkPublicVerification(){
  if(verifyHandled || isOffline())return;
  const params=new URLSearchParams(location.search);
  const serial=(params.get('verify')||'').trim();
  const receiptNo=(params.get('kuitansi')||'').trim();

  if(serial){
    const idx=state.cms?.certIndex||{};
    const rec=idx[serial]||Object.values(idx).find(x=>String(x.serial||'').toLowerCase()===serial.toLowerCase());
    if(!rec)return;
    verifyHandled=true;
    modal('Verifikasi Orisinalitas Sertifikat',`
      <div style="background:#ecfdf5;border:2px solid #059669;border-radius:12px;padding:16px;margin-bottom:14px">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
          <span style="background:#059669;color:#fff;font-weight:800;padding:4px 10px;border-radius:999px;font-size:12px">✓ TERVERIFIKASI ASLI</span>
          <b style="color:#065f46;font-size:15px">HAURA INSTITUTE</b>
        </div>
        <p style="margin:0 0 10px;color:#064e3b;font-size:14px;line-height:1.5">
          <b>Pernyataan Resmi Haura Institute:</b> Sertifikat digital ini adalah <b>BENAR, SAH, dan tercatat resmi</b> dalam pangkalan data Haura Institute dengan rincian sebagai berikut:
        </p>
        <table style="width:100%;font-size:13px;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden">
          <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569;width:38%">Nomor Sertifikat</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${esc(rec.serial)}</b></td></tr>
          <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Nama Pemilik</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${esc(rec.name)}</b></td></tr>
          <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Instansi</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5">${esc(rec.institution||'-')}</td></tr>
          <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Program Pelatihan</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${esc(rec.course)}</b></td></tr>
          <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Predikat</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${esc(rec.predicate||'Memuaskan')}</b></td></tr>
          <tr><td style="padding:7px 10px;color:#475569">Tanggal Terbit</td><td style="padding:7px 10px">${esc(rec.issuedDate||'-')}</td></tr>
        </table>
      </div>
      ${rec.backContent?`
        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:12px;font-size:13px">
          <b style="color:#082740;display:block;margin-bottom:6px">${esc(rec.backTitle||'Kompetensi Lulusan')}:</b>
          <div style="white-space:pre-line;line-height:1.5;color:#1e293b">${esc(rec.backContent)}</div>
        </div>
      `:''}
      ${rec.imagePath?`
        <div style="text-align:center;margin-bottom:10px">
          <p style="font-size:13px;font-weight:700;margin:0 0 8px">Halaman Depan Sertifikat Digital Resmi:</p>
          <img src="./assets/logo.png" data-file="${esc(rec.imagePath)}" alt="Sertifikat ${esc(rec.name)}" style="width:100%;border-radius:10px;border:1px solid #cbd5e1;box-shadow:0 4px 12px rgba(0,0,0,.08)">
        </div>
      `:''}
      ${rec.backImagePath?`
        <div style="text-align:center">
          <p style="font-size:13px;font-weight:700;margin:0 0 8px">Halaman Belakang (Kompetensi Lulusan):</p>
          <img src="./assets/logo.png" data-file="${esc(rec.backImagePath)}" alt="Kompetensi ${esc(rec.name)}" style="width:100%;border-radius:10px;border:1px solid #cbd5e1;box-shadow:0 4px 12px rgba(0,0,0,.08)">
        </div>
      `:''}
    `);
    return;
  }

  if(receiptNo && B?.verifyReceipt){
    verifyHandled=true;
    try{
      const res = await B.verifyReceipt(receiptNo);
      if(res?.valid && res.receipt){
        showReceiptVerificationResult(res.receipt);
      }
    }catch{}
  }
}

function showReceiptVerificationResult(r){
  modal('Verifikasi Keaslian Kuitansi',`
    <div style="background:#ecfdf5;border:2px solid #059669;border-radius:12px;padding:16px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
        <span style="background:#059669;color:#fff;font-weight:800;padding:4px 10px;border-radius:999px;font-size:12px">✓ KUITANSI SAH</span>
        <b style="color:#065f46">${esc(r.receiptNumber)}</b>
      </div>
      <table style="width:100%;font-size:13px;border-collapse:collapse;background:#fff;border-radius:8px;overflow:hidden">
        <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Nama Pembayar</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${esc(r.participantName||'-')}</b></td></tr>
        <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Program / Keperluan</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5">${esc(r.programTitle||'-')} (${esc(r.label||'-')})</td></tr>
        <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Metode</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${r.method==='cash'?'Tunai (Cash)':'Transfer / QRIS'}</b></td></tr>
        <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Nominal Dibayar</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b style="color:#087b4b">${money(r.amount)}</b></td></tr>
        <tr><td style="padding:7px 10px;border-bottom:1px solid #d1fae5;color:#475569">Sisa Tagihan</td><td style="padding:7px 10px;border-bottom:1px solid #d1fae5"><b>${money(r.remainingBalance||0)}</b></td></tr>
        <tr><td style="padding:7px 10px;color:#475569">Tanggal Sah</td><td style="padding:7px 10px">${date(r.confirmedAt)}</td></tr>
      </table>
    </div>
  `);
}

function openReceiptCheckModal(){
  ready();
  modal('Cek Keaslian Kuitansi Haura Institute',`
    <form data-form="verify-receipt-form">
      ${field('Masukkan Nomor Seri Kuitansi','receiptNumber','text','','required placeholder="Contoh: KWT/HI/202611/0001"')}
      ${submit('Periksa Kuitansi','green')}
    </form>
  `);
}

function openReceiptWindow(receiptData){
  const html = HauraFinance.buildReceiptHtml(receiptData, state.cms);
  const w = window.open('', '_blank', 'noopener');
  if(w){
    w.document.open();
    w.document.write(html);
    w.document.close();
  }else{
    modal(`Kuitansi ${esc(receiptData.receiptNumber||'')}`,`
      <iframe title="Kuitansi" srcdoc="${esc(html)}" style="width:100%;height:70vh;border:1px solid #cbd5e1;border-radius:8px"></iframe>
    `);
  }
}

/* ============================================================================
   SLIDER GALERI BANNER BERANDA (AUTO-FIT)
   ============================================================================ */
function renderTopBannerSlider(){
  const wrap = $('#top-banner-slider');
  const track = $('#banner-track');
  const dots = $('#banner-dots');
  if(!wrap || !track || !dots) return;
  const banners = Array.isArray(state.cms.banners) ? state.cms.banners.filter(b=>b && b.imagePath) : [];
  if(!banners.length || isOffline()){
    wrap.hidden = true;
    clearInterval(bannerTimer);
    bannerTimer = null;
    return;
  }
  wrap.hidden = false;
  if(bannerIdx >= banners.length) bannerIdx = 0;
  track.innerHTML = banners.map((b,i)=>`
    <div class="banner-slide" style="display:${i===bannerIdx?'flex':'none'};align-items:center;justify-content:center;flex-direction:column;background:#082740;border-radius:14px;overflow:hidden;position:relative;min-height:180px;max-height:360px">
      <img src="./assets/logo.png" data-file="${esc(b.imagePath)}" alt="${esc(b.title||'Kegiatan Haura Institute')}" style="width:100%;max-height:340px;object-fit:contain;display:block;background:#061c2e">
      ${(b.title||b.caption)?`
        <div style="width:100%;background:rgba(8,39,64,.92);color:#fff;padding:8px 14px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div><b>${esc(b.title||'')}</b> ${b.caption?`<span style="opacity:.85">— ${esc(b.caption)}</span>`:''}</div>
          <small style="opacity:.75">${i+1} / ${banners.length}</small>
        </div>
      `:''}
    </div>
  `).join('');
  dots.innerHTML = banners.map((_,i)=>`<button type="button" class="banner-dot ${i===bannerIdx?'active':''}" data-action="banner-goto" data-idx="${i}" aria-label="Slide ${i+1}"></button>`).join('');
  hydrate();

  clearInterval(bannerTimer);
  if(banners.length > 1){
    bannerTimer = setInterval(() => {
      if($('#landing-view')?.hidden || $('#modal')?.open) return;
      bannerIdx = (bannerIdx + 1) % banners.length;
      renderTopBannerSlider();
    }, 5500);
  }
}

/* ============================================================================
   CELENGAN AMAL (PUBLIK & DONASI)
   ============================================================================ */
function renderPublicCharity(){
  const sec = $('#public-charity');
  if(!sec) return;
  const ch = state.cms.charity || {};
  if(isOffline() || ch.enabled === false){
    sec.hidden = true;
    return;
  }
  sec.hidden = false;
  const recap = HauraFinance.calculateCharityRecap(state.donations, ch);
  const recentConfirmed = (state.donations || []).filter(d=>d.status==='confirmed'||d.status==='distributed').slice(0,5);
  sec.innerHTML = `
    <div class="panel-heading">
      <h2>${esc(ch.title || 'Celengan Amal Haura Institute')}</h2>
      <span class="pill" style="background:#dcfce7;color:#166534">Transparansi Sosial</span>
    </div>
    <p style="margin-top:0">${esc(ch.description || 'Dana sosial untuk kegiatan kemanusiaan, santunan, dan bakti kesehatan masyarakat.')}</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px">
      <div class="card" style="padding:12px;background:#f0fdf4;border:1px solid #bbf7d0"><small style="color:#166534">Total Amal Terkumpul</small><div style="font-size:18px;font-weight:800;color:#087b4b;margin-top:4px">${money(recap.collected)}</div></div>
      <div class="card" style="padding:12px"><small class="muted">Telah Tersalurkan</small><div style="font-size:18px;font-weight:800;color:#082740;margin-top:4px">${money(recap.distributed)}</div></div>
      <div class="card" style="padding:12px;background:#fffbeb;border:1px solid #fde68a"><small style="color:#92400e">Saldo Siap Salur</small><div style="font-size:18px;font-weight:800;color:#b45309;margin-top:4px">${money(recap.balance)}</div></div>
    </div>
    <div class="row" style="gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
      <button type="button" class="button green" data-action="open-charity">Isi Celengan Amal Sekarang</button>
      <small class="muted">Setiap donasi diverifikasi & dicatat secara transparan.</small>
    </div>
    ${recentConfirmed.length ? `
      <div style="font-size:13px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px">
        <b>Catatan Mutasi Terbaru:</b>
        ${recentConfirmed.map(d=>`<div style="padding:4px 0;border-bottom:1px dashed #e2e8f0">
          ${d.status==='distributed'
            ? `<span style="color:#9f1734;font-weight:700">[Penyaluran] -${money(d.amount)}</span> — ${esc(d.distributionTarget||d.note||'Penyaluran Sosial')}`
            : `<span style="color:#087b4b;font-weight:700">[Masuk] +${money(d.amount)}</span> dari <b>${esc(d.donorName||'Hamba Allah')}</b>`
          } <small class="muted">(${date(d.confirmedAt||d.createdAt)})</small>
        </div>`).join('')}
      </div>
    ` : ''}
  `;
}

function openCharityModal(){
  ready();
  const ch = state.cms.charity || {};
  modal(ch.title || 'Celengan Amal Haura Institute',`
    <p style="font-size:14px">${esc(ch.description || 'Salurkan infak/sedekah terbaik Anda melalui rekening/QRIS resmi Haura Institute.')}</p>
    ${paymentInstructionBox()}
    <form data-form="submit-charity">
      ${field('Nama Donatur (boleh isi "Hamba Allah")','donorName','text',profile?.fullTitleName||profile?.name||'Hamba Allah','required maxlength="120"')}
      ${field('Nominal Amal (Rp)','amount','number','25000','required min="1000" step="1000"')}
      ${area('Doa / Pesan Kebaikan (opsional)','note','','maxlength="300"')}
      ${field('Bukti Transfer / QRIS','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
      ${submit('Kirim Konfirmasi Amal','green')}
    </form>
  `);
}

function applyBrandLogos(){
  const logoPath=state.cms.logoPath||'';
  const headerLogo=$('#header-logo');
  const heroLogo=$('#hero-logo');
  if(logoPath && B?.storageConfigured && !isOffline()){
    B.fileURL(logoPath).then(u=>{
      if(state.cms.logoPath!==logoPath)return;
      if(headerLogo)headerLogo.src=u;
      if(heroLogo)heroLogo.src=u;
      certImages.main=u;
    }).catch(()=>{});
  }else{
    if(headerLogo)headerLogo.src='./assets/logo.png';
    if(heroLogo)heroLogo.src='./assets/logo.png';
    certImages.main='./assets/logo.png';
  }
}

function showLanding(){
  stopEvalCountdown();
  activeEvalSession=null;
  $('#landing-view').hidden=false;
  $('#portal-view').hidden=true;
  if($('#subscription-lock-view')) $('#subscription-lock-view').hidden=true;
}

function renderSubscriptionLockScreen(gate){
  $('#landing-view').hidden=true;
  $('#portal-view').hidden=true;
  const lockView = $('#subscription-lock-view');
  if(!lockView) return;
  lockView.hidden = false;
  const offline = isOffline();
  const pendingAcc = state.accessPayments.find(p => p.status === 'pending');
  const rejectedAcc = state.accessPayments.find(p => p.status === 'rejected');
  const expText = gate.expiresAtMs > 0
    ? `Masa aktif berakhir pada: <b>${new Date(gate.expiresAtMs).toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'})}</b>`
    : 'Akun Anda belum memiliki paket langganan akses aktif.';

  lockView.innerHTML = `
    <div class="panel" style="max-width:640px;margin:24px auto;border-top:5px solid #d97706">
      <span class="eyebrow" style="background:#fef3c7;color:#92400e">PAKET AKSES PORTAL DIPERLUKAN</span>
      <h2 style="margin:8px 0">${esc(gate.packageName || 'Akses Portal & Modul Haura Institute')}</h2>
      <p style="font-size:14.5px;line-height:1.55">
        Halo <b>${esc(profile?.fullTitleName||profile?.name||me?.email)}</b>, admin telah mengaktifkan sistem langganan akses portal.
        ${expText}
      </p>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px;margin:14px 0">
        <div>Biaya Langganan: <b style="font-size:18px;color:#087b4b">${money(gate.price)}</b> / <b>${gate.durationDays} Hari</b></div>
        <small class="muted">Mencakup akses penuh ke seluruh Buku Digital, Program Pelatihan, Bimbingan UKOM, PMK, dan Sertifikat.</small>
      </div>
      ${offline ? `
        <div style="background:#fef2f2;border:1px solid #fecaca;padding:12px;border-radius:8px;color:#991b1b;font-size:13.5px">
          <b>Perangkat Sedang Offline:</b> Masa aktif langganan Anda telah habis atau belum aktif. Hubungkan ke internet untuk melakukan perpanjangan akses.
        </div>
      ` : (pendingAcc ? `
        <div style="background:#fffbeb;border:1px solid #fde68a;padding:12px;border-radius:8px;color:#78350f">
          <b>Pembayaran Paket Akses Sedang Diverifikasi Admin.</b><br>
          <small>Nominal: ${money(pendingAcc.amount)} · Dikirim: ${date(pendingAcc.createdAt)}</small>
        </div>
      ` : `
        ${rejectedAcc ? `<p><span class="status rejected">Pembayaran sebelumnya ditolak${rejectedAcc.note?': '+esc(rejectedAcc.note):''}</span></p>` : ''}
        ${paymentInstructionBox()}
        <form data-form="subscribe-access">
          ${field('Upload Bukti Pembayaran Paket Akses','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
          ${submit('Kirim Bukti Aktivasi Paket Akses','green')}
        </form>
      `)}
      <div class="row" style="gap:8px;margin-top:16px;flex-wrap:wrap">
        <button type="button" class="button small" data-action="refresh-auth">Periksa Status Aktivasi</button>
        <button type="button" class="button small ghost" data-action="logout">Keluar Akun</button>
      </div>
    </div>
  `;
  hydrate();
}

function publicRender(){
  const offline = isOffline();
  const paidPrograms=state.programs.filter(p=>(!p.kind||p.kind==='training')&&HauraFinance.programFee(p)>0);
  const sig = JSON.stringify({
    offline,
    cms: {t:state.cms.logoText,l:state.cms.logoPath,wt:state.cms.welcomeTitle,wx:state.cms.welcomeText,vu:state.cms.videoUrl,vp:state.cms.videoPath,bn:state.cms.banners,ch:state.cms.charity},
    programs: paidPrograms.map(p=>[p.id,p.title,p.description,p.totalFee,p.minDownPayment]),
    news: state.news.map(n=>[n.id,n.title,n.content,n.createdAt]),
    donationsCount: state.donations.length
  });
  if(!shouldRender('public', sig)) return;

  if($('#brand-text')) $('#brand-text').textContent=state.cms.logoText||'HAURA';
  applyBrandLogos();
  renderTopBannerSlider();
  renderPublicCharity();
  if(B?.configured){
    if($('#hero-title')) $('#hero-title').textContent=state.cms.welcomeTitle;
    if($('#hero-description')) $('#hero-description').textContent=state.cms.welcomeText;
  }

  const video=$('#hero-video'), iframe=$('#hero-iframe'), logo=$('#hero-logo');
  const drivePath=!offline ? (state.cms.videoPath||'') : '';
  const rawUrl=(!offline && !drivePath) ? safeURL(state.cms.videoUrl) : '';
  const ytUrl=rawUrl ? youtubeEmbedURL(rawUrl) : '';
  const driveUrl=rawUrl ? driveEmbedURL(rawUrl) : '';
  const directUrl=(rawUrl && !ytUrl && !driveUrl) ? rawUrl : '';

  if(drivePath && B?.storageConfigured){
    if(iframe){iframe.hidden=true;iframe.removeAttribute('src');}
    B.fileURL(drivePath).then(u=>{
      if(state.cms.videoPath!==drivePath)return;
      if(video){
        if(video.getAttribute('src')!==u)video.src=u;
        video.autoplay=true;video.loop=true;video.muted=true;
        video.hidden=false;
        video.play?.().catch(()=>{});
      }
      if(logo) logo.hidden=true;
    }).catch(()=>{});
  }else if(ytUrl && iframe){
    if(video){video.pause();video.removeAttribute('src');video.hidden=true;}
    if(iframe.getAttribute('src')!==ytUrl)iframe.src=ytUrl;
    iframe.hidden=false;
    if(logo) logo.hidden=true;
  }else if(driveUrl && iframe){
    if(video){video.pause();video.removeAttribute('src');video.hidden=true;}
    if(iframe.getAttribute('src')!==driveUrl)iframe.src=driveUrl;
    iframe.hidden=false;
    if(logo) logo.hidden=true;
  }else if(directUrl){
    if(iframe){iframe.hidden=true;iframe.removeAttribute('src');}
    if(video){
      if(video.getAttribute('src')!==directUrl)video.src=directUrl;
      video.autoplay=true;video.loop=true;video.muted=true;
      video.hidden=false;
      video.play?.().catch(()=>{});
    }
    if(logo) logo.hidden=true;
  }else{
    if(video){video.pause();video.removeAttribute('src');video.hidden=true;}
    if(iframe){iframe.hidden=true;iframe.removeAttribute('src');}
    if(logo) logo.hidden=false;
  }

  if($('#public-programs')) $('#public-programs').innerHTML=offline
    ? empty('Mode offline aktif. Silakan klik "Masuk Portal" untuk membaca Buku Digital yang sudah tersimpan di perangkat Anda.')
    : (paidPrograms.length ? paidPrograms.map(p=>{
        const fee=HauraFinance.programFee(p), minDp=HauraFinance.programMinDp(p);
        return `<details><summary>${esc(p.title)} · <b>${money(fee)}</b></summary><p>${esc(p.description)}</p><div class="row spread" style="align-items:center;gap:8px;flex-wrap:wrap"><span class="price">Biaya: <b>${money(fee)}</b> · Min. Daftar: <b>${money(minDp)}</b></span><button class="button small" data-action="enroll" data-id="${esc(p.id)}">Daftar Pelatihan</button></div></details>`;
      }).join(''):empty('Belum ada program tersedia.'));

  if($('#public-news')) $('#public-news').innerHTML=offline
    ? empty('Berita & pengumuman memerlukan koneksi internet.')
    : (state.news.length?state.news.map(n=>`<details><summary>${esc(n.title)}</summary><p>${esc(n.content)}</p><small class="muted">${date(n.createdAt)}</small></details>`).join(''):empty('Belum ada informasi terbaru.'));
}

function navRender(){
  const navEl = $('#auth-nav');
  if(!navEl) return;
  const offline = isOffline();
  if(!me){
    navEl.innerHTML = offline
      ? '<button class="button light compact" data-action="login">Masuk Offline (Buku)</button>'
      : '<button class="button ghost compact" data-action="login">Masuk Portal</button><button class="button light compact" data-action="register">Pendaftaran</button>';
    return;
  }
  const displayName = esc(profile?.fullTitleName||profile?.name||me.email);
  if(offline){
    navEl.innerHTML = `
      <span class="muted" style="color:#fcd34d">● Mode Offline · ${displayName}</span>
      <button class="button light compact" data-action="dashboard">Buku Digital</button>
      <button class="button ghost compact" data-action="logout">Keluar</button>
    `;
    return;
  }
  navEl.innerHTML=`
    <span class="muted" style="color:#d2e2e8">${displayName}</span>
    <button class="button light compact" data-action="dashboard">Dashboard</button>
    <button class="button ghost compact" data-action="edit-biodata">Biodata</button>
    <button class="button ghost compact" data-action="id-card">ID Card</button>
    <button class="button ghost compact" data-action="offline-pass">Sandi Offline</button>
    <button class="button ghost compact" data-action="change-password">Password</button>
    <button class="button ghost compact" data-action="logout">Keluar</button>
  `;
}

const memberTabs=[['catalog','Program'],['evaluations','Evaluasi'],['modules','Buku Digital'],['ukom','Bimbingan UKOM'],['pmk','Praktik Mandiri (PMK)'],['baju','PO Baju Kesehatan'],['alkes','Order Alkes & BMHP'],['certificates','Sertifikat'],['chat','Diskusi & Bimbingan']];
const adminTabs=[['finance','Keuangan'],['evaluations-admin','Evaluasi Digital'],['validation','Peserta & Angkatan'],['cms','CMS, Banner & Amal'],['modules-admin','Buku & Fisik'],['ukom-admin','Bimbingan UKOM'],['pmk-admin','Bimbingan PMK'],['baju-admin','PO Baju Kesehatan'],['alkes-admin','Katalog & Order Alkes'],['cert-admin','Sertifikat & Cetak'],['chat-admin','Diskusi SBAR']];

function tabsRender(force=false){
  const offline = isOffline();
  const pendingUsers=state.users.filter(u=>u.status==='pending').length;
  let pendingFinance=0;
  for(const e of state.enrollments)for(const p of (e.payments||[]))if(p.status==='pending')pendingFinance++;
  for(const cp of state.chatPayments)if(cp.status==='pending')pendingFinance++;
  for(const ap of state.accessPayments)if(ap.status==='pending')pendingFinance++;
  for(const ord of state.alkesOrders)if(ord.status==='pending')pendingFinance++;
  const pendingCharity = state.donations.filter(d=>d.status==='pending').length;

  const list = offline ? [['modules','Buku Digital (Offline)']] : (admin?adminTabs:memberTabs);
  const sig = JSON.stringify({offline, admin, tab, pendingUsers, pendingFinance, pendingCharity});
  if(!shouldRender('tabs', sig, force)) return;

  $('#tabs').innerHTML=list.map(([id,label])=>{
    let badge='';
    if(!offline && id==='validation'&&pendingUsers)badge=`<span class="badge">${pendingUsers}</span>`;
    if(!offline && id==='finance'&&pendingFinance)badge=`<span class="badge">${pendingFinance}</span>`;
    if(!offline && id==='cms'&&pendingCharity)badge=`<span class="badge">${pendingCharity}</span>`;
    return `<button data-action="tab" data-id="${id}" aria-selected="${tab===id}">${label}${badge}</button>`;
  }).join('');
}

function dashboard(){
  if(!me) return loginForm();
  const offline = isOffline();
  if(offline) tab = 'modules';
  resetRenderHashes();

  if(profile && !admin && profile.status==='approved'){
    const gate = getAccessCheck();
    if(gate.blocked){
      renderSubscriptionLockScreen(gate);
      return;
    }
  }

  if($('#subscription-lock-view')) $('#subscription-lock-view').hidden=true;
  $('#landing-view').hidden=true;
  $('#portal-view').hidden=false;
  const displayName=profile?.fullTitleName||profile?.name||me.email;
  const gateInfo = getAccessCheck();
  $('#portal-heading').innerHTML=`<div class="row spread" style="align-items:center;gap:14px;margin-bottom:8px;flex-wrap:wrap">
    <div class="row" style="align-items:center;gap:14px">
      ${img(profile?.photoPath,'avatar','Foto '+esc(displayName))}
      <div>
        <span class="eyebrow green">${offline?'MODE OFFLINE · BUKU DIGITAL':(admin?'PUSAT KENDALI ADMIN':'PORTAL PESERTA')}</span>
        <h2 style="margin:2px 0">${esc(displayName)}</h2>
        <p class="muted" style="margin:0">${profile?.institution?esc(profile.institution):''}${profile?.batch?` · <b>${esc(profile.batch)}</b>`:''}${gateInfo.daysLeft?` · <span style="color:#087b4b">Akses Aktif (${gateInfo.daysLeft} hari tersisa)</span>`:''}</p>
      </div>
    </div>
    ${offline ? `
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <span class="pill" style="background:#fef3c7;color:#92400e">Offline: Hanya Buku Digital yang Aktif</span>
      </div>
    ` : `
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="button small" data-action="edit-biodata">Lengkapi / Edit Biodata</button>
        <button type="button" class="button small green" data-action="id-card">Cetak ID Card</button>
      </div>
    `}
  </div>`;
  hydrate();
  if(!profile){$('#tabs').innerHTML='';$('#portal-content').innerHTML='<p>Profil tidak ditemukan.</p>';return;}
  if(!admin&&(profile.status!=='approved')){
    $('#tabs').innerHTML='';$('#portal-content').innerHTML=`<h2>Status Akun</h2><p>${status(profile.status)}</p><p class="muted">Akun Anda sedang dalam proses aktivasi admin. Silakan lengkapi biodata dan pas foto Anda.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="button" data-action="refresh-auth">Periksa Status</button><button class="button green" data-action="edit-biodata">Lengkapi Biodata & Foto</button></div>`;return;
  }
  tabsRender(true);
  renderTab(true);
}

function renderTab(fresh=false){
  if($('#portal-view').hidden||!profile)return;
  if(isOffline() && tab !== 'modules'){
    tab = 'modules';
    tabsRender(true);
  }
  if(tab==='catalog')renderCatalog(fresh);
  if(tab==='evaluations')renderMemberEvaluations(fresh);
  if(tab==='evaluations-admin'&&fresh)renderEvaluationsAdmin();
  if(tab==='finance'&&admin)renderFinanceAdmin(fresh);
  if(tab==='validation')renderValidation(fresh);
  if(tab==='modules')renderMemberModules(fresh);
  if(tab==='ukom')renderMemberUKOM(fresh);
  if(tab==='pmk')renderMemberPMK(fresh);
  if(tab==='baju')renderMemberBaju(fresh);
  if(tab==='alkes')renderMemberAlkes(fresh);
  if(tab==='certificates')renderMemberCertificates(fresh);
  if(tab==='cms'&&fresh)renderCMS();
  if(tab==='modules-admin'&&fresh)renderModuleAdmin();
  if(tab==='ukom-admin')renderUKOMAdmin(fresh);
  if(tab==='pmk-admin')renderPMKAdmin(fresh);
  if(tab==='baju-admin')renderBajuAdmin(fresh);
  if(tab==='alkes-admin')renderAlkesAdmin(fresh);
  if(tab==='cert-admin'&&fresh)renderCertificateEditor();
  if(tab==='chat')renderMemberChatAndAlkes(fresh);
  if(tab==='chat-admin')renderAdminChat(fresh);
  hydrate();
}

function refreshSection(force=false){
  if(!me||!profile)return;
  if(activeEvalSession && !force)return;
  if(!admin && profile.status==='approved'){
    const gate = getAccessCheck();
    if(gate.blocked){
      renderSubscriptionLockScreen(gate);
      return;
    }else if($('#subscription-lock-view') && !$('#subscription-lock-view').hidden){
      dashboard();
      return;
    }
  }
  if(!admin&&(profile.status!=='approved'))return;
  if(isOffline()){
    if(tab !== 'modules'){ tab = 'modules'; tabsRender(true); }
    renderMemberModules(force);
    return;
  }
  if(admin) tabsRender(force);
  if(['catalog','evaluations','finance','validation','modules','ukom','pmk','baju','alkes','certificates','chat'].includes(tab)) renderTab(force);
  if(tab==='ukom-admin') renderUKOMAdmin(force);
  if(tab==='pmk-admin') renderPMKAdmin(force);
  if(tab==='baju-admin') renderBajuAdmin(force);
  if(tab==='alkes-admin') renderAlkesAdmin(force);
  if(tab==='chat-admin') renderChatUsers(force);
}

function stopPrivate(){
  stopEvalCountdown();
  activeEvalSession=null;
  $('#portal-content').innerHTML='';
  $('#portal-heading').innerHTML='';
  $('#tabs').innerHTML='';
  resetRenderHashes();
  subscriptions.forEach(s=>s());subscriptions=[];
  ownStop?.();ownStop=null;
  chatStop?.();chatStop=null;
  state.users=[];state.enrollments=[];state.chatPayments=[];state.accessPayments=[];state.alkesOrders=[];state.ebooks=[];state.certificates=[];state.expenses=[];state.messages=[];state.evaluations=[];state.evaluationSubmissions=[];
  targetChat='';alkesCart={};bajuCart={};
  B?.clearFiles();
  applyBrandLogos();
}
function listen(c,filters,key,extra){
  subscriptions.push(B.watch(c,filters,rows=>{
    state[key]=rows;
    extra?.(rows);
    scheduleRefreshSection();
  },fail));
}
function startPrivate(){
  subscriptions.forEach(s=>s());subscriptions=[];
  if(isOffline()){
    if(me?.uid){
      loadOfflineEbooks(me.uid).then(rows=>{
        state.ebooks = rows;
        refreshSection(true);
      });
    }
    return;
  }
  if(!profile||(!admin&&(profile.status!=='approved')))return;
  const own=[B.F.where('userId','==',me.uid)];
  if(admin){
    listen('users',[],'users');
    listen('expenses',[],'expenses');
  }
  listen('enrollments',admin?[]:own,'enrollments');
  listen('chatPayments',admin?[]:own,'chatPayments');
  listen('accessPayments',admin?[]:own,'accessPayments');
  listen('alkesOrders',admin?[]:own,'alkesOrders');
  listen('certificates',admin?[]:own,'certificates');
  listen('evaluations',[],'evaluations');
  listen('evaluationSubmissions',admin?[]:own,'evaluationSubmissions');
  if(admin){
    listen('ebooks',[],'ebooks', rows => syncOfflineEbooks(me.uid, rows));
  } else {
    let all=[], mine=[];
    subscriptions.push(B.watch('ebooks',[B.F.where('userId','==','all')],rows=>{
      all=rows;
      state.ebooks=[...all,...mine];
      syncOfflineEbooks(me.uid, state.ebooks);
      scheduleRefreshSection();
    },fail));
    subscriptions.push(B.watch('ebooks',own,rows=>{
      mine=rows;
      state.ebooks=[...all,...mine];
      syncOfflineEbooks(me.uid, state.ebooks);
      scheduleRefreshSection();
    },fail));
  }
}

async function enterOfflineSession(savedAccount){
  stopPrivate();
  me = {uid: savedAccount.uid, email: savedAccount.email, offline: true};
  profile = savedAccount.profile;
  admin = Boolean(savedAccount.admin);
  tab = 'modules';
  navRender();
  state.ebooks = await loadOfflineEbooks(savedAccount.uid);
  dashboard();
}

async function handleSession(user){
  const epoch=++session;
  if(!user && isOffline()){
    const saved = OfflineAuth.getActiveAccount();
    if(saved){
      await enterOfflineSession(saved);
      return;
    }
  }
  stopPrivate();me=user;profile=null;admin=false;navRender();
  if(!user){showLanding();return;}
  if(isOffline()){
    const saved = OfflineAuth.all()[user.uid];
    if(saved){
      await enterOfflineSession(saved);
      return;
    }
  }
  try{
    const token=await B.F.getIdTokenResult(user);if(epoch!==session)return;admin=token.claims.admin===true;
    ownStop=B.F.onSnapshot(B.F.doc(B.dbInstance(),'users',user.uid),snap=>{
      if(epoch!==session)return;const old=profile;profile=snap.exists()?{id:snap.id,...snap.data()}:null;
      if(profile) OfflineAuth.saveSession({uid:user.uid, email:user.email, profile, admin, gate: state.cms.subscriptionGate});
      if(profile?.status!=='approved'&&!admin){subscriptions.forEach(s=>s());subscriptions=[];chatStop?.();chatStop=null;B.clearFiles();}
      navRender();
      if(!old||old.status!==profile?.status||old.chatAccess!==profile?.chatAccess||old.accessStatus!==profile?.accessStatus||old.accessExpiresAtMs!==profile?.accessExpiresAtMs||old.photoPath!==profile?.photoPath||old.fullTitleName!==profile?.fullTitleName||old.batch!==profile?.batch){
        startPrivate();
        if(!registering){
          tab = isOffline() ? 'modules' : (admin?'finance':'catalog');
          dashboard();
        }
      }
    },fail);
    profile=await B.read('users',user.uid);if(epoch!==session)return;
    if(profile) OfflineAuth.saveSession({uid:user.uid, email:user.email, profile, admin, gate: state.cms.subscriptionGate});
    startPrivate();
    tab = isOffline() ? 'modules' : (admin?'finance':'catalog');
    navRender();
    if(!registering)dashboard();
  }catch(e){fail(e);}
}

function offlineLoginForm(){
  const accounts = OfflineAuth.listAccounts();
  if(!accounts.length){
    modal('Login Offline Belum Tersedia',`
      <div style="background:#fffbeb;border:1px solid #fde68a;padding:14px;border-radius:10px;color:#78350f">
        <b>Belum ada akun tersimpan di perangkat ini.</b>
        <p style="margin:8px 0 0;font-size:14px">Untuk keamanan, silakan masuk (login) satu kali saat perangkat terhubung ke internet agar akun dan buku digital Anda tersimpan otomatis untuk akses offline.</p>
      </div>
    `);
    return;
  }
  const hasPassword = accounts.some(a => Boolean(a.passHash));
  const defaultEmail = accounts[0]?.email || '';
  const accountOptions = accounts.map(a => `<option value="${esc(a.email)}">${esc(a.profile?.fullTitleName||a.profile?.name||a.email)} (${esc(a.email)})</option>`).join('');
  modal('Masuk Portal (Mode Offline)',`
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:10px;margin-bottom:14px;font-size:13.5px;color:#166534">
      <b>Mode Offline Aktif:</b> Anda dapat masuk menggunakan akun yang sudah tersimpan di perangkat ini untuk membaca <b>Buku Digital</b>. Fitur lain tetap terkunci sampai internet terhubung.
    </div>
    <form data-form="offline-login">
      ${accounts.length > 1
        ? `<div class="field"><label for="offline-acc-select">Pilih Akun Tersimpan</label><select id="offline-acc-select" name="email">${accountOptions}</select></div>`
        : field('Email Akun Terdaftar','email','email',defaultEmail,'required autocomplete="username"')
      }
      ${hasPassword
        ? field('Password Offline','offlinePassword','password','','placeholder="Masukkan Password Offline"')
        : '<p class="muted" style="font-size:13px;margin:0 0 12px">Perangkat terverifikasi. Klik tombol di bawah untuk langsung membuka Buku Digital offline.</p>'
      }
      ${submit('Masuk & Buka Buku Digital Offline','green')}
    </form>
  `);
}

function openOfflinePasswordModal(){
  ready();
  if(!me || !profile) throw new Error('Silakan masuk terlebih dahulu.');
  const rec = OfflineAuth.all()[me.uid];
  modal('Atur Password Login Offline',`
    <p style="font-size:14px">Password ini digunakan saat Anda masuk ke portal dalam keadaan <b>offline (tanpa internet)</b> untuk membaca Buku Digital di perangkat ini.</p>
    ${rec?.passHash ? '<p style="color:#087b4b;font-size:13px"><b>✓ Password Offline sudah aktif pada perangkat ini.</b></p>' : ''}
    <form data-form="set-offline-password">
      ${field('Password Offline Baru (minimal 4 karakter)','newOfflinePass','password','','required minlength="4" maxlength="64"')}
      ${field('Ulangi Password Offline','confirmOfflinePass','password','','required minlength="4" maxlength="64"')}
      ${submit('Simpan Password Offline','green')}
    </form>
  `);
}

function builtinAccountForm(mode='login'){
  const isReg = mode === 'register';
  return `
    <form data-form="${isReg ? 'builtin-register' : 'builtin-login'}">
      ${isReg ? field('Nama Lengkap (dengan gelar jika ada)','name','text','','required maxlength="140" placeholder="Contoh: Ns. Ahmad Fudhali, S.Kep."') : ''}
      ${isReg ? field('Instansi / Rumah Sakit / Kampus','institution','text','','required maxlength="140"') : ''}
      ${isReg ? field('No. WhatsApp Aktif','phone','text','','required maxlength="30" placeholder="08xxxxxxxxxx"') : ''}
      ${field('Email Aktif','email','email','','required autocomplete="username" placeholder="nama@email.com"')}
      ${field('Password','password','password','','required minlength="6" maxlength="64" autocomplete="'+(isReg?'new-password':'current-password')+'"')}
      ${submit(isReg ? 'Daftar Akun Peserta' : 'Masuk Portal', 'green')}
    </form>
    <p style="margin:12px 0 0;font-size:13px;text-align:center">
      ${isReg
        ? 'Sudah punya akun? <button type="button" class="button small ghost" data-action="login">Masuk di sini</button>'
        : 'Belum punya akun? <button type="button" class="button small ghost" data-action="register">Daftar Peserta Baru</button>'
      }
    </p>
  `;
}

function loginForm(){
  if(isOffline()) return offlineLoginForm();
  if(B?.configured && typeof B.accountFrame === 'function'){
    modal('Masuk Portal', B.accountFrame('login'));
    return;
  }
  modal('Masuk Portal', builtinAccountForm('login'));
}
function registerForm(){
  if(isOffline()) throw new Error('Pendaftaran peserta baru memerlukan koneksi internet.');
  if(B?.configured && typeof B.accountFrame === 'function'){
    modal('Pendaftaran Peserta', B.accountFrame('register'));
    return;
  }
  modal('Pendaftaran Peserta', builtinAccountForm('register'));
}

/* ============================================================================
   BIODATA LENGKAP & CETAK ID CARD PESERTA
   ============================================================================ */
function openBiodataModal(targetUid=null){
  const isSelf=!targetUid||targetUid===me.uid;
  const u=isSelf?profile:state.users.find(x=>x.id===targetUid);
  if(!u)throw new Error('Data pengguna tidak ditemukan.');
  modal(isSelf?'Biodata Lengkap Peserta':'Edit Biodata Peserta',`
    <form data-form="save-biodata" data-uid="${esc(u.id)}">
      ${field('Pas Foto Resmi (JPG/PNG/WebP, maks 5 MB)','photo','file','','accept="image/jpeg,image/png,image/webp"')}
      ${field('Nama Lengkap (tanpa gelar)','name','text',u.name||'','required maxlength="120"')}
      ${field('Nama Lengkap + Gelar Akademik / Profesi (untuk Sertifikat & ID Card)','fullTitleName','text',u.fullTitleName||u.name||'','required maxlength="160" placeholder="Contoh: Ns. Budi Santoso, S.Kep."')}
      ${field('NIK (Nomor Induk Kependudukan)','nik','text',u.nik||'','maxlength="30"')}
      ${field('Nomor STR (Surat Tanda Registrasi)','strNumber','text',u.strNumber||'','maxlength="50"')}
      ${field('Nomor NIRA PPNI','niraNumber','text',u.niraNumber||'','maxlength="50"')}
      <div class="row" style="gap:10px;flex-wrap:wrap">
        <div style="flex:1;min-width:160px">${field('Tempat Lahir','birthPlace','text',u.birthPlace||'','maxlength="80"')}</div>
        <div style="flex:1;min-width:160px">${field('Tanggal Lahir','birthDate','date',u.birthDate||'','')}</div>
      </div>
      <div class="field"><label for="bio-gender">Jenis Kelamin</label><select id="bio-gender" name="gender"><option value="">— Pilih —</option><option value="Laki-laki" ${u.gender==='Laki-laki'?'selected':''}>Laki-laki</option><option value="Perempuan" ${u.gender==='Perempuan'?'selected':''}>Perempuan</option></select></div>
      ${field('No. WhatsApp / HP Aktif','phone','text',u.phone||'','maxlength="30" placeholder="08xxxxxxxxxx"')}
      ${field('Instansi / Rumah Sakit / Puskesmas / Kampus','institution','text',u.institution||'','required maxlength="160"')}
      ${field('Pendidikan Terakhir','education','text',u.education||'','maxlength="80" placeholder="Contoh: D3 Keperawatan / S1 Ners / S2 Keperawatan"')}
      ${admin?field('Angkatan / Kelas / Kelompok','batch','text',u.batch||'','maxlength="80" placeholder="Contoh: Angkatan I - 2026"'):''}
      ${area('Alamat Domisili Lengkap','address',u.address||'','maxlength="400"')}
      ${submit('Simpan Biodata Lengkap','green')}
    </form>
  `);
}

function openIdCardModal(targetUid=null){
  const u=(!targetUid||targetUid===me.uid)?profile:state.users.find(x=>x.id===targetUid);
  if(!u)throw new Error('Data anggota tidak ditemukan.');
  const memberCode='HI-'+(u.id||'').slice(0,8).toUpperCase();
  const displayName=u.fullTitleName||u.name||'Peserta';
  const qrImg=makeQrDataUrl(`${location.origin}${location.pathname}#member=${memberCode}`);
  const logoSrc=certImages.main||'./assets/logo.png';
  modal('Kartu Anggota & Peserta (ID Card)',`
    <div style="overflow-x:auto;padding:8px 0">
      <div id="idcard-preview" style="display:flex;gap:16px;flex-wrap:wrap;justify-content:center;background:#fff;padding:12px">
        <div style="width:240px;height:380px;border-radius:14px;overflow:hidden;border:1.5px solid #082740;background:linear-gradient(160deg,#082740 0%,#0d3b5e 52%,#ffffff 52.5%);display:flex;flex-direction:column;justify-content:space-between;padding:14px;box-sizing:border-box;color:#0f172a;font-family:sans-serif">
          <div style="display:flex;align-items:center;gap:8px;color:#fff">
            <img src="${esc(logoSrc)}" alt="Logo" style="width:34px;height:34px;object-fit:contain;background:#fff;border-radius:8px;padding:2px">
            <div>
              <div style="font-weight:800;font-size:13px;letter-spacing:.5px">${esc(state.cms.logoText||'HAURA')} INSTITUTE</div>
              <div style="font-size:9px;opacity:.85">Center of Medical Excellence</div>
            </div>
          </div>
          <div style="text-align:center;margin-top:4px">
            <img src="./assets/logo.png" ${u.photoPath?`data-file="${esc(u.photoPath)}"`:''} alt="Foto" style="width:94px;height:112px;object-fit:cover;border-radius:10px;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.18);background:#e2e8f0">
          </div>
          <div style="text-align:center">
            <div style="font-weight:800;font-size:13px;color:#082740;line-height:1.25">${esc(displayName)}</div>
            <div style="font-size:10px;color:#087b4b;font-weight:700;margin-top:2px">${esc(u.batch||'Peserta Terdaftar')}</div>
            <div style="font-size:10px;color:#475569;margin-top:2px">${esc(u.institution||'-')}</div>
          </div>
          <div style="background:#f1f5f9;border-radius:8px;padding:6px 8px;display:flex;justify-content:space-between;align-items:center;font-size:9.5px">
            <div>
              <div style="color:#64748b">ID Anggota</div>
              <b style="color:#082740">${esc(memberCode)}</b>
              ${u.niraNumber?`<div style="color:#475569">NIRA: ${esc(u.niraNumber)}</div>`:''}
            </div>
            <img src="${qrImg}" alt="QR" style="width:44px;height:44px">
          </div>
        </div>
        <div style="width:240px;height:380px;border-radius:14px;overflow:hidden;border:1.5px solid #082740;background:#ffffff;display:flex;flex-direction:column;justify-content:space-between;padding:14px;box-sizing:border-box;color:#0f172a;font-family:sans-serif">
          <div>
            <div style="background:#082740;color:#fff;padding:7px 10px;border-radius:8px;font-size:11px;font-weight:700;text-align:center">IDENTITAS PEMEGANG KARTU</div>
            <div style="font-size:10px;margin-top:10px;line-height:1.55">
              <div><span style="color:#64748b">No. STR:</span> <b>${esc(u.strNumber||'-')}</b></div>
              <div><span style="color:#64748b">TTL:</span> ${esc(u.birthPlace||'-')}${u.birthDate?', '+esc(u.birthDate):''}</div>
              <div><span style="color:#64748b">No. HP:</span> ${esc(u.phone||'-')}</div>
              <div><span style="color:#64748b">Alamat:</span> ${esc(u.address||'-')}</div>
            </div>
          </div>
          <div style="font-size:9.5px;color:#475569;background:#f8fafc;padding:8px;border-radius:8px;border:1px solid #e2e8f0">
            Kartu ini adalah identitas resmi peserta pelatihan dan program pengembangan kompetensi <b>Haura Institute</b>.
          </div>
          <div style="text-align:right;font-size:9.5px">
            <div style="color:#64748b">Direktur Haura Institute</div>
            <div style="height:28px"></div>
            <b style="color:#082740">${esc(state.cms?.certConfig?.signerName||author)}</b>
          </div>
        </div>
      </div>
    </div>
    <div class="row" style="gap:8px;justify-content:center;margin-top:10px">
      <button type="button" class="button green" data-action="download-idcard-pdf" data-name="${esc(displayName)}">↓ Unduh / Cetak ID Card (PDF)</button>
    </div>
  `);
}

/* ============================================================================
1. PESERTA: PROGRAM PELATIHAN BERBAYAR, KUITANSI, PELUNASAN & EVALUASI
   ============================================================================ */
function renderCatalog(force=false){
  const myEnr=state.enrollments.filter(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    const kind=enr.kind || prog?.kind || 'training';
    return kind==='training';
  });
  const availablePrograms=state.programs.filter(p=>(!p.kind||p.kind==='training')&&HauraFinance.programFee(p)>0);
  if(!shouldRender('catalog', {myEnr, availablePrograms, subs: state.evaluationSubmissions, rules: getPredicateRules()}, force)) return;

  const myEnrHtml=myEnr.length ? myEnr.map(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    const title=enr.programTitle||prog?.title||'Program Pelatihan';
    const st=HauraFinance.statusLabel(enr);
    const bill=HauraFinance.billingBreakdown(enr);
    const hasPending=bill.pendingPayments.length>0;
    const scoreInfo=resolveParticipantScoreAndPredicate(enr);

    return `<article class="card" style="border-left:4px solid ${bill.isPaidFull?'#087b4b':'#d97706'}">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <b>${esc(title)}</b>
        <span class="status ${st.code}">${esc(st.text)}</span>
      </div>
      ${!HauraFinance.isLegacyFree(enr)?`
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin:10px 0;background:#f8fafc;padding:10px;border-radius:8px;border:1px solid #e2e8f0">
          <div><small class="muted">Total Biaya</small><div style="font-weight:700">${money(bill.billedTotal)}</div></div>
          <div><small class="muted">Sudah Dibayar (${bill.percentPaid}%)</small><div style="font-weight:700;color:#087b4b">${money(bill.paidAmount)}</div></div>
          <div><small class="muted">Sisa Tagihan</small><div style="font-weight:700;color:${bill.remainingBalance>0?'#b45309':'#087b4b'}">${money(bill.remainingBalance)}</div></div>
        </div>
        <div style="font-size:13px;background:#f8fafc;padding:10px;border-radius:8px;margin-bottom:10px">
          ${(enr.payments||[]).map(p=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:5px 0;border-bottom:1px dashed #e2e8f0">
            <div>
              • ${esc(p.label||'Pembayaran')} (${p.method==='cash'?'Tunai':'Transfer'}): <b>${money(p.amount)}</b> —
              <span class="status ${p.status==='confirmed'?'approved':p.status==='rejected'?'rejected':'pending'}">${p.status==='confirmed'?'Sah / Terkonfirmasi':p.status==='rejected'?'Ditolak':'Menunggu Verifikasi'}</span>
              ${p.receiptNumber?`<br><small style="color:#087b4b">No. Kuitansi: <b>${esc(p.receiptNumber)}</b></small>`:''}
              ${p.note?` <i>(${esc(p.note)})</i>`:''}
            </div>
            ${p.status==='confirmed' && p.receiptNumber
              ? `<button type="button" class="button small" data-action="open-receipt" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}">Cetak Kuitansi</button>`
              : ''
            }
          </div>`).join('')}
        </div>
      `:''}
      ${bill.isPaidFull ? `
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;padding:12px;border-radius:10px;color:#065f46">
          <b>Hasil Evaluasi & Akses Live Chat Aktif</b>
          <p style="margin:4px 0">Nilai Akhir: <b>${scoreInfo.score!==null?esc(scoreInfo.score):'Belum dinilai'}</b>${scoreInfo.predicate?` · Predikat: <b>${esc(scoreInfo.predicate)}</b>`:''}</p>
          ${enr.evaluationNote?`<p style="margin:4px 0;font-size:13px">Catatan: ${esc(enr.evaluationNote)}</p>`:''}
        </div>
      ` : `
        <div style="background:#fffbeb;border:1px solid #fde68a;padding:12px;border-radius:10px;color:#78350f">
          <b>Nilai Evaluasi, Sertifikat & Live Chat Otomatis Terkunci</b>
          <p style="margin:4px 0;font-size:13px">Selesaikan pelunasan biaya untuk membuka nilai evaluasi, sertifikat, dan akses langsung Live Chat.</p>
          ${hasPending
            ? `<p style="margin:6px 0 0;font-size:13px;font-weight:600">Bukti pembayaran sedang diverifikasi.</p>`
            : `<button class="button small" style="margin-top:8px;background:#d97706" data-action="pay-installment" data-id="${esc(enr.id)}">Ajukan Pelunasan (${money(bill.remainingBalance)})</button>`
          }
        </div>
      `}
    </article>`;
  }).join('') : empty('Belum ada program yang diikuti.');

  const catalogHtml=availablePrograms.map(p=>{
    const joined=myEnr.some(e=>e.programId===p.id);
    const fee=HauraFinance.programFee(p), minDp=HauraFinance.programMinDp(p);
    return `<article class="card">
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
      <p style="font-size:14px">Total Biaya: <b>${money(fee)}</b><br>Minimal Daftar: <b>${money(minDp)}</b></p>
      <button class="button" data-action="enroll" data-id="${esc(p.id)}" ${joined?'disabled':''}>${joined?'Sudah Terdaftar':'Daftar Program'}</button>
    </article>`;
  }).join('')||empty('Belum ada program tersedia.');

  $('#portal-content').innerHTML=`
    <h2>Program Pelatihan Saya & Evaluasi</h2>
    <div class="stack" style="margin-bottom:24px">${myEnrHtml}</div>
    <h3 class="section-title">Katalog Program Pelatihan</h3>
    <div class="cards">${catalogHtml}</div>
  `;
}

/* ============================================================================
1B. EVALUASI DIGITAL BERBASIS ANGKATAN & KUNCI JAWABAN (PESERTA & ADMIN)
   ============================================================================ */
function stopEvalCountdown(){
  if(evalCountdownTimer){
    clearInterval(evalCountdownTimer);
    evalCountdownTimer=null;
  }
}

function formatTimerSec(sec){
  const s=Math.max(0,Number(sec||0));
  const m=Math.floor(s/60);
  const r=s%60;
  return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
}

function batchMatchesClient(userBatch, targetBatch){
  const tb=String(targetBatch||'').trim();
  if(!tb||tb.toUpperCase()==='ALL')return true;
  const ub=String(userBatch||'').trim();
  return ub.length>0 && ub.toLowerCase()===tb.toLowerCase();
}

function renderActiveExamRunner(root){
  const ev=activeEvalSession?.evaluation;
  if(!ev){activeEvalSession=null;return renderMemberEvaluations(true);}
  const qs=Array.isArray(ev.questions)?ev.questions:[];
  const answers=activeEvalSession.answers||{};
  const answeredCount=qs.filter(q=>answers[q.id]!==undefined&&answers[q.id]!==null&&answers[q.id]!=='').length;

  root.innerHTML=`
    <div class="eval-timer-bar">
      <div>
        <div style="font-size:11px;letter-spacing:1px;color:#e6d196">EVALUASI DIGITAL SEDANG BERLANGSUNG</div>
        <b style="font-size:15px">${esc(ev.title)}</b> <small style="opacity:.85">(${esc(ev.programTitle||'')})</small>
      </div>
      <div class="row" style="gap:10px;align-items:center">
        <span style="font-size:12.5px">Terjawab: <b id="eval-answered-count">${answeredCount}</b>/${qs.length}</span>
        <span id="eval-countdown-pill" class="eval-timer-pill">Memuat waktu…</span>
      </div>
    </div>

    <form id="eval-exam-form" data-form="submit-evaluation-exam" data-eval-id="${esc(ev.id)}">
      ${qs.map((q,qIdx)=>{
        const sel=answers[q.id];
        return `<div class="eval-question-card">
          <div class="eval-q-title">Soal ${qIdx+1}. ${esc(q.text)}</div>
          <div class="eval-options">
            ${(q.options||[]).map((opt,oIdx)=>{
              const checked=Number(sel)===oIdx;
              const letter=String.fromCharCode(65+oIdx);
              return `<label class="eval-option ${checked?'selected':''}">
                <input type="radio" name="q_${esc(q.id)}" value="${oIdx}" data-qid="${esc(q.id)}" ${checked?'checked':''}>
                <span><b>${letter}.</b> ${esc(opt)}</span>
              </label>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}

      <div class="row spread" style="gap:10px;flex-wrap:wrap;margin-top:16px">
        <button type="button" class="button ghost" data-action="cancel-eval-runner">Kembali ke Daftar Evaluasi</button>
        <button type="submit" id="eval-submit-btn" class="button green">Kumpulkan & Hitung Nilai Otomatis</button>
      </div>
    </form>
  `;

  stopEvalCountdown();
  const updateTimer=()=>{
    if(!activeEvalSession)return stopEvalCountdown();
    const now=getTrustedTimeMs();
    const remSec=Math.max(0,Math.floor((Number(activeEvalSession.expiresAtMs||now)-now)/1000));
    const pill=$('#eval-countdown-pill');
    if(pill){
      pill.textContent=`Sisa Waktu: ${formatTimerSec(remSec)}`;
      pill.classList.toggle('urgent',remSec<=120);
    }
    if(remSec<=0){
      stopEvalCountdown();
      toast('Waktu pengerjaan habis! Mengirim jawaban otomatis…');
      $('#eval-exam-form')?.requestSubmit();
    }
  };
  updateTimer();
  evalCountdownTimer=setInterval(updateTimer,1000);
}

function renderMemberEvaluations(force=false){
  const root=$('#portal-content');
  if(activeEvalSession){
    renderActiveExamRunner(root);
    return;
  }
  stopEvalCountdown();

  const myBatch=String(profile?.batch||'').trim();
  const availableEvals=(state.evaluations||[]).filter(ev=>{
    if(ev.active!==true)return false;
    const hasEnr=state.enrollments.some(e=>e.userId===me.uid&&e.programId===ev.programId);
    if(!hasEnr)return false;
    return batchMatchesClient(myBatch,ev.targetBatch);
  });
  const mySubs=(state.evaluationSubmissions||[]).filter(s=>s.userId===me.uid);

  if(!shouldRender('evaluations', {myBatch, availableEvals, mySubs, rules: getPredicateRules()}, force)) return;

  const evalCards=availableEvals.length ? availableEvals.map(ev=>{
    const sub=mySubs.find(s=>s.evaluationId===ev.id&&s.status==='submitted');
    const qCount=Array.isArray(ev.questions)?ev.questions.length:0;
    const progTitle=ev.programTitle||state.programs.find(p=>p.id===ev.programId)?.title||'Program Pelatihan';
    return `<article class="card" style="border-left:4px solid ${sub?'#087b4b':'#082740'}">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <div>
          <span class="pill" style="font-size:11px">${esc(progTitle)}</span>
          <span class="pill" style="font-size:11px;background:#fef3c7;color:#92400e">Angkatan: ${esc(ev.targetBatch||'ALL')}</span>
          <h3 style="margin:6px 0 4px">${esc(ev.title)}</h3>
        </div>
        <span class="status ${sub?'approved':'pending'}">${sub?'Sudah Dikerjakan':'Tersedia'}</span>
      </div>
      ${ev.description?`<p style="font-size:13px">${esc(ev.description)}</p>`:''}
      <p style="font-size:13px;color:#475569">Jumlah Soal: <b>${qCount} Pilihan Ganda</b> · Batas Waktu: <b>${Number(ev.durationMinutes||30)} Menit</b></p>
      ${sub ? `
        <div class="eval-score-box" style="padding:14px;margin:10px 0">
          <div class="row spread" style="align-items:center;flex-wrap:wrap;gap:10px">
            <div>
              <div style="font-size:11px;opacity:.8">NILAI EVALUASI ANDA</div>
              <div class="big-score">${esc(sub.score)}<span style="font-size:16px">/100</span></div>
            </div>
            <div style="text-align:right">
              <div style="font-size:11px;opacity:.8">PREDIKAT OTOMATIS</div>
              <div style="font-size:16px;font-weight:700;color:#fff">${esc(sub.predicate||computeAutoPredicate(sub.score))}</div>
              <small style="opacity:.85">Benar ${esc(sub.correctCount)}/${esc(sub.totalQuestions)} soal</small>
            </div>
          </div>
        </div>
        <button type="button" class="button small" data-action="view-eval-recap" data-eval-id="${esc(ev.id)}">Lihat Rekap Jawaban & Pembahasan</button>
      ` : `
        <button type="button" class="button green" data-action="start-eval-exam" data-eval-id="${esc(ev.id)}">Mulai Kerjakan Evaluasi (${Number(ev.durationMinutes||30)} Menit)</button>
      `}
    </article>`;
  }).join('') : empty('Belum ada evaluasi digital yang diaktifkan untuk pelatihan & angkatan Anda.');

  root.innerHTML=`
    <h2>Evaluasi Digital</h2>
    <p class="muted">Evaluasi pilihan ganda otomatis dihitung sistem dan langsung memperbarui nilai serta predikat sertifikat Anda.</p>
    ${!myBatch?`<div class="notice" style="border-radius:10px;margin-bottom:14px"><b>Info Angkatan:</b> Angkatan akun Anda belum terisi. Jika evaluasi dibatasi untuk angkatan tertentu, hubungi admin untuk melengkapi data angkatan Anda.</div>`:''}
    <div class="stack">${evalCards}</div>
  `;
}

function openSubmissionRecapModal(sub){
  const recap=Array.isArray(sub.questionRecap)?sub.questionRecap:[];
  modal(`Rekap Nilai: ${esc(sub.evaluationTitle||'Evaluasi')}`,`
    <div class="eval-score-box">
      <div class="row spread" style="align-items:center;flex-wrap:wrap;gap:12px">
        <div>
          <div style="font-size:11px;letter-spacing:1px;opacity:.85">NILAI AKHIR</div>
          <div class="big-score">${esc(sub.score)}<span style="font-size:18px">/100</span></div>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;opacity:.85">PREDIKAT SERTIFIKAT</div>
          <div style="font-size:18px;font-weight:700">${esc(sub.predicate||computeAutoPredicate(sub.score))}</div>
          <small>Jawaban Benar: <b>${esc(sub.correctCount)}</b> dari <b>${esc(sub.totalQuestions)}</b> soal</small>
        </div>
      </div>
    </div>
    ${recap.length ? recap.map((item,idx)=>{
      const opts=Array.isArray(item.options)?item.options:[];
      const selText=item.selectedIndex>=0&&opts[item.selectedIndex]!==undefined
        ? `${String.fromCharCode(65+item.selectedIndex)}. ${opts[item.selectedIndex]}`
        : 'Tidak dijawab';
      const corText=opts[item.correctIndex]!==undefined
        ? `${String.fromCharCode(65+item.correctIndex)}. ${opts[item.correctIndex]}`
        : '-';
      return `<div class="eval-recap-item ${item.isCorrect?'correct':'wrong'}">
        <div style="font-weight:700;margin-bottom:4px">${idx+1}. ${esc(item.questionText)}</div>
        <div>Jawaban Anda: <b>${esc(selText)}</b> ${item.isCorrect?'<span style="color:#087b4b">✓ Benar</span>':'<span style="color:#c83e51">✗ Kurang Tepat</span>'}</div>
        ${!item.isCorrect?`<div style="color:#087b4b;margin-top:2px">Kunci Jawaban: <b>${esc(corText)}</b></div>`:''}
        ${item.explanation?`<div class="muted" style="margin-top:4px">Pembahasan: ${esc(item.explanation)}</div>`:''}
      </div>`;
    }).join('') : '<p class="muted">Rekap rincian soal tidak tersedia.</p>'}
  `);
}

function defaultQuestionItem(num=1){
  return {
    id: 'q_'+uid().slice(0,8),
    text: '',
    options: ['', '', '', ''],
    answerIndex: 0,
    explanation: ''
  };
}

function readBuilderFormIntoState(){
  const titleEl=$('#eval-title');
  const progEl=$('#eval-program');
  const batchEl=$('#eval-batch');
  const durEl=$('#eval-duration');
  const descEl=$('#eval-desc');
  const activeEl=$('#eval-active');
  const editIdEl=$('#eval-edit-id');

  const meta={
    editId: editIdEl ? editIdEl.value : '',
    title: titleEl ? titleEl.value : '',
    programId: progEl ? progEl.value : '',
    targetBatch: batchEl ? batchEl.value : 'ALL',
    durationMinutes: durEl ? Number(durEl.value||30) : 30,
    description: descEl ? descEl.value : '',
    active: activeEl ? activeEl.checked : true
  };

  const cards=[...document.querySelectorAll('.eval-builder-q')];
  if(cards.length){
    builderQuestions=cards.map((card,idx)=>{
      const qId=card.dataset.qid || ('q_'+idx);
      const qText=card.querySelector('[name="q_text"]')?.value || '';
      const qExp=card.querySelector('[name="q_exp"]')?.value || '';
      const ansIdx=Number(card.querySelector('[name="q_ans"]')?.value || 0);
      const optInputs=[...card.querySelectorAll('[name="q_opt"]')];
      const options=optInputs.map(inp=>inp.value);
      return {id:qId,text:qText,options:options.length>=2?options:['',''],answerIndex:ansIdx,explanation:qExp};
    });
  }
  return meta;
}

function renderEvaluationsAdmin(prefillMeta=null){
  if(!builderQuestions.length)builderQuestions=[defaultQuestionItem(1)];
  const meta=prefillMeta||{
    editId:'',
    title:'',
    programId:state.programs[0]?.id||'',
    targetBatch:'ALL',
    durationMinutes:30,
    description:'',
    active:true
  };

  const batches=[...new Set([
    'ALL',
    ...state.users.map(u=>u.batch).filter(Boolean),
    ...(state.evaluations||[]).map(e=>e.targetBatch).filter(Boolean)
  ])];
  const batchDatalist=batches.map(b=>`<option value="${esc(b)}"></option>`).join('');

  const filteredEvals=(state.evaluations||[]).filter(ev=>{
    if(evalFilterProg!=='ALL' && ev.programId!==evalFilterProg)return false;
    if(evalFilterBatch!=='ALL' && String(ev.targetBatch||'ALL').toLowerCase()!==String(evalFilterBatch).toLowerCase())return false;
    return true;
  });

  const progOpts=`<option value="">— Pilih Pelatihan —</option>`+state.programs.map(p=>`<option value="${esc(p.id)}" ${meta.programId===p.id?'selected':''}>${esc(p.title)}</option>`).join('');
  const filterProgOpts=`<option value="ALL">Semua Pelatihan</option>`+state.programs.map(p=>`<option value="${esc(p.id)}" ${evalFilterProg===p.id?'selected':''}>${esc(p.title)}</option>`).join('');
  const filterBatchOpts=`<option value="ALL">Semua Angkatan</option>`+batches.filter(b=>b!=='ALL').map(b=>`<option value="${esc(b)}" ${evalFilterBatch===b?'selected':''}>${esc(b)}</option>`).join('');

  $('#portal-content').innerHTML=`
    <div class="row spread" style="flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px">
      <h2 style="margin:0">Evaluasi Digital (Berbasis Angkatan & Kunci Jawaban)</h2>
      <button type="button" class="button small" style="background:#0d9488" data-action="open-batch-grade">📊 Input Nilai (Per Angkatan / Per Orang)</button>
    </div>
    <p class="muted">Buat soal pilihan ganda beserta kunci jawaban dan batas waktu. Aktifkan per angkatan agar peserta dapat mengerjakan dan mendapatkan nilai + predikat otomatis.</p>

    <form id="eval-builder-form" data-form="save-evaluation-exam" class="card" style="margin-bottom:24px">
      <div class="row spread" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <h3 style="margin:0">${meta.editId?'Edit Paket Evaluasi Digital':'Buat Paket Evaluasi Digital Baru'}</h3>
        ${meta.editId?`<button type="button" class="button small ghost" data-action="eval-reset-form">+ Buat Baru (Batal Edit)</button>`:''}
      </div>
      <input type="hidden" id="eval-edit-id" name="editId" value="${esc(meta.editId||'')}">

      <div class="grid">
        <div class="field">
          <label for="eval-program">Pelatihan Terkait</label>
          <select id="eval-program" name="programId" required>${progOpts}</select>
        </div>
        <div class="field">
          <label for="eval-batch">Target Angkatan (isi ALL untuk semua angkatan)</label>
          <input id="eval-batch" name="targetBatch" type="text" list="eval-batch-list" value="${esc(meta.targetBatch||'ALL')}" maxlength="80" placeholder="Contoh: Angkatan I - 2026 atau ALL">
          <datalist id="eval-batch-list">${batchDatalist}</datalist>
        </div>
      </div>

      <div class="grid">
        ${field('Judul Evaluasi','eval-title','text',meta.title||'','required maxlength="180" placeholder="Contoh: Post-Test & Evaluasi Kompetensi Klinis"')}
        ${field('Batas Waktu Pengerjaan (Menit)','eval-duration','number',String(meta.durationMinutes||30),'required min="1" max="300" step="1"')}
      </div>

      ${area('Petunjuk / Deskripsi Evaluasi (opsional)','eval-desc',meta.description||'','maxlength="1500"')}

      <div class="field">
        <label class="check-label">
          <input type="checkbox" id="eval-active" name="active" ${meta.active!==false?'checked':''}>
          <span><b>Aktifkan Evaluasi untuk Peserta</b> (jika dicentang, peserta pada pelatihan & angkatan terkait dapat langsung melihat dan mengerjakan soal)</span>
        </label>
      </div>

      <h3 class="section-title" style="margin-top:14px">Daftar Soal Pilihan Ganda & Kunci Jawaban (${builderQuestions.length} Soal)</h3>
      <div id="eval-questions-list">
        ${builderQuestions.map((q,qIdx)=>{
          const opts=Array.isArray(q.options)&&q.options.length>=2?q.options:['','','',''];
          return `<div class="eval-builder-q" data-qid="${esc(q.id)}">
            <div class="row spread" style="margin-bottom:8px">
              <b>Soal Nomor ${qIdx+1}</b>
              ${builderQuestions.length>1?`<button type="button" class="button small danger" data-action="eval-remove-q" data-idx="${qIdx}">Hapus Soal</button>`:''}
            </div>
            <div class="field">
              <label>Pertanyaan / Kasus Soal</label>
              <textarea name="q_text" required maxlength="2000" placeholder="Tulis pertanyaan pilihan ganda di sini…">${esc(q.text||'')}</textarea>
            </div>
            <div class="grid">
              ${opts.map((optVal,oIdx)=>`
                <div class="field" style="margin-bottom:10px">
                  <label>Pilihan ${String.fromCharCode(65+oIdx)}</label>
                  <input type="text" name="q_opt" value="${esc(optVal||'')}" required maxlength="600" placeholder="Teks pilihan ${String.fromCharCode(65+oIdx)}">
                </div>
              `).join('')}
            </div>
            <div class="grid">
              <div class="field" style="margin-bottom:0">
                <label>Kunci Jawaban Benar</label>
                <select name="q_ans">
                  ${opts.map((_,oIdx)=>`<option value="${oIdx}" ${Number(q.answerIndex)===oIdx?'selected':''}>Pilihan ${String.fromCharCode(65+oIdx)}</option>`).join('')}
                </select>
              </div>
              <div class="field" style="margin-bottom:0">
                <label>Pembahasan Singkat (opsional)</label>
                <input type="text" name="q_exp" value="${esc(q.explanation||'')}" maxlength="800" placeholder="Penjelasan jawaban benar">
              </div>
            </div>
          </div>`;
        }).join('')}
      </div>

      <div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <button type="button" class="button small" data-action="eval-add-q">+ Tambah Soal Pilihan Ganda</button>
      </div>

      ${submit(meta.editId?'Simpan Perubahan Evaluasi':'Simpan & Publikasikan Evaluasi','green')}
    </form>

    <div class="row spread" style="flex-wrap:wrap;gap:10px;margin-bottom:12px">
      <h3 class="section-title" style="margin:0">Daftar Evaluasi & Rekap Nilai Peserta</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <select id="eval-filter-prog" style="min-width:180px">${filterProgOpts}</select>
        <select id="eval-filter-batch" style="min-width:160px">${filterBatchOpts}</select>
      </div>
    </div>

    <div class="stack">
      ${filteredEvals.length ? filteredEvals.map(ev=>{
        const subs=(state.evaluationSubmissions||[]).filter(s=>s.evaluationId===ev.id&&s.status==='submitted');
        const avgScore=subs.length ? Math.round(subs.reduce((a,b)=>a+Number(b.score||0),0)/subs.length) : null;
        return `<article class="card" style="border-left:4px solid ${ev.active?'#087b4b':'#94a3b8'}">
          <div class="row spread" style="flex-wrap:wrap;gap:8px">
            <div>
              <b>${esc(ev.title)}</b>
              <span class="pill" style="font-size:11px;margin-left:6px">${esc(ev.programTitle||'Pelatihan')}</span>
              <span class="pill" style="font-size:11px;background:#fef3c7;color:#92400e">Angkatan: ${esc(ev.targetBatch||'ALL')}</span>
              <span class="pill" style="font-size:11px">${Number(ev.durationMinutes||30)} Menit · ${(ev.questions||[]).length} Soal</span>
            </div>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <button type="button" class="button small ${ev.active?'ghost':'green'}" data-action="eval-toggle-active" data-id="${esc(ev.id)}">${ev.active?'Nonaktifkan':'Aktifkan'}</button>
              <button type="button" class="button small" data-action="eval-edit-item" data-id="${esc(ev.id)}">Edit</button>
              <button type="button" class="button small danger" data-action="eval-delete-item" data-id="${esc(ev.id)}">Hapus</button>
            </div>
          </div>

          <div style="margin-top:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px">
            <div class="row spread" style="margin-bottom:8px;flex-wrap:wrap;gap:6px">
              <b>Rekap Nilai Otomatis (${subs.length} Peserta Mengumpulkan)</b>
              ${avgScore!==null?`<span class="pill" style="background:#dcfce7;color:#166534">Rata-rata: ${avgScore}/100</span>`:''}
            </div>
            ${subs.length ? subs.map(s=>`
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 8px;background:#fff;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:6px;font-size:13px">
                <div>
                  <b>${esc(s.userName||'Peserta')}</b> <small class="muted">(${esc(s.userBatch||'Tanpa Angkatan')})</small><br>
                  Nilai: <b style="color:#087b4b">${esc(s.score)}/100</b> (${esc(s.correctCount)}/${esc(s.totalQuestions)} benar) · Predikat: <b>${esc(s.predicate||computeAutoPredicate(s.score))}</b>
                </div>
                <div class="row" style="gap:6px">
                  <button type="button" class="button small" data-action="view-eval-recap" data-sub-id="${esc(s.id)}">Detail</button>
                  <button type="button" class="button small danger" data-action="eval-reset-sub" data-eval-id="${esc(ev.id)}" data-user-id="${esc(s.userId)}">Reset Ujian</button>
                </div>
              </div>
            `).join('') : '<p class="muted" style="margin:0;font-size:13px">Belum ada peserta yang mengumpulkan evaluasi ini.</p>'}
          </div>
        </article>`;
      }).join('') : empty('Belum ada evaluasi digital yang dibuat.')}
    </div>
  `;
}

/* ============================================================================
2. BUKU DIGITAL HTML FULLSCREEN & PEMESANAN BUKU FISIK
   ============================================================================ */
function renderMemberModules(force=false){
  const root=$('#portal-content');
  const offline = isOffline();
  const cachedIds = [...offlineBookIds];
  if(!shouldRender('modules', {offline, cachedIds, ebooks: state.ebooks, alkesOrders: offline ? [] : state.alkesOrders}, force)) return;

  const html=state.ebooks.length ? state.ebooks.map(b=>{
    const isCached = offlineBookIds.has(String(b.id));
    const hasPhysical = !offline && Number(b.physicalPrice||0)>0 && b.physicalAlkesId;
    const canOpenOffline = !offline || isCached;
    return `<article class="card" style="${isCached?'border-left:4px solid #087b4b':''}">
      <div class="row spread" style="gap:6px;align-items:start;flex-wrap:wrap">
        <h3 style="margin:0">${esc(b.title)}</h3>
        ${b.kind==='html'
          ? `<span class="pill" style="font-size:11px;background:${isCached?'#dcfce7':'#f1f5f9'};color:${isCached?'#166534':'#475569'}">${isCached?'✓ Tersedia Offline':'Online'}</span>`
          : ''
        }
      </div>
      ${b.description?`<p style="font-size:13px">${esc(b.description)}</p>`:''}
      ${hasPhysical?`<p style="font-size:13px;color:#087b4b">Edisi Buku Fisik (Cetak): <b>${money(b.physicalPrice)}</b></p>`:''}
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
        ${b.kind==='html' && b.htmlPath
          ? `<button class="button green" data-action="read-ebook" data-id="${esc(b.id)}" ${canOpenOffline?'':'disabled'}>${canOpenOffline?'Baca Buku Digital (Layar Penuh)':'Belum Diunduh (Perlu Internet)'}</button>`
          : (!offline && safeURL(b.url)?`<a class="button" href="${esc(safeURL(b.url))}" target="_blank" rel="noopener noreferrer">Buka Materi ↗</a>`:'<span class="muted" style="font-size:13px">Tautan eksternal memerlukan internet.</span>')
        }
        ${!offline && b.kind==='html' && b.htmlPath
          ? `<button type="button" class="button small ${isCached?'ghost':'outline'}" style="${isCached?'border:1px solid #087b4b;color:#087b4b':'background:#082740;color:#fff'}" data-action="download-ebook-offline" data-id="${esc(b.id)}">${isCached?'↻ Perbarui Offline':'↓ Unduh Offline'}</button>`
          : ''
        }
        ${hasPhysical
          ? `<button class="button gold" data-action="order-physical-book" data-id="${esc(b.id)}">Pesan Buku Fisik</button>`
          : ''
        }
      </div>
    </article>`;
  }).join('') : empty(offline ? 'Belum ada buku digital yang tersimpan offline di perangkat ini.' : 'Belum ada buku digital.');

  if(offline){
    root.innerHTML=`
      <div style="background:#fffbeb;border:1px solid #fde68a;padding:12px 14px;border-radius:10px;margin-bottom:16px;color:#78350f;font-size:13.5px">
        <b>Mode Baca Offline Aktif:</b> Anda dapat membaca buku digital yang bertanda <b>✓ Tersedia Offline</b> tanpa koneksi internet. Pemesanan buku fisik dan fitur portal lainnya otomatis terkunci hingga internet aktif kembali.
      </div>
      <h2>Buku Digital (Mode Offline)</h2>
      <div class="cards">${html}</div>
    `;
    return;
  }

  const bookOrders=state.alkesOrders.filter(o=>(o.items||[]).some(i=>String(i.name||'').startsWith('[Buku Fisik]')));
  const ordersHtml=bookOrders.length ? bookOrders.map(o=>`
    <div style="padding:10px;border:1px solid #e2e8f0;border-radius:8px;margin-top:8px;background:#f8fafc">
      <div class="row spread"><b>Total: ${money(o.totalAmount)}</b><span class="status ${o.status==='confirmed'?'approved':o.status==='rejected'?'rejected':'pending'}">${o.status==='confirmed'?'Dikonfirmasi / Diproses':o.status==='rejected'?'Ditolak':'Menunggu Verifikasi'}</span></div>
      <div style="font-size:13px;margin-top:4px">${(o.items||[]).map(i=>`${esc(i.name)} (${i.qty} eks)`).join(', ')}</div>
      ${o.note?`<small class="muted">Catatan/Resi: ${esc(o.note)}</small>`:''}
    </div>
  `).join('') : empty('Belum ada pesanan buku fisik.');

  root.innerHTML=`
    <div class="row spread" style="flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px">
      <h2 style="margin:0">Buku Digital & Pemesanan Buku Fisik</h2>
      ${!offline && state.ebooks.some(b=>b.kind==='html'&&b.htmlPath)
        ? `<button type="button" class="button small green" data-action="download-all-ebooks-offline">↓ Unduh Semua Buku untuk Offline</button>`
        : ''
      }
    </div>
    <div class="cards" style="margin-bottom:22px">${html}</div>
    <h3 class="section-title">Riwayat Pesanan Buku Fisik Saya</h3>
    ${ordersHtml}
  `;
}

function openOrderPhysicalBookModal(ebookId){
  ready();
  const b=state.ebooks.find(x=>x.id===ebookId);
  if(!b||!b.physicalAlkesId||Number(b.physicalPrice||0)<=0)throw new Error('Buku fisik belum tersedia untuk judul ini.');
  modal('Pesan Buku Fisik (Edisi Cetak)',`
    <p><b>${esc(b.title)}</b><br>Harga Cetak: <b style="color:#087b4b">${money(b.physicalPrice)}</b> / eksemplar</p>
    ${paymentInstructionBox()}
    <form data-form="order-physical-book" data-alkes="${esc(b.physicalAlkesId)}">
      ${field('Jumlah Eksemplar','qty','number','1','required min="1" max="500" step="1"')}
      ${area('Alamat Pengiriman Lengkap & No. WhatsApp','shippingNote',profile?.address||'','required maxlength="500" placeholder="Nama penerima, alamat lengkap, kecamatan, kab/kota, kode pos, No. WA"')}
      ${field('Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
      ${submit('Kirim Pesanan Buku Fisik','green')}
    </form>
  `);
}

function openEbookReader(book){
  const overlay=$('#ebook-reader');
  activeReaderBookId=book.id;
  $('#ebook-reader-title').textContent=book.title||'Buku Digital';
  const orderBtn=$('#ebook-order-physical-btn');
  if(orderBtn){
    orderBtn.hidden=isOffline() || !(Number(book.physicalPrice||0)>0 && book.physicalAlkesId);
  }
  const frame=$('#ebook-reader-frame');
  frame.srcdoc=book._htmlContent||'';
  overlay.style.display='flex';
  document.body.style.overflow='hidden';
  if(overlay.requestFullscreen){
    overlay.requestFullscreen().catch(()=>{});
  }
}
function closeEbookReader(){
  const overlay=$('#ebook-reader');
  if(!overlay)return;
  if(document.fullscreenElement){
    document.exitFullscreen().catch(()=>{});
  }
  $('#ebook-reader-frame').srcdoc='';
  overlay.style.display='none';
  document.body.style.overflow='';
  if(pendingRefresh){
    pendingRefresh = false;
    refreshSection(false);
  }
}

function openDistributeEbookModal(ebookId){
  adminOnly();
  const book=state.ebooks.find(x=>x.id===ebookId);
  if(!book)throw new Error('Data buku digital tidak ditemukan.');
  const batches=[...new Set(state.users.map(u=>String(u.batch||'').trim()).filter(Boolean))];
  const approvedUsers=state.users.filter(u=>u.status==='approved');

  modal(`Distribusi Buku: ${esc(book.title)}`,`
    <p style="font-size:13px;color:#475569;margin-top:0">
      Membagikan buku digital ke banyak peserta sekaligus <b>tanpa unggah ulang</b>.
    </p>
    <form data-form="distribute-ebook">
      <input type="hidden" name="ebookId" value="${esc(book.id)}">
      <div class="field">
        <label for="dist-target-type">Target Distribusi</label>
        <select id="dist-target-type" name="targetType" required>
          <option value="all">Semua Peserta Aktif (${approvedUsers.length} Orang)</option>
          <option value="batch">Berdasarkan Angkatan / Kelas</option>
          <option value="program">Berdasarkan Program Pelatihan / UKOM / PMK</option>
          <option value="users">Pilih Per Orang (Multi-Peserta)</option>
        </select>
      </div>

      <div id="dist-box-batch" class="field" hidden>
        <label for="dist-batch">Pilih Angkatan / Kelas</label>
        <select id="dist-batch" name="batch">
          <option value="">— Pilih Angkatan —</option>
          ${batches.map(b=>{
            const cnt=approvedUsers.filter(u=>String(u.batch||'').trim().toLowerCase()===b.toLowerCase()).length;
            return `<option value="${esc(b)}">${esc(b)} (${cnt} Peserta Aktif)</option>`;
          }).join('')}
        </select>
      </div>

      <div id="dist-box-program" class="field" hidden>
        <label for="dist-program">Pilih Program Pelatihan</label>
        <select id="dist-program" name="programId">
          <option value="">— Pilih Program —</option>
          ${state.programs.map(p=>`<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}
        </select>
      </div>

      <div id="dist-box-users" class="field" hidden>
        <div class="row spread" style="margin-bottom:6px">
          <label style="margin:0">Centang Peserta Penerima (${approvedUsers.length})</label>
          <div class="row" style="gap:6px">
            <button type="button" class="button small" data-action="dist-select-all-users">Centang Semua</button>
            <button type="button" class="button small ghost" data-action="dist-unselect-all-users">Batal</button>
          </div>
        </div>
        <div style="max-height:200px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:8px;padding:6px;background:#fff">
          ${approvedUsers.map(u=>`
            <label style="display:flex;align-items:center;gap:8px;padding:5px 6px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:13px">
              <input type="checkbox" class="dist-user-pick" value="${esc(u.id)}">
              <span><b>${esc(u.fullTitleName||u.name)}</b> <small class="muted">(${esc(u.batch||'Tanpa Angkatan')})</small></span>
            </label>
          `).join('')||empty('Belum ada peserta aktif.')}
        </div>
      </div>

      ${submit('Bagikan Buku Sekarang','green')}
    </form>
  `);
}

function renderModuleAdmin(){
  const uniqueBooks=[];
  const seenSources=new Set();
  for(const b of state.ebooks){
    const key=b.htmlPath||b.url||b.id;
    if(!seenSources.has(key)){
      seenSources.add(key);
      uniqueBooks.push(b);
    }
  }

  $('#portal-content').innerHTML=`
    <h2>Distribusi Buku Digital & Edisi Fisik</h2>
    <div class="card" style="margin-bottom:18px">
      <h3 style="margin-top:0">1. Unggah Buku Digital Baru</h3>
      <form data-form="module-html">
        ${field('Judul Buku Digital','title','text','','required maxlength="180"')}
        ${area('Deskripsi Singkat (opsional)','description','','maxlength="600"')}
        <div class="field"><label for="module-user">Target Awal Publikasi</label><select id="module-user" name="userId">${userOptions(true)}</select></div>
        ${field('Harga Buku Fisik / Cetak (Rp — isi 0 jika hanya digital)','physicalPrice','number','0','required min="0" step="1000"')}
        ${field('Upload File HTML (opsional, maks 5 MB)','htmlFile','file','','accept=".html,.htm,text/html"')}
        ${area('Atau Tempel Kode HTML Buku Digital di Sini','htmlCode','','rows="8" placeholder="<!doctype html><html>...</html>"')}
        ${submit('Simpan & Publikasikan Buku','green')}
      </form>
    </div>

    ${uniqueBooks.length ? `
      <div class="card" style="margin-bottom:18px;border-left:4px solid #087b4b">
        <h3 style="margin-top:0">2. Bagikan Ulang Buku Terunggah (Multi-Target)</h3>
        <p style="font-size:13px;color:#475569;margin-top:0">Pilih buku yang sudah tersimpan di server untuk dibagikan ke Semua Peserta, Angkatan, Program Pelatihan, atau Per Orang tanpa mengunggah ulang file.</p>
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:end">
          <div class="field" style="margin:0;flex:1;min-width:240px">
            <label for="quick-dist-book">Pilih Buku Digital Terunggah</label>
            <select id="quick-dist-book">
              ${uniqueBooks.map(b=>`<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="button green" data-action="open-distribute-selected-ebook">Atur Target & Bagikan</button>
        </div>
      </div>
    ` : ''}

    <h3 class="section-title">Daftar Distribusi Buku Aktif (${state.ebooks.length} Entri)</h3>
    <div class="cards">${state.ebooks.map(b=>{
      const targetUser=state.users.find(u=>u.id===b.userId);
      const targetLabel=b.userId==='all'
        ? 'Semua Peserta Aktif'
        : (targetUser ? `${targetUser.fullTitleName||targetUser.name}${targetUser.batch?` (${targetUser.batch})`:''}` : b.userId);
      return `<article class="card">
        <b>${esc(b.title)}</b>
        <p style="font-size:13px">Penerima: <b>${esc(targetLabel)}</b>${Number(b.physicalPrice||0)>0?` · Buku Fisik: <b>${money(b.physicalPrice)}</b>`:''}</p>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          ${b.kind==='html'&&b.htmlPath?`<button class="button small" data-action="read-ebook" data-id="${esc(b.id)}">Pratinjau</button>`:''}
          <button class="button small green" data-action="open-distribute-ebook" data-id="${esc(b.id)}">Bagikan ke Target Lain</button>
          <button class="button small danger" data-action="delete-module" data-id="${esc(b.id)}">Hapus</button>
        </div>
      </article>`;
    }).join('')||empty('Belum ada buku digital.')}</div>
  `;
}

/* ============================================================================
2B. BIMBINGAN UJI KOMPETENSI (UKOM) PERAWAT (PESERTA & ADMIN)
   ============================================================================ */
const UKOM_STEPS=[
  {key:'diagnostik',label:'1. Pre-Test Diagnostik & Pemetaan Kompetensi Keperawatan'},
  {key:'kmb_gadar',label:'2. Pendalaman Kasus KMB, Gawat Darurat & Kritis'},
  {key:'anak_maternitas',label:'3. Pendalaman Kasus Anak, Maternitas, Jiwa & Komunitas'},
  {key:'tryout_cbt',label:'4. Simulasi Tryout CBT Nasional (180 Soal / 180 Menit)'},
  {key:'siap_ukom',label:'5. Bedah Soal & Kesiapan Ujian Kompetensi (Kompeten)'}
];

function renderMemberUKOM(force=false){
  const ukomPrograms=state.programs.filter(p=>p.kind==='ukom'&&HauraFinance.programFee(p)>0);
  const myUkom=state.enrollments.filter(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    return prog?.kind==='ukom' || enr.kind==='ukom';
  });
  if(!shouldRender('ukom', {ukomPrograms, myUkom}, force)) return;

  const myUkomHtml=myUkom.length ? myUkom.map(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    const title=enr.programTitle||prog?.title||'Bimbingan UKOM Perawat';
    const st=HauraFinance.statusLabel(enr);
    const bill=HauraFinance.billingBreakdown(enr);
    const hasPending=bill.pendingPayments.length>0;
    const chk=enr.ukomChecklist||{};

    return `<article class="card" style="border-left:4px solid #082740">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <b>${esc(title)}</b>
        <span class="status ${st.code}">${esc(st.text)}</span>
      </div>
      <p style="margin:6px 0;font-size:13px">
        Biaya Bimbingan: <b>${money(bill.billedTotal)}</b> · Terbayar: <b style="color:#087b4b">${money(bill.paidAmount)}</b> · Sisa: <b>${money(bill.remainingBalance)}</b>
      </p>
      ${!bill.isPaidFull ? `
        <div style="background:#fffbeb;border:1px solid #fde68a;padding:10px;border-radius:8px;margin-bottom:10px">
          ${hasPending?'<small><b>Bukti pembayaran sedang diverifikasi.</b></small>':`<button class="button small" style="margin-top:8px;background:#d97706" data-action="pay-installment" data-id="${esc(enr.id)}">Ajukan Pelunasan (${money(bill.remainingBalance)})</button>`}
        </div>
      ` : ''}
      <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:10px">
        <div class="row spread" style="margin-bottom:8px;flex-wrap:wrap;gap:6px">
          <b>Progres Belajar & Tryout UKOM</b>
          <span class="pill">${esc(enr.ukomStage||'Tahap 1: Pemetaan Materi')}</span>
        </div>
        ${enr.score!==null&&enr.score!==undefined?`<p style="margin:0 0 8px;font-size:13.5px;color:#087b4b">Skor Simulasi Tryout CBT Terakhir: <b>${esc(enr.score)}</b></p>`:''}
        ${UKOM_STEPS.map(step=>{
          const item=chk[step.key]||{};
          return `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:13px">
            <div><b>${esc(step.label)}</b> — <span style="color:${item.done?'#087b4b':'#b45309'};font-weight:700">${item.done?'Selesai':'Belum Selesai'}</span></div>
            ${item.note?`<div class="muted">Catatan: ${esc(item.note)}</div>`:''}
          </div>`;
        }).join('')}
        ${enr.evaluationNote?`<p style="margin:8px 0 0;font-size:13px;color:#065f46"><b>Evaluasi Mentor UKOM:</b> ${esc(enr.evaluationNote)}</p>`:''}
        <button type="button" class="button small green" style="margin-top:10px" data-action="edit-ukom-progress" data-id="${esc(enr.id)}">Update Progres Belajar UKOM</button>
      </div>
    </article>`;
  }).join('') : empty('Anda belum terdaftar pada kelas Bimbingan UKOM.');

  const pkgHtml=ukomPrograms.map(p=>{
    const joined=myUkom.some(e=>e.programId===p.id);
    const fee=HauraFinance.programFee(p), minDp=HauraFinance.programMinDp(p);
    return `<article class="card">
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
      <p style="font-size:14px">Biaya Bimbingan: <b>${money(fee)}</b><br>Minimal Daftar: <b>${money(minDp)}</b></p>
      <button class="button green" data-action="enroll" data-id="${esc(p.id)}" ${joined?'disabled':''}>${joined?'Sudah Terdaftar':'Daftar Bimbingan UKOM'}</button>
    </article>`;
  }).join('')||empty('Belum ada paket Bimbingan UKOM tersedia.');

  $('#portal-content').innerHTML=`
    <h2>Bimbingan Uji Kompetensi (UKOM) Perawat</h2>
    <div class="stack" style="margin-bottom:24px">${myUkomHtml}</div>
    <h3 class="section-title">Paket Kelas Bimbingan & Tryout UKOM</h3>
    <div class="cards">${pkgHtml}</div>
  `;
}

function openUkomProgressModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data bimbingan UKOM tidak ditemukan.');
  const chk=enr.ukomChecklist||{};
  modal('Progres Belajar & Tryout UKOM',`
    <form data-form="save-ukom-progress" data-id="${esc(enr.id)}">
      ${UKOM_STEPS.map(step=>{
        const item=chk[step.key]||{};
        return `<div style="padding:10px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:10px">
          <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer">
            <input type="checkbox" name="done_${step.key}" ${item.done?'checked':''}> ${esc(step.label)}
          </label>
          ${field('Catatan / Skor Latihan Mandiri','note_'+step.key,'text',item.note||'','maxlength="300" placeholder="Contoh: Skor Tryout 1 = 68,5%"')}
        </div>`;
      }).join('')}
      ${submit('Simpan Progres UKOM','green')}
    </form>
  `);
}

function renderUKOMAdmin(force=false){
  const ukomPrograms=state.programs.filter(p=>p.kind==='ukom');
  const ukomEnrs=state.enrollments.filter(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    return prog?.kind==='ukom' || enr.kind==='ukom';
  });
  if(!shouldRender('ukom-admin', {ukomPrograms, ukomEnrs, users: state.users.map(u=>[u.id,u.name,u.fullTitleName,u.phone])}, force)) return;

  $('#portal-content').innerHTML=`
    <h2>Kelola Bimbingan Uji Kompetensi (UKOM)</h2>
    <details class="card" style="margin-bottom:18px">
      <summary style="font-weight:700;cursor:pointer">+ Tambah Paket Bimbingan UKOM</summary>
      <form data-form="program-ukom" style="margin-top:12px">
        ${field('Nama Paket Bimbingan UKOM','title','text','','required maxlength="180" placeholder="Contoh: Bimbingan Intensif & Tryout CBT UKOM Ners 2026"')}
        ${area('Rincian Materi, Jadwal & Fasilitas Tryout','description','','required maxlength="3000"')}
        ${field('Total Biaya Bimbingan (Rp)','totalFee','number','500000','required min="1000" step="1000"')}
        ${field('Minimal Bayar Pendaftaran / DP (Rp)','minDownPayment','number','150000','required min="0" step="1000"')}
        ${submit('Simpan Paket UKOM','green')}
      </form>
      <div class="cards" style="margin-top:12px">${ukomPrograms.map(p=>`
        <article class="card">
          <b>${esc(p.title)}</b>
          <p style="font-size:13px">${money(HauraFinance.programFee(p))} (DP: ${money(HauraFinance.programMinDp(p))})</p>
          <button type="button" class="button small danger" data-action="archive-program" data-id="${esc(p.id)}">Arsipkan</button>
        </article>
      `).join('')}</div>
    </details>

    <h3 class="section-title">Peserta Bimbingan UKOM (${ukomEnrs.length})</h3>
    <div class="stack">${ukomEnrs.length ? ukomEnrs.map(enr=>{
      const u=state.users.find(x=>x.id===enr.userId);
      const st=HauraFinance.statusLabel(enr);
      const chk=enr.ukomChecklist||{};
      const doneCount=UKOM_STEPS.filter(s=>chk[s.key]?.done).length;
      return `<article class="card" style="border-left:4px solid #082740">
        <div class="row spread" style="flex-wrap:wrap;gap:6px">
          <div>
            <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b> <small class="muted">(${esc(u?.phone||'-')})</small><br>
            <small style="color:#087b4b;font-weight:600">${esc(enr.programTitle||'Bimbingan UKOM')}</small>
          </div>
          <span class="status ${st.code}">${esc(st.text)}</span>
        </div>
        <p style="font-size:13px;margin:8px 0">
          Tahap: <b>${esc(enr.ukomStage||'Tahap 1: Pemetaan Materi')}</b> · Progres: <b>${doneCount}/${UKOM_STEPS.length}</b> · Skor Tryout: <b>${enr.score!==null&&enr.score!==undefined?esc(enr.score):'-'}</b>
        </p>
        <div style="font-size:12.5px;background:#f8fafc;padding:8px;border-radius:8px;margin-bottom:10px">
          ${UKOM_STEPS.map(s=>`<div>${chk[s.key]?.done?'✅':'⬜'} ${esc(s.label)} ${chk[s.key]?.note?`<i>(${esc(chk[s.key].note)})</i>`:''}</div>`).join('')}
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" class="button small green" data-action="review-ukom" data-id="${esc(enr.id)}">Update Tahap & Mentor UKOM</button>
          <button type="button" class="button small" data-action="grade-enrollment" data-id="${esc(enr.id)}">Input Skor Tryout CBT</button>
        </div>
      </article>`;
    }).join('') : empty('Belum ada peserta Bimbingan UKOM.')}</div>
  `;
}

function openReviewUkomModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data tidak ditemukan.');
  const u=state.users.find(x=>x.id===enr.userId);
  modal('Update Progres Bimbingan UKOM',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b></p>
    <form data-form="save-ukom-review" data-id="${esc(enr.id)}">
      <div class="field"><label for="ukom-stage">Tahap Bimbingan</label><select id="ukom-stage" name="ukomStage">
        <option ${enr.ukomStage==='Tahap 1: Pemetaan Materi'?'selected':''}>Tahap 1: Pemetaan Materi</option>
        <option ${enr.ukomStage==='Tahap 2: Pendalaman Kasus Klinis'?'selected':''}>Tahap 2: Pendalaman Kasus Klinis</option>
        <option ${enr.ukomStage==='Tahap 3: Tryout CBT & Bedah Soal'?'selected':''}>Tahap 3: Tryout CBT & Bedah Soal</option>
        <option ${enr.ukomStage==='Siap Ujian Kompetensi Nasional'?'selected':''}>Siap Ujian Kompetensi Nasional</option>
        <option ${enr.ukomStage==='Lulus Kompeten'?'selected':''}>Lulus Kompeten</option>
      </select></div>
      ${area('Evaluasi / Rekomendasi Mentor UKOM', 'evaluationNote', enr.evaluationNote||'', 'maxlength="1000"')}
      ${submit('Simpan Progres UKOM','green')}
    </form>
  `);
}

/* ============================================================================
3. BIMBINGAN PENGAJUAN PRAKTIK MANDIRI KEPERAWATAN (PMK)
   ============================================================================ */
const PMK_STEPS=[
  {key:'str',label:'1. STR Keperawatan Aktif (Seumur Hidup / Berlaku)'},
  {key:'ppni',label:'2. Surat Rekomendasi Organisasi Profesi (DPD PPNI)'},
  {key:'denah',label:'3. Denah Lokasi, Denah Ruangan & Foto Sarana Praktik'},
  {key:'sop',label:'4. Dokumen SOP Pelayanan, Rekam Medis & Limbah Medis'},
  {key:'sipp',label:'5. Pengajuan Izin SIPP (Dinas Kesehatan / OSS)'}
];

function renderMemberPMK(force=false){
  const pmkPrograms=state.programs.filter(p=>p.kind==='pmk'&&HauraFinance.programFee(p)>0);
  const myPmk=state.enrollments.filter(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    return prog?.kind==='pmk' || enr.kind==='pmk';
  });
  if(!shouldRender('pmk', {pmkPrograms, myPmk}, force)) return;

  const myPmkHtml=myPmk.length ? myPmk.map(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    const title=enr.programTitle||prog?.title||'Bimbingan Praktik Mandiri Keperawatan';
    const st=HauraFinance.statusLabel(enr);
    const bill=HauraFinance.billingBreakdown(enr);
    const hasPending=bill.pendingPayments.length>0;
    const chk=enr.pmkChecklist||{};

    return `<article class="card" style="border-left:4px solid #087b4b">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <b>${esc(title)}</b>
        <span class="status ${st.code}">${esc(st.text)}</span>
      </div>
      <p style="margin:6px 0;font-size:13px">
        Biaya Bimbingan: <b>${money(bill.billedTotal)}</b> · Terkonfirmasi: <b style="color:#087b4b">${money(bill.paidAmount)}</b> · Sisa: <b>${money(bill.remainingBalance)}</b>
      </p>
      ${!bill.isPaidFull ? `
        <div style="background:#fffbeb;border:1px solid #fde68a;padding:10px;border-radius:8px;margin-bottom:10px">
          ${hasPending?'<small><b>Bukti pembayaran sedang diverifikasi.</b></small>':`<button class="button small" style="margin-top:8px;background:#d97706" data-action="pay-installment" data-id="${esc(enr.id)}">Ajukan Pelunasan (${money(bill.remainingBalance)})</button>`}
        </div>
      ` : ''}
      <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:10px">
        <div class="row spread" style="margin-bottom:8px">
          <b>Tahapan & Kelengkapan Berkas PMK</b>
          <span class="pill">${esc(enr.pmkStage||'Tahap Pemberkasan')}</span>
        </div>
        ${PMK_STEPS.map(step=>{
          const item=chk[step.key]||{};
          return `<div style="padding:6px 0;border-bottom:1px solid #e2e8f0;font-size:13px">
            <div><b>${esc(step.label)}</b> — <span style="color:${item.done?'#087b4b':'#b45309'};font-weight:700">${item.done?'Siap / Terunggah':'Belum Lengkap'}</span></div>
            ${item.note?`<div class="muted">Catatan: ${esc(item.note)}</div>`:''}
          </div>`;
        }).join('')}
        ${enr.evaluationNote?`<p style="margin:8px 0 0;font-size:13px;color:#065f46"><b>Arahan Pembimbing:</b> ${esc(enr.evaluationNote)}</p>`:''}
        <button type="button" class="button small green" style="margin-top:10px" data-action="edit-pmk-docs" data-id="${esc(enr.id)}">Update Berkas & Checklist PMK</button>
      </div>
    </article>`;
  }).join('') : empty('Anda belum terdaftar pada bimbingan Praktik Mandiri Keperawatan.');

  const pkgHtml=pmkPrograms.map(p=>{
    const joined=myPmk.some(e=>e.programId===p.id);
    const fee=HauraFinance.programFee(p), minDp=HauraFinance.programMinDp(p);
    return `<article class="card">
      <h3>${esc(p.title)}</h3>
      <p>${esc(p.description)}</p>
      <p style="font-size:14px">Biaya Bimbingan: <b>${money(fee)}</b><br>Minimal Daftar: <b>${money(minDp)}</b></p>
      <button class="button green" data-action="enroll" data-id="${esc(p.id)}" ${joined?'disabled':''}>${joined?'Sudah Terdaftar':'Daftar Bimbingan PMK'}</button>
    </article>`;
  }).join('')||empty('Belum ada paket bimbingan PMK tersedia.');

  $('#portal-content').innerHTML=`
    <h2>Bimbingan Pengajuan Praktik Mandiri Keperawatan (PMK)</h2>
    <div class="stack" style="margin-bottom:24px">${myPmkHtml}</div>
    <h3 class="section-title">Paket Pendampingan & Bimbingan PMK</h3>
    <div class="cards">${pkgHtml}</div>
  `;
}

function openPmkDocsModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data bimbingan tidak ditemukan.');
  const chk=enr.pmkChecklist||{};
  modal('Kelengkapan Berkas Pengajuan PMK',`
    <form data-form="save-pmk-docs" data-id="${esc(enr.id)}">
      ${PMK_STEPS.map(step=>{
        const item=chk[step.key]||{};
        return `<div style="padding:10px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:10px">
          <label style="display:flex;align-items:center;gap:8px;font-weight:700;cursor:pointer">
            <input type="checkbox" name="done_${step.key}" ${item.done?'checked':''}> ${esc(step.label)}
          </label>
          ${field('Catatan / Tautan Google Drive Berkas','note_'+step.key,'text',item.note||'','maxlength="300" placeholder="Nomor STR / link berkas / keterangan"')}
        </div>`;
      }).join('')}
      ${field('Upload Foto Denah / Dokumen Pendukung (JPG/PNG/WebP, opsional)','pmkFile','file','','accept="image/jpeg,image/png,image/webp"')}
      ${submit('Simpan Progres Berkas PMK','green')}
    </form>
  `);
}

function renderPMKAdmin(force=false){
  const pmkPrograms=state.programs.filter(p=>p.kind==='pmk');
  const pmkEnrs=state.enrollments.filter(enr=>{
    const prog=state.programs.find(p=>p.id===enr.programId);
    return prog?.kind==='pmk' || enr.kind==='pmk';
  });
  if(!shouldRender('pmk-admin', {pmkPrograms, pmkEnrs, users: state.users.map(u=>[u.id,u.name,u.fullTitleName,u.phone])}, force)) return;

  $('#portal-content').innerHTML=`
    <h2>Bimbingan Pengajuan Praktik Mandiri Keperawatan</h2>
    <details class="card" style="margin-bottom:18px">
      <summary style="font-weight:700;cursor:pointer">+ Tambah Paket Bimbingan PMK</summary>
      <form data-form="program-pmk" style="margin-top:12px">
        ${field('Nama Paket Bimbingan PMK','title','text','','required maxlength="180" placeholder="Contoh: Bimbingan Lengkap Pengajuan SIPP Praktik Mandiri Keperawatan"')}
        ${area('Rincian Pendampingan','description','','required maxlength="3000"')}
        ${field('Total Biaya Bimbingan (Rp)','totalFee','number','1000000','required min="1000" step="1000"')}
        ${field('Minimal Bayar Pendaftaran / DP (Rp)','minDownPayment','number','300000','required min="0" step="1000"')}
        ${submit('Simpan Paket PMK','green')}
      </form>
      <div class="cards" style="margin-top:12px">${pmkPrograms.map(p=>`
        <article class="card">
          <b>${esc(p.title)}</b>
          <p style="font-size:13px">${money(HauraFinance.programFee(p))} (DP: ${money(HauraFinance.programMinDp(p))})</p>
          <button type="button" class="button small danger" data-action="archive-program" data-id="${esc(p.id)}">Arsipkan</button>
        </article>
      `).join('')}</div>
    </details>

    <h3 class="section-title">Peserta Bimbingan PMK (${pmkEnrs.length})</h3>
    <div class="stack">${pmkEnrs.length ? pmkEnrs.map(enr=>{
      const u=state.users.find(x=>x.id===enr.userId);
      const st=HauraFinance.statusLabel(enr);
      const chk=enr.pmkChecklist||{};
      const doneCount=PMK_STEPS.filter(s=>chk[s.key]?.done).length;
      return `<article class="card" style="border-left:4px solid #087b4b">
        <div class="row spread" style="flex-wrap:wrap;gap:6px">
          <div>
            <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b> <small class="muted">(${esc(u?.phone||'-')})</small><br>
            <small style="color:#087b4b;font-weight:600">${esc(enr.programTitle||'Bimbingan PMK')}</small>
          </div>
          <span class="status ${st.code}">${esc(st.text)}</span>
        </div>
        <p style="font-size:13px;margin:8px 0">
          Tahap Saat Ini: <b>${esc(enr.pmkStage||'Tahap Pemberkasan')}</b> · Kelengkapan Berkas: <b>${doneCount}/${PMK_STEPS.length}</b>
        </p>
        <div style="font-size:12.5px;background:#f8fafc;padding:8px;border-radius:8px;margin-bottom:10px">
          ${PMK_STEPS.map(s=>`<div>${chk[s.key]?.done?'✅':'⬜'} ${esc(s.label)} ${chk[s.key]?.note?`<i>(${esc(chk[s.key].note)})</i>`:''}</div>`).join('')}
          ${enr.pmkDocPath?`<div style="margin-top:6px"><img src="./assets/logo.png" data-file="${esc(enr.pmkDocPath)}" alt="Dokumen PMK" style="max-width:220px;border-radius:6px;border:1px solid #cbd5e1"></div>`:''}
        </div>
        <button type="button" class="button small green" data-action="review-pmk" data-id="${esc(enr.id)}">Update Tahap & Arahan Pembimbing</button>
      </article>`;
    }).join('') : empty('Belum ada peserta bimbingan PMK.')}</div>
  `;
}

function openReviewPmkModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data tidak ditemukan.');
  const u=state.users.find(x=>x.id===enr.userId);
  modal('Update Progres Bimbingan PMK',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b></p>
    <form data-form="save-pmk-review" data-id="${esc(enr.id)}">
      <div class="field"><label for="pmk-stage">Tahap Bimbingan</label><select id="pmk-stage" name="pmkStage">
        <option ${enr.pmkStage==='Tahap 1: Pemberkasan & STR'?'selected':''}>Tahap 1: Pemberkasan & STR</option>
        <option ${enr.pmkStage==='Tahap 2: Penyusunan SOP & Denah'?'selected':''}>Tahap 2: Penyusunan SOP & Denah</option>
        <option ${enr.pmkStage==='Tahap 3: Rekomendasi PPNI'?'selected':''}>Tahap 3: Rekomendasi PPNI</option>
        <option ${enr.pmkStage==='Tahap 4: Pengajuan SIPP Dinkes/OSS'?'selected':''}>Tahap 4: Pengajuan SIPP Dinkes/OSS</option>
        <option ${enr.pmkStage==='Selesai — SIPP Terbit'?'selected':''}>Selesai — SIPP Terbit</option>
      </select></div>
      ${area('Arahan / Catatan Pembimbing', 'evaluationNote', enr.evaluationNote||'', 'maxlength="1000"')}
      ${submit('Simpan Progres Bimbingan','green')}
    </form>
  `);
}

/* ============================================================================
4. MENU PO BAJU KESEHATAN (PESERTA & ADMIN)
   ============================================================================ */
function renderMemberBaju(force=false){
  const bajuList=state.alkes.filter(a=>a.kind==='baju');
  const myBajuOrders=state.alkesOrders.filter(o=>(o.items||[]).some(i=>String(i.name||'').startsWith('[PO Baju]')));
  if(!shouldRender('baju', {bajuList, bajuCart, myBajuOrders}, force)) return;

  const itemsHtml=bajuList.length ? bajuList.map(item=>{
    const qty=Number(bajuCart[item.id]||0);
    return `<article class="card">
      ${item.imagePath?`<img src="./assets/logo.png" data-file="${esc(item.imagePath)}" alt="${esc(item.name)}" style="width:100%;height:170px;object-fit:cover;border-radius:8px;margin-bottom:8px">`:''}
      <b>${esc(item.name.replace(/^\[PO Baju\]\s*/,''))}</b>
      <p style="font-size:13px;margin:4px 0">${esc(item.description||'')}</p>
      ${item.sizes?`<p style="font-size:12px;color:#475569;margin:2px 0">Ukuran: <b>${esc(item.sizes)}</b></p>`:''}
      ${item.estimate?`<p style="font-size:12px;color:#475569;margin:2px 0">Estimasi PO: <b>${esc(item.estimate)}</b></p>`:''}
      <p style="color:#087b4b;font-weight:700;margin:6px 0">${money(item.price)} <small class="muted">/ ${esc(item.unit||'Set')}</small></p>
      <div class="row" style="gap:8px;align-items:center;margin-top:8px">
        <button type="button" class="button small" data-action="baju-qty" data-id="${esc(item.id)}" data-delta="-1">−</button>
        <b>${qty}</b>
        <button type="button" class="button small green" data-action="baju-qty" data-id="${esc(item.id)}" data-delta="1">+</button>
      </div>
    </article>`;
  }).join('') : empty('Belum ada katalog PO Baju Kesehatan.');

  let total=0;
  const selectedLines=[];
  for(const item of bajuList){
    const q=Number(bajuCart[item.id]||0);
    if(q>0){
      const sub=Number(item.price)*q;
      total+=sub;
      selectedLines.push(`• ${esc(item.name.replace(/^\[PO Baju\]\s*/,''))} (${q} ${esc(item.unit||'Set')}) = <b>${money(sub)}</b>`);
    }
  }

  const ordersHtml=myBajuOrders.length ? myBajuOrders.map(o=>`
    <div style="padding:10px;border:1px solid #e2e8f0;border-radius:8px;margin-top:8px;background:#f8fafc">
      <div class="row spread"><b>Total: ${money(o.totalAmount)}</b><span class="status ${o.status==='confirmed'?'approved':o.status==='rejected'?'rejected':'pending'}">${o.status==='confirmed'?'Dikonfirmasi / Produksi PO':o.status==='rejected'?'Ditolak':'Menunggu Verifikasi'}</span></div>
      <div style="font-size:13px;margin-top:4px">${(o.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}</div>
      <div style="font-size:12.5px;color:#475569">${esc(o.shippingNote||'')}</div>
      ${o.note?`<small class="muted">Catatan Admin: ${esc(o.note)}</small>`:''}
    </div>
  `).join('') : empty('Belum ada pesanan PO Baju Kesehatan.');

  $('#portal-content').innerHTML=`
    <h2>Pre-Order (PO) Baju Kesehatan</h2>
    <div class="cards" style="margin-bottom:20px">${itemsHtml}</div>
    ${total>0 ? `
      <div class="card" style="border-left:4px solid #087b4b;margin-bottom:20px">
        <h3>Checkout PO Baju Kesehatan</h3>
        <div style="font-size:14px;margin-bottom:8px">${selectedLines.join('<br>')}</div>
        <p style="font-size:16px">Total Pembayaran: <b style="color:#087b4b">${money(total)}</b></p>
        ${paymentInstructionBox()}
        <form data-form="order-baju">
          ${field('Rincian Ukuran (S / M / L / XL / XXL) & Pilihan Warna','sizeDetail','text','','required maxlength="200" placeholder="Contoh: 1x Ukuran L (Navy), 1x Ukuran M (Sage)"')}
          ${field('Nama Bordir di Dada (opsional)','embroideryName','text',profile?.fullTitleName||profile?.name||'','maxlength="120"')}
          ${area('Alamat Pengiriman Lengkap & No. WhatsApp','shippingNote',profile?.address||'','required maxlength="500"')}
          ${field('Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
          ${submit('Kirim Pesanan PO Baju','green')}
        </form>
      </div>
    ` : ''}
    <h3 class="section-title">Riwayat Pesanan PO Baju Saya</h3>
    ${ordersHtml}
  `;
}

function renderBajuAdmin(force=false){
  const bajuList=state.alkes.filter(a=>a.kind==='baju');
  const bajuOrders=state.alkesOrders.filter(o=>(o.items||[]).some(i=>String(i.name||'').startsWith('[PO Baju]')));
  if(!shouldRender('baju-admin', {bajuList, bajuOrders, users: state.users.map(u=>[u.id,u.name,u.fullTitleName])}, force)) return;

  $('#portal-content').innerHTML=`
    <h2>Kelola PO Baju Kesehatan</h2>
    <div class="card" style="margin-bottom:18px">
      <form data-form="add-baju">
        ${field('Nama Model Baju Kesehatan (Scrubs / Jas Lab / Tunik)','name','text','','required maxlength="180"')}
        ${field('Harga PO (Rp)','price','number','','required min="1000" step="1000"')}
        ${field('Pilihan Ukuran Tersedia','sizes','text','S, M, L, XL, XXL','maxlength="120"')}
        ${field('Estimasi Pengerjaan PO','estimate','text','10 - 14 Hari Kerja','maxlength="80"')}
        ${area('Bahan & Keterangan Warna','description','','maxlength="1000" placeholder="Contoh: Bahan American Drill / Toyobo, tersedia warna Navy, Maroon, Sage Green"')}
        ${field('Foto Model Baju (opsional)','bajuImg','file','','accept="image/jpeg,image/png,image/webp"')}
        ${submit('Tambah Katalog PO Baju','green')}
      </form>
    </div>

    <h3 class="section-title">Katalog PO Baju Aktif (${bajuList.length})</h3>
    <div class="cards" style="margin-bottom:20px">${bajuList.map(b=>`
      <article class="card">
        ${b.imagePath?`<img src="./assets/logo.png" data-file="${esc(b.imagePath)}" alt="${esc(b.name)}" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:8px">`:''}
        <b>${esc(b.name.replace(/^\[PO Baju\]\s*/,''))}</b>
        <p style="font-size:13px">${money(b.price)} · Ukuran: ${esc(b.sizes||'-')}</p>
        <button type="button" class="button small danger" data-action="archive-alkes" data-id="${esc(b.id)}">Arsipkan</button>
      </article>
    `).join('')||empty('Belum ada katalog baju.')}</div>

    <h3 class="section-title">Daftar Pesanan PO Baju (${bajuOrders.length})</h3>
    <div class="stack">${bajuOrders.map(ord=>{
      const u=state.users.find(x=>x.id===ord.userId);
      return `<article class="card" style="border-left:4px solid ${ord.status==='confirmed'?'#087b4b':'#d97706'}">
        <div class="row spread" style="flex-wrap:wrap;gap:6px">
          <div>
            <b>${esc(u?.fullTitleName||u?.name||ord.userId)}</b> · <b style="color:#087b4b">${money(ord.totalAmount)}</b><br>
            <small>${(ord.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}</small><br>
            <small class="muted">${esc(ord.shippingNote||'-')}</small>
          </div>
          <div class="row" style="gap:6px">
            <span class="status ${ord.status==='confirmed'?'approved':ord.status==='rejected'?'rejected':'pending'}">${ord.status==='confirmed'?'Terkonfirmasi':ord.status==='rejected'?'Ditolak':'Pending'}</span>
            <button class="button small" data-action="review-alkes-order" data-id="${esc(ord.id)}">Periksa & Konfirmasi</button>
          </div>
        </div>
      </article>`;
    }).join('')||empty('Belum ada pesanan PO baju.')}</div>
  `;
}

function renderMemberAlkes(force=false){
  const alkesList=state.alkes.filter(a=>!a.kind||a.kind==='alkes');
  const myAlkesOrders=state.alkesOrders.filter(o=>!(o.items||[]).some(i=>String(i.name||'').startsWith('[PO Baju]')||String(i.name||'').startsWith('[Buku Fisik]')));
  if(!shouldRender('alkes-tab', {alkesList, alkesCart, myAlkesOrders}, force)) return;

  const itemsHtml=alkesList.length ? alkesList.map(item=>{
    const qty=Number(alkesCart[item.id]||0);
    return `<article class="card" style="display:flex;flex-direction:column;justify-content:space-between">
      <div>
        ${item.imagePath?`<img src="./assets/logo.png" data-file="${esc(item.imagePath)}" alt="${esc(item.name)}" style="width:100%;height:150px;object-fit:cover;border-radius:8px;margin-bottom:8px">`:''}
        <b style="font-size:15px">${esc(item.name)}</b>
        <p style="font-size:13px;margin:4px 0">${esc(item.description||'')}</p>
      </div>
      <div>
        <p style="color:#087b4b;font-weight:700;margin:6px 0">${money(item.price)} <small class="muted">/ ${esc(item.unit||'Set')}</small></p>
        <div class="row" style="gap:8px;align-items:center;margin-top:8px">
          <button type="button" class="button small" data-action="alkes-qty" data-id="${esc(item.id)}" data-delta="-1">−</button>
          <b style="min-width:24px;text-align:center">${qty}</b>
          <button type="button" class="button small green" data-action="alkes-qty" data-id="${esc(item.id)}" data-delta="1">+</button>
        </div>
      </div>
    </article>`;
  }).join('') : empty('Belum ada katalog Alkes / BMHP yang tersedia.');

  let total=0;
  const selectedLines=[];
  for(const item of alkesList){
    const q=Number(alkesCart[item.id]||0);
    if(q>0){
      const sub=Number(item.price)*q;
      total+=sub;
      selectedLines.push(`• ${esc(item.name)} (${q} ${esc(item.unit||'Set')}) = <b>${money(sub)}</b>`);
    }
  }

  const myOrdersHtml=myAlkesOrders.length ? myAlkesOrders.map(o=>`
    <div style="padding:12px;border:1px solid #e2e8f0;border-radius:10px;margin-top:8px;background:#f8fafc">
      <div class="row spread"><b>Total: ${money(o.totalAmount)}</b><span class="status ${o.status==='confirmed'?'approved':o.status==='rejected'?'rejected':'pending'}">${o.status==='confirmed'?'Dikonfirmasi / Diproses':o.status==='rejected'?'Ditolak':'Menunggu Verifikasi'}</span></div>
      <div style="font-size:13px;margin-top:4px">${(o.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}</div>
      <div style="font-size:12.5px;color:#475569;margin-top:2px">${esc(o.shippingNote||'')}</div>
      ${o.note?`<small style="color:#087b4b">Catatan / Resi Admin: ${esc(o.note)}</small>`:''}
    </div>
  `).join('') : empty('Belum ada riwayat pesanan Alkes & BMHP.');

  $('#portal-content').innerHTML=`
    <h2>Katalog & Pemesanan Alkes, Infus & BMHP</h2>
    <p class="muted">Pesan perlengkapan praktik, set infus, instrumen bedah minor, dan bahan habis pakai (BMHP) untuk kebutuhan bimbingan lanjutan maupun praktik mandiri.</p>
    <div class="cards" style="margin-bottom:20px">${itemsHtml}</div>
    ${total>0 ? `
      <div class="card" style="border-left:4px solid #087b4b;margin-bottom:20px;background:#f0fdf4">
        <h3 style="margin-top:0">Checkout Pesanan Alkes & BMHP</h3>
        <div style="font-size:14px;margin-bottom:8px">${selectedLines.join('<br>')}</div>
        <p style="font-size:16px">Total Pembayaran: <b style="color:#087b4b">${money(total)}</b></p>
        ${paymentInstructionBox()}
        <form data-form="order-alkes">
          ${area('Alamat Pengiriman / Jadwal Bimbingan & No. WhatsApp','shippingNote',profile?.address||'','required maxlength="500" placeholder="Isi alamat lengkap atau keterangan pengambilan saat jadwal bimbingan lanjutan"')}
          ${field('Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
          ${submit('Kirim Pesanan Alkes Sekarang','green')}
        </form>
      </div>
    ` : ''}
    <h3 class="section-title">Riwayat Pesanan Alkes Saya</h3>
    ${myOrdersHtml}
  `;
}

function renderAlkesAdmin(force=false){
  const regularAlkes=state.alkes.filter(a=>!a.kind||a.kind==='alkes');
  const alkesOnlyOrders=state.alkesOrders.filter(o=>!(o.items||[]).some(i=>String(i.name||'').startsWith('[PO Baju]')||String(i.name||'').startsWith('[Buku Fisik]')));
  if(!shouldRender('alkes-admin', {regularAlkes, alkesOnlyOrders, users: state.users.map(u=>[u.id,u.name,u.fullTitleName])}, force)) return;

  $('#portal-content').innerHTML=`
    <h2>Kelola Katalog & Pesanan Alkes / BMHP</h2>
    <div class="card" style="margin-bottom:18px;border-left:4px solid #087b4b">
      <h3 style="margin-top:0">+ Tambah Item Alkes / Set Infus / BMHP</h3>
      <form data-form="add-alkes">
        <div class="grid">
          ${field('Nama Alkes / Infus Set / BMHP','name','text','','required maxlength="180" placeholder="Contoh: Set Infus Lengkap / Minor Surgery Set"')}
          ${field('Satuan (Set / Box / Pcs / Paket)','unit','text','Set','required maxlength="60"')}
        </div>
        ${field('Harga Satuan (Rp)','price','number','','required min="500" step="500"')}
        ${area('Spesifikasi & Kelengkapan Isi','description','','maxlength="1000" placeholder="Rincian isi paket/alat yang diterima peserta"')}
        ${field('Foto Produk Alkes (JPG/PNG/WebP)','alkesImg','file','','accept="image/jpeg,image/png,image/webp"')}
        ${submit('Simpan ke Katalog Alkes','green')}
      </form>
    </div>

    <h3 class="section-title">Katalog Alkes Aktif (${regularAlkes.length})</h3>
    <div class="cards" style="margin-bottom:22px">${regularAlkes.map(a=>`
      <article class="card">
        ${a.imagePath?`<img src="./assets/logo.png" data-file="${esc(a.imagePath)}" alt="${esc(a.name)}" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:8px">`:''}
        <b>${esc(a.name)}</b>
        <p style="font-size:13px;margin:4px 0">${esc(a.description||'')}</p>
        <p style="color:#087b4b;font-weight:700">${money(a.price)} / ${esc(a.unit||'Set')}</p>
        <div class="row" style="gap:6px">
          <button type="button" class="button small" data-action="edit-alkes" data-id="${esc(a.id)}">Edit</button>
          <button type="button" class="button small danger" data-action="archive-alkes" data-id="${esc(a.id)}">Hapus / Arsip</button>
        </div>
      </article>
    `).join('')||empty('Belum ada katalog Alkes.')}</div>

    <h3 class="section-title">Pesanan Alkes Masuk (${alkesOnlyOrders.length})</h3>
    <div class="stack">${alkesOnlyOrders.length ? alkesOnlyOrders.map(ord=>{
      const u=state.users.find(x=>x.id===ord.userId);
      return `<article class="card" style="border-left:4px solid ${ord.status==='confirmed'?'#087b4b':'#d97706'}">
        <div class="row spread" style="flex-wrap:wrap;gap:6px">
          <div>
            <b>${esc(u?.fullTitleName||u?.name||ord.userId)}</b> · <b style="color:#087b4b">${money(ord.totalAmount)}</b><br>
            <small>${(ord.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}</small><br>
            <small class="muted">Keterangan / Alamat: ${esc(ord.shippingNote||'-')}</small>
          </div>
          <div class="row" style="gap:6px">
            <span class="status ${ord.status==='confirmed'?'approved':ord.status==='rejected'?'rejected':'pending'}">${ord.status==='confirmed'?'Terkonfirmasi':ord.status==='rejected'?'Ditolak':'Pending'}</span>
            <button class="button small" data-action="review-alkes-order" data-id="${esc(ord.id)}">Periksa & Konfirmasi</button>
          </div>
        </div>
      </article>`;
    }).join('')||empty('Belum ada pesanan Alkes.')}</div>
  `;
}

/* ============================================================================
5. SERTIFIKAT PESERTA, KONFIGURASI TTD/PREDIKAT & GENERATOR CETAK MASSAL
   ============================================================================ */
function renderMemberCertificates(force=false){
  if(!shouldRender('certificates', state.certificates, force)) return;
  const root=$('#portal-content');
  const html=state.certificates.length ? state.certificates.map(c=>{
    if(c.locked){
      return `<article class="card" style="border-left:4px solid #d97706;background:#fffbeb">
        <h3>${esc(c.title)}</h3>
        <p style="color:#78350f">Sertifikat terkunci sampai pelunasan biaya pelatihan dikonfirmasi.</p>
      </article>`;
    }
    return `<article class="card">
      <h3>${esc(c.title)}</h3>
      <p>No. <b>${esc(c.serial)}</b>${c.predicate?` · Predikat: <b>${esc(c.predicate)}</b>`:''} · ${date(c.createdAt)}</p>
      ${img(c.imagePath,'certificate-image','Sertifikat '+c.title)}
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
        <button class="button green" data-action="download-cert" data-id="${esc(c.id)}">↓ Cetak / Unduh Sertifikat PDF</button>
        <button class="button small" data-action="verify-cert-preview" data-serial="${esc(c.serial)}">Cek Orisinalitas QR</button>
      </div>
    </article>`;
  }).join('') : empty('Belum ada sertifikat.');
  root.innerHTML=`<h2>Sertifikat Profesional</h2><div class="stack">${html}</div>`;
}

function getActionCertPrefix(programId=''){
  const year=new Date().getFullYear();
  const cfg=state.cms?.certConfig||{};
  const ac=(cfg.actionCodes && programId) ? cfg.actionCodes[programId] : null;
  const rawCode=String(ac?.code||'').trim().toUpperCase().replace(/[^A-Z0-9_-]/g,'');
  return rawCode ? `HI/${rawCode}/${year}/` : `HI/${year}/`;
}

function nextAutoSerial(offset=0, programId=''){
  const prefix=getActionCertPrefix(programId);
  const cfg=state.cms?.certConfig||{};
  const ac=(cfg.actionCodes && programId) ? cfg.actionCodes[programId] : null;
  let maxNum=Number(ac?.lastSeq||0);
  for(const c of state.certificates){
    const s=String(c.serial||'').trim();
    if(s.startsWith(prefix)){
      const m=s.slice(prefix.length).match(/^(\d+)/);
      if(m)maxNum=Math.max(maxNum,Number(m[1]));
    }
  }
  for(const rec of Object.values(state.cms?.certIndex||{})){
    const s=String(rec?.serial||'').trim();
    if(s.startsWith(prefix)){
      const m=s.slice(prefix.length).match(/^(\d+)/);
      if(m)maxNum=Math.max(maxNum,Number(m[1]));
    }
  }
  const base=maxNum+1+offset;
  return `${prefix}${String(base).padStart(4,'0')}`;
}

function resolveProgramCompetenciesText(programId=''){
  const cfg=state.cms?.certConfig||{};
  const progMap=cfg.programCompetencies||{};
  if(programId && progMap[programId] && String(progMap[programId]).trim()){
    return String(progMap[programId]).trim();
  }
  return String(cfg.backCompetencies||'').trim();
}

function formatCompetencyItemsHtml(rawText){
  const lines=String(rawText||'')
    .split(/\r?\n/)
    .map(l=>l.trim())
    .filter(Boolean);
  if(!lines.length){
    return '<p class="muted" style="font-size:12.5px;margin:6px 0">Belum ada rincian kompetensi lulusan yang diatur.</p>';
  }
  const hasExplicitNumber=/^(\d+[\.)]|[-•*])\s*/.test(lines[0]);
  if(hasExplicitNumber){
    return `<div style="font-size:12.5px;line-height:1.58;color:#1e293b;margin-top:6px">${lines.map(l=>`<div style="padding:4px 0;border-bottom:1px dashed #e2e8f0">${esc(l)}</div>`).join('')}</div>`;
  }
  return `<ol class="cert-comp-list">${lines.map(l=>`<li>${esc(l)}</li>`).join('')}</ol>`;
}

const CERT_PDF_CHUNK_SIZE=50;

function updateCertSelectionBadge(){
  const count=document.querySelectorAll('.cert-pick:checked').length;
  const badge=$('#cert-selected-count');
  if(badge){
    badge.textContent=`Terpilih: ${count} peserta`;
    badge.style.background=count>CERT_PDF_CHUNK_SIZE?'#fef3c7':'#e6efeb';
    badge.style.color=count>CERT_PDF_CHUNK_SIZE?'#92400e':'#126744';
  }
  const submitBtn=$('#certificate-form button[type="submit"]');
  if(submitBtn){
    submitBtn.textContent=count>1
      ? `Terbitkan & Cetak PDF Kolektif (${count} Peserta)`
      : 'Terbitkan & Cetak PDF Terpilih';
  }
  const warn=$('#cert-chunk-notice');
  if(warn)warn.hidden=count<=CERT_PDF_CHUNK_SIZE;
}

function syncCertConfigFormToGenerator(cfgForm){
  const genForm=$('#certificate-form');
  if(!cfgForm || !genForm)return;
  const fd=new FormData(cfgForm);
  const map=[
    ['institutionName','heading'],
    ['subtitle','subtitle'],
    ['partnerName','partnerName'],
    ['intro','intro'],
    ['city','place'],
    ['bodyTemplate','body'],
    ['leftSignerName','leftName'],
    ['leftSignerTitle','leftTitle'],
    ['signerName','rightName'],
    ['signerTitle','rightTitle'],
    ['backTitle','backTitle']
  ];
  for(const [srcName,dstName] of map){
    const val=fd.get(srcName);
    const dst=genForm.querySelector(`[name="${dstName}"]`);
    if(dst && val!==null)dst.value=String(val);
  }
  const photoChk=genForm.querySelector('[name="showPhoto"]');
  if(photoChk)photoChk.checked=Boolean(fd.get('showParticipantPhoto'));
  const backChk=genForm.querySelector('[name="backEnabled"]');
  if(backChk)backChk.checked=Boolean(fd.get('backEnabled'));
  const backCompVal=fd.get('backCompetencies');
  const genBackContent=genForm.querySelector('[name="backContent"]');
  if(genBackContent && backCompVal!==null){
    const progId=genForm.querySelector('[name="programSelectId"]')?.value||'';
    const progSpecific=progId ? String(fd.get('programComp_'+progId)||'').trim() : '';
    genBackContent.value=progSpecific || String(backCompVal);
  }
}

function renderCertificateEditor(){
  const paidEnrollments=state.enrollments.filter(e=>HauraFinance.isPaidFull(e));
  const unpaidEnrollments=state.enrollments.filter(e=>!HauraFinance.isPaidFull(e)&&!HauraFinance.isLegacyFree(e));
  const batches=[...new Set(state.users.map(u=>String(u.batch||'').trim()).filter(Boolean))];
  const filteredPaid=paidEnrollments.filter(e=>{
    const u=state.users.find(x=>x.id===e.userId);
    if(certFilterProg!=='ALL' && e.programId!==certFilterProg)return false;
    if(certFilterBatch!=='ALL' && String(u?.batch||'').trim()!==certFilterBatch)return false;
    return true;
  });
  const filteredUnpaidCount=unpaidEnrollments.filter(e=>{
    const u=state.users.find(x=>x.id===e.userId);
    if(certFilterProg!=='ALL' && e.programId!==certFilterProg)return false;
    if(certFilterBatch!=='ALL' && String(u?.batch||'').trim()!==certFilterBatch)return false;
    return true;
  }).length;

  const cfg=state.cms?.certConfig||{};
  const actionCodes=cfg.actionCodes||{};
  const programCompetencies=cfg.programCompetencies||{};
  const rules=getPredicateRules();
  const selectedProgId=(certFilterProg!=='ALL'?certFilterProg:'') || cfg.defaultProgramId || state.programs[0]?.id || '';
  const initialBackContent=resolveProgramCompetenciesText(selectedProgId);
  const backEnabledDefault=cfg.backEnabled!==false;
  const showPhotoDefault=cfg.showParticipantPhoto!==false;
  const yearNow=new Date().getFullYear();

  const progSelectOpts=`<option value="">— Pilih Pelatihan Tersedia —</option>`+
    state.programs.map(p=>{
      const cCode=actionCodes[p.id]?.code ? ` [${actionCodes[p.id].code}]` : '';
      return `<option value="${esc(p.id)}" ${selectedProgId===p.id?'selected':''}>${esc(p.title)}${esc(cCode)}</option>`;
    }).join('');
  const progFilterOpts=`<option value="ALL">Semua Program</option>`+
    state.programs.map(p=>`<option value="${esc(p.id)}" ${certFilterProg===p.id?'selected':''}>${esc(p.title)}</option>`).join('');
  const batchOpts=`<option value="ALL">Semua Angkatan / Kelas</option>`+
    batches.map(b=>{
      const cnt=paidEnrollments.filter(e=>{
        const u=state.users.find(x=>x.id===e.userId);
        if(certFilterProg!=='ALL' && e.programId!==certFilterProg)return false;
        return String(u?.batch||'').trim()===b;
      }).length;
      return `<option value="${esc(b)}" ${certFilterBatch===b?'selected':''}>${esc(b)} (${cnt} Lunas)</option>`;
    }).join('');

  const candidateRows=filteredPaid.length ? filteredPaid.map((e,idx)=>{
    const u=state.users.find(x=>x.id===e.userId);
    const prog=state.programs.find(x=>x.id===e.programId);
    const title=e.programTitle||prog?.title||'Program';
    const alreadyIssued=state.certificates.some(c=>c.enrollmentId===e.id);
    const scInfo=resolveParticipantScoreAndPredicate(e);
    const hasPhoto=Boolean(u?.photoPath);
    const searchKey=`${u?.fullTitleName||''} ${u?.name||''} ${u?.institution||''} ${u?.batch||''} ${title}`.toLowerCase();
    return `<div class="cert-candidate-row" data-search="${esc(searchKey)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #e2e8f0;flex-wrap:wrap">
      <label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;min-width:220px">
        <input type="checkbox" class="cert-pick" value="${esc(e.id)}" ${idx===0?'checked':''}>
        <div>
          <b>${esc(u?.fullTitleName||u?.name||e.userId)}</b> <small class="muted">(${esc(u?.batch||'Tanpa Angkatan')})</small><br>
          <small>${esc(title)} · Nilai: <b>${scInfo.score!==null?esc(scInfo.score):'-'}</b> (${esc(scInfo.predicate||'Belum ada nilai')}${scInfo.fromDigitalEval?' · Otomatis App':''}) · <span style="color:${hasPhoto?'#087b4b':'#b45309'};font-weight:700">${hasPhoto?'Pas Foto 3×4 Siap':'Belum Ada Foto'}</span></small>
        </div>
      </label>
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <button type="button" class="button small" style="background:#0d9488" data-action="grade-enrollment" data-id="${esc(e.id)}">Nilai</button>
        ${u?`<button type="button" class="button small ghost" style="border:1px solid #cbd5e1;color:#082740" data-action="admin-edit-biodata" data-id="${esc(u.id)}">Biodata / Foto</button>`:''}
        <span class="status ${alreadyIssued?'approved':'pending'}">${alreadyIssued?'Sudah Terbit':'Belum Terbit'}</span>
      </div>
    </div>`;
  }).join('') : empty('Tidak ada peserta lunas pada filter ini.');

  const issuedFiltered=state.certificates.filter(c=>{
    const u=state.users.find(x=>x.id===c.userId);
    if(certFilterProg!=='ALL' && c.programId!==certFilterProg)return false;
    if(certFilterBatch!=='ALL' && String(u?.batch||'').trim()!==certFilterBatch)return false;
    return true;
  });

  $('#portal-content').innerHTML=`
    <div class="row spread" style="flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px">
      <h2 style="margin:0">Generator & Cetak Sertifikat (Kolektif Angkatan, Bolak-Balik & QR Pojok Kiri)</h2>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="button small" style="background:#0d9488" data-action="open-batch-grade">📊 Input Nilai (Per Angkatan / Per Orang)</button>
        <button type="button" class="button small green" data-action="open-admin-bulk-enroll">+ Daftarkan Peserta Pelatihan</button>
      </div>
    </div>

    <details class="card" style="margin-bottom:16px">
      <summary style="font-weight:700;cursor:pointer">Konfigurasi Sertifikat Terpadu (Mitra, Pas Foto 3×4, Penandatangan Kiri & Kanan, Stempel, Bolak-Balik & Multi-Kode)</summary>
      <form id="cert-config-form" data-form="save-cert-config" style="margin-top:12px">
        <div class="grid">
          ${field('Nama Institusi Tersimpan','institutionName','text',cfg.institutionName||'HAURA INSTITUTE','maxlength="120"')}
          ${field('Subjudul Institusi Tersimpan','subtitle','text',cfg.subtitle||'Center of Medical Excellence','maxlength="120"')}
        </div>

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin:10px 0">
          <b style="color:#082740;font-size:13.5px">Identitas & Logo Institusi Mitra Tersimpan (Opsional)</b>
          <div class="grid" style="margin-top:8px">
            ${field('Nama Institusi / Organisasi Mitra Tersimpan','partnerName','text',cfg.partnerName||'','maxlength="140" placeholder="Contoh: DPD PPNI Lombok Tengah / RSUD Provinsi NTB"')}
            <div class="field">
              <label for="cfg-partner-logo-file">Upload Gambar Logo Mitra Tersimpan</label>
              <input id="cfg-partner-logo-file" name="partnerLogoFile" type="file" accept="image/jpeg,image/png,image/webp">
              <div class="sign-preview-box" style="margin-top:6px">
                ${cfg.partnerLogoPath?`<img src="./assets/logo.png" data-file="${esc(cfg.partnerLogoPath)}" alt="Logo Mitra">`:'<span class="muted">Belum ada logo mitra tersimpan</span>'}
              </div>
              ${cfg.partnerLogoPath?`<button type="button" class="button small danger" data-action="remove-partner-logo" style="margin-top:6px">Hapus Logo Mitra</button>`:''}
            </div>
          </div>
          <label class="check-label" style="margin-top:4px;cursor:pointer">
            <input type="checkbox" name="showParticipantPhoto" ${showPhotoDefault?'checked':''}>
            <span><b>Tampilkan Kotak Pas Foto 3×4 Berbingkai di Sisi Kiri Nama Peserta</b> (diambil otomatis dari foto Biodata / ID Card peserta)</span>
          </label>
        </div>

        <div class="grid">
          ${field('Kalimat Pembuka Default','intro','text',cfg.intro||'Diberikan kepada:','maxlength="150"')}
          ${field('Kota Penerbitan Default','city','text',cfg.city||'Lombok Tengah','maxlength="100"')}
        </div>
        <div class="grid">
          ${field('Nama Penandatangan Utama / Kanan Tersimpan','signerName','text',cfg.signerName||author,'maxlength="160"')}
          ${field('Jabatan Penandatangan Utama / Kanan Tersimpan','signerTitle','text',cfg.signerTitle||'Direktur Haura Institute','maxlength="160"')}
        </div>
        ${field('NIP / NIRA / No. Induk Penandatangan Kanan','signerIdNumber','text',cfg.signerIdNumber||'','maxlength="100"')}
        <div class="grid">
          ${field('Nama Penandatangan Kiri Tersimpan','leftSignerName','text',cfg.leftSignerName||'','maxlength="160" placeholder="Contoh: Ns. Ahmad Fudhali, S.Kep.M.Tr.Kep."')}
          ${field('Jabatan Penandatangan Kiri Tersimpan','leftSignerTitle','text',cfg.leftSignerTitle||'','maxlength="160" placeholder="Contoh: Master of Trainer / Ketua Panitia"')}
        </div>
        <div class="field">
          <label for="cfg-left-sign-file">Upload Gambar Tanda Tangan (TTD) Kiri Tersimpan</label>
          <input id="cfg-left-sign-file" name="leftSignatureFile" type="file" accept="image/jpeg,image/png,image/webp">
          <div class="sign-preview-box" style="margin-top:6px">
            ${cfg.leftSignaturePath?`<img src="./assets/logo.png" data-file="${esc(cfg.leftSignaturePath)}" alt="TTD Kiri">`:'<span class="muted">Belum ada TTD kiri tersimpan</span>'}
          </div>
        </div>
        <div class="grid">
          <div class="field">
            <label for="cfg-sign-file">Upload Gambar Tanda Tangan (TTD) Kanan Tersimpan</label>
            <input id="cfg-sign-file" name="signatureFile" type="file" accept="image/jpeg,image/png,image/webp">
            <div class="sign-preview-box" style="margin-top:6px">
              ${cfg.signaturePath?`<img src="./assets/logo.png" data-file="${esc(cfg.signaturePath)}" alt="TTD Tersimpan">`:'<span class="muted">Belum ada TTD tersimpan</span>'}
            </div>
          </div>
          <div class="field">
            <label for="cfg-stamp-file">Upload Gambar Stempel Instansi Tersimpan</label>
            <input id="cfg-stamp-file" name="stampFile" type="file" accept="image/jpeg,image/png,image/webp">
            <div class="sign-preview-box" style="margin-top:6px">
              ${cfg.stampPath?`<img src="./assets/logo.png" data-file="${esc(cfg.stampPath)}" alt="Stempel Tersimpan">`:'<span class="muted">Belum ada stempel tersimpan</span>'}
            </div>
          </div>
        </div>
        ${area('Redaksi Default Sertifikat (Tetap Bisa Diedit Manual di Form)','bodyTemplate',cfg.bodyTemplate||'Diberikan kepada peserta yang telah menyelesaikan program dan evaluasi dengan baik:','maxlength="3000"')}

        <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:14px;margin:14px 0">
          <b style="color:#065f46;font-size:14px">Pengaturan Sertifikat Bolak-Balik (Halaman 2 — Kompetensi Lulusan)</b>
          <label class="check-label" style="margin:8px 0;cursor:pointer">
            <input type="checkbox" name="backEnabled" ${backEnabledDefault?'checked':''}>
            <span><b>Aktifkan Halaman Belakang (Kompetensi Lulusan)</b> — otomatis tampil di Preview & tercetak 2 halaman PDF A4 Landscape (siap duplex)</span>
          </label>
          <div class="grid">
            ${field('Judul Halaman Belakang Default','backTitle','text',cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN','maxlength="160"')}
            ${field('Subjudul Halaman Belakang Default','backSubtitle','text',cfg.backSubtitle||'Lampiran Transkrip Kompetensi Sertifikat Pelatihan','maxlength="160"')}
          </div>
          ${area('Teks / Daftar Poin Kompetensi Lulusan Default (pisahkan tiap poin dengan baris baru / Enter)','backCompetencies',cfg.backCompetencies||'','rows="5" maxlength="5000" placeholder="1. Mampu melakukan pengkajian klinis...&#10;2. Mampu melakukan tindakan keperawatan..."')}
        </div>

        <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin:12px 0">
          <b>Multi-Kode Nomor Sertifikat & Kompetensi Khusus per Tindakan / Pelatihan</b>
          <p class="muted" style="font-size:12.5px;margin:4px 0 10px">Isi kode singkat tindakan (misal: <b>WC</b> untuk Wound Care, <b>SUT</b> untuk Suturing, <b>IV</b> untuk Infus) serta daftar kompetensi khusus jika berbeda tiap pelatihan.</p>
          ${state.programs.length ? state.programs.map(p=>{
            const ac=actionCodes[p.id]||{};
            const codeVal=ac.code||'';
            const compVal=programCompetencies[p.id]||'';
            const previewFmt=codeVal ? `HI/${codeVal}/${yearNow}/0001` : `HI/${yearNow}/0001`;
            return `<div style="padding:8px 0;border-bottom:1px dashed #cbd5e1">
              <div class="row spread" style="gap:8px;flex-wrap:wrap">
                <div style="flex:1;min-width:200px">
                  <b style="font-size:13px">${esc(p.title)}</b><br>
                  <small class="muted">Format: <code>${esc(previewFmt)}</code> (Urut terakhir: ${Number(ac.lastSeq||0)})</small>
                </div>
                <input type="text" name="actionCode_${esc(p.id)}" value="${esc(codeVal)}" maxlength="16" placeholder="Kode (mis. WC)" style="width:140px;text-transform:uppercase">
              </div>
              <textarea name="programComp_${esc(p.id)}" rows="2" maxlength="4000" placeholder="Opsional: Daftar kompetensi lulusan khusus untuk pelatihan ${esc(p.title)} (kosongkan jika memakai kompetensi default di atas)" style="margin-top:6px;font-size:12.5px">${esc(compVal)}</textarea>
            </div>`;
          }).join('') : '<small class="muted">Belum ada program/tindakan terdaftar.</small>'}
        </div>

        <div class="grid">
          ${field('Ambang Predikat Tertinggi (Nilai >=)','minA','number',String(rules.minA),'min="0" max="100" step="1"')}
          ${field('Label Predikat Tertinggi','labelA','text',rules.labelA,'maxlength="60"')}
        </div>
        <div class="grid">
          ${field('Ambang Predikat Kedua (Nilai >=)','minB','number',String(rules.minB),'min="0" max="100" step="1"')}
          ${field('Label Predikat Kedua','labelB','text',rules.labelB,'maxlength="60"')}
        </div>
        <div class="grid">
          ${field('Ambang Predikat Ketiga (Nilai >=)','minC','number',String(rules.minC),'min="0" max="100" step="1"')}
          ${field('Label Predikat Ketiga & Di Bawahnya','labelC','text',rules.labelC,'maxlength="60"')}
        </div>
        ${field('Label Predikat Terendah (Di Bawah Ambang Ketiga)','labelD','text',rules.labelD,'maxlength="60"')}
        ${submit('Simpan Konfigurasi Sertifikat Permanen','green')}
      </form>
    </details>

    <div class="card" style="margin-bottom:16px;border-left:4px solid #087b4b">
      <div style="font-weight:700;color:#082740;margin-bottom:8px">Pilih Peserta Penerbitan Sertifikat (Kolektif per Angkatan, Semua, atau Per Orang)</div>
      <div class="row" style="gap:10px;flex-wrap:wrap;align-items:end">
        <div class="field" style="margin:0;flex:1;min-width:200px"><label for="cert-filter-prog">Filter Program</label><select id="cert-filter-prog">${progFilterOpts}</select></div>
        <div class="field" style="margin:0;flex:1;min-width:200px"><label for="cert-filter-batch">Pilih Angkatan / Kelas (Kolektif)</label><select id="cert-filter-batch">${batchOpts}</select></div>
        <div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">
          <span id="cert-selected-count" class="pill">Terpilih: ${filteredPaid.length?1:0} peserta</span>
          <button type="button" class="button small" data-action="cert-select-all">✓ Pilih Kolektif (${filteredPaid.length})</button>
          <button type="button" class="button small ghost" style="border:1px solid #cbd5e1;color:#082740" data-action="cert-unselect-all">Batal Pilih (Pilih Per Orang)</button>
          <button type="button" class="button small green" data-action="direct-download-selected-certs">↓ Unduh PDF Tercentang</button>
        </div>
      </div>
      <div style="margin-top:10px">
        <input type="search" id="cert-search-user" placeholder="🔍 Cari nama, instansi, atau angkatan untuk mencentang per orang…" style="width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px">
      </div>
      ${filteredUnpaidCount>0 ? `
        <div style="margin-top:8px;font-size:12.5px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;padding:7px 10px;border-radius:8px">
          Catatan: Terdapat <b>${filteredUnpaidCount} peserta</b> pada filter ini yang belum lunas sehingga belum tampil di daftar penerbitan sertifikat.
        </div>
      ` : ''}
      <div id="cert-chunk-notice" class="notice" style="border-radius:8px;margin-top:10px;font-size:12.5px" hidden>
        <b>Mode Cetak Massal (&gt; 50 Peserta):</b> Sistem mendukung cetak tanpa batas jumlah peserta dan otomatis membagi file unduhan per <b>50 sertifikat</b> per PDF agar ringan, cepat, dan tidak gagal di memori perangkat.
      </div>
      <div style="max-height:260px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:8px;margin-top:10px;background:#fff">
        ${candidateRows}
      </div>
    </div>

    <div class="cert-grid">
      <form id="certificate-form" data-form="publish-cert-batch" class="card">
        <div class="field">
          <label for="serial">Nomor Sertifikat Awal (Multi-Kode Tindakan)</label>
          <div class="row" style="gap:6px">
            <input id="serial" name="serial" type="text" value="${esc(nextAutoSerial(0,selectedProgId))}" required maxlength="80" style="flex:1">
            <button type="button" class="button small" data-action="fetch-next-serial">Sinkron No. Server</button>
          </div>
        </div>
        ${field('Nama Institusi','heading','text',cfg.institutionName||'HAURA INSTITUTE','required maxlength="80"')}
        ${field('Subjudul','subtitle','text',cfg.subtitle||'Center of Medical Excellence','maxlength="100"')}
        ${field('Nama Mitra (opsional)','partnerName','text',cfg.partnerName||'','maxlength="140" placeholder="Nama institusi / organisasi mitra"')}
        ${field('Logo Mitra (opsional)','partner','file','','accept="image/jpeg,image/png,image/webp" data-cert-image="partner"')}
        ${field('Logo Utama','main','file','','accept="image/jpeg,image/png,image/webp" data-cert-image="main"')}
        <div class="field" style="background:#f8fafc;border:1px solid #e2e8f0;padding:8px 10px;border-radius:8px">
          <label class="check-label" style="cursor:pointer;margin:0">
            <input type="checkbox" id="cert-show-photo" name="showPhoto" ${showPhotoDefault?'checked':''}>
            <span><b>Tampilkan Pas Foto 3×4 Berbingkai</b> (otomatis dari Biodata / ID Card peserta)</span>
          </label>
        </div>
        ${field('Kalimat Pembuka','intro','text',cfg.intro||'Diberikan kepada:','maxlength="150"')}
        ${field('Redaksi / Isi Teks Sertifikat (Dapat Diubah Manual)','body','text',cfg.bodyTemplate||'Atas partisipasinya dalam program pelatihan:','maxlength="300"')}
        <div class="field">
          <label for="cert-program-select">Pilihan Pelatihan / Tindakan</label>
          <select id="cert-program-select" name="programSelectId">${progSelectOpts}</select>
        </div>
        ${field('Judul Pelatihan di Sertifikat (Opsional — Timpa Teks Pilihan Pelatihan)','course','text','','maxlength="150" placeholder="Kosongkan untuk memakai nama pelatihan terpilih"')}
        <div class="field">
          <label for="pred">Predikat Sertifikat (Otomatis dari Nilai Evaluasi)</label>
          <input id="pred" name="predicate" type="text" readonly value="${esc(computeAutoPredicate(85))}" style="background:#f1f5f9;font-weight:700;color:#087b4b">
          <small class="muted">Terisi otomatis mengikuti nilai akhir evaluasi peserta pada tiap sertifikat.</small>
        </div>
        ${field('Tempat','place','text',cfg.city||'Lombok Tengah','maxlength="60"')}
        ${field('Tanggal Terbit','issued','date',new Date().toISOString().slice(0,10),'required')}
        ${field('Nama Penandatangan Kiri','leftName','text',cfg.leftSignerName||'','maxlength="100" placeholder="Contoh: Ns. Ahmad Fudhali, S.Kep.M.Tr.Kep."')}
        ${field('Jabatan Kiri','leftTitle','text',cfg.leftSignerTitle||'','maxlength="100" placeholder="Contoh: Master of Trainer"')}
        ${field('Tanda Tangan Kiri','left','file','','accept="image/jpeg,image/png,image/webp" data-cert-image="left"')}
        ${field('Nama Penandatangan Kanan','rightName','text',cfg.signerName||author,'maxlength="100"')}
        ${field('Jabatan Kanan','rightTitle','text',cfg.signerTitle||'Direktur Haura Institute','maxlength="100"')}
        ${field('Tanda Tangan Kanan','right','file','','accept="image/jpeg,image/png,image/webp" data-cert-image="right"')}

        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:10px;margin:10px 0">
          <label class="check-label" style="cursor:pointer;margin-bottom:6px">
            <input type="checkbox" id="cert-back-enabled" name="backEnabled" ${backEnabledDefault?'checked':''}>
            <span><b>Sertakan Halaman Belakang (Kompetensi Lulusan)</b></span>
          </label>
          ${field('Judul Halaman Belakang','backTitle','text',cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN','maxlength="160"')}
          ${area('Daftar Poin / Teks Kompetensi Lulusan (Halaman 2)','backContent',initialBackContent,'rows="5" maxlength="5000"')}
        </div>

        ${submit(filteredPaid.length>1?'Terbitkan & Cetak PDF Kolektif':'Terbitkan & Cetak PDF Terpilih','green')}
        <p><button class="button" type="button" data-action="preview-pdf">Unduh Preview PDF (Depan & Belakang)</button></p>
      </form>
      <div class="cert-scroll">
        <div class="cert-page-badge">Halaman 1 — Tampak Depan Sertifikat (A4 Landscape)</div>
        <div id="certificate-preview" class="certificate"></div>
        <div id="certificate-back-wrapper" style="margin-top:18px" ${backEnabledDefault?'':'hidden'}>
          <div class="cert-page-badge back">Halaman 2 — Tampak Belakang Sertifikat / Kompetensi Lulusan (Siap Cetak Duplex)</div>
          <div id="certificate-preview-back" class="certificate certificate-back"></div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:20px">
      <div class="row spread" style="flex-wrap:wrap;gap:8px;margin-bottom:10px">
        <h3 style="margin:0">Sertifikat Sudah Terbit (${issuedFiltered.length})</h3>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button type="button" class="button small" data-action="issued-select-all">Centang Semua</button>
          <button type="button" class="button small green" data-action="print-issued-selected">Cetak PDF Sertifikat Dicentang</button>
        </div>
      </div>
      ${issuedFiltered.length ? issuedFiltered.map(c=>{
        const u=state.users.find(x=>x.id===c.userId);
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px;border-bottom:1px solid #e2e8f0;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
            <input type="checkbox" class="issued-pick" value="${esc(c.id)}">
            <span><b>${esc(c.serial)}</b> — ${esc(u?.fullTitleName||u?.name||c.userId)} (${esc(c.title)})${c.predicate?` · <b>${esc(c.predicate)}</b>`:''}${c.backEnabled||c.backImagePath||c.backContent?' · <span class="pill" style="font-size:10.5px;background:#dcfce7;color:#166534">2 Hal (Bolak-Balik)</span>':''}</span>
          </label>
          <div class="row" style="gap:6px">
            <button type="button" class="button small" data-action="verify-cert-preview" data-serial="${esc(c.serial)}">Cek QR</button>
            <button type="button" class="button small green" data-action="admin-print-one-cert" data-id="${esc(c.id)}">Cetak 1 PDF</button>
          </div>
        </div>`;
      }).join('') : empty('Belum ada sertifikat terbit pada filter ini.')}
    </div>
  `;

  (async()=>{
    const cfgLatest=state.cms?.certConfig||{};
    if(cfgLatest.partnerLogoPath && !certImages.partner){
      const d=await ensureStorageDataUrl(cfgLatest.partnerLogoPath);
      if(d){certImages.partner=d;updateCertificate();}
    }
    if(cfgLatest.signaturePath && !certImages.right){
      const d=await ensureStorageDataUrl(cfgLatest.signaturePath);
      if(d){certImages.right=d;updateCertificate();}
    }
    if(cfgLatest.leftSignaturePath && !certImages.left){
      const d=await ensureStorageDataUrl(cfgLatest.leftSignaturePath);
      if(d){certImages.left=d;updateCertificate();}
    }
    if(cfgLatest.stampPath && !certImages.stamp){
      const d=await ensureStorageDataUrl(cfgLatest.stampPath);
      if(d){certImages.stamp=d;updateCertificate();}
    }
  })();

  updateCertSelectionBadge();
  updateCertificate();
}

function certificateData(){
  const f=$('#certificate-form');
  if(!f)return {};
  const obj=Object.fromEntries(new FormData(f));
  const backChk=f.querySelector('[name="backEnabled"]');
  if(backChk)obj.backEnabled=backChk.checked?'on':'';
  const photoChk=f.querySelector('[name="showPhoto"]');
  if(photoChk)obj.showPhoto=photoChk.checked?'on':'';
  return obj;
}

function isBackPageEnabled(c=null, overrideBack=null){
  if(overrideBack && typeof overrideBack.enabled==='boolean')return overrideBack.enabled;
  const formObj=c||certificateData();
  if($('#certificate-form'))return Boolean(formObj.backEnabled);
  return state.cms?.certConfig?.backEnabled!==false;
}

function resolveCertificateCourseTitle(c, enr, prog){
  const manualOverride=(c.course||'').trim();
  if(manualOverride)return manualOverride;
  const chosenProg=c.programSelectId ? state.programs.find(p=>p.id===c.programSelectId) : null;
  if(chosenProg?.title)return chosenProg.title;
  return enr?.programTitle || prog?.title || 'Nama Program Pelatihan';
}

function updateCertificate(overrideEnr=null, overrideSerial=null, overrideBack=null, overrideOpts=null){
  const el=$('#certificate-preview');if(!el)return;
  const c=certificateData();
  const cfg=state.cms?.certConfig||{};
  const checkedEl=document.querySelector('.cert-pick:checked');
  const enr=overrideEnr||(checkedEl?state.enrollments.find(e=>e.id===checkedEl.value):null);
  const u=enr?state.users.find(x=>x.id===enr.userId):null;
  const prog=enr?state.programs.find(x=>x.id===enr.programId):null;
  const courseName=resolveCertificateCourseTitle(c, enr, prog);
  const scoreInfo=enr ? resolveParticipantScoreAndPredicate(enr) : {score:85,predicate:computeAutoPredicate(85)};
  const predicateLabel=scoreInfo.predicate || computeAutoPredicate(scoreInfo.score) || 'Memuaskan';
  const predInput=$('#pred');
  if(predInput && !overrideEnr)predInput.value=predicateLabel;

  const activeProgId=enr?.programId || c.programSelectId || '';
  const serial=overrideSerial||c.serial||nextAutoSerial(0,activeProgId);
  const qrDataUrl=makeQrDataUrl(certVerifyURL(serial));
  const issuedFmt=c.issued?new Date(c.issued+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'long',year:'numeric'}):'';
  const placeText=String(c.place||cfg.city||'Lombok Tengah').trim();
  const instName=String(c.heading||cfg.institutionName||'HAURA INSTITUTE').trim();
  const instSub=String(c.subtitle||cfg.subtitle||'Center of Medical Excellence').trim();
  const introText=String(c.intro||cfg.intro||'Diberikan kepada:').trim();
  const bodyText=String(c.body||cfg.bodyTemplate||'Atas partisipasinya dalam program pelatihan:').trim();

  const partnerName=String((overrideOpts?.partnerName!==undefined ? overrideOpts.partnerName : (c.partnerName!==undefined ? c.partnerName : cfg.partnerName))||'').trim();
  const partnerLogoSrc=overrideOpts?.partnerLogoSrc!==undefined ? overrideOpts.partnerLogoSrc : certImages.partner;
  const hasPartner=Boolean(partnerLogoSrc || partnerName);

  const showPhoto=overrideOpts?.showPhoto!==undefined
    ? Boolean(overrideOpts.showPhoto)
    : ($('#certificate-form') ? Boolean(c.showPhoto) : (cfg.showParticipantPhoto!==false));
  const userPhotoPath=u?.photoPath || overrideEnr?.photoPath || '';
  const cachedPhotoSrc=userPhotoPath ? (storageDataUrlCache.get(userPhotoPath)||'') : '';
  if(showPhoto && userPhotoPath && !cachedPhotoSrc && !isOffline()){
    ensureStorageDataUrl(userPhotoPath).then(dUrl=>{
      if(dUrl)updateCertificate(overrideEnr, overrideSerial, overrideBack, overrideOpts);
    });
  }

  const photoFrameHtml=showPhoto ? (
    cachedPhotoSrc
      ? `<div class="cert-photo-frame" style="width:84px;height:112px;padding:3px;background:#ffffff;border:2px solid #082740;box-shadow:0 3px 10px rgba(8,39,64,.16);border-radius:4px;flex-shrink:0;box-sizing:border-box">
          <div style="width:100%;height:100%;border:1px solid #c5a059;box-sizing:border-box;overflow:hidden;border-radius:2px;background:#f1f5f9">
            <img src="${esc(cachedPhotoSrc)}" alt="Pas Foto 3x4" style="width:100%;height:100%;object-fit:cover;object-position:center top;display:block">
          </div>
        </div>`
      : `<div class="cert-photo-frame" style="width:84px;height:112px;padding:3px;background:#ffffff;border:2px solid #082740;box-shadow:0 3px 10px rgba(8,39,64,.10);border-radius:4px;flex-shrink:0;box-sizing:border-box">
          <div style="width:100%;height:100%;border:1px dashed #94a3b8;box-sizing:border-box;border-radius:2px;background:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#64748b;font-size:9px;font-weight:700;line-height:1.3;text-align:center;padding:4px">
            <span>PAS FOTO</span>
            <span>3 × 4</span>
          </div>
        </div>`
  ) : '';

  const headerHtml=hasPartner ? `
    <div style="width:100%;display:flex;align-items:center;justify-content:center;gap:18px;padding:0 10px">
      <div style="display:flex;align-items:center;gap:12px;text-align:left;max-width:440px">
        <img src="${esc(certImages.main)}" alt="Logo Utama" style="height:60px;max-width:110px;object-fit:contain;flex-shrink:0">
        <div style="min-width:0">
          <h2 style="margin:0;font-size:21px;letter-spacing:.9px;color:#082740;line-height:1.15">${esc(instName)}</h2>
          <span class="cert-sub" style="display:block;margin-top:2px;font-size:11px;letter-spacing:.8px;color:#087b4b;font-weight:700">${esc(instSub)}</span>
        </div>
      </div>
      <div style="width:1.5px;height:52px;background:#cbd5e1;flex-shrink:0"></div>
      <div style="display:flex;align-items:center;gap:11px;text-align:left;max-width:340px">
        ${partnerLogoSrc?`<img src="${esc(partnerLogoSrc)}" alt="Logo Mitra" style="height:56px;max-width:110px;object-fit:contain;flex-shrink:0">`:''}
        <div style="min-width:0">
          <div style="font-size:9px;font-weight:800;letter-spacing:1px;color:#8f7427;text-transform:uppercase">Mitra Penyelenggara</div>
          <div style="font-size:14.5px;font-weight:800;color:#082740;line-height:1.2;margin-top:2px">${esc(partnerName||'Institusi Mitra')}</div>
        </div>
      </div>
    </div>
  ` : `
    <div style="width:100%">
      <div class="cert-logos"><img src="${esc(certImages.main)}" alt="Logo"></div>
      <h2 style="margin:6px 0 2px;font-size:26px;letter-spacing:1.2px;color:#082740">${esc(instName)}</h2>
      <span class="cert-sub" style="font-size:12px;letter-spacing:1px;color:#087b4b;font-weight:700">${esc(instSub)}</span>
    </div>
  `;

  const leftSignerName=String((c.leftName!==undefined && c.leftName!=='' ? c.leftName : cfg.leftSignerName)||'').trim();
  const leftSignerTitle=String((c.leftTitle!==undefined && c.leftTitle!=='' ? c.leftTitle : cfg.leftSignerTitle)||'').trim();
  const rightSignerName=String((c.rightName!==undefined && c.rightName!=='' ? c.rightName : (cfg.signerName||author))||author).trim();
  const rightSignerTitle=String((c.rightTitle!==undefined && c.rightTitle!=='' ? c.rightTitle : (cfg.signerTitle||'Direktur Haura Institute'))||'Direktur Haura Institute').trim();
  const signerIdHtml=cfg.signerIdNumber ? `<small style="display:block;font-size:10px;color:#475569;margin-top:1px">${esc(cfg.signerIdNumber)}</small>` : '';

  const stampTag=certImages.stamp
    ? `<img src="${esc(certImages.stamp)}" alt="Stempel" style="position:absolute;left:50%;transform:translateX(-95%);top:6px;width:74px;height:74px;object-fit:contain;opacity:.84;pointer-events:none;z-index:2">`
    : '';

  const hasLeftSigner=Boolean(leftSignerName || leftSignerTitle || certImages.left);

  const leftColHtml=`
    <div class="cert-sign-col cert-sign-left" style="text-align:center">
      <div style="font-size:11px;color:#475569;margin-bottom:4px">&nbsp;</div>
      ${certImages.left?`<img class="sign-img" src="${esc(certImages.left)}" alt="Tanda tangan kiri">`:'<div class="signature-space"></div>'}
      <b>${esc(leftSignerName)}</b>
      <span>${esc(leftSignerTitle)}</span>
    </div>
  `;

  const qrBottomLeftHtml=`
    <div class="cert-qr-corner" style="display:flex;align-items:center;gap:9px;text-align:left;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;flex-shrink:0">
      <img src="${qrDataUrl}" alt="QR Verifikasi" style="width:68px;height:68px;border:1px solid #e2e8f0;padding:2px;background:#fff;border-radius:5px;display:block;flex-shrink:0">
      <div style="line-height:1.32">
        <div style="font-size:8px;font-weight:800;letter-spacing:.6px;color:#087b4b;text-transform:uppercase">Terverifikasi Digital</div>
        <div style="font-size:8.5px;font-weight:700;color:#082740;margin-top:1px">Scan Cek Keaslian</div>
        <div style="font-size:8px;color:#475569;margin-top:2px;max-width:132px;word-break:break-all">No. ${esc(serial)}</div>
      </div>
    </div>
  `;

  const rightColHtml=`
    <div class="cert-sign-col cert-sign-right" style="text-align:center">
      <div style="font-size:11.5px;color:#1e293b;margin-bottom:4px">${esc(placeText)}, ${esc(issuedFmt)}</div>
      ${stampTag}
      ${certImages.right?`<img class="sign-img" src="${esc(certImages.right)}" alt="Tanda tangan kanan">`:'<div class="signature-space"></div>'}
      <b>${esc(rightSignerName)}</b>
      <span>${esc(rightSignerTitle)}</span>
      ${signerIdHtml}
    </div>
  `;

  el.innerHTML=`
    ${headerHtml}
    <div style="width:100%;max-width:880px;margin:0 auto">
      <div style="display:flex;align-items:center;justify-content:center;gap:18px;margin:2px auto 6px;max-width:850px">
        ${photoFrameHtml}
        <div style="text-align:${photoFrameHtml?'left':'center'};min-width:0;${photoFrameHtml?'max-width:690px':''}">
          <p style="margin:0 0 2px;font-size:13px;color:#475569">${esc(introText)}</p>
          <h3 style="margin:2px 0 4px;font-size:25px;color:#082740;font-weight:800;line-height:1.18;max-width:100%;border-bottom:1.5px solid #082740;padding-bottom:5px">${esc(u?.fullTitleName||u?.name||'Nama Peserta')}</h3>
          <p style="margin:0;font-size:13.5px;color:#334155;font-weight:600">${esc(u?.institution||'Instansi Peserta')}</p>
        </div>
      </div>
      <p style="margin:4px 0;font-size:13px;color:#334155">${esc(bodyText)}</p>
      <div class="cert-course" style="font-size:18.5px;font-weight:800;color:#082740;margin:5px 0 5px">${esc(courseName)}</div>
      <div class="cert-predicate" style="display:inline-block;background:#f0fdf4;border:1px solid #86efac;color:#065f46;padding:4px 14px;border-radius:999px;font-size:12.5px;font-weight:700">Predikat: ${esc(predicateLabel)}${scoreInfo.score!==null?` (Nilai: ${esc(scoreInfo.score)})`:''}</div>
    </div>
    <div style="width:100%">
      <div class="cert-bottom-grid" style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px;width:100%;box-sizing:border-box">
        <div style="display:flex;align-items:flex-end;gap:22px;flex:1;min-width:0">
          ${qrBottomLeftHtml}
          ${hasLeftSigner ? leftColHtml : ''}
        </div>
        ${rightColHtml}
      </div>
      <p class="cert-meta" style="margin:6px 0 0;font-size:10px;color:#64748b">No. ${esc(serial)} · ${esc(instName)}${partnerName?` × ${esc(partnerName)}`:''}</p>
    </div>
  `;

  // Render Halaman 2 (Belakang — Kompetensi Lulusan)
  const backWrap=$('#certificate-back-wrapper');
  const backEl=$('#certificate-preview-back');
  const showBack=isBackPageEnabled(c, overrideBack);
  if(backWrap)backWrap.hidden=!showBack;
  if(backEl && showBack){
    const backTitle=String(overrideBack?.title || c.backTitle || cfg.backTitle || 'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN').trim();
    const backSubtitle=String(overrideBack?.subtitle || cfg.backSubtitle || 'Lampiran Transkrip Kompetensi Sertifikat Pelatihan').trim();
    const rawBackContent=overrideBack?.content!==undefined
      ? String(overrideBack.content)
      : (c.backContent!==undefined && String(c.backContent).trim()!==''
          ? String(c.backContent)
          : resolveProgramCompetenciesText(activeProgId));

    const backPhotoThumb=showPhoto && cachedPhotoSrc
      ? `<div style="width:45px;height:60px;padding:2px;background:#fff;border:1.5px solid #082740;border-radius:3px;flex-shrink:0;box-sizing:border-box">
          <img src="${esc(cachedPhotoSrc)}" alt="Pas Foto" style="width:100%;height:100%;object-fit:cover;object-position:center top;display:block">
        </div>`
      : '';

    backEl.innerHTML=`
      <div class="cert-back-header">
        <div style="display:flex;align-items:center;gap:12px">
          <img src="${esc(certImages.main)}" alt="Logo" style="width:48px;height:48px;object-fit:contain">
          ${partnerLogoSrc?`<img src="${esc(partnerLogoSrc)}" alt="Logo Mitra" style="width:46px;height:46px;object-fit:contain">`:''}
          <div>
            <div style="font-size:11px;font-weight:800;letter-spacing:.8px;color:#087b4b">${esc(instName)}${partnerName?` × ${esc(partnerName)}`:''}</div>
            <h3 style="margin:2px 0;font-size:18px;color:#082740;letter-spacing:.4px">${esc(backTitle)}</h3>
            <div style="font-size:11.5px;color:#475569">${esc(backSubtitle)}</div>
          </div>
        </div>
        <div style="text-align:right;font-size:11px;color:#475569">
          <div>Nomor Sertifikat:</div>
          <b style="color:#082740;font-size:12px">${esc(serial)}</b>
        </div>
      </div>

      <div class="cert-back-identity" style="display:flex;align-items:center;gap:12px">
        ${backPhotoThumb}
        <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:4px 14px">
          <div><span style="color:#64748b">Nama Peserta:</span> <b>${esc(u?.fullTitleName||u?.name||'Nama Peserta')}</b></div>
          <div><span style="color:#64748b">Program Pelatihan:</span> <b>${esc(courseName)}</b></div>
          <div><span style="color:#64748b">Instansi Asal:</span> <b>${esc(u?.institution||'Instansi Peserta')}</b></div>
          <div><span style="color:#64748b">Hasil Evaluasi:</span> <b>${esc(predicateLabel)}${scoreInfo.score!==null?` (${esc(scoreInfo.score)})`:''}</b></div>
        </div>
      </div>

      <div class="cert-back-body">
        <div style="font-size:12px;font-weight:800;color:#082740;text-transform:uppercase;letter-spacing:.5px;border-bottom:1px solid #e2e8f0;padding-bottom:4px">
          Rincian Kompetensi Lulusan yang Dicapai:
        </div>
        ${formatCompetencyItemsHtml(rawBackContent)}
      </div>

      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <img src="${qrDataUrl}" alt="QR Verifikasi" style="width:62px;height:62px;border:1px solid #cbd5e1;padding:2px;background:#fff;border-radius:6px">
          <div style="font-size:10px;color:#475569;line-height:1.4">
            <b style="color:#082740">Dokumen Terverifikasi Digital</b><br>
            Pindai QR Code untuk memeriksa keaslian<br>
            No. ${esc(serial)}
          </div>
        </div>
        <div class="cert-sign-col" style="min-height:105px">
          <div style="font-size:11px;color:#1e293b;margin-bottom:2px">${esc(placeText)}, ${esc(issuedFmt)}</div>
          ${stampTag}
          ${certImages.right?`<img class="sign-img" src="${esc(certImages.right)}" alt="TTD" style="height:48px !important">`:'<div class="signature-space" style="height:48px !important"></div>'}
          <b>${esc(rightSignerName)}</b>
          <span>${esc(rightSignerTitle)}</span>
        </div>
      </div>
    `;
  }
}

async function captureCertificateNode(node){
  const {html2canvas}=await import('../vendor/pdf.js');
  await document.fonts.ready;
  await Promise.all([...node.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
  return html2canvas(node,{scale:2,backgroundColor:'#fff',useCORS:true,logging:false,windowWidth:1500});
}

async function captureCertificate(){
  return captureCertificateNode($('#certificate-preview'));
}

async function captureCertificateBack(){
  const backNode=$('#certificate-preview-back');
  if(!backNode)return null;
  return captureCertificateNode(backNode);
}

async function pdfDownload(source,title,backSource=null){
  const {jsPDF}=await import('../vendor/pdf.js');
  const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
  pdf.addImage(source,'JPEG',0,0,297,210);
  if(backSource){
    pdf.addPage('a4','landscape');
    pdf.addImage(backSource,'JPEG',0,0,297,210);
  }
  pdf.save(`${title.replace(/[^a-z0-9_-]/gi,'_').slice(0,90)}.pdf`);
}
/* ============================================================================
6. KOTAK PEMBAYARAN QRIS & MODAL PEMBAYARAN PROGRAM
   ============================================================================ */
function paymentInstructionBox(){
  const qris=state.cms.qrisPath;
  const info=state.cms.paymentInfo;
  if(!qris && !info)return `<div style="background:#fef2f2;border:1px solid #fecaca;padding:10px;border-radius:8px;color:#991b1b;font-size:13px;margin-bottom:12px">QRIS / Rekening pembayaran belum diatur admin.</div>`;
  return `<div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:10px;margin-bottom:14px">
    <b style="color:#166534;display:block;margin-bottom:6px">Pembayaran QRIS / Transfer Resmi</b>
    ${qris?`<div style="text-align:center;margin:8px 0"><img src="./assets/logo.png" data-file="${esc(qris)}" alt="QRIS Haura Institute" style="max-width:210px;width:100%;border-radius:8px;border:1px solid #cbd5e1"></div>`:''}
    ${info?`<div style="white-space:pre-wrap;font-size:13px;background:#fff;padding:8px;border-radius:6px;border:1px solid #dcfce7">${esc(info)}</div>`:''}
  </div>`;
}

function openPaidEnrollModal(programId){
  const p=state.programs.find(x=>x.id===programId);
  if(!p)throw new Error('Program tidak ditemukan.');
  const fee=HauraFinance.programFee(p), minDp=HauraFinance.programMinDp(p);
  modal('Pendaftaran Program',`
    <p><b>${esc(p.title)}</b></p>
    <p style="font-size:14px">Total Biaya: <b>${money(fee)}</b> · Minimal Daftar: <b>${money(minDp)}</b></p>
    ${paymentInstructionBox()}
    <form data-form="paid-enroll" data-id="${esc(p.id)}">
      ${field('Nominal Pembayaran Awal (Rp)','amount','number',String(minDp||fee),`required min="${minDp}" max="${fee}" step="1000"`)}
      ${field('Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
      ${submit('Kirim Pendaftaran','green')}
    </form>
  `);
}

function openInstallmentModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data pendaftaran tidak ditemukan.');
  const sisa=HauraFinance.remainingBalance(enr);
  modal('Pelunasan Biaya',`
    <p><b>${esc(enr.programTitle||'Program')}</b></p>
    <p style="font-size:14px">Sisa Tagihan: <b style="color:#b45309">${money(sisa)}</b></p>
    ${paymentInstructionBox()}
    <form data-form="submit-installment" data-id="${esc(enr.id)}">
      ${field('Nominal Pembayaran (Rp)','amount','number',String(sisa),`required min="1000" max="${sisa}" step="1000"`)}
      ${field('Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
      ${submit('Kirim Bukti Pelunasan','green')}
    </form>
  `);
}

/* ============================================================================
7. DISKUSI SBAR (OTOMATIS AKTIF JIKA LUNAS PROGRAM / LANGGANAN) & ALKES
   ============================================================================ */
function renderMemberChatAndAlkes(force=false){
  const root=$('#portal-content');
  const canChat = hasEffectiveChatAccess();
  if(chatSubTab==='consult' && canChat && $('#messages') && !force){
    return;
  }
  const sig = JSON.stringify({
    chatSubTab,
    canChat,
    alkes: state.alkes.filter(a=>!a.kind||a.kind==='alkes'),
    alkesCart,
    alkesOrders: state.alkesOrders,
    chatPayments: state.chatPayments,
    chatFee: state.cms.chatFee,
    chatDurationLabel: state.cms.chatDurationLabel
  });
  if(!shouldRender('chat', sig, force)) return;

  const switcher=`
    <div class="row" style="gap:8px;margin-bottom:16px;flex-wrap:wrap">
      <button type="button" class="button ${chatSubTab==='consult'?'green':'ghost'}" data-action="chat-subtab" data-id="consult">Diskusi Klinis (SBAR)</button>
      <button type="button" class="button ${chatSubTab==='alkes'?'green':'ghost'}" data-action="chat-subtab" data-id="alkes">Pemesanan Alkes & BMHP</button>
    </div>
  `;

  if(chatSubTab==='alkes'){
    chatStop?.();chatStop=null;
    const alkesList=state.alkes.filter(a=>!a.kind || a.kind==='alkes');
    const itemsHtml=alkesList.length ? alkesList.map(item=>{
      const qty=Number(alkesCart[item.id]||0);
      return `<article class="card">
        ${item.imagePath?`<img src="./assets/logo.png" data-file="${esc(item.imagePath)}" alt="${esc(item.name)}" style="width:100%;height:140px;object-fit:cover;border-radius:8px;margin-bottom:8px">`:''}
        <b>${esc(item.name)}</b>
        <p style="font-size:13px;margin:4px 0">${esc(item.description||'')}</p>
        <p style="color:#087b4b;font-weight:700;margin:4px 0">${money(item.price)} <small class="muted">/ ${esc(item.unit)}</small></p>
        <div class="row" style="gap:8px;align-items:center;margin-top:8px">
          <button type="button" class="button small" data-action="alkes-qty" data-id="${esc(item.id)}" data-delta="-1">−</button>
          <b>${qty}</b>
          <button type="button" class="button small green" data-action="alkes-qty" data-id="${esc(item.id)}" data-delta="1">+</button>
        </div>
      </article>`;
    }).join('') : empty('Belum ada produk alkes tersedia.');

    let total=0;
    const selectedLines=[];
    for(const item of alkesList){
      const q=Number(alkesCart[item.id]||0);
      if(q>0){
        const sub=Number(item.price)*q;
        total+=sub;
        selectedLines.push(`• ${esc(item.name)} (${q} ${esc(item.unit)}) = <b>${money(sub)}</b>`);
      }
    }

    const myOrdersHtml=state.alkesOrders.filter(o=>!(o.items||[]).some(i=>String(i.name||'').startsWith('[PO Baju]')||String(i.name||'').startsWith('[Buku Fisik]'))).map(o=>`
      <div style="padding:10px;border:1px solid #e2e8f0;border-radius:8px;margin-top:8px;background:#f8fafc">
        <div class="row spread"><b>Total: ${money(o.totalAmount)}</b><span class="status ${o.status==='confirmed'?'approved':o.status==='rejected'?'rejected':'pending'}">${o.status==='confirmed'?'Dikonfirmasi':o.status==='rejected'?'Ditolak':'Menunggu Verifikasi'}</span></div>
        <div style="font-size:13px;margin-top:4px">${(o.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}</div>
        ${o.note?`<small class="muted">Catatan: ${esc(o.note)}</small>`:''}
      </div>
    `).join('') || empty('Belum ada riwayat pesanan alkes.');

    root.innerHTML=`
      ${switcher}
      <h2>Pemesanan Alkes & BMHP</h2>
      <div class="cards" style="margin-bottom:18px">${itemsHtml}</div>
      ${total>0 ? `
        <div class="card" style="border-left:4px solid #087b4b;margin-bottom:20px">
          <h3>Checkout Pesanan Alkes</h3>
          <div style="font-size:14px;margin-bottom:8px">${selectedLines.join('<br>')}</div>
          <p style="font-size:16px">Total Pembayaran: <b style="color:#087b4b">${money(total)}</b></p>
          ${paymentInstructionBox()}
          <form data-form="order-alkes">
            ${area('Alamat Pengiriman / Catatan Pesanan','shippingNote',profile?.address||'','required maxlength="500"')}
            ${field('Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
            ${submit('Kirim Pesanan Alkes','green')}
          </form>
        </div>
      ` : ''}
      <h3 class="section-title">Riwayat Pesanan Alkes Saya</h3>
      ${myOrdersHtml}
    `;
    return;
  }

  if(canChat){
    if(!$('#messages')){
      root.innerHTML=`${switcher}<h2>Diskusi Klinis (SBAR)</h2><div id="chat-host"></div>`;
      createRoom(me.uid,'Tim Konsultan Haura Institute');
    }
    return;
  }

  chatStop?.();chatStop=null;
  const fee=Number(state.cms.chatFee||0);
  const dur=state.cms.chatDurationLabel||'30 Hari';
  const pendingSub=state.chatPayments.find(cp=>cp.status==='pending');
  const rejectedSub=state.chatPayments.find(cp=>cp.status==='rejected');

  root.innerHTML=`
    ${switcher}
    <h2>Paket Langganan Diskusi Klinis (SBAR)</h2>
    <div style="background:#ecfdf5;border:1px solid #a7f3d0;padding:12px;border-radius:10px;margin-bottom:14px;color:#065f46;font-size:13.5px">
      <b>Info Otomatis:</b> Jika Anda telah melunasi salah satu program pelatihan / UKOM / PMK, akses Live Chat SBAR terbuka otomatis tanpa biaya tambahan.
    </div>
    <div class="card" style="border-left:4px solid #087b4b">
      <p style="font-size:16px;margin:0 0 8px">Biaya Langganan Khusus Diskusi: <b style="color:#087b4b">${money(fee)}</b> · Masa Aktif: <b>${esc(dur)}</b></p>
      ${pendingSub
        ? `<p><span class="status pending">Menunggu Verifikasi Pembayaran</span></p>`
        : `
          ${rejectedSub?`<p><span class="status rejected">Pembayaran sebelumnya ditolak${rejectedSub.note?': '+esc(rejectedSub.note):''}</span></p>`:''}
          ${fee>0 ? `
            ${paymentInstructionBox()}
            <form data-form="subscribe-chat">
              ${field('Upload Bukti Pembayaran QRIS / Transfer','proof','file','','required accept="image/jpeg,image/png,image/webp"')}
              ${submit('Aktifkan Langganan Diskusi','green')}
            </form>
          ` : '<p class="muted">Paket langganan belum tersedia.</p>'}
        `
      }
    </div>
  `;
}

/* ============================================================================
8. ADMIN: KEUANGAN, BAYAR TUNAI, KUITANSI, PAKET AKSES, QRIS & ALKES
   ============================================================================ */
function renderFinanceAdmin(force=false){
  const sig = JSON.stringify({
    financeFilterProgram,
    enrollments: state.enrollments,
    chatPayments: state.chatPayments,
    accessPayments: state.accessPayments,
    alkesOrders: state.alkesOrders,
    expenses: state.expenses,
    alkes: state.alkes,
    programs: state.programs.map(p=>[p.id,p.title]),
    users: state.users.map(u=>[u.id,u.name,u.fullTitleName,u.institution,u.accessStatus,u.accessExpiresAtMs]),
    cms: {q:state.cms.qrisPath,p:state.cms.paymentInfo,f:state.cms.chatFee,d:state.cms.chatDurationLabel,sg:state.cms.subscriptionGate}
  });
  if(!shouldRender('finance', sig, force)) return;

  const recap=HauraFinance.calculateRecap(state.enrollments, state.chatPayments, state.alkesOrders, state.expenses, financeFilterProgram, state.accessPayments);
  const programOptions=`<option value="ALL" ${financeFilterProgram==='ALL'?'selected':''}>Semua Pemasukan & Program</option>`+
    state.programs.map(p=>`<option value="${esc(p.id)}" ${financeFilterProgram===p.id?'selected':''}>${esc(p.title)}</option>`).join('');

  const filteredEnrollments=(financeFilterProgram==='ALL'
    ? state.enrollments
    : state.enrollments.filter(e=>e.programId===financeFilterProgram)
  ).filter(e=>!HauraFinance.isLegacyFree(e));

  const filteredExpenses=financeFilterProgram==='ALL'
    ? state.expenses
    : state.expenses.filter(x=>x.programId===financeFilterProgram);

  const enrollmentCards=filteredEnrollments.length ? filteredEnrollments.map(enr=>{
    const u=state.users.find(x=>x.id===enr.userId);
    const prog=state.programs.find(x=>x.id===enr.programId);
    const st=HauraFinance.statusLabel(enr);
    const bill=HauraFinance.billingBreakdown(enr);
    const scInfo=resolveParticipantScoreAndPredicate(enr);

    const payRows=(enr.payments||[]).map(p=>`
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 8px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;margin-top:6px">
        <div>
          <b>${esc(p.label||'Pembayaran')}</b> (${p.method==='cash'?'Tunai / Cash':'Transfer'}): ${money(p.amount)}<br>
          <small class="muted">${date(p.submittedAt)}</small>
          ${p.receiptNumber?`<br><small style="color:#087b4b">Kuitansi: <b>${esc(p.receiptNumber)}</b></small>`:''}
        </div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <span class="status ${p.status==='confirmed'?'approved':p.status==='rejected'?'rejected':'pending'}">${p.status==='confirmed'?'Terkonfirmasi':p.status==='rejected'?'Ditolak':'Pending'}</span>
          ${p.status==='confirmed' && p.receiptNumber
            ? `<button type="button" class="button small green" data-action="open-receipt" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}">Kuitansi</button>`
            : `<button type="button" class="button small" data-action="review-payment" data-enr="${esc(enr.id)}" data-pay="${esc(p.id)}">Periksa Bukti</button>`
          }
        </div>
      </div>
    `).join('');

    return `<article class="card" style="border-left:4px solid ${bill.isPaidFull?'#087b4b':'#d97706'}">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <div>
          <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b> <small class="muted">(${esc(u?.institution||'-')})</small><br>
          <small style="color:#087b4b;font-weight:600">${esc(enr.programTitle||prog?.title||'Program')}</small>
        </div>
        <span class="status ${st.code}">${esc(st.text)}</span>
      </div>
      <p style="margin:8px 0;font-size:13px">
        Total Biaya: <b>${money(bill.billedTotal)}</b> ·
        Terbayar: <b style="color:#087b4b">${money(bill.paidAmount)} (${bill.percentPaid}%)</b> ·
        Sisa Tagihan: <b style="color:${bill.remainingBalance>0?'#b45309':'#087b4b'}">${money(bill.remainingBalance)}</b> ·
        Nilai: <b>${scInfo.score!==null?esc(scInfo.score):'-'}</b>${scInfo.predicate?` (${esc(scInfo.predicate)})`:''}
      </p>
      <div style="background:#f8fafc;padding:8px;border-radius:8px;margin-bottom:10px">
        ${payRows||'<p class="muted">Belum ada catatan pembayaran.</p>'}
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        ${bill.remainingBalance>0 ? `<button type="button" class="button small" style="background:#0d9488" data-action="cash-payment-modal" data-id="${esc(enr.id)}">+ Terima Bayar Tunai (Cash)</button>` : ''}
        <button type="button" class="button small green" data-action="grade-enrollment" data-id="${esc(enr.id)}">Input Nilai Evaluasi</button>
      </div>
    </article>`;
  }).join('') : empty('Belum ada peserta pada filter ini.');

  const accessPayCards=state.accessPayments.length ? state.accessPayments.map(ap=>{
    const u=state.users.find(x=>x.id===ap.userId);
    return `<article class="card" style="border-left:4px solid ${ap.status==='confirmed'?'#087b4b':'#d97706'}">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <div>
          <b>${esc(u?.fullTitleName||u?.name||ap.userId)}</b> · <b style="color:#087b4b">${money(ap.amount)}</b> (${esc(ap.packageName||'Paket Akses')} · ${ap.durationDays||365} hari)<br>
          <small class="muted">${date(ap.createdAt)}</small>
          ${ap.receiptNumber?` · <small style="color:#087b4b">Kuitansi: <b>${esc(ap.receiptNumber)}</b></small>`:''}
        </div>
        <div class="row" style="gap:6px">
          <span class="status ${ap.status==='confirmed'?'approved':ap.status==='rejected'?'rejected':'pending'}">${ap.status==='confirmed'?'Aktif':'Pending'}</span>
          <button class="button small" data-action="review-access-pay" data-id="${esc(ap.id)}">Periksa</button>
          ${ap.status==='confirmed' && ap.receiptNumber?`<button class="button small green" data-action="open-access-receipt" data-id="${esc(ap.id)}">Kuitansi</button>`:''}
        </div>
      </div>
    </article>`;
  }).join('') : empty('Belum ada pembayaran paket akses portal.');

  const chatPayCards=state.chatPayments.length ? state.chatPayments.map(cp=>{
    const u=state.users.find(x=>x.id===cp.userId);
    return `<article class="card" style="border-left:4px solid ${cp.status==='confirmed'?'#087b4b':'#d97706'}">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <div>
          <b>${esc(u?.fullTitleName||u?.name||cp.userId)}</b> · <b style="color:#087b4b">${money(cp.amount)}</b> (${esc(cp.durationLabel||'30 Hari')})<br>
          <small class="muted">${date(cp.createdAt)}</small>
          ${cp.receiptNumber?` · <small style="color:#087b4b">Kuitansi: <b>${esc(cp.receiptNumber)}</b></small>`:''}
        </div>
        <div class="row" style="gap:6px">
          <span class="status ${cp.status==='confirmed'?'approved':cp.status==='rejected'?'rejected':'pending'}">${cp.status==='confirmed'?'Aktif':'Pending'}</span>
          <button class="button small" data-action="review-chat-pay" data-id="${esc(cp.id)}">Periksa</button>
          ${cp.status==='confirmed' && cp.receiptNumber?`<button class="button small green" data-action="open-chat-receipt" data-id="${esc(cp.id)}">Kuitansi</button>`:''}
        </div>
      </div>
    </article>`;
  }).join('') : empty('Belum ada langganan diskusi.');

  const orderCards=state.alkesOrders.length ? state.alkesOrders.map(ord=>{
    const u=state.users.find(x=>x.id===ord.userId);
    return `<article class="card" style="border-left:4px solid ${ord.status==='confirmed'?'#087b4b':'#d97706'}">
      <div class="row spread" style="flex-wrap:wrap;gap:6px">
        <div>
          <b>${esc(u?.fullTitleName||u?.name||ord.userId)}</b> · <b style="color:#087b4b">${money(ord.totalAmount)}</b><br>
          <small>${(ord.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}</small><br>
          <small class="muted">${esc(ord.shippingNote||'')}</small>
          ${ord.receiptNumber?`<br><small style="color:#087b4b">Kuitansi: <b>${esc(ord.receiptNumber)}</b></small>`:''}
        </div>
        <div class="row" style="gap:6px">
          <span class="status ${ord.status==='confirmed'?'approved':ord.status==='rejected'?'rejected':'pending'}">${ord.status==='confirmed'?'Terkonfirmasi':ord.status==='rejected'?'Ditolak':'Pending'}</span>
          <button class="button small" data-action="review-alkes-order" data-id="${esc(ord.id)}">Periksa</button>
          ${ord.status==='confirmed' && ord.receiptNumber?`<button class="button small green" data-action="open-order-receipt" data-id="${esc(ord.id)}">Kuitansi</button>`:''}
        </div>
      </div>
    </article>`;
  }).join('') : empty('Belum ada pesanan alkes / baju / buku fisik.');

  const expenseCards=filteredExpenses.length ? filteredExpenses.map(exp=>`
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid #fecdd3;background:#fff1f2;border-radius:8px;margin-top:6px">
      <div>
        <b>${esc(exp.title)}</b> <small class="muted">(${esc(exp.programTitle||'Umum')})</small><br>
        <small class="muted">${date(exp.createdAt)}${exp.note?' · '+esc(exp.note):''}</small>
      </div>
      <div class="row" style="gap:8px;align-items:center">
        <b style="color:#9f1734">-${money(exp.amount)}</b>
        <button type="button" class="button small danger" data-action="delete-expense" data-id="${esc(exp.id)}">Hapus</button>
      </div>
    </div>
  `).join('') : empty('Belum ada catatan pengeluaran.');

  const sg = state.cms.subscriptionGate || {enabled:false,price:50000,durationDays:365,packageName:'Akses Portal & Modul 1 Tahun'};
  const approvedForGate = state.users.filter(u=>u.status==='approved');

  $('#portal-content').innerHTML=`
    <div class="row spread" style="flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px">
      <h2 style="margin:0">Rekapitulasi Keuangan, Kuitansi & Langganan Akses</h2>
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="button" class="button small green" data-action="open-admin-bulk-enroll">+ Daftarkan Peserta (Kolektif / Per Orang)</button>
        <button type="button" class="button small" style="background:#0d9488" data-action="open-batch-grade">📊 Input Nilai Kolektif</button>
        <button type="button" class="button small" data-action="open-receipt-check">🔍 Cek Keaslian Kuitansi</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:18px;background:#f8fafc">
      <div class="row" style="gap:10px;align-items:end;flex-wrap:wrap">
        <div class="field" style="margin:0;flex:1;min-width:240px">
          <label for="finance-filter-program">Filter Rekap & Rincian per Program</label>
          <select id="finance-filter-program">${programOptions}</select>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px;margin-top:14px">
        <div class="card" style="padding:12px;background:#f0fdf4;border:1px solid #bbf7d0"><small style="color:#166534">Total Pemasukan Sah</small><div style="font-size:17px;font-weight:800;color:#087b4b;margin-top:4px">${money(recap.totalIncome)}</div></div>
        <div class="card" style="padding:12px"><small class="muted">Pelatihan (DP + Lunas)</small><div style="font-size:15px;font-weight:700;margin-top:4px">${money(recap.programIncome)}</div></div>
        <div class="card" style="padding:12px"><small class="muted">Paket Akses & Chat</small><div style="font-size:15px;font-weight:700;margin-top:4px">${money(recap.accessIncome + recap.chatIncome)}</div></div>
        <div class="card" style="padding:12px"><small class="muted">Alkes, PO Baju & Buku</small><div style="font-size:15px;font-weight:700;margin-top:4px">${money(recap.alkesIncome)}</div></div>
        <div class="card" style="padding:12px"><small class="muted">Piutang (Sisa Tagihan)</small><div style="font-size:16px;font-weight:700;color:#b45309;margin-top:4px">${money(recap.totalReceivable)}</div></div>
        <div class="card" style="padding:12px;background:#fff1f2;border:1px solid #fecdd3"><small style="color:#9f1734">Total Pengeluaran</small><div style="font-size:16px;font-weight:700;color:#9f1734;margin-top:4px">${money(recap.totalExpense)}</div></div>
        <div class="card" style="padding:12px;background:#eff6ff;border:1px solid #bfdbfe"><small style="color:#1e40af">Saldo Kas Bersih</small><div style="font-size:17px;font-weight:800;color:#1d4ed8;margin-top:4px">${money(recap.netCash)}</div></div>
      </div>
    </div>

    <details class="card" style="margin-bottom:18px;border-left:4px solid #d97706">
      <summary style="font-weight:700;cursor:pointer">Pengaturan Paket Langganan / Akses Portal & Masa Aktif Peserta (${sg.enabled?'AKTIF':'NONAKTIF'})</summary>
      <form data-form="save-subscription-gate" style="margin-top:12px">
        <div class="field">
          <label class="check-label">
            <input type="checkbox" name="gateEnabled" ${sg.enabled?'checked':''}>
            <span><b>Aktifkan Sistem Langganan Akses Portal</b> (jika dicentang, peserta wajib memiliki langganan aktif yang belum kedaluwarsa untuk mengakses portal & buku digital)</span>
          </label>
        </div>
        <div class="grid">
          ${field('Nama Paket Langganan','packageName','text',sg.packageName||'Akses Portal & Modul 1 Tahun','required maxlength="120"')}
          ${field('Biaya Langganan (Rp)','gatePrice','number',String(sg.price??50000),'required min="0" step="1000"')}
          ${field('Masa Aktif Paket (Hari)','durationDays','number',String(sg.durationDays??365),'required min="1" max="3650" step="1"')}
        </div>
        ${submit('Simpan Pengaturan Paket Akses','green')}
      </form>
      <div style="margin-top:14px;border-top:1px solid #e2e8f0;padding-top:12px">
        <b>Masa Aktif Peserta Aktif (${approvedForGate.length})</b>
        ${approvedForGate.map(u=>{
          const nowMs=getTrustedTimeMs();
          const expMs=Number(u.accessExpiresAtMs||0);
          const isActive=expMs>nowMs;
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px dashed #e2e8f0;font-size:13px;flex-wrap:wrap">
            <div>
              <b>${esc(u.fullTitleName||u.name)}</b> <small class="muted">(${esc(u.email)})</small> —
              ${expMs>0
                ? `<span style="color:${isActive?'#087b4b':'#9f1734'};font-weight:700">${isActive?'Aktif s/d ':'Kedaluwarsa '}${new Date(expMs).toLocaleDateString('id-ID')}</span>`
                : '<span class="muted">Belum diatur</span>'
              }
            </div>
            <button type="button" class="button small green" data-action="grant-access-days" data-id="${esc(u.id)}">+ Perpanjang Masa Aktif</button>
          </div>`;
        }).join('')||empty('Belum ada peserta aktif.')}
      </div>
    </details>

    <details class="card" style="margin-bottom:18px">
      <summary style="font-weight:700;cursor:pointer">Pengaturan QRIS, Rekening Pembayaran & Tarif Diskusi</summary>
      <form data-form="finance-settings" style="margin-top:12px">
        ${field('Upload Gambar QRIS Resmi','qrisFile','file','','accept="image/jpeg,image/png,image/webp"')}
        ${area('Informasi Rekening Bank / E-Wallet & Instruksi Transfer','paymentInfo',state.cms.paymentInfo||'','maxlength="2000" placeholder="Contoh:\nBank BSI: 7123456789 a.n. Haura Institute\nBCA: 1234567890 a.n. Ahmad Fudhali"')}
        <div class="grid">
          ${field('Biaya Langganan Khusus Diskusi (Rp)','chatFee','number',String(state.cms.chatFee??50000),'required min="0" step="1000"')}
          ${field('Label Masa Aktif Diskusi','chatDurationLabel','text',state.cms.chatDurationLabel||'30 Hari','required maxlength="60"')}
        </div>
        ${submit('Simpan Pengaturan Pembayaran','green')}
      </form>
    </details>

    <details class="card" style="margin-bottom:18px">
      <summary style="font-weight:700;cursor:pointer">Catat Pengeluaran Operasional / Pelatihan</summary>
      <form data-form="add-expense" style="margin-top:12px">
        ${field('Uraian Pengeluaran','title','text','','required maxlength="160" placeholder="Contoh: Konsumsi Workshop & Cetak Modul"')}
        ${field('Nominal Pengeluaran (Rp)','amount','number','','required min="1000" step="1000"')}
        <div class="field"><label for="exp-program">Terkait Program (opsional)</label><select id="exp-program" name="programId"><option value="">— Umum / Operasional —</option>${state.programs.map(p=>`<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select></div>
        ${field('Keterangan Tambahan (opsional)','note','text','','maxlength="300"')}
        ${submit('Simpan Pengeluaran','danger')}
      </form>
      <div style="margin-top:10px">${expenseCards}</div>
    </details>

    <h3 class="section-title">Pembayaran Pendaftaran & Pelunasan Pelatihan / UKOM / PMK (${filteredEnrollments.length})</h3>
    <div class="stack" style="margin-bottom:22px">${enrollmentCards}</div>

    <h3 class="section-title">Pembayaran Paket Akses Portal (${state.accessPayments.length})</h3>
    <div class="stack" style="margin-bottom:22px">${accessPayCards}</div>

    <h3 class="section-title">Langganan Khusus Diskusi SBAR (${state.chatPayments.length})</h3>
    <div class="stack" style="margin-bottom:22px">${chatPayCards}</div>

    <h3 class="section-title">Pesanan Alkes, PO Baju & Buku Fisik (${state.alkesOrders.length})</h3>
    <div class="stack">${orderCards}</div>
  `;
}

function openCashPaymentModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data pendaftaran tidak ditemukan.');
  const u=state.users.find(x=>x.id===enr.userId);
  const bill=HauraFinance.billingBreakdown(enr);
  modal('Catat Pembayaran Tunai (Cash)',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b><br>Program: <b>${esc(enr.programTitle||'Program')}</b><br>Sisa Tagihan: <b style="color:#b45309">${money(bill.remainingBalance)}</b></p>
    <form data-form="submit-cash-payment" data-id="${esc(enr.id)}">
      ${field('Nominal Tunai Diterima (Rp)','amount','number',String(bill.remainingBalance),`required min="1000" max="${bill.remainingBalance}" step="1000"`)}
      ${field('Catatan Penerimaan Tunai (opsional)','note','text','Diterima tunai langsung','maxlength="200"')}
      ${submit('Konfirmasi Tunai & Terbitkan Kuitansi','green')}
    </form>
  `);
}

function openGradeModal(enrollmentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  if(!enr)throw new Error('Data pendaftaran tidak ditemukan.');
  const u=state.users.find(x=>x.id===enr.userId);
  const scInfo=resolveParticipantScoreAndPredicate(enr);
  const curScore=scInfo.score!==null ? scInfo.score : 85;
  const curPred=computeAutoPredicate(curScore);
  modal('Input Nilai Evaluasi',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b><br>Program: <b>${esc(enr.programTitle||'Program')}</b></p>
    <form data-form="save-grade" data-id="${esc(enr.id)}">
      ${field('Nilai Evaluasi (0 - 100)','score','number',String(curScore),'required min="0" max="100" step="0.5"')}
      <div class="field"><label for="grade-pred">Predikat (Otomatis dari Nilai)</label><input id="grade-pred" name="predicate" type="text" readonly value="${esc(curPred)}" style="background:#f1f5f9;font-weight:700;color:#087b4b"></div>
      ${area('Catatan Evaluasi','evaluationNote',enr.evaluationNote||'','maxlength="1000"')}
      ${submit('Simpan Nilai Evaluasi','green')}
    </form>
  `);
}

function openAdminBulkEnrollModal(defaultBatch=''){
  adminOnly();
  const activePrograms=state.programs.filter(p=>!p.archived);
  if(!activePrograms.length)throw new Error('Belum ada program pelatihan aktif.');
  const approvedUsers=state.users.filter(u=>u.status==='approved');
  const batches=[...new Set(approvedUsers.map(u=>String(u.batch||'').trim()).filter(Boolean))];
  const initialMode=defaultBatch?'batch':(batches.length?'batch':'users');

  const progOpts=activePrograms.map(p=>{
    const fee=HauraFinance.programFee(p);
    return `<option value="${esc(p.id)}">${esc(p.title)} (${money(fee)})</option>`;
  }).join('');

  modal('Daftarkan Peserta ke Pelatihan (Kolektif / Per Orang)',`
    <form data-form="admin-bulk-enroll">
      <div class="field">
        <label for="bulk-enr-program">Pilih Program Pelatihan / UKOM / PMK</label>
        <select id="bulk-enr-program" name="programId" required>${progOpts}</select>
      </div>

      <div class="field">
        <label for="bulk-enr-mode">Metode Pemilihan Peserta</label>
        <select id="bulk-enr-mode" name="targetMode">
          <option value="batch" ${initialMode==='batch'?'selected':''}>Kolektif Berdasarkan Angkatan / Kelas</option>
          <option value="all" ${initialMode==='all'?'selected':''}>Semua Peserta Aktif (${approvedUsers.length} Orang)</option>
          <option value="users" ${initialMode==='users'?'selected':''}>Pilih Per Orang (Multi-Centang)</option>
        </select>
      </div>

      <div id="bulk-enr-box-batch" class="field" ${initialMode!=='batch'?'hidden':''}>
        <label>Pilih Satu atau Beberapa Angkatan / Kelas</label>
        ${batches.length ? `
          <div style="max-height:170px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:8px;padding:6px;background:#fff">
            ${batches.map(b=>{
              const cnt=approvedUsers.filter(u=>String(u.batch||'').trim()===b).length;
              const checked=(defaultBatch && defaultBatch===b) || (!defaultBatch && batches.length===1);
              return `<label style="display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:13.5px">
                <input type="checkbox" class="bulk-enr-batch-pick" value="${esc(b)}" ${checked?'checked':''}>
                <span><b>${esc(b)}</b> · <span class="pill" style="font-size:11px">${cnt} Peserta Aktif</span></span>
              </label>`;
            }).join('')}
          </div>
        ` : '<p class="muted" style="font-size:13px">Belum ada peserta yang diatur angkatannya. Silakan atur angkatan atau pilih mode "Pilih Per Orang".</p>'}
      </div>

      <div id="bulk-enr-box-users" class="field" ${initialMode!=='users'?'hidden':''}>
        <div class="row spread" style="margin-bottom:6px;gap:6px;flex-wrap:wrap">
          <label style="margin:0">Centang Peserta (${approvedUsers.length} Aktif)</label>
          <div class="row" style="gap:6px">
            <button type="button" class="button small" data-action="bulk-enr-select-all-users">Centang Semua</button>
            <button type="button" class="button small ghost" data-action="bulk-enr-unselect-all-users">Batal</button>
          </div>
        </div>
        <input type="search" id="bulk-enr-user-search" placeholder="🔍 Cari nama, instansi, atau angkatan…" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:6px;font-size:13px">
        <div style="max-height:210px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:8px;padding:6px;background:#fff">
          ${approvedUsers.map(u=>{
            const sKey=`${u.fullTitleName||''} ${u.name||''} ${u.institution||''} ${u.batch||''}`.toLowerCase();
            return `<label class="bulk-enr-user-row" data-search="${esc(sKey)}" style="display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid #f1f5f9;cursor:pointer;font-size:13px">
              <input type="checkbox" class="bulk-enr-user-pick" value="${esc(u.id)}">
              <span><b>${esc(u.fullTitleName||u.name||u.email)}</b> <small class="muted">(${esc(u.batch||'Tanpa Angkatan')} · ${esc(u.institution||'-')})</small></span>
            </label>`;
          }).join('')||empty('Belum ada peserta aktif.')}
        </div>
      </div>

      <div class="field">
        <label for="bulk-enr-pay-mode">Status Pembayaran Awal</label>
        <select id="bulk-enr-pay-mode" name="payMode">
          <option value="unpaid">Belum Bayar / Tagihan Menyusul (Rp 0)</option>
          <option value="paid">Lunas Tunai / Cash (Otomatis Terbit Kuitansi & Buka Sertifikat)</option>
          <option value="dp">DP / Cicilan Tunai (Cash)</option>
        </select>
      </div>

      <div id="bulk-enr-dp-box" class="field" hidden>
        ${field('Nominal DP Tunai per Peserta (Rp)','customDpAmount','number','100000','min="1000" step="1000"')}
      </div>

      ${field('Catatan Pendaftaran (opsional)','note','text','Didaftarkan oleh Admin','maxlength="200"')}
      ${submit('Daftarkan Peserta Sekarang','green')}
    </form>
  `);
}

function buildBatchGradeTableHtml(programId, batchFilter){
  const list=state.enrollments.filter(e=>{
    if(HauraFinance.isLegacyFree(e))return false;
    if(programId && programId!=='ALL' && e.programId!==programId)return false;
    if(batchFilter && batchFilter!=='ALL'){
      const u=state.users.find(x=>x.id===e.userId);
      if(String(u?.batch||'').trim()!==batchFilter)return false;
    }
    return true;
  });
  if(!list.length){
    return empty('Tidak ada peserta terdaftar pada kombinasi pelatihan & angkatan ini.');
  }
  return `
    <div style="max-height:320px;overflow-y:auto;border:1px solid #cbd5e1;border-radius:8px;background:#fff">
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead>
          <tr style="background:#f1f5f9;text-align:left;border-bottom:1px solid #cbd5e1">
            <th style="padding:8px">Peserta & Angkatan</th>
            <th style="padding:8px;width:95px">Nilai (0-100)</th>
            <th style="padding:8px;width:140px">Predikat Otomatis</th>
            <th style="padding:8px">Catatan</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(enr=>{
            const u=state.users.find(x=>x.id===enr.userId);
            const scInfo=resolveParticipantScoreAndPredicate(enr);
            const valStr=scInfo.score!==null ? String(scInfo.score) : '';
            const predStr=scInfo.score!==null ? computeAutoPredicate(scInfo.score) : '-';
            const srcBadge=scInfo.fromDigitalEval
              ? '<span class="pill" style="font-size:10px;background:#dcfce7;color:#166534">Evaluasi App</span>'
              : (scInfo.score!==null ? '<span class="pill" style="font-size:10px;background:#e0f2fe;color:#075985">Manual</span>' : '<span class="muted" style="font-size:11px">Belum dinilai</span>');
            return `<tr class="batch-grade-row" data-enr-id="${esc(enr.id)}" style="border-bottom:1px solid #f1f5f9">
              <td style="padding:7px 8px">
                <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b><br>
                <small class="muted">${esc(u?.batch||'Tanpa Angkatan')} · ${esc(enr.programTitle||'')}</small> ${srcBadge}
              </td>
              <td style="padding:7px 8px">
                <input type="number" class="batch-grade-score" min="0" max="100" step="0.5" value="${esc(valStr)}" placeholder="0-100" style="width:82px;padding:6px;border:1px solid #cbd5e1;border-radius:6px">
              </td>
              <td style="padding:7px 8px">
                <span class="batch-grade-pred" style="font-weight:700;color:#087b4b">${esc(predStr)}</span>
              </td>
              <td style="padding:7px 8px">
                <input type="text" class="batch-grade-note" value="${esc(enr.evaluationNote||'')}" maxlength="300" placeholder="Catatan opsional" style="width:100%;min-width:120px;padding:6px;border:1px solid #cbd5e1;border-radius:6px">
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openBatchGradeModal(defaultProgramId='', defaultBatch=''){
  adminOnly();
  const batches=[...new Set(state.users.map(u=>String(u.batch||'').trim()).filter(Boolean))];
  const initProg=defaultProgramId || (certFilterProg!=='ALL'?certFilterProg:'') || (financeFilterProgram!=='ALL'?financeFilterProgram:'') || state.programs[0]?.id || 'ALL';
  const initBatch=defaultBatch || (certFilterBatch!=='ALL'?certFilterBatch:'ALL');

  const progOpts=`<option value="ALL">Semua Program Pelatihan</option>`+
    state.programs.map(p=>`<option value="${esc(p.id)}" ${initProg===p.id?'selected':''}>${esc(p.title)}</option>`).join('');
  const batchOpts=`<option value="ALL">Semua Angkatan / Kelas</option>`+
    batches.map(b=>`<option value="${esc(b)}" ${initBatch===b?'selected':''}>${esc(b)}</option>`).join('');

  modal('Input Nilai Evaluasi (Per Angkatan / Per Orang)',`
    <form data-form="save-batch-grades">
      <div class="grid">
        <div class="field">
          <label for="bg-program">Program Pelatihan</label>
          <select id="bg-program" name="programId">${progOpts}</select>
        </div>
        <div class="field">
          <label for="bg-batch">Filter Angkatan / Kelas</label>
          <select id="bg-batch" name="batch">${batchOpts}</select>
        </div>
      </div>

      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:10px;margin-bottom:12px">
        <b style="font-size:13px;color:#065f46">Isi Nilai Seragam Satu Angkatan (Opsional — 1 Klik)</b>
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:end;margin-top:6px">
          <div class="field" style="margin:0;width:120px">
            <label for="bg-uniform-score">Nilai (0-100)</label>
            <input type="number" id="bg-uniform-score" min="0" max="100" step="0.5" value="85">
          </div>
          <div class="field" style="margin:0;flex:1;min-width:160px">
            <label for="bg-uniform-note">Catatan Seragam</label>
            <input type="text" id="bg-uniform-note" maxlength="300" placeholder="Mis. Lulus Evaluasi Praktik Klinis">
          </div>
          <button type="button" class="button small green" data-action="apply-uniform-batch-grade">Terapkan ke Semua di Tabel</button>
        </div>
      </div>

      <div id="bg-table-container" style="margin-bottom:12px">
        ${buildBatchGradeTableHtml(initProg, initBatch)}
      </div>

      ${submit('Simpan Semua Nilai Terisi','green')}
    </form>
  `);
}

function openReviewPaymentModal(enrollmentId,paymentId){
  const enr=state.enrollments.find(e=>e.id===enrollmentId);
  const pay=enr?.payments?.find(p=>p.id===paymentId);
  if(!enr||!pay)throw new Error('Data pembayaran tidak ditemukan.');
  const u=state.users.find(x=>x.id===enr.userId);
  modal('Verifikasi Bukti Pembayaran',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||enr.userId)}</b><br>Program: <b>${esc(enr.programTitle||'Program')}</b><br>Jenis: <b>${esc(pay.label||'Pembayaran')}</b> · Nominal: <b style="color:#087b4b">${money(pay.amount)}</b></p>
    ${pay.proofPath?`<p><img src="./assets/logo.png" data-file="${esc(pay.proofPath)}" alt="Bukti Pembayaran" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid #cbd5e1"></p>`:''}
    <form data-form="verify-payment" data-enr="${esc(enr.id)}" data-pay="${esc(pay.id)}">
      ${field('Catatan Verifikasi (opsional)','note','text',pay.note||'','maxlength="300"')}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="submit" name="decision" value="confirm" class="button green">Konfirmasi Sah & Terbitkan Kuitansi</button>
        <button type="submit" name="decision" value="reject" class="button danger">Tolak Pembayaran</button>
      </div>
    </form>
  `);
}

function openReviewAccessPaymentModal(paymentId){
  const ap=state.accessPayments.find(x=>x.id===paymentId);
  if(!ap)throw new Error('Data pembayaran paket akses tidak ditemukan.');
  const u=state.users.find(x=>x.id===ap.userId);
  modal('Verifikasi Pembayaran Paket Akses',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||ap.userId)}</b><br>Paket: <b>${esc(ap.packageName||'Akses Portal')}</b> (${ap.durationDays||365} hari) · Nominal: <b style="color:#087b4b">${money(ap.amount)}</b></p>
    ${ap.proofPath?`<p><img src="./assets/logo.png" data-file="${esc(ap.proofPath)}" alt="Bukti" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid #cbd5e1"></p>`:''}
    <form data-form="verify-access-pay" data-id="${esc(ap.id)}">
      ${field('Catatan (opsional)','note','text',ap.note||'','maxlength="300"')}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="submit" name="decision" value="confirm" class="button green">Aktifkan Masa Akses & Terbitkan Kuitansi</button>
        <button type="submit" name="decision" value="reject" class="button danger">Tolak</button>
      </div>
    </form>
  `);
}

function openReviewChatPaymentModal(paymentId){
  const cp=state.chatPayments.find(x=>x.id===paymentId);
  if(!cp)throw new Error('Data langganan diskusi tidak ditemukan.');
  const u=state.users.find(x=>x.id===cp.userId);
  modal('Verifikasi Langganan Diskusi',`
    <p>Peserta: <b>${esc(u?.fullTitleName||u?.name||cp.userId)}</b><br>Nominal: <b style="color:#087b4b">${money(cp.amount)}</b> · Durasi: <b>${esc(cp.durationLabel||'30 Hari')}</b></p>
    ${cp.proofPath?`<p><img src="./assets/logo.png" data-file="${esc(cp.proofPath)}" alt="Bukti" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid #cbd5e1"></p>`:''}
    <form data-form="verify-chat-pay" data-id="${esc(cp.id)}">
      ${field('Catatan (opsional)','note','text',cp.note||'','maxlength="300"')}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="submit" name="decision" value="confirm" class="button green">Aktifkan Diskusi & Terbitkan Kuitansi</button>
        <button type="submit" name="decision" value="reject" class="button danger">Tolak</button>
      </div>
    </form>
  `);
}

function openReviewAlkesOrderModal(orderId){
  const ord=state.alkesOrders.find(x=>x.id===orderId);
  if(!ord)throw new Error('Data pesanan tidak ditemukan.');
  const u=state.users.find(x=>x.id===ord.userId);
  modal('Verifikasi Pesanan & Pembayaran',`
    <p>Pemesan: <b>${esc(u?.fullTitleName||u?.name||ord.userId)}</b><br>Total: <b style="color:#087b4b">${money(ord.totalAmount)}</b><br>Item: ${(ord.items||[]).map(i=>`${esc(i.name)} (${i.qty}x)`).join(', ')}<br>Alamat / Keterangan: <b>${esc(ord.shippingNote||'-')}</b></p>
    ${ord.proofPath?`<p><img src="./assets/logo.png" data-file="${esc(ord.proofPath)}" alt="Bukti" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid #cbd5e1"></p>`:''}
    <form data-form="verify-alkes-order" data-id="${esc(ord.id)}">
      ${field('Catatan / Nomor Resi Pengiriman (opsional)','note','text',ord.note||'','maxlength="300"')}
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="submit" name="decision" value="confirm" class="button green">Konfirmasi Pesanan & Terbitkan Kuitansi</button>
        <button type="submit" name="decision" value="reject" class="button danger">Tolak Pesanan</button>
      </div>
    </form>
  `);
}

function openEditAlkesModal(alkesId){
  const item=state.alkes.find(x=>x.id===alkesId);
  if(!item)throw new Error('Item katalog tidak ditemukan.');
  modal('Edit Item Katalog Alkes / BMHP',`
    <form data-form="update-alkes" data-id="${esc(item.id)}">
      <div class="grid">
        ${field('Nama Alkes / Infus Set / BMHP','name','text',item.name||'','required maxlength="180"')}
        ${field('Satuan','unit','text',item.unit||'Set','required maxlength="60"')}
      </div>
      ${field('Harga Satuan (Rp)','price','number',String(item.price||0),'required min="500" step="500"')}
      ${area('Spesifikasi & Kelengkapan Isi','description',item.description||'','maxlength="1000"')}
      ${field('Ganti Foto Produk (opsional)','alkesImg','file','','accept="image/jpeg,image/png,image/webp"')}
      ${submit('Simpan Perubahan Katalog','green')}
    </form>
  `);
}

/* ============================================================================
9. VALIDASI PESERTA, ANGKATAN & CMS (TERMASUK BANNER SLIDER & CELENGAN AMAL)
   ============================================================================ */
function renderValidation(force=false){
  const batches=[...new Set(state.users.map(u=>u.batch).filter(Boolean))];
  const filteredUsers=valFilterBatch==='ALL' ? state.users : state.users.filter(u=>(u.batch||'')===valFilterBatch);
  if(!shouldRender('validation', {valFilterBatch, batches, users: filteredUsers}, force)) return;

  const batchFilterOpts=`<option value="ALL">Semua Angkatan / Kelas</option>`+batches.map(b=>`<option value="${esc(b)}" ${valFilterBatch===b?'selected':''}>${esc(b)}</option>`).join('');
  const batchDatalist=batches.map(b=>`<option value="${esc(b)}"></option>`).join('');

  $('#portal-content').innerHTML=`
    <div class="row spread" style="flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px">
      <h2 style="margin:0">Validasi Peserta & Manajemen Angkatan</h2>
      <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">
        <button type="button" class="button small green" data-action="open-admin-bulk-enroll">+ Daftarkan Peserta ke Pelatihan (Kolektif / Per Orang)</button>
        <label for="val-batch-filter" style="font-size:13px;font-weight:700">Filter Angkatan:</label>
        <select id="val-batch-filter" style="min-width:190px">${batchFilterOpts}</select>
      </div>
    </div>
    <datalist id="admin-batch-list">${batchDatalist}</datalist>
    <div class="stack">${filteredUsers.map(u=>{
      const displayName=u.fullTitleName||u.name||u.email;
      return `<article class="card">
        <div class="row spread" style="flex-wrap:wrap;gap:8px">
          <div class="row" style="align-items:center;gap:12px">
            ${img(u.photoPath,'avatar','Foto '+esc(displayName))}
            <div>
              <b>${esc(displayName)}</b> <small class="muted">(${esc(u.email)})</small><br>
              <small>${u.institution?esc(u.institution):'-'}${u.education?` · ${esc(u.education)}`:''}${u.phone?` · WA: ${esc(u.phone)}`:''}</small><br>
              <small style="color:#087b4b;font-weight:700">Angkatan: ${esc(u.batch||'Belum diatur')}</small>
            </div>
          </div>
          <div>${status(u.status)}</div>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">
          <input type="text" class="user-batch-input" data-uid="${esc(u.id)}" list="admin-batch-list" value="${esc(u.batch||'')}" placeholder="Isi angkatan, mis. Angkatan I - 2026" style="max-width:220px;padding:6px 10px;font-size:13px">
          <button type="button" class="button small" data-action="save-user-batch" data-id="${esc(u.id)}">Simpan Angkatan</button>
          <button type="button" class="button small" data-action="admin-edit-biodata" data-id="${esc(u.id)}">Biodata & Foto</button>
          <button type="button" class="button small green" data-action="id-card" data-id="${esc(u.id)}">ID Card</button>
          <button class="button small green" data-action="user-status" data-id="${esc(u.id)}" data-status="approved">Aktifkan</button>
          <button class="button small danger" data-action="user-status" data-id="${esc(u.id)}" data-status="rejected">Nonaktifkan</button>
        </div>
      </article>`;
    }).join('')||empty('Belum ada peserta terdaftar.')}</div>
  `;
}

function renderCMS(){
  const paidPrograms=state.programs.filter(p=>(!p.kind||p.kind==='training')&&HauraFinance.programFee(p)>0);
  const banners=Array.isArray(state.cms.banners)?state.cms.banners:[];
  const ch=state.cms.charity||{enabled:true,title:'Celengan Amal Haura Institute',description:'Dana sosial untuk kegiatan kemanusiaan, santunan, dan bakti kesehatan masyarakat.',totalCollected:0,totalDistributed:0};
  const recap=HauraFinance.calculateCharityRecap(state.donations, ch);

  $('#portal-content').innerHTML=`
    <h2>Pengaturan CMS, Banner Galeri, Celengan Amal & Pelatihan</h2>
    <form data-form="cms" class="card" style="margin-bottom:18px">
      ${field('Teks Logo / Merek','logoText','text',state.cms.logoText||'HAURA','required maxlength="40"')}
      ${field('Upload Logo Baru (JPG/PNG/WebP)','logoFile','file','','accept="image/jpeg,image/png,image/webp"')}
      ${field('Judul Sambutan','welcomeTitle','text',state.cms.welcomeTitle,'required maxlength="120"')}
      ${area('Deskripsi Sambutan','welcomeText',state.cms.welcomeText,'required maxlength="600"')}
      ${field('URL Video Beranda (YouTube / Google Drive / MP4)','videoUrl','url',state.cms.videoUrl,'maxlength="300"')}
      ${field('Upload Video MP4 / WebM Beranda (maks 5 MB)','videoFile','file','','accept="video/mp4,video/webm"')}
      ${submit('Simpan Pengaturan CMS','green')}
    </form>

    <details class="card" style="margin-bottom:18px" open>
      <summary style="font-weight:700;cursor:pointer">Kelola Slider Galeri Banner Beranda (${banners.length} Slide)</summary>
      <form data-form="add-banner" style="margin-top:12px">
        ${field('Judul Banner (opsional)','title','text','','maxlength="120" placeholder="Contoh: Workshop Wound Care & Suturing Angkatan IV"')}
        ${field('Keterangan Singkat (opsional)','caption','text','','maxlength="200" placeholder="Contoh: Pelatihan klinis terstandar bersama praktisi"')}
        ${field('Upload Gambar Banner (JPG/PNG/WebP, auto-fit)','bannerFile','file','','required accept="image/jpeg,image/png,image/webp"')}
        ${submit('Tambah Slide Banner','green')}
      </form>
      <div class="cards" style="margin-top:12px">${banners.map((b,idx)=>`
        <article class="card">
          <img src="./assets/logo.png" data-file="${esc(b.imagePath)}" alt="${esc(b.title||'Banner')}" style="width:100%;height:120px;object-fit:cover;border-radius:8px;margin-bottom:8px">
          <b>${esc(b.title||'Banner #'+(idx+1))}</b>
          ${b.caption?`<p style="font-size:12.5px;margin:4px 0">${esc(b.caption)}</p>`:''}
          <button type="button" class="button small danger" data-action="delete-banner" data-id="${esc(b.id)}">Hapus Slide</button>
        </article>
      `).join('')||empty('Belum ada slide banner.')}</div>
    </details>

    <details class="card" style="margin-bottom:18px" open>
      <summary style="font-weight:700;cursor:pointer">Kelola Celengan Amal & Penyaluran Sosial (Saldo Siap Salur: ${money(recap.balance)})</summary>
      <form data-form="save-charity-settings" style="margin-top:12px">
        <div class="field">
          <label class="check-label">
            <input type="checkbox" name="charityEnabled" ${ch.enabled!==false?'checked':''}>
            <span><b>Tampilkan Celengan Amal di Halaman Beranda Publik</b></span>
          </label>
        </div>
        ${field('Judul Celengan Amal','charityTitle','text',ch.title||'Celengan Amal Haura Institute','required maxlength="120"')}
        ${area('Deskripsi Tujuan Amal','charityDesc',ch.description||'','required maxlength="500"')}
        ${submit('Simpan Pengaturan Celengan Amal','green')}
      </form>

      <div style="margin-top:14px;border-top:1px solid #e2e8f0;padding-top:12px">
        <h4 style="margin:0 0 8px">Catat Penyaluran Dana Amal (Saldo Tersedia: <b style="color:#087b4b">${money(recap.balance)}</b>)</h4>
        <form data-form="distribute-charity">
          ${field('Nominal Penyaluran (Rp)','amount','number','','required min="1000" step="1000"')}
          ${field('Tujuan / Bentuk Penyaluran Sosial','target','text','','required maxlength="180" placeholder="Contoh: Santunan Dhuafa & Bakti Kesehatan Desa Bagu"')}
          ${field('Catatan Tambahan (opsional)','note','text','','maxlength="250"')}
          ${submit('Catat Penyaluran Amal','green')}
        </form>
      </div>

      <div style="margin-top:14px;border-top:1px solid #e2e8f0;padding-top:12px">
        <h4 style="margin:0 0 8px">Daftar Donasi Masuk & Penyaluran (${state.donations.length})</h4>
        <div class="stack">${state.donations.map(d=>`
          <div style="padding:10px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc">
            <div class="row spread" style="flex-wrap:wrap;gap:6px">
              <div>
                ${d.status==='distributed'
                  ? `<b style="color:#9f1734">[Penyaluran] -${money(d.amount)}</b> — ${esc(d.distributionTarget||d.note||'')}`
                  : `<b style="color:#087b4b">[Donasi] +${money(d.amount)}</b> dari <b>${esc(d.donorName||'Hamba Allah')}</b>`
                }<br>
                <small class="muted">${date(d.createdAt)}${d.note&&d.status!=='distributed'?' · '+esc(d.note):''}</small>
              </div>
              <div class="row" style="gap:6px">
                ${d.status==='pending' ? `<button type="button" class="button small" data-action="review-charity" data-id="${esc(d.id)}">Periksa & Konfirmasi</button>` : `<span class="status ${d.status==='confirmed'?'approved':'pending'}">${d.status==='distributed'?'Tersalurkan':d.status==='confirmed'?'Terkonfirmasi':esc(d.status)}</span>`}
              </div>
            </div>
          </div>
        `).join('')||empty('Belum ada mutasi celengan amal.')}</div>
      </div>
    </details>

    <div class="card" style="margin-bottom:18px">
      <h3 style="margin-top:0">Tambah Program Pelatihan</h3>
      <form data-form="program">
        ${field('Nama Program Pelatihan','title','text','','required maxlength="120"')}
        ${area('Deskripsi Program','description','','required maxlength="2000"')}
        ${field('Total Biaya Pelatihan (Rp)','totalFee','number','','required min="1000" step="1000"')}
        ${field('Minimal Bayar Pendaftaran / DP (Rp)','minDownPayment','number','','required min="0" step="1000"')}
        ${submit('Simpan Program Pelatihan','green')}
      </form>
      <div class="cards" style="margin-top:12px">${paidPrograms.map(p=>`<article class="card"><b>${esc(p.title)}</b><p style="font-size:13px">${money(HauraFinance.programFee(p))} (DP: ${money(HauraFinance.programMinDp(p))})</p><button class="button small danger" data-action="archive-program" data-id="${esc(p.id)}">Arsipkan</button></article>`).join('')||empty('Belum ada program.')}</div>
    </div>

    <div class="card">
      <h3 style="margin-top:0">Publikasi Berita / Pengumuman</h3>
      <form data-form="news">
        ${field('Judul Pengumuman','title','text','','required maxlength="140"')}
        ${area('Isi Pengumuman','content','','required maxlength="4000"')}
        ${submit('Publikasikan','green')}
      </form>
      <div class="stack" style="margin-top:12px">${state.news.map(n=>`<article class="card"><div class="row spread"><b>${esc(n.title)}</b><button class="button small danger" data-action="delete-news" data-id="${esc(n.id)}">Hapus</button></div><p>${esc(n.content)}</p></article>`).join('')||empty('Belum ada berita.')}</div>
    </div>
  `;
}

function openReviewCharityModal(donationId){
  const d=state.donations.find(x=>x.id===donationId);
  if(!d)throw new Error('Data donasi tidak ditemukan.');
  modal('Verifikasi Donasi Celengan Amal',`
    <p>Donatur: <b>${esc(d.donorName||'Hamba Allah')}</b><br>Nominal: <b style="color:#087b4b">${money(d.amount)}</b>${d.note?`<br>Catatan: ${esc(d.note)}`:''}</p>
    ${d.proofPath?`<p><img src="./assets/logo.png" data-file="${esc(d.proofPath)}" alt="Bukti Amal" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid #cbd5e1"></p>`:''}
    <form data-form="verify-charity" data-id="${esc(d.id)}">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button type="submit" name="decision" value="confirm" class="button green">Konfirmasi Masuk Celengan Amal</button>
        <button type="submit" name="decision" value="reject" class="button danger">Tolak</button>
      </div>
    </form>
  `);
}

function userOptions(includeAll=false){
  const approved=state.users.filter(u=>u.status==='approved');
  const opts=approved.map(u=>`<option value="${esc(u.id)}">${esc(u.fullTitleName||u.name)} (${esc(u.batch||u.email)})</option>`).join('');
  return (includeAll?'<option value="all">Semua Peserta Aktif</option>':'')+opts;
}

/* ============================================================================
10. DISKUSI SBAR REALTIME
   ============================================================================ */
function renderChatUsers(force=false){
  const list=$('#chat-users');if(!list)return;
  const users=state.users.filter(u=>u.status==='approved');
  if(!shouldRender('chat-users', {targetChat, users: users.map(u=>[u.id,u.name,u.fullTitleName,u.institution,u.batch])}, force)) return;
  list.innerHTML=users.length?users.map(u=>{
    const displayName=u.fullTitleName||u.name||u.email;
    return `<button class="${targetChat===u.id?'active':''}" data-action="chat-user" data-id="${esc(u.id)}">${esc(displayName)}<br><small>${esc(u.institution||u.batch||'')}</small></button>`;
  }).join(''):empty('Belum ada peserta aktif.');
}
function renderAdminChat(force=false){
  if(!shouldRender('chat-admin-shell', admin, force)) return;
  $('#portal-content').innerHTML=`<h2>Diskusi & Bimbingan Klinis (SBAR)</h2><div class="chat-layout"><div class="chat-users" id="chat-users"></div><div id="chat-host"></div></div>`;
  renderChatUsers(true);
  if(targetChat){
    const u=state.users.find(x=>x.id===targetChat);
    createRoom(targetChat,u?.fullTitleName||u?.name||'Peserta');
  }else{
    $('#chat-host').innerHTML=empty('Pilih peserta untuk membuka ruang diskusi.');
  }
}
function createRoom(roomId,peerName){
  chatStop?.();chatStop=null;
  $('#chat-host').innerHTML=`<div class="chat-box"><div class="chat-head"><b>${esc(peerName)}</b><button class="button small" id="older-messages">Riwayat Sebelumnya</button></div><div class="messages" id="messages"></div><form class="sbar" id="chat-form"><input name="situation" placeholder="S — Situation (Kondisi/Kasus)" required maxlength="300"><input name="background" placeholder="B — Background (Riwayat Klinis)" required maxlength="300"><input name="assessment" placeholder="A — Assessment (Analisis/Masalah)" required maxlength="300"><input name="recommendation" placeholder="R — Recommendation (Rencana/Tindakan)" required maxlength="300"><button class="button green" type="submit">Kirim SBAR</button></form></div>`;
  let loadingOlder=false;
  const subscribeMessages=()=>{
    chatStop?.();
    chatStop=B.watchMessages(roomId,messageLimit,rows=>{
      const box=$('#messages');if(!box)return;
      const nearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<120;
      const prevHeight=box.scrollHeight;
      box.innerHTML=rows.length?rows.map(m=>`<div class="msg ${m.senderId===me.uid?'me':''}"><small><b>${esc(m.senderName)}</b> · ${date(m.createdAt)}</small><div><b>S:</b> ${esc(m.situation)}</div><div><b>B:</b> ${esc(m.background)}</div><div><b>A:</b> ${esc(m.assessment)}</div><div><b>R:</b> ${esc(m.recommendation)}</div></div>`).join(''):empty('Belum ada pesan SBAR.');
      if(loadingOlder){box.scrollTop=box.scrollHeight-prevHeight;loadingOlder=false;}
      else if(nearBottom)box.scrollTop=box.scrollHeight;
    },fail);
  };
  subscribeMessages();
  $('#older-messages').onclick=()=>{loadingOlder=true;messageLimit+=100;subscribeMessages();};
  $('#chat-form').onsubmit=async event=>{
    event.preventDefault();
    try{
      member();
      const fd=new FormData(event.currentTarget);
      const v=k=>String(fd.get(k)||'').trim();
      const payload={situation:v('situation'),background:v('background'),assessment:v('assessment'),recommendation:v('recommendation')};
      if(Object.values(payload).some(x=>!x))throw new Error('Lengkapi keempat bagian S-B-A-R.');
      await B.sendMessage(roomId,{...payload,senderId:me.uid,senderName:profile.fullTitleName||profile.name||me.email,senderRole:admin?'admin':'member'});
      event.currentTarget.reset();
    }catch(e){fail(e);}
  };
}

/* ============================================================================
11. AKSI KLIK & SUBMIT FORMULIR
   ============================================================================ */
document.addEventListener('pointerdown', markUserActivity, {passive:true});
document.addEventListener('keydown', markUserActivity, {passive:true});
document.addEventListener('input', e=>{
  markUserActivity();
  const target=e.target;
  if(target?.id==='cert-search-user'){
    const q=String(target.value||'').trim().toLowerCase();
    document.querySelectorAll('.cert-candidate-row').forEach(row=>{
      const hay=row.dataset.search||'';
      row.hidden=Boolean(q && !hay.includes(q));
    });
    return;
  }
  if(target?.id==='bulk-enr-user-search'){
    const q=String(target.value||'').trim().toLowerCase();
    document.querySelectorAll('.bulk-enr-user-row').forEach(row=>{
      const hay=row.dataset.search||'';
      row.hidden=Boolean(q && !hay.includes(q));
    });
    return;
  }
  if(target?.classList?.contains('batch-grade-score')){
    const row=target.closest('.batch-grade-row');
    const predEl=row?.querySelector('.batch-grade-pred');
    if(predEl){
      const val=target.value;
      predEl.textContent=val!=='' ? computeAutoPredicate(Number(val)) : '-';
    }
  }
}, {passive:true});
document.addEventListener('change', e=>{
  markUserActivity();
  const target=e.target;
  if(target?.matches?.('#eval-exam-form input[type="radio"]')){
    const qid=target.dataset.qid;
    if(qid && activeEvalSession){
      activeEvalSession.answers[qid]=Number(target.value);
      const qCard=target.closest('.eval-question-card');
      if(qCard){
        qCard.querySelectorAll('.eval-option').forEach(lbl=>{
          const inp=lbl.querySelector('input[type="radio"]');
          lbl.classList.toggle('selected', Boolean(inp && inp.checked));
        });
      }
      const cntEl=$('#eval-answered-count');
      if(cntEl){
        const qs=activeEvalSession.evaluation?.questions||[];
        const done=qs.filter(q=>activeEvalSession.answers[q.id]!==undefined&&activeEvalSession.answers[q.id]!==null&&activeEvalSession.answers[q.id]!=='').length;
        cntEl.textContent=String(done);
      }
    }
    return;
  }
  if(target?.id==='eval-filter-prog'){evalFilterProg=target.value;renderEvaluationsAdmin();return;}
  if(target?.id==='eval-filter-batch'){evalFilterBatch=target.value;renderEvaluationsAdmin();return;}
  if(target?.id==='finance-filter-program'){financeFilterProgram=target.value;renderFinanceAdmin(true);return;}
  if(target?.id==='cert-filter-prog'){
    certFilterProg=target.value;
    if(certFilterProg!=='ALL'){
      const genForm=$('#certificate-form');
      const progSel=genForm?.querySelector('[name="programSelectId"]');
      if(progSel)progSel.value=certFilterProg;
      const serInp=genForm?.querySelector('[name="serial"]');
      if(serInp)serInp.value=nextAutoSerial(0,certFilterProg);
      const backArea=genForm?.querySelector('[name="backContent"]');
      if(backArea)backArea.value=resolveProgramCompetenciesText(certFilterProg);
    }
    renderCertificateEditor();
    return;
  }
  if(target?.id==='cert-filter-batch'){certFilterBatch=target.value;renderCertificateEditor();return;}
  if(target?.id==='val-batch-filter'){valFilterBatch=target.value;renderValidation(true);return;}
  if(target?.classList?.contains('cert-pick')){
    updateCertSelectionBadge();
    updateCertificate();
    return;
  }
  if(target?.id==='dist-target-type'){
    const val=target.value;
    if($('#dist-box-batch'))$('#dist-box-batch').hidden=val!=='batch';
    if($('#dist-box-program'))$('#dist-box-program').hidden=val!=='program';
    if($('#dist-box-users'))$('#dist-box-users').hidden=val!=='users';
    return;
  }
  const certImgInput=target.closest('[data-cert-image]');
  if(certImgInput&&target.files?.[0]){
    const file=target.files[0];
    B.checkFile(file,['image/jpeg','image/png','image/webp'],5).then(async()=>{
      const dataUrl=await blobData(file);
      certImages[certImgInput.dataset.certImage]=dataUrl;
      updateCertificate();
    }).catch(fail);
    return;
  }
  if(target?.closest?.('#cert-config-form')){
    const cfgForm=target.closest('#cert-config-form');
    if(target.name==='partnerLogoFile' && target.files?.[0]){
      const f=target.files[0];
      B.checkFile(f,['image/jpeg','image/png','image/webp'],5).then(async()=>{
        const dUrl=await blobData(f);
        certImages.partner=dUrl;
        updateCertificate(null,null,null,{partnerLogoSrc:dUrl});
      }).catch(fail);
    }
    if(target.name==='leftSignatureFile' && target.files?.[0]){
      const f=target.files[0];
      B.checkFile(f,['image/jpeg','image/png','image/webp'],5).then(async()=>{
        certImages.left=await blobData(f);
        updateCertificate();
      }).catch(fail);
    }
    if(target.name==='signatureFile' && target.files?.[0]){
      const f=target.files[0];
      B.checkFile(f,['image/jpeg','image/png','image/webp'],5).then(async()=>{
        certImages.right=await blobData(f);
        updateCertificate();
      }).catch(fail);
    }
    if(target.name==='stampFile' && target.files?.[0]){
      const f=target.files[0];
      B.checkFile(f,['image/jpeg','image/png','image/webp'],5).then(async()=>{
        certImages.stamp=await blobData(f);
        updateCertificate();
      }).catch(fail);
    }
    syncCertConfigFormToGenerator(cfgForm);
    updateCertificate();
    return;
  }
  if(target?.closest?.('#certificate-form')){
    if(target.name==='programSelectId'){
      const pId=target.value||'';
      const genForm=$('#certificate-form');
      const serInp=genForm?.querySelector('[name="serial"]');
      if(serInp)serInp.value=nextAutoSerial(0,pId);
      const cfgForm=$('#cert-config-form');
      const cfgCompVal=cfgForm && pId ? String(new FormData(cfgForm).get('programComp_'+pId)||'').trim() : '';
      const backArea=genForm?.querySelector('[name="backContent"]');
      if(backArea)backArea.value=cfgCompVal || resolveProgramCompetenciesText(pId);
    }
    updateCertificate();
    return;
  }
  if(target?.name==='score'&&target.closest?.('[data-form="save-grade"]')){
    const predEl=$('#grade-pred');
    if(predEl)predEl.value=computeAutoPredicate(target.value);
  }
  if(target?.id==='bulk-enr-mode'){
    const val=target.value;
    if($('#bulk-enr-box-batch'))$('#bulk-enr-box-batch').hidden=val!=='batch';
    if($('#bulk-enr-box-users'))$('#bulk-enr-box-users').hidden=val!=='users';
    return;
  }
  if(target?.id==='bulk-enr-pay-mode'){
    if($('#bulk-enr-dp-box'))$('#bulk-enr-dp-box').hidden=target.value!=='dp';
    return;
  }
  if(target?.id==='bg-program' || target?.id==='bg-batch'){
    const pVal=$('#bg-program')?.value||'ALL';
    const bVal=$('#bg-batch')?.value||'ALL';
    const box=$('#bg-table-container');
    if(box)box.innerHTML=buildBatchGradeTableHtml(pVal, bVal);
    return;
  }
});

document.addEventListener('click',async event=>{
  markUserActivity();
  let button=event.target.closest('[data-action]');
  if(!button){
    const rawBtn=event.target.closest('button, a.button, [role="button"]');
    if(rawBtn){
      const bid=(rawBtn.id||'').toLowerCase();
      const btxt=(rawBtn.textContent||'').trim().toLowerCase();
      if(bid==='btn-login'||bid==='login-btn'||btxt==='masuk portal'||btxt==='masuk'){
        event.preventDefault();
        try{ return loginForm(); }catch(e){ return fail(e); }
      }
      if(bid==='btn-register'||bid==='register-btn'||btxt==='pendaftaran'||btxt==='daftar'){
        event.preventDefault();
        try{ return registerForm(); }catch(e){ return fail(e); }
      }
    }
    return;
  }
  const action=button.dataset.action,id=button.dataset.id;
  try{
    if(action==='login')return loginForm();
    if(action==='register')return registerForm();
    if(action==='offline-pass')return openOfflinePasswordModal();
    if(action==='open-receipt-check')return openReceiptCheckModal();
    if(action==='open-charity')return openCharityModal();
    if(action==='banner-goto'){
      bannerIdx=Number(button.dataset.idx||0);
      renderTopBannerSlider();
      return;
    }
    if(action==='logout'){
      stopPrivate();
      OfflineAuth.clearActive();
      if(B?.configured && !isOffline())await B.logout();
      showLanding();
      return;
    }
    if(action==='refresh-auth'){
      ready();
      if(B.F.currentUser)await B.F.currentUser.getIdToken(true);
      await handleSession(B.F.currentUser);
      toast('Status diperbarui.');
      return;
    }
    if(action==='dashboard')return dashboard();
    if(action==='edit-biodata'){
      if(isOffline())throw new Error('Edit biodata memerlukan koneksi internet.');
      return openBiodataModal(me.uid);
    }
    if(action==='admin-edit-biodata'){adminOnly();return openBiodataModal(id);}
    if(action==='id-card'){
      if(isOffline())throw new Error('Cetak ID Card memerlukan koneksi internet.');
      return openIdCardModal(id||me.uid);
    }
    if(action==='download-idcard-pdf'){
      const node=$('#idcard-preview');
      if(!node)throw new Error('Pratinjau ID Card tidak ditemukan.');
      setBuffering(true,'Menyiapkan file PDF ID Card…');
      try{
        const {html2canvas,jsPDF}=await import('../vendor/pdf.js');
        await document.fonts.ready;
        await Promise.all([...node.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
        const cv=await html2canvas(node,{scale:2.5,backgroundColor:'#ffffff',useCORS:true,logging:false});
        const imgData=cv.toDataURL('image/jpeg',0.95);
        const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
        const ratio=cv.height/cv.width;
        const w=240, h=w*ratio;
        const x=(297-w)/2, y=Math.max(10,(210-h)/2);
        pdf.addImage(imgData,'JPEG',x,y,w,h);
        pdf.save(`ID_Card_${(button.dataset.name||'Peserta').replace(/[^a-z0-9_-]/gi,'_')}.pdf`);
        toast('PDF ID Card berhasil diunduh.');
      }finally{setBuffering(false);}
      return;
    }
    if(action==='change-password'){
      ready();
      modal('Ubah Password',`<form data-form="password">${field('Password Baru','password','password','','required minlength="6" maxlength="64"')}${submit('Simpan Password','green')}</form>`);
      return;
    }
    if(action==='tab'){
      if(isOffline() && id!=='modules'){
        toast('Mode offline hanya mendukung menu Buku Digital.');
        return;
      }
      tab=id;tabsRender(true);renderTab(true);return;
    }
    if(action==='chat-subtab'){chatSubTab=id;renderMemberChatAndAlkes(true);return;}
    if(action==='alkes-qty'){
      const delta=Number(button.dataset.delta||0);
      alkesCart[id]=Math.max(0,Number(alkesCart[id]||0)+delta);
      if(tab==='alkes')renderMemberAlkes(true);
      else renderMemberChatAndAlkes(true);
      return;
    }
    if(action==='baju-qty'){
      const delta=Number(button.dataset.delta||0);
      bajuCart[id]=Math.max(0,Number(bajuCart[id]||0)+delta);
      renderMemberBaju(true);
      return;
    }
    if(action==='enroll'){
      member();
      const prog=state.programs.find(p=>p.id===id);
      if(!prog)throw new Error('Program tidak ditemukan.');
      if(state.enrollments.some(e=>e.programId===id))throw new Error('Anda sudah terdaftar pada program ini.');
      openPaidEnrollModal(id);
      return;
    }
    if(action==='pay-installment')return openInstallmentModal(id);
    if(action==='open-receipt'){
      const enr=state.enrollments.find(e=>e.id===button.dataset.enr);
      const pay=enr?.payments?.find(p=>p.id===button.dataset.pay);
      if(!enr||!pay)throw new Error('Data kuitansi tidak ditemukan.');
      const u=state.users.find(x=>x.id===enr.userId)||profile;
      const bill=HauraFinance.billingBreakdown(enr);
      openReceiptWindow({
        receiptNumber: pay.receiptNumber,
        participantName: u?.fullTitleName||u?.name||enr.userId,
        institution: u?.institution||'',
        programTitle: enr.programTitle||'Program',
        label: pay.label||'Pembayaran',
        method: pay.method||'transfer',
        amount: pay.amount,
        remainingBalance: bill.remainingBalance,
        confirmedAt: pay.confirmedAt || new Date()
      });
      return;
    }
    if(action==='open-access-receipt'){
      const ap=state.accessPayments.find(x=>x.id===id);
      if(!ap)throw new Error('Data kuitansi tidak ditemukan.');
      const u=state.users.find(x=>x.id===ap.userId)||profile;
      openReceiptWindow({
        receiptNumber: ap.receiptNumber,
        participantName: u?.fullTitleName||u?.name||ap.userId,
        institution: u?.institution||'',
        programTitle: ap.packageName||'Paket Akses Portal',
        label: `Langganan (${ap.durationDays||365} Hari)`,
        method: 'transfer',
        amount: ap.amount,
        remainingBalance: 0,
        confirmedAt: ap.confirmedAt || new Date()
      });
      return;
    }
    if(action==='open-chat-receipt'){
      const cp=state.chatPayments.find(x=>x.id===id);
      if(!cp)throw new Error('Data kuitansi tidak ditemukan.');
      const u=state.users.find(x=>x.id===cp.userId)||profile;
      openReceiptWindow({
        receiptNumber: cp.receiptNumber,
        participantName: u?.fullTitleName||u?.name||cp.userId,
        institution: u?.institution||'',
        programTitle: 'Langganan Diskusi Klinis SBAR',
        label: cp.durationLabel||'30 Hari',
        method: 'transfer',
        amount: cp.amount,
        remainingBalance: 0,
        confirmedAt: cp.confirmedAt || new Date()
      });
      return;
    }
    if(action==='open-order-receipt'){
      const ord=state.alkesOrders.find(x=>x.id===id);
      if(!ord)throw new Error('Data kuitansi tidak ditemukan.');
      const u=state.users.find(x=>x.id===ord.userId)||profile;
      openReceiptWindow({
        receiptNumber: ord.receiptNumber,
        participantName: u?.fullTitleName||u?.name||ord.userId,
        institution: u?.institution||'',
        programTitle: (ord.items||[]).map(i=>`${i.name} (${i.qty}x)`).join(', '),
        label: 'Pesanan / PO',
        method: 'transfer',
        amount: ord.totalAmount,
        remainingBalance: 0,
        confirmedAt: ord.confirmedAt || new Date()
      });
      return;
    }
    if(action==='cash-payment-modal'){adminOnly();return openCashPaymentModal(id);}
    if(action==='grade-enrollment'){adminOnly();return openGradeModal(id);}
    if(action==='review-payment'){adminOnly();return openReviewPaymentModal(button.dataset.enr,button.dataset.pay);}
    if(action==='review-access-pay'){adminOnly();return openReviewAccessPaymentModal(id);}
    if(action==='review-chat-pay'){adminOnly();return openReviewChatPaymentModal(id);}
    if(action==='review-alkes-order'){adminOnly();return openReviewAlkesOrderModal(id);}
    if(action==='edit-alkes'){adminOnly();return openEditAlkesModal(id);}
    if(action==='review-charity'){adminOnly();return openReviewCharityModal(id);}
    if(action==='grant-access-days'){
      adminOnly();
      const u=state.users.find(x=>x.id===id);
      const defDays=Number(state.cms.subscriptionGate?.durationDays||365);
      modal(`Perpanjang Masa Aktif: ${esc(u?.fullTitleName||u?.name||id)}`,`
        <form data-form="grant-access-days" data-id="${esc(id)}">
          ${field('Tambah Masa Aktif (Hari)','days','number',String(defDays),'required min="1" max="3650" step="1"')}
          ${submit('Terapkan Masa Aktif','green')}
        </form>
      `);
      return;
    }
    if(action==='delete-banner'){
      adminOnly();
      if(!confirm('Hapus slide banner ini dari beranda?'))return;
      const nextBanners=(state.cms.banners||[]).filter(b=>b.id!==id);
      await B.saveCMS({banners:nextBanners});
      state.cms.banners=nextBanners;
      toast('Slide banner dihapus.');
      renderCMS();
      renderTopBannerSlider();
      return;
    }
    if(action==='delete-expense'){
      adminOnly();
      if(!confirm('Hapus catatan pengeluaran ini?'))return;
      await B.remove('expenses',id);
      toast('Pengeluaran dihapus.');
      return;
    }
    if(action==='archive-program'){
      adminOnly();
      if(!confirm('Arsipkan program ini?'))return;
      await B.archiveProgram(id);
      toast('Program diarsipkan.');
      return;
    }
    if(action==='archive-alkes'){
      adminOnly();
      if(!confirm('Arsipkan / hapus item ini dari katalog?'))return;
      await B.archiveAlkes(id);
      toast('Item katalog diarsipkan.');
      return;
    }
    if(action==='delete-news'){
      adminOnly();
      if(!confirm('Hapus berita ini?'))return;
      await B.remove('news',id);
      toast('Berita dihapus.');
      return;
    }
    if(action==='user-status'){
      adminOnly();
      await B.setUserStatus(id,button.dataset.status);
      toast('Status peserta diperbarui.');
      return;
    }
    if(action==='save-user-batch'){
      adminOnly();
      const inp=document.querySelector(`.user-batch-input[data-uid="${CSS.escape(id)}"]`);
      const batchVal=String(inp?.value||'').trim();
      await B.setUserBatch(id,batchVal);
      toast('Angkatan peserta disimpan.');
      return;
    }
    if(action==='edit-ukom-progress'){member();return openUkomProgressModal(id);}
    if(action==='review-ukom'){adminOnly();return openReviewUkomModal(id);}
    if(action==='edit-pmk-docs'){member();return openPmkDocsModal(id);}
    if(action==='review-pmk'){adminOnly();return openReviewPmkModal(id);}
    if(action==='order-physical-book')return openOrderPhysicalBookModal(id);
    if(action==='order-physical-book-from-reader'){
      if(!activeReaderBookId)return;
      const bId=activeReaderBookId;
      closeEbookReader();
      return openOrderPhysicalBookModal(bId);
    }
    if(action==='download-ebook-offline'){
      memberBooksAccess();
      const book=state.ebooks.find(x=>x.id===id);
      if(!book || book.kind!=='html' || !book.htmlPath)throw new Error('Buku digital HTML tidak ditemukan.');
      setBuffering(true,'Mengunduh buku digital untuk akses offline…');
      try{
        const html=await B.readHtmlFile(book.htmlPath);
        await saveOfflineEbookHtml(book, html);
        toast(`"${book.title}" siap dibaca offline.`);
        renderMemberModules(true);
      }finally{setBuffering(false);}
      return;
    }
    if(action==='download-all-ebooks-offline'){
      memberBooksAccess();
      const htmlBooks=state.ebooks.filter(x=>x.kind==='html'&&x.htmlPath);
      if(!htmlBooks.length)throw new Error('Tidak ada buku digital HTML untuk diunduh.');
      setBuffering(true,`Mengunduh ${htmlBooks.length} buku digital untuk mode offline…`);
      let okCount=0;
      try{
        for(const b of htmlBooks){
          try{
            const html=await B.readHtmlFile(b.htmlPath);
            if(html){await saveOfflineEbookHtml(b, html);okCount++;}
          }catch{}
        }
        toast(`${okCount} dari ${htmlBooks.length} buku digital tersimpan untuk offline.`);
        renderMemberModules(true);
      }finally{setBuffering(false);}
      return;
    }
    if(action==='read-ebook'){
      memberBooksAccess();
      const book=state.ebooks.find(x=>x.id===id);
      if(!book||book.kind!=='html'||!book.htmlPath)throw new Error('Buku digital tidak ditemukan.');
      let html=await getOfflineEbookHtml(book.id);
      if(!html){
        if(isOffline())throw new Error('Buku ini belum tersimpan di perangkat untuk mode offline.');
        setBuffering(true,'Memuat buku digital…');
        try{
          html=await B.readHtmlFile(book.htmlPath);
          if(html)await saveOfflineEbookHtml(book, html);
        }finally{setBuffering(false);}
      }
      openEbookReader({...book,_htmlContent:html});
      return;
    }
    if(action==='close-ebook-reader'){closeEbookReader();return;}
    if(action==='open-distribute-ebook'){adminOnly();return openDistributeEbookModal(id);}
    if(action==='open-distribute-selected-ebook'){
      adminOnly();
      const selId=$('#quick-dist-book')?.value;
      if(!selId)throw new Error('Pilih buku digital terlebih dahulu.');
      return openDistributeEbookModal(selId);
    }
    if(action==='dist-select-all-users'){
      document.querySelectorAll('.dist-user-pick').forEach(c=>c.checked=true);
      return;
    }
    if(action==='dist-unselect-all-users'){
      document.querySelectorAll('.dist-user-pick').forEach(c=>c.checked=false);
      return;
    }
    if(action==='delete-module'){
      adminOnly();
      if(!confirm('Hapus buku digital ini?'))return;
      await B.remove('ebooks',id);
      toast('Buku digital dihapus.');
      renderModuleAdmin();
      return;
    }

    // --- EVALUASI DIGITAL ACTIONS ---
    if(action==='start-eval-exam'){
      member();
      const evalId=button.dataset.evalId;
      const ev=(state.evaluations||[]).find(x=>x.id===evalId);
      if(!ev || ev.active!==true)throw new Error('Evaluasi tidak aktif atau tidak ditemukan.');
      const existingSub=(state.evaluationSubmissions||[]).find(s=>s.evaluationId===evalId&&s.userId===me.uid&&s.status==='submitted');
      if(existingSub){
        openSubmissionRecapModal(existingSub);
        return;
      }
      const durMin=Math.max(1,Number(ev.durationMinutes||30));
      const now=getTrustedTimeMs();
      activeEvalSession={
        evaluation:ev,
        startedAtMs:now,
        expiresAtMs:now+durMin*60*1000,
        answers:{}
      };
      renderMemberEvaluations(true);
      return;
    }
    if(action==='cancel-eval-runner'){
      if(!confirm('Keluar dari tampilan evaluasi? Waktu pengerjaan tetap berjalan jika belum dikumpulkan.'))return;
      stopEvalCountdown();
      activeEvalSession=null;
      renderMemberEvaluations(true);
      return;
    }
    if(action==='view-eval-recap'){
      let sub=null;
      if(button.dataset.subId){
        sub=(state.evaluationSubmissions||[]).find(s=>s.id===button.dataset.subId);
      }else if(button.dataset.evalId){
        sub=(state.evaluationSubmissions||[]).find(s=>s.evaluationId===button.dataset.evalId&&s.userId===me.uid&&s.status==='submitted');
      }
      if(!sub)throw new Error('Rekap jawaban tidak ditemukan.');
      openSubmissionRecapModal(sub);
      return;
    }
    if(action==='eval-add-q'){
      adminOnly();
      const meta=readBuilderFormIntoState();
      builderQuestions.push(defaultQuestionItem(builderQuestions.length+1));
      renderEvaluationsAdmin(meta);
      return;
    }
    if(action==='eval-remove-q'){
      adminOnly();
      const idx=Number(button.dataset.idx);
      const meta=readBuilderFormIntoState();
      if(builderQuestions.length>1 && idx>=0 && idx<builderQuestions.length){
        builderQuestions.splice(idx,1);
      }
      renderEvaluationsAdmin(meta);
      return;
    }
    if(action==='eval-reset-form'){
      adminOnly();
      builderQuestions=[defaultQuestionItem(1)];
      renderEvaluationsAdmin(null);
      return;
    }
    if(action==='eval-edit-item'){
      adminOnly();
      const ev=(state.evaluations||[]).find(x=>x.id===id);
      if(!ev)throw new Error('Data evaluasi tidak ditemukan.');
      builderQuestions=(Array.isArray(ev.questions)&&ev.questions.length)
        ? ev.questions.map(q=>({
            id:q.id||('q_'+uid().slice(0,8)),
            text:q.text||'',
            options:Array.isArray(q.options)&&q.options.length>=2?[...q.options]:['','','',''],
            answerIndex:Number(q.answerIndex||0),
            explanation:q.explanation||''
          }))
        : [defaultQuestionItem(1)];
      renderEvaluationsAdmin({
        editId:ev.id,
        title:ev.title||'',
        programId:ev.programId||'',
        targetBatch:ev.targetBatch||'ALL',
        durationMinutes:Number(ev.durationMinutes||30),
        description:ev.description||'',
        active:ev.active!==false
      });
      window.scrollTo({top:0,behavior:'smooth'});
      return;
    }
    if(action==='eval-toggle-active'){
      adminOnly();
      const ev=(state.evaluations||[]).find(x=>x.id===id);
      if(!ev)throw new Error('Data evaluasi tidak ditemukan.');
      await B.setEvaluationActive(id, ev.active!==true);
      toast(ev.active?'Evaluasi dinonaktifkan.':'Evaluasi diaktifkan untuk peserta.');
      return;
    }
    if(action==='eval-delete-item'){
      adminOnly();
      if(!confirm('Hapus paket evaluasi digital ini?'))return;
      await B.deleteEvaluation(id);
      toast('Evaluasi dihapus.');
      return;
    }
    if(action==='eval-reset-sub'){
      adminOnly();
      if(!confirm('Reset hasil ujian peserta ini agar dapat mengerjakan ulang?'))return;
      await B.resetEvaluationSubmission(button.dataset.evalId, button.dataset.userId);
      toast('Hasil evaluasi peserta direset.');
      return;
    }

    // --- CERTIFICATE ACTIONS ---
    if(action==='remove-partner-logo'){
      adminOnly();
      certImages.partner='';
      await B.saveCertConfig({partnerLogoPath:''});
      state.cms.certConfig.partnerLogoPath='';
      toast('Logo mitra dihapus.');
      renderCertificateEditor();
      return;
    }
    if(action==='fetch-next-serial'){
      adminOnly();
      const pId=$('#certificate-form [name="programSelectId"]')?.value||'';
      const serInp=$('#certificate-form [name="serial"]');
      if(serInp)serInp.value=nextAutoSerial(0,pId);
      updateCertificate();
      toast('Nomor seri disinkronkan.');
      return;
    }
    if(action==='open-admin-bulk-enroll'){
      adminOnly();
      return openAdminBulkEnrollModal(valFilterBatch!=='ALL'?valFilterBatch:'');
    }
    if(action==='bulk-enr-select-all-users'){
      document.querySelectorAll('.bulk-enr-user-row:not([hidden]) .bulk-enr-user-pick').forEach(c=>c.checked=true);
      return;
    }
    if(action==='bulk-enr-unselect-all-users'){
      document.querySelectorAll('.bulk-enr-user-pick').forEach(c=>c.checked=false);
      return;
    }
    if(action==='open-batch-grade'){
      adminOnly();
      return openBatchGradeModal();
    }
    if(action==='apply-uniform-batch-grade'){
      const uScore=Number($('#bg-uniform-score')?.value);
      const uNote=String($('#bg-uniform-note')?.value||'').trim();
      if(Number.isNaN(uScore)||uScore<0||uScore>100)throw new Error('Nilai seragam harus antara 0 sampai 100.');
      const predText=computeAutoPredicate(uScore);
      document.querySelectorAll('.batch-grade-row').forEach(row=>{
        const scInp=row.querySelector('.batch-grade-score');
        const prEl=row.querySelector('.batch-grade-pred');
        const ntInp=row.querySelector('.batch-grade-note');
        if(scInp)scInp.value=String(uScore);
        if(prEl)prEl.textContent=predText;
        if(ntInp && uNote)ntInp.value=uNote;
      });
      toast(`Nilai ${uScore} (${predText}) diterapkan ke seluruh baris tabel.`);
      return;
    }
    if(action==='cert-select-all'){
      document.querySelectorAll('.cert-candidate-row:not([hidden]) .cert-pick').forEach(c=>c.checked=true);
      updateCertSelectionBadge();
      updateCertificate();
      return;
    }
    if(action==='cert-unselect-all'){
      document.querySelectorAll('.cert-pick').forEach(c=>c.checked=false);
      updateCertSelectionBadge();
      updateCertificate();
      return;
    }
    if(action==='direct-download-selected-certs'){
      adminOnly();
      const picks=[...document.querySelectorAll('.cert-pick:checked')].map(x=>x.value);
      if(!picks.length)throw new Error('Centang minimal satu peserta terlebih dahulu.');
      const c=certificateData();
      const cfg=state.cms?.certConfig||{};
      const includeBack=isBackPageEnabled(c);
      const {jsPDF}=await import('../vendor/pdf.js');
      const totalChunks=Math.ceil(picks.length/CERT_PDF_CHUNK_SIZE);

      for(let chunkIdx=0;chunkIdx<totalChunks;chunkIdx++){
        const slice=picks.slice(chunkIdx*CERT_PDF_CHUNK_SIZE,(chunkIdx+1)*CERT_PDF_CHUNK_SIZE);
        setBuffering(true,`Mencetak PDF Sertifikat (${chunkIdx+1}/${totalChunks}) · ${slice.length} peserta…`);
        try{
          let pdf=null;
          for(let i=0;i<slice.length;i++){
            const enr=state.enrollments.find(e=>e.id===slice[i]);
            if(!enr)continue;
            const serial=nextAutoSerial(chunkIdx*CERT_PDF_CHUNK_SIZE+i, enr.programId||c.programSelectId||'');
            const backOverride=includeBack?{
              enabled:true,
              title:c.backTitle||cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN',
              content:(c.backContent&&String(c.backContent).trim()) ? c.backContent : resolveProgramCompetenciesText(enr.programId||c.programSelectId||'')
            }:{enabled:false};
            updateCertificate(enr,serial,backOverride);
            const frontCanvas=await captureCertificate();
            const backCanvas=includeBack?await captureCertificateBack():null;
            if(!pdf){
              pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
              pdf.addImage(frontCanvas,'JPEG',0,0,297,210);
            }else{
              pdf.addPage('a4','landscape');
              pdf.addImage(frontCanvas,'JPEG',0,0,297,210);
            }
            if(backCanvas){
              pdf.addPage('a4','landscape');
              pdf.addImage(backCanvas,'JPEG',0,0,297,210);
            }
          }
          if(pdf){
            const suffix=totalChunks>1?`_Bagian_${chunkIdx+1}_dari_${totalChunks}`:'';
            pdf.save(`Sertifikat_Terpilih${suffix}_${slice.length}_Peserta.pdf`);
          }
        }finally{setBuffering(false);}
      }
      updateCertificate();
      toast(`Selesai mengunduh ${picks.length} sertifikat PDF.`);
      return;
    }
    if(action==='issued-select-all'){
      document.querySelectorAll('.issued-pick').forEach(c=>c.checked=true);
      return;
    }
    if(action==='admin-print-one-cert'){
      adminOnly();
      const cert=state.certificates.find(x=>x.id===id);
      if(!cert)throw new Error('Sertifikat tidak ditemukan.');
      const u=state.users.find(x=>x.id===cert.userId);
      const enr=state.enrollments.find(e=>e.id===cert.enrollmentId)||{userId:cert.userId,programId:cert.programId,programTitle:cert.title,score:cert.score,predicate:cert.predicate};
      const cfg=state.cms?.certConfig||{};
      const includeBack=Boolean(cert.backEnabled||cert.backImagePath||cert.backContent);
      setBuffering(true,'Menyiapkan PDF sertifikat…');
      try{
        updateCertificate(enr, cert.serial, includeBack?{
          enabled:true,
          title:cert.backTitle||cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN',
          content:cert.backContent||resolveProgramCompetenciesText(cert.programId||'')
        }:{enabled:false});
        const frontCanvas=await captureCertificate();
        const backCanvas=includeBack?await captureCertificateBack():null;
        await pdfDownload(frontCanvas,`Sertifikat_${u?.fullTitleName||u?.name||cert.serial}`,backCanvas);
        updateCertificate();
        toast('PDF sertifikat berhasil diunduh.');
      }finally{setBuffering(false);}
      return;
    }
    if(action==='print-issued-selected'){
      adminOnly();
      const picks=[...document.querySelectorAll('.issued-pick:checked')].map(x=>x.value);
      if(!picks.length)throw new Error('Centang minimal satu sertifikat yang sudah terbit.');
      const cfg=state.cms?.certConfig||{};
      const {jsPDF}=await import('../vendor/pdf.js');
      const totalChunks=Math.ceil(picks.length/CERT_PDF_CHUNK_SIZE);

      for(let chunkIdx=0;chunkIdx<totalChunks;chunkIdx++){
        const slice=picks.slice(chunkIdx*CERT_PDF_CHUNK_SIZE,(chunkIdx+1)*CERT_PDF_CHUNK_SIZE);
        setBuffering(true,`Mencetak PDF Sertifikat Terbit (${chunkIdx+1}/${totalChunks}) · ${slice.length} lembar…`);
        try{
          let pdf=null;
          for(const cid of slice){
            const cert=state.certificates.find(x=>x.id===cid);
            if(!cert)continue;
            const enr=state.enrollments.find(e=>e.id===cert.enrollmentId)||{userId:cert.userId,programId:cert.programId,programTitle:cert.title,score:cert.score,predicate:cert.predicate};
            const includeBack=Boolean(cert.backEnabled||cert.backImagePath||cert.backContent);
            updateCertificate(enr, cert.serial, includeBack?{
              enabled:true,
              title:cert.backTitle||cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN',
              content:cert.backContent||resolveProgramCompetenciesText(cert.programId||'')
            }:{enabled:false});
            const frontCanvas=await captureCertificate();
            const backCanvas=includeBack?await captureCertificateBack():null;
            if(!pdf){
              pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
              pdf.addImage(frontCanvas,'JPEG',0,0,297,210);
            }else{
              pdf.addPage('a4','landscape');
              pdf.addImage(frontCanvas,'JPEG',0,0,297,210);
            }
            if(backCanvas){
              pdf.addPage('a4','landscape');
              pdf.addImage(backCanvas,'JPEG',0,0,297,210);
            }
          }
          if(pdf){
            const suffix=totalChunks>1?`_Bagian_${chunkIdx+1}_dari_${totalChunks}`:'';
            pdf.save(`Sertifikat_Terbit${suffix}_${slice.length}_Lembar.pdf`);
          }
        }finally{setBuffering(false);}
      }
      updateCertificate();
      toast(`Selesai mencetak ${picks.length} sertifikat terbit.`);
      return;
    }
    if(action==='preview-pdf'){
      const c=certificateData();
      const includeBack=isBackPageEnabled(c);
      setBuffering(true,'Membuat preview PDF sertifikat…');
      try{
        const frontCanvas=await captureCertificate();
        const backCanvas=includeBack?await captureCertificateBack():null;
        await pdfDownload(frontCanvas,'Preview_Sertifikat_Haura_Institute',backCanvas);
        toast('Preview PDF sertifikat berhasil diunduh.');
      }finally{setBuffering(false);}
      return;
    }
    if(action==='download-cert'){
      const cert=state.certificates.find(x=>x.id===id);
      if(!cert||cert.locked)throw new Error('Sertifikat belum tersedia.');
      const enr=state.enrollments.find(e=>e.id===cert.enrollmentId)||{userId:cert.userId,programId:cert.programId,programTitle:cert.title,score:cert.score,predicate:cert.predicate};
      const cfg=state.cms?.certConfig||{};
      const includeBack=Boolean(cert.backEnabled||cert.backImagePath||cert.backContent);
      setBuffering(true,'Mengunduh PDF sertifikat resmi…');
      try{
        updateCertificate(enr, cert.serial, includeBack?{
          enabled:true,
          title:cert.backTitle||cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN',
          content:cert.backContent||resolveProgramCompetenciesText(cert.programId||'')
        }:{enabled:false});
        const frontCanvas=await captureCertificate();
        const backCanvas=includeBack?await captureCertificateBack():null;
        await pdfDownload(frontCanvas,`Sertifikat_${profile?.fullTitleName||profile?.name||cert.serial}`,backCanvas);
        updateCertificate();
        toast('PDF sertifikat berhasil diunduh.');
      }finally{setBuffering(false);}
      return;
    }
    if(action==='verify-cert-preview'){
      const serial=button.dataset.serial;
      const idx=state.cms?.certIndex||{};
      const rec=idx[serial]||Object.values(idx).find(x=>String(x.serial||'').toLowerCase()===String(serial||'').toLowerCase());
      const cObj=state.certificates.find(x=>x.serial===serial);
      const uObj=cObj?state.users.find(x=>x.id===cObj.userId):null;
      const info=rec||{
        serial,
        name:uObj?.fullTitleName||uObj?.name||profile?.fullTitleName||profile?.name||'Peserta',
        institution:uObj?.institution||profile?.institution||'-',
        course:cObj?.title||'Program Pelatihan',
        predicate:cObj?.predicate||'Memuaskan',
        issuedDate:date(cObj?.createdAt),
        imagePath:cObj?.imagePath||'',
        backImagePath:cObj?.backImagePath||'',
        backContent:cObj?.backContent||''
      };
      modal('Hasil Verifikasi Orisinalitas Sertifikat',`
        <div style="background:#ecfdf5;border:2px solid #059669;border-radius:12px;padding:16px">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px">
            <span style="background:#059669;color:#fff;font-weight:800;padding:4px 10px;border-radius:999px;font-size:12px">✓ TERVERIFIKASI ASLI</span>
            <b style="color:#065f46">HAURA INSTITUTE</b>
          </div>
          <p style="margin:0 0 10px;font-size:13.5px;color:#064e3b">Sertifikat dengan nomor <b>${esc(info.serial)}</b> sah dan terdaftar resmi di Haura Institute.</p>
          <p style="margin:4px 0;font-size:13px"><b>Nama:</b> ${esc(info.name)}<br><b>Instansi:</b> ${esc(info.institution)}<br><b>Program:</b> ${esc(info.course)}<br><b>Predikat:</b> ${esc(info.predicate)}</p>
          <p style="margin:8px 0 0;font-size:12px;color:#475569;word-break:break-all">Tautan Publik: <code>${esc(certVerifyURL(serial))}</code></p>
        </div>
      `);
      return;
    }
    if(action==='chat-user'){
      targetChat=id;renderChatUsers(true);
      const u=state.users.find(x=>x.id===id);
      createRoom(id,u?.fullTitleName||u?.name||'Peserta');
    }
  }catch(e){fail(e);}
});

document.addEventListener('submit',async event=>{
  markUserActivity();
  const form=event.target.closest('[data-form]');if(!form)return;
  event.preventDefault();
  const kind=form.dataset.form,fd=new FormData(form);
  const submitBtn=event.submitter||form.querySelector('button[type="submit"]');
  if(submitBtn)submitBtn.disabled=true;

  try{
    if(kind==='builtin-login'){
      ready();
      const email = String(fd.get('email')||'').trim();
      const password = String(fd.get('password')||'');
      if(typeof B.login === 'function'){
        await B.login(email, password);
      }else if(B.F?.signInWithEmailAndPassword && B.authInstance){
        await B.F.signInWithEmailAndPassword(B.authInstance(), email, password);
      }else{
        throw new Error('Fungsi login backend belum tersedia. Periksa file firebase.js.');
      }
      close();
      toast('Berhasil masuk portal.');
      return;
    }
    if(kind==='builtin-register'){
      ready();
      const name = String(fd.get('name')||'').trim();
      const institution = String(fd.get('institution')||'').trim();
      const phone = String(fd.get('phone')||'').trim();
      const email = String(fd.get('email')||'').trim();
      const password = String(fd.get('password')||'');
      registering = true;
      try{
        if(typeof B.register === 'function'){
          await B.register({name, fullTitleName:name, institution, phone, email, password});
        }else if(B.F?.createUserWithEmailAndPassword && B.authInstance){
          const cred = await B.F.createUserWithEmailAndPassword(B.authInstance(), email, password);
          if(cred?.user?.uid && typeof B.saveBiodata === 'function'){
            await B.saveBiodata(cred.user.uid, {name, fullTitleName:name, institution, phone, email, status:'pending'});
          }
        }else{
          throw new Error('Fungsi pendaftaran backend belum tersedia. Periksa file firebase.js.');
        }
      }finally{
        registering = false;
      }
      close();
      toast('Pendaftaran berhasil! Menunggu aktivasi admin.');
      if(B.F?.currentUser) await handleSession(B.F.currentUser);
      return;
    }
    if(kind==='offline-login'){
      const emailVal=String(fd.get('email')||'').trim();
      const passVal=String(fd.get('offlinePassword')||'');
      const acc=await OfflineAuth.verifyLogin(emailVal, passVal);
      close();
      await enterOfflineSession(acc);
      toast('Masuk Mode Offline berhasil. Buku Digital siap dibaca.');
      return;
    }
    if(kind==='set-offline-password'){
      member();
      const p1=String(fd.get('newOfflinePass')||'');
      const p2=String(fd.get('confirmOfflinePass')||'');
      if(p1!==p2)throw new Error('Konfirmasi Password Offline tidak cocok.');
      await OfflineAuth.setOfflinePassword(me.uid, p1);
      close();
      toast('Password Offline berhasil disimpan untuk perangkat ini.');
      return;
    }
    if(kind==='verify-receipt-form'){
      ready();
      const code=String(fd.get('receiptNumber')||'').trim();
      if(!code)throw new Error('Masukkan nomor seri kuitansi.');
      const res=await B.verifyReceipt(code);
      if(!res?.valid || !res.receipt)throw new Error('Nomor seri kuitansi tidak ditemukan atau belum sah.');
      showReceiptVerificationResult(res.receipt);
      return;
    }
    if(kind==='submit-charity'){
      ready();
      const donorName=String(fd.get('donorName')||'Hamba Allah').trim()||'Hamba Allah';
      const amount=Number(fd.get('amount')||0);
      const note=String(fd.get('note')||'').trim();
      const proof=fd.get('proof');
      if(!amount || amount<1000)throw new Error('Nominal amal minimal Rp 1.000.');
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim konfirmasi celengan amal…');
      try{
        await B.submitCharityDonation({
          userId: me?.uid || 'guest',
          donorName,
          amount,
          note,
          proofFile: proof
        });
        close();
        toast('Terima kasih! Konfirmasi celengan amal terkirim dan menunggu verifikasi.');
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='save-charity-settings'){
      adminOnly();
      const enabled=Boolean(fd.get('charityEnabled'));
      const title=String(fd.get('charityTitle')||'Celengan Amal Haura Institute').trim();
      const description=String(fd.get('charityDesc')||'').trim();
      const nextCharity={...(state.cms.charity||{}), enabled, title, description};
      await B.saveCMS({charity:nextCharity});
      state.cms.charity=nextCharity;
      toast('Pengaturan celengan amal disimpan.');
      renderCMS();
      renderPublicCharity();
      return;
    }
    if(kind==='distribute-charity'){
      adminOnly();
      const amount=Number(fd.get('amount')||0);
      const target=String(fd.get('target')||'').trim();
      const note=String(fd.get('note')||'').trim();
      const recap=HauraFinance.calculateCharityRecap(state.donations, state.cms.charity);
      if(amount<=0)throw new Error('Nominal penyaluran tidak valid.');
      if(amount>recap.balance)throw new Error(`Saldo celengan amal tidak mencukupi (tersedia ${money(recap.balance)}).`);
      await B.recordCharityDistribution({amount, distributionTarget:target, note, recordedBy:me.uid});
      toast('Penyaluran dana sosial berhasil dicatat.');
      renderCMS();
      renderPublicCharity();
      return;
    }
    if(kind==='verify-charity'){
      adminOnly();
      const decision=event.submitter?.value;
      await B.verifyCharityDonation(form.dataset.id, decision==='confirm', me.uid);
      close();
      toast(decision==='confirm'?'Donasi celengan amal dikonfirmasi.':'Donasi ditolak.');
      renderCMS();
      renderPublicCharity();
      return;
    }
    if(kind==='add-banner'){
      adminOnly();
      const title=String(fd.get('title')||'').trim();
      const caption=String(fd.get('caption')||'').trim();
      const f=fd.get('bannerFile');
      B.checkFile(f,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengunggah gambar banner…');
      try{
        const path=await B.uploadFile('banners', f);
        const nextBanners=[...(state.cms.banners||[]), {id:uid(), title, caption, imagePath:path, createdAt:Date.now()}];
        await B.saveCMS({banners:nextBanners});
        state.cms.banners=nextBanners;
        toast('Slide banner ditambahkan.');
        renderCMS();
        renderTopBannerSlider();
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='save-subscription-gate'){
      adminOnly();
      const gate={
        enabled: Boolean(fd.get('gateEnabled')),
        packageName: String(fd.get('packageName')||'Akses Portal & Modul 1 Tahun').trim(),
        price: Number(fd.get('gatePrice')||0),
        durationDays: Math.max(1, Number(fd.get('durationDays')||365))
      };
      await B.saveCMS({subscriptionGate:gate});
      state.cms.subscriptionGate=gate;
      toast('Pengaturan paket langganan akses disimpan.');
      renderFinanceAdmin(true);
      return;
    }
    if(kind==='grant-access-days'){
      adminOnly();
      const days=Math.max(1, Number(fd.get('days')||365));
      await B.grantUserAccessDays(form.dataset.id, days);
      close();
      toast(`Masa aktif peserta ditambah ${days} hari.`);
      return;
    }
    if(kind==='subscribe-access'){
      ready();
      if(!me||!profile)throw new Error('Silakan masuk terlebih dahulu.');
      const proof=fd.get('proof');
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      const gate=getEffectiveGate();
      setBuffering(true,'Mengirim bukti pembayaran paket akses…');
      try{
        await B.submitAccessPayment({
          userId:me.uid,
          packageName:gate.packageName||'Akses Portal',
          amount:Number(gate.price||50000),
          durationDays:Number(gate.durationDays||365),
          proofFile:proof
        });
        toast('Bukti pembayaran paket akses terkirim. Menunggu verifikasi admin.');
        renderSubscriptionLockScreen(getAccessCheck());
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='verify-access-pay'){
      adminOnly();
      const decision=event.submitter?.value;
      const note=String(fd.get('note')||'').trim();
      await B.verifyAccessPayment(form.dataset.id, decision==='confirm', note, me.uid);
      close();
      toast(decision==='confirm'?'Paket akses diaktifkan & kuitansi diterbitkan.':'Pembayaran paket akses ditolak.');
      return;
    }
    if(kind==='password'){
      ready();
      const p=String(fd.get('password')||'');
      if(p.length<6)throw new Error('Password minimal 6 karakter.');
      await B.F.updatePassword(B.F.currentUser,p);
      close();toast('Password diperbarui.');
      return;
    }
    if(kind==='save-biodata'){
      ready();
      const targetUid=form.dataset.uid||me.uid;
      if(targetUid!==me.uid && !admin)throw new Error('Tidak memiliki izin.');
      const photo=fd.get('photo');
      let photoPath=null;
      if(photo && photo.size>0){
        B.checkFile(photo,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah pas foto resmi…');
        try{photoPath=await B.uploadFile('avatars',photo);}finally{setBuffering(false);}
      }
      const bioData={
        name:String(fd.get('name')||'').trim(),
        fullTitleName:String(fd.get('fullTitleName')||'').trim(),
        nik:String(fd.get('nik')||'').trim(),
        strNumber:String(fd.get('strNumber')||'').trim(),
        niraNumber:String(fd.get('niraNumber')||'').trim(),
        birthPlace:String(fd.get('birthPlace')||'').trim(),
        birthDate:String(fd.get('birthDate')||'').trim(),
        gender:String(fd.get('gender')||'').trim(),
        phone:String(fd.get('phone')||'').trim(),
        institution:String(fd.get('institution')||'').trim(),
        education:String(fd.get('education')||'').trim(),
        address:String(fd.get('address')||'').trim()
      };
      if(admin && fd.get('batch')!==null)bioData.batch=String(fd.get('batch')||'').trim();
      if(photoPath)bioData.photoPath=photoPath;
      await B.saveBiodata(targetUid,bioData);
      if(targetUid===me.uid){
        profile={...(profile||{}),...bioData};
        navRender();
        dashboard();
      }
      close();toast('Biodata lengkap berhasil disimpan.');
      return;
    }
    if(kind==='paid-enroll'){
      member();
      const prog=state.programs.find(p=>p.id===form.dataset.id);
      if(!prog)throw new Error('Program tidak ditemukan.');
      const fee=HauraFinance.programFee(prog), minDp=HauraFinance.programMinDp(prog);
      const amount=Number(fd.get('amount')||0), proof=fd.get('proof');
      if(amount<minDp||amount>fee)throw new Error(`Nominal harus antara ${money(minDp)} dan ${money(fee)}.`);
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim pendaftaran & bukti pembayaran…');
      try{
        await B.submitPaidEnrollment({userId:me.uid,program:prog,amount,proofFile:proof});
        close();toast('Pendaftaran terkirim! Menunggu verifikasi pembayaran oleh admin.');
        renderTab(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='submit-installment'){
      member();
      const enr=state.enrollments.find(e=>e.id===form.dataset.id);
      if(!enr)throw new Error('Data pendaftaran tidak ditemukan.');
      const sisa=HauraFinance.remainingBalance(enr);
      const amount=Number(fd.get('amount')||0), proof=fd.get('proof');
      if(amount<1000||amount>sisa)throw new Error(`Nominal harus antara Rp 1.000 dan ${money(sisa)}.`);
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim bukti pelunasan…');
      try{
        await B.submitInstallment(enr.id,{amount,proofFile:proof});
        close();toast('Bukti pelunasan terkirim. Menunggu verifikasi admin.');
        renderTab(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='submit-cash-payment'){
      adminOnly();
      const amount=Number(fd.get('amount')||0);
      const note=String(fd.get('note')||'Diterima tunai langsung').trim();
      await B.recordCashPayment(form.dataset.id, amount, note, me.uid);
      close();toast('Pembayaran tunai dikonfirmasi & kuitansi diterbitkan.');
      return;
    }
    if(kind==='verify-payment'){
      adminOnly();
      const decision=event.submitter?.value;
      const note=String(fd.get('note')||'').trim();
      await B.verifyEnrollmentPayment(form.dataset.enr,form.dataset.pay,decision==='confirm',note,me.uid);
      close();toast(decision==='confirm'?'Pembayaran dikonfirmasi & kuitansi diterbitkan.':'Pembayaran ditolak.');
      return;
    }
    if(kind==='save-grade'){
      adminOnly();
      const score=Number(fd.get('score'));
      if(Number.isNaN(score)||score<0||score>100)throw new Error('Nilai harus antara 0 sampai 100.');
      const predicate=computeAutoPredicate(score);
      const evaluationNote=String(fd.get('evaluationNote')||'').trim();
      await B.saveEnrollmentGrade(form.dataset.id,{score,predicate,evaluationNote,manualGradeOverride:true});
      close();toast(`Nilai evaluasi (${score} · ${predicate}) disimpan.`);
      if(tab==='cert-admin')renderCertificateEditor();
      return;
    }
    if(kind==='save-batch-grades'){
      adminOnly();
      const rows=[...document.querySelectorAll('.batch-grade-row')];
      const updates=[];
      for(const row of rows){
        const enrId=row.dataset.enrId;
        const rawVal=String(row.querySelector('.batch-grade-score')?.value||'').trim();
        if(rawVal==='')continue;
        const score=Number(rawVal);
        if(Number.isNaN(score)||score<0||score>100)throw new Error('Semua nilai yang diisi harus berada di antara 0 sampai 100.');
        const predicate=computeAutoPredicate(score);
        const evaluationNote=String(row.querySelector('.batch-grade-note')?.value||'').trim();
        updates.push({enrId,score,predicate,evaluationNote});
      }
      if(!updates.length)throw new Error('Isi minimal satu nilai peserta pada tabel.');
      setBuffering(true,`Menyimpan ${updates.length} nilai evaluasi peserta…`);
      try{
        for(const item of updates){
          await B.saveEnrollmentGrade(item.enrId,{
            score:item.score,
            predicate:item.predicate,
            evaluationNote:item.evaluationNote,
            manualGradeOverride:true
          });
        }
        close();
        toast(`${updates.length} nilai evaluasi & predikat berhasil disimpan.`);
        if(tab==='cert-admin')renderCertificateEditor();
        else renderTab(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='admin-bulk-enroll'){
      adminOnly();
      const programId=String(fd.get('programId')||'').trim();
      const prog=state.programs.find(p=>p.id===programId);
      if(!prog)throw new Error('Pilih program pelatihan terlebih dahulu.');
      const targetMode=String(fd.get('targetMode')||'batch');
      const approvedUsers=state.users.filter(u=>u.status==='approved');
      let targetUsers=[];

      if(targetMode==='all'){
        targetUsers=approvedUsers;
      }else if(targetMode==='batch'){
        const pickedBatches=[...document.querySelectorAll('.bulk-enr-batch-pick:checked')].map(x=>x.value);
        if(!pickedBatches.length)throw new Error('Centang minimal satu angkatan / kelas.');
        targetUsers=approvedUsers.filter(u=>pickedBatches.includes(String(u.batch||'').trim()));
      }else{
        const pickedIds=[...document.querySelectorAll('.bulk-enr-user-pick:checked')].map(x=>x.value);
        if(!pickedIds.length)throw new Error('Centang minimal satu peserta.');
        targetUsers=approvedUsers.filter(u=>pickedIds.includes(u.id));
      }

      if(!targetUsers.length)throw new Error('Tidak ada peserta aktif yang cocok dengan pilihan tersebut.');

      const payMode=String(fd.get('payMode')||'unpaid');
      const fee=HauraFinance.programFee(prog);
      const minDp=HauraFinance.programMinDp(prog);
      let initialAmount=0;
      if(payMode==='paid')initialAmount=fee;
      else if(payMode==='dp'){
        initialAmount=Number(fd.get('customDpAmount')||minDp||0);
        if(initialAmount<1000||initialAmount>fee)throw new Error(`Nominal DP harus antara Rp 1.000 dan ${money(fee)}.`);
      }
      const note=String(fd.get('note')||'Didaftarkan oleh Admin').trim();

      const toEnroll=targetUsers.filter(u=>!state.enrollments.some(e=>e.userId===u.id&&e.programId===prog.id));
      const skippedCount=targetUsers.length-toEnroll.length;
      if(!toEnroll.length){
        throw new Error('Seluruh peserta yang dipilih sudah terdaftar pada program pelatihan ini.');
      }

      setBuffering(true,`Mendaftarkan ${toEnroll.length} peserta ke ${prog.title}…`);
      try{
        let successCount=0;
        for(const u of toEnroll){
          if(typeof B.adminEnrollUser==='function'){
            await B.adminEnrollUser({userId:u.id,program:prog,amount:initialAmount,note,recordedBy:me.uid});
          }else if(typeof B.F?.addDoc==='function' && typeof B.F?.collection==='function'){
            const docRef=await B.F.addDoc(B.F.collection(B.dbInstance(),'enrollments'),{
              userId:u.id,
              programId:prog.id,
              programTitle:prog.title||'',
              kind:prog.kind||'training',
              totalFee:fee,
              billedTotal:fee,
              paidAmount:0,
              payments:[],
              score:null,
              predicate:'',
              evaluationNote:'',
              createdAt:B.F.serverTimestamp?B.F.serverTimestamp():new Date().toISOString(),
              enrolledByAdmin:me.uid
            });
            if(initialAmount>0 && docRef?.id && typeof B.recordCashPayment==='function'){
              await B.recordCashPayment(docRef.id,initialAmount,note,me.uid);
            }
          }else{
            await B.submitPaidEnrollment({userId:u.id,program:prog,amount:initialAmount,proofFile:null});
          }
          successCount++;
        }
        close();
        toast(`${successCount} peserta berhasil didaftarkan${skippedCount?` (${skippedCount} dilewati karena sudah terdaftar)`:''}.`);
        renderTab(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='subscribe-chat'){
      member();
      const proof=fd.get('proof');
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim bukti pembayaran diskusi…');
      try{
        await B.submitChatSubscription({userId:me.uid,amount:Number(state.cms.chatFee||50000),durationLabel:state.cms.chatDurationLabel||'30 Hari',proofFile:proof});
        toast('Bukti pembayaran diskusi terkirim.');renderMemberChatAndAlkes(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='verify-chat-pay'){
      adminOnly();
      const decision=event.submitter?.value;
      await B.verifyChatPayment(form.dataset.id,decision==='confirm',String(fd.get('note')||'').trim(),me.uid);
      close();toast(decision==='confirm'?'Langganan diskusi aktif & kuitansi diterbitkan.':'Langganan ditolak.');
      return;
    }
    if(kind==='finance-settings'){
      adminOnly();
      const qrisFile=fd.get('qrisFile');
      let qrisPath=state.cms.qrisPath||'';
      if(qrisFile && qrisFile.size>0){
        B.checkFile(qrisFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah gambar QRIS…');
        try{qrisPath=await B.uploadFile('qris',qrisFile);}finally{setBuffering(false);}
      }
      const chatFee=Math.max(0,Number(fd.get('chatFee')||0));
      const chatDurationLabel=String(fd.get('chatDurationLabel')||'30 Hari').trim();
      const paymentInfo=String(fd.get('paymentInfo')||'').trim();
      await B.saveCMS({qrisPath,paymentInfo,chatFee,chatDurationLabel});
      state.cms={...state.cms,qrisPath,paymentInfo,chatFee,chatDurationLabel};
      toast('Pengaturan pembayaran & QRIS disimpan.');
      renderFinanceAdmin(true);
      return;
    }
    if(kind==='add-expense'){
      adminOnly();
      const title=String(fd.get('title')||'').trim();
      const amount=Number(fd.get('amount')||0);
      const programId=String(fd.get('programId')||'').trim();
      const prog=state.programs.find(p=>p.id===programId);
      const note=String(fd.get('note')||'').trim();
      if(!title||amount<1000)throw new Error('Isi uraian dan nominal pengeluaran minimal Rp 1.000.');
      await B.addExpense({title,amount,programId,programTitle:prog?.title||'',note,createdBy:me.uid});
      form.reset();toast('Pengeluaran dicatat.');
      return;
    }
    if(kind==='add-alkes'){
      adminOnly();
      const name=String(fd.get('name')||'').trim();
      const unit=String(fd.get('unit')||'Set').trim();
      const price=Number(fd.get('price')||0);
      const description=String(fd.get('description')||'').trim();
      const imgFile=fd.get('alkesImg');
      let imagePath='';
      if(imgFile && imgFile.size>0){
        B.checkFile(imgFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah foto alkes…');
        try{imagePath=await B.uploadFile('alkes',imgFile);}finally{setBuffering(false);}
      }
      await B.addAlkes({name,unit,price,description,imagePath,kind:'alkes'});
      form.reset();toast('Item Alkes / BMHP ditambahkan ke katalog.');
      return;
    }
    if(kind==='update-alkes'){
      adminOnly();
      const alkesId=form.dataset.id;
      const name=String(fd.get('name')||'').trim();
      const unit=String(fd.get('unit')||'Set').trim();
      const price=Number(fd.get('price')||0);
      const description=String(fd.get('description')||'').trim();
      const imgFile=fd.get('alkesImg');
      let imagePath=null;
      if(imgFile && imgFile.size>0){
        B.checkFile(imgFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah foto baru…');
        try{imagePath=await B.uploadFile('alkes',imgFile);}finally{setBuffering(false);}
      }
      await B.updateAlkes(alkesId,{name,unit,price,description,...(imagePath?{imagePath}:{})});
      close();toast('Item katalog berhasil diperbarui.');
      return;
    }
    if(kind==='add-baju'){
      adminOnly();
      const rawName=String(fd.get('name')||'').trim();
      const price=Number(fd.get('price')||0);
      const sizes=String(fd.get('sizes')||'S, M, L, XL, XXL').trim();
      const estimate=String(fd.get('estimate')||'10 - 14 Hari Kerja').trim();
      const description=String(fd.get('description')||'').trim();
      const imgFile=fd.get('bajuImg');
      let imagePath='';
      if(imgFile && imgFile.size>0){
        B.checkFile(imgFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah foto baju kesehatan…');
        try{imagePath=await B.uploadFile('alkes',imgFile);}finally{setBuffering(false);}
      }
      await B.addAlkes({name:'[PO Baju] '+rawName,unit:'Set/Pcs',price,description,imagePath,kind:'baju',sizes,estimate});
      form.reset();toast('Katalog PO Baju Kesehatan ditambahkan.');
      return;
    }
    if(kind==='order-baju'){
      member();
      const bajuList=state.alkes.filter(a=>a.kind==='baju');
      const items=[];
      let total=0;
      for(const item of bajuList){
        const q=Number(bajuCart[item.id]||0);
        if(q>0){items.push({alkesId:item.id,name:item.name,price:Number(item.price),qty:q});total+=Number(item.price)*q;}
      }
      if(!items.length||total<=0)throw new Error('Pilih minimal 1 baju kesehatan terlebih dahulu.');
      const sizeDetail=String(fd.get('sizeDetail')||'').trim();
      const emb=String(fd.get('embroideryName')||'').trim();
      const ship=String(fd.get('shippingNote')||'').trim();
      const fullShip=`${ship} | Ukuran/Warna: ${sizeDetail}${emb?' | Bordir: '+emb:''}`;
      const proof=fd.get('proof');
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim pesanan PO Baju Kesehatan…');
      try{
        await B.submitAlkesOrder({userId:me.uid,items,totalAmount:total,shippingNote:fullShip,proofFile:proof});
        bajuCart={};
        toast('Pesanan PO Baju Kesehatan terkirim.');
        renderMemberBaju(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='order-alkes'){
      member();
      const alkesList=state.alkes.filter(a=>!a.kind||a.kind==='alkes');
      const items=[];
      let total=0;
      for(const item of alkesList){
        const q=Number(alkesCart[item.id]||0);
        if(q>0){items.push({alkesId:item.id,name:item.name,unit:item.unit,price:Number(item.price),qty:q});total+=Number(item.price)*q;}
      }
      if(!items.length||total<=0)throw new Error('Pilih minimal 1 item alkes terlebih dahulu.');
      const proof=fd.get('proof');
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim pesanan alkes…');
      try{
        await B.submitAlkesOrder({userId:me.uid,items,totalAmount:total,shippingNote:String(fd.get('shippingNote')||'').trim(),proofFile:proof});
        alkesCart={};
        toast('Pesanan alkes terkirim.');
        if(tab==='alkes')renderMemberAlkes(true);
        else renderMemberChatAndAlkes(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='order-physical-book'){
      member();
      const alkesId=form.dataset.alkes;
      const item=state.alkes.find(a=>a.id===alkesId);
      if(!item)throw new Error('Produk buku fisik tidak ditemukan.');
      const qty=Math.max(1,Number(fd.get('qty')||1));
      const total=Number(item.price)*qty;
      const proof=fd.get('proof');
      B.checkFile(proof,['image/jpeg','image/png','image/webp'],5);
      setBuffering(true,'Mengirim pesanan buku fisik…');
      try{
        await B.submitAlkesOrder({userId:me.uid,items:[{alkesId:item.id,name:item.name,unit:item.unit||'Eksemplar',price:Number(item.price),qty}],totalAmount:total,shippingNote:String(fd.get('shippingNote')||'').trim(),proofFile:proof});
        close();toast('Pesanan buku fisik terkirim.');
        renderMemberModules(true);
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='verify-alkes-order'){
      adminOnly();
      const decision=event.submitter?.value;
      await B.verifyAlkesOrder(form.dataset.id,decision==='confirm',String(fd.get('note')||'').trim(),me.uid);
      close();toast(decision==='confirm'?'Pesanan dikonfirmasi & kuitansi diterbitkan.':'Pesanan ditolak.');
      return;
    }
    if(kind==='program-ukom'){
      adminOnly();
      const totalFee=Number(fd.get('totalFee')||0), minDownPayment=Number(fd.get('minDownPayment')||0);
      if(minDownPayment>totalFee)throw new Error('Minimal bayar DP tidak boleh melebihi total biaya.');
      await B.addProgram({title:String(fd.get('title')||'').trim(),description:String(fd.get('description')||'').trim(),totalFee,minDownPayment,kind:'ukom'});
      form.reset();toast('Paket Bimbingan UKOM ditambahkan.');
      return;
    }
    if(kind==='save-ukom-progress'){
      member();
      const enr=state.enrollments.find(e=>e.id===form.dataset.id);
      if(!enr)throw new Error('Data tidak ditemukan.');
      const ukomChecklist={};
      for(const s of UKOM_STEPS){
        ukomChecklist[s.key]={done:Boolean(fd.get('done_'+s.key)),note:String(fd.get('note_'+s.key)||'').trim()};
      }
      await B.saveUkomChecklist(enr.id, ukomChecklist);
      close();toast('Progres belajar UKOM disimpan.');
      return;
    }
    if(kind==='save-ukom-review'){
      adminOnly();
      await B.saveUkomReview(form.dataset.id,{ukomStage:String(fd.get('ukomStage')||'').trim(),evaluationNote:String(fd.get('evaluationNote')||'').trim()});
      close();toast('Progres bimbingan UKOM diperbarui.');
      return;
    }
    if(kind==='program-pmk'){
      adminOnly();
      const totalFee=Number(fd.get('totalFee')||0), minDownPayment=Number(fd.get('minDownPayment')||0);
      if(minDownPayment>totalFee)throw new Error('Minimal bayar DP tidak boleh melebihi total biaya.');
      await B.addProgram({title:String(fd.get('title')||'').trim(),description:String(fd.get('description')||'').trim(),totalFee,minDownPayment,kind:'pmk'});
      form.reset();toast('Paket bimbingan PMK ditambahkan.');
      return;
    }
    if(kind==='save-pmk-docs'){
      member();
      const enr=state.enrollments.find(e=>e.id===form.dataset.id);
      if(!enr)throw new Error('Data bimbingan tidak ditemukan.');
      const pmkChecklist={};
      for(const s of PMK_STEPS){
        pmkChecklist[s.key]={done:Boolean(fd.get('done_'+s.key)),note:String(fd.get('note_'+s.key)||'').trim()};
      }
      let pmkDocPath=enr.pmkDocPath||'';
      const pmkFile=fd.get('pmkFile');
      if(pmkFile && pmkFile.size>0){
        B.checkFile(pmkFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah berkas PMK…');
        try{pmkDocPath=await B.uploadFile('pmk-docs',pmkFile);}finally{setBuffering(false);}
      }
      await B.savePmkChecklist(enr.id,{pmkChecklist,pmkDocPath});
      close();toast('Checklist & berkas PMK disimpan.');
      return;
    }
    if(kind==='save-pmk-review'){
      adminOnly();
      await B.savePmkReview(form.dataset.id,{pmkStage:String(fd.get('pmkStage')||'').trim(),evaluationNote:String(fd.get('evaluationNote')||'').trim()});
      close();toast('Progres bimbingan PMK diperbarui.');
      return;
    }

    // --- SUBMIT EVALUASI DIGITAL EXAM (PESERTA) ---
    if(kind==='submit-evaluation-exam'){
      member();
      const evalId=form.dataset.evalId;
      const ev=(state.evaluations||[]).find(x=>x.id===evalId);
      if(!ev)throw new Error('Data evaluasi tidak ditemukan.');
      const qs=Array.isArray(ev.questions)?ev.questions:[];
      const answersMap=activeEvalSession?.answers||{};
      qs.forEach(q=>{
        const picked=fd.get('q_'+q.id);
        if(picked!==null && picked!==undefined && picked!==''){
          answersMap[q.id]=Number(picked);
        }
      });

      let correctCount=0;
      const questionRecap=qs.map(q=>{
        const selectedIndex=answersMap[q.id]!==undefined&&answersMap[q.id]!==null&&answersMap[q.id]!==''?Number(answersMap[q.id]):-1;
        const correctIndex=Number(q.answerIndex??0);
        const isCorrect=selectedIndex===correctIndex;
        if(isCorrect)correctCount++;
        return {
          questionId:q.id,
          questionText:q.text||'',
          options:Array.isArray(q.options)?q.options:[],
          selectedIndex,
          correctIndex,
          isCorrect,
          explanation:q.explanation||''
        };
      });

      const totalQuestions=qs.length||1;
      const score=Math.round((correctCount/totalQuestions)*100);
      const predicate=computeAutoPredicate(score);

      setBuffering(true,'Menghitung nilai & menyimpan hasil evaluasi…');
      try{
        const subId=await B.submitEvaluationResult({
          evaluationId:ev.id,
          evaluationTitle:ev.title||'',
          programId:ev.programId||'',
          programTitle:ev.programTitle||'',
          userId:me.uid,
          userName:profile?.fullTitleName||profile?.name||me.email,
          userBatch:profile?.batch||'',
          score,
          predicate,
          correctCount,
          totalQuestions,
          questionRecap
        });

        const matchingEnrs=state.enrollments.filter(e=>e.userId===me.uid&&(!ev.programId||e.programId===ev.programId));
        for(const enr of matchingEnrs){
          try{
            await B.saveEnrollmentGrade(enr.id,{
              score,
              predicate,
              evaluationNote:`Nilai otomatis dari Evaluasi Digital "${ev.title}" (${correctCount}/${totalQuestions} benar).`
            });
          }catch{}
        }

        stopEvalCountdown();
        activeEvalSession=null;
        toast(`Evaluasi selesai! Nilai Anda: ${score}/100 (${predicate}).`);
        renderMemberEvaluations(true);

        const createdSub={
          id:subId||uid(),
          evaluationId:ev.id,
          evaluationTitle:ev.title,
          score,
          predicate,
          correctCount,
          totalQuestions,
          questionRecap,
          status:'submitted'
        };
        openSubmissionRecapModal(createdSub);
      }finally{setBuffering(false);}
      return;
    }

    // --- SAVE EVALUASI EXAM (ADMIN) ---
    if(kind==='save-evaluation-exam'){
      adminOnly();
      const meta=readBuilderFormIntoState();
      const title=String(meta.title||'').trim();
      const programId=String(meta.programId||'').trim();
      const targetBatch=String(meta.targetBatch||'ALL').trim()||'ALL';
      const durationMinutes=Math.max(1,Math.min(300,Number(meta.durationMinutes||30)));
      const description=String(meta.description||'').trim();
      const active=Boolean(meta.active);

      if(!title)throw new Error('Judul evaluasi wajib diisi.');
      if(!programId)throw new Error('Pilih pelatihan terkait.');
      const prog=state.programs.find(p=>p.id===programId);

      const cleanQuestions=[];
      for(let i=0;i<builderQuestions.length;i++){
        const q=builderQuestions[i];
        const qText=String(q.text||'').trim();
        const opts=(q.options||[]).map(o=>String(o||'').trim()).filter(Boolean);
        if(!qText)throw new Error(`Pertanyaan pada Soal Nomor ${i+1} wajib diisi.`);
        if(opts.length<2)throw new Error(`Soal Nomor ${i+1} minimal memiliki 2 pilihan jawaban.`);
        const ansIdx=Number(q.answerIndex||0);
        if(ansIdx<0 || ansIdx>=opts.length)throw new Error(`Kunci jawaban Soal Nomor ${i+1} tidak valid.`);
        cleanQuestions.push({
          id:q.id||('q_'+uid().slice(0,8)),
          text:qText,
          options:opts,
          answerIndex:ansIdx,
          explanation:String(q.explanation||'').trim()
        });
      }

      setBuffering(true,'Menyimpan paket evaluasi digital…');
      try{
        await B.saveEvaluationExam({
          id:meta.editId||'',
          title,
          programId,
          programTitle:prog?.title||'',
          targetBatch,
          durationMinutes,
          description,
          active,
          questions:cleanQuestions,
          createdBy:me.uid
        });
        builderQuestions=[defaultQuestionItem(1)];
        toast(meta.editId?'Paket evaluasi berhasil diperbarui.':'Paket evaluasi digital berhasil dipublikasikan.');
        renderEvaluationsAdmin(null);
      }finally{setBuffering(false);}
      return;
    }

    if(kind==='cms'){
      adminOnly();
      const logoText=String(fd.get('logoText')||'HAURA').trim()||'HAURA';
      const welcomeTitle=String(fd.get('welcomeTitle')||'').trim();
      const welcomeText=String(fd.get('welcomeText')||'').trim();
      const videoUrl=String(fd.get('videoUrl')||'').trim();
      let logoPath=state.cms.logoPath||'';
      const logoFile=fd.get('logoFile');
      if(logoFile && logoFile.size>0){
        B.checkFile(logoFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah logo baru…');
        try{logoPath=await B.uploadFile('logos',logoFile);}finally{setBuffering(false);}
      }
      let videoPath=state.cms.videoPath||'';
      const videoFile=fd.get('videoFile');
      if(videoFile && videoFile.size>0){
        B.checkFile(videoFile,['video/mp4','video/webm'],5);
        setBuffering(true,'Mengunggah video beranda…');
        try{videoPath=await B.uploadFile('videos',videoFile);}finally{setBuffering(false);}
      }
      await B.saveCMS({logoText,logoPath,welcomeTitle,welcomeText,videoUrl,videoPath});
      state.cms={...state.cms,logoText,logoPath,welcomeTitle,welcomeText,videoUrl,videoPath};
      applyBrandLogos();
      renderHashes['public']='';
      publicRender();
      toast('CMS disimpan.');
      return;
    }
    if(kind==='program'){
      adminOnly();
      const totalFee=Number(fd.get('totalFee')||0), minDownPayment=Number(fd.get('minDownPayment')||0);
      if(minDownPayment>totalFee)throw new Error('Minimal bayar DP tidak boleh melebihi total biaya.');
      await B.addProgram({title:String(fd.get('title')||'').trim(),description:String(fd.get('description')||'').trim(),totalFee,minDownPayment,kind:'training'});
      form.reset();toast('Program pelatihan ditambahkan.');
      return;
    }
    if(kind==='news'){
      adminOnly();
      await B.addNews({title:String(fd.get('title')||'').trim(),content:String(fd.get('content')||'').trim()});
      form.reset();toast('Pengumuman dipublikasikan.');
      return;
    }
    if(kind==='module-html'){
      adminOnly();
      const title=String(fd.get('title')||'').trim();
      const description=String(fd.get('description')||'').trim();
      const targetUserId=String(fd.get('userId')||'all');
      const physicalPrice=Math.max(0,Number(fd.get('physicalPrice')||0));
      const htmlFile=fd.get('htmlFile');
      let htmlCode=String(fd.get('htmlCode')||'');
      if(htmlFile && htmlFile.size>0){
        B.checkFile(htmlFile,['text/html','application/xhtml+xml'],5);
        htmlCode=await htmlFile.text();
      }
      if(!htmlCode.trim())throw new Error('Upload file HTML atau tempel kode HTML buku terlebih dahulu.');
      setBuffering(true,'Menyimpan buku digital HTML…');
      try{
        let physicalAlkesId='';
        if(physicalPrice>0){
          physicalAlkesId=await B.addAlkes({name:`[Buku Fisik] ${title}`,unit:'Eksemplar',price:physicalPrice,description:description||`Buku cetak: ${title}`,imagePath:'',kind:'book'});
        }
        await B.uploadHtmlModule({title,description,htmlContent:htmlCode,userId:targetUserId,physicalPrice,physicalAlkesId});
        form.reset();
        toast('Buku digital HTML berhasil disimpan & dipublikasikan.');
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='distribute-ebook'){
      adminOnly();
      const ebookId=String(fd.get('ebookId')||'');
      const book=state.ebooks.find(x=>x.id===ebookId);
      if(!book)throw new Error('Data buku digital tidak ditemukan.');

      const targetType=String(fd.get('targetType')||'all');
      const approvedUsers=state.users.filter(u=>u.status==='approved');
      let recipientIds=[];

      if(targetType==='all'){
        recipientIds=['all'];
      }else if(targetType==='batch'){
        const batchVal=String(fd.get('batch')||'').trim().toLowerCase();
        if(!batchVal)throw new Error('Pilih angkatan / kelas terlebih dahulu.');
        recipientIds=approvedUsers.filter(u=>String(u.batch||'').trim().toLowerCase()===batchVal).map(u=>u.id);
        if(!recipientIds.length)throw new Error('Tidak ada peserta aktif pada angkatan terpilih.');
      }else if(targetType==='program'){
        const progId=String(fd.get('programId')||'').trim();
        if(!progId)throw new Error('Pilih program pelatihan terlebih dahulu.');
        const enrolledUserIds=new Set(state.enrollments.filter(e=>e.programId===progId).map(e=>e.userId));
        recipientIds=approvedUsers.filter(u=>enrolledUserIds.has(u.id)).map(u=>u.id);
        if(!recipientIds.length)throw new Error('Tidak ada peserta aktif yang terdaftar pada program terpilih.');
      }else if(targetType==='users'){
        recipientIds=[...document.querySelectorAll('.dist-user-pick:checked')].map(c=>c.value);
        if(!recipientIds.length)throw new Error('Centang minimal satu peserta penerima.');
      }

      setBuffering(true,'Membagikan buku digital ke target terpilih…');
      try{
        const added=await B.distributeExistingEbook(book, recipientIds);
        close();
        toast(`Buku "${book.title}" dibagikan ke ${added} target baru.`);
        renderModuleAdmin();
      }finally{setBuffering(false);}
      return;
    }
    if(kind==='save-cert-config'){
      adminOnly();
      const cfg=state.cms?.certConfig||{};
      const prevActionCodes=cfg.actionCodes||{};
      const nextActionCodes={};
      for(const p of state.programs){
        const rawCode=String(fd.get('actionCode_'+p.id)||'').trim().toUpperCase().replace(/[^A-Z0-9_-]/g,'');
        nextActionCodes[p.id]={
          code:rawCode,
          lastSeq:Number(prevActionCodes[p.id]?.lastSeq||0)
        };
      }

      const nextProgramCompetencies={};
      for(const p of state.programs){
        const pComp=String(fd.get('programComp_'+p.id)||'').trim();
        if(pComp)nextProgramCompetencies[p.id]=pComp;
      }

      let partnerLogoPath=cfg.partnerLogoPath||'';
      const partnerLogoFile=fd.get('partnerLogoFile');
      if(partnerLogoFile && partnerLogoFile.size>0){
        B.checkFile(partnerLogoFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah logo mitra tersimpan…');
        try{
          partnerLogoPath=await B.uploadFile('cert-assets',partnerLogoFile);
          certImages.partner=await ensureStorageDataUrl(partnerLogoPath) || certImages.partner;
        }finally{setBuffering(false);}
      }

      let leftSignaturePath=cfg.leftSignaturePath||'';
      const leftSignFile=fd.get('leftSignatureFile');
      if(leftSignFile && leftSignFile.size>0){
        B.checkFile(leftSignFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah tanda tangan kiri…');
        try{
          leftSignaturePath=await B.uploadFile('cert-assets',leftSignFile);
          certImages.left=await ensureStorageDataUrl(leftSignaturePath) || certImages.left;
        }finally{setBuffering(false);}
      }

      let signaturePath=cfg.signaturePath||'';
      const signFile=fd.get('signatureFile');
      if(signFile && signFile.size>0){
        B.checkFile(signFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah tanda tangan kanan…');
        try{
          signaturePath=await B.uploadFile('cert-assets',signFile);
          certImages.right=await ensureStorageDataUrl(signaturePath) || certImages.right;
        }finally{setBuffering(false);}
      }

      let stampPath=cfg.stampPath||'';
      const stampFile=fd.get('stampFile');
      if(stampFile && stampFile.size>0){
        B.checkFile(stampFile,['image/jpeg','image/png','image/webp'],5);
        setBuffering(true,'Mengunggah stempel instansi…');
        try{
          stampPath=await B.uploadFile('cert-assets',stampFile);
          certImages.stamp=await ensureStorageDataUrl(stampPath) || certImages.stamp;
        }finally{setBuffering(false);}
      }

      const nextCfg={
        ...cfg,
        institutionName:String(fd.get('institutionName')||'HAURA INSTITUTE').trim(),
        subtitle:String(fd.get('subtitle')||'Center of Medical Excellence').trim(),
        partnerName:String(fd.get('partnerName')||'').trim(),
        partnerLogoPath,
        showParticipantPhoto:Boolean(fd.get('showParticipantPhoto')),
        intro:String(fd.get('intro')||'Diberikan kepada:').trim(),
        city:String(fd.get('city')||'Lombok Tengah').trim(),
        signerName:String(fd.get('signerName')||author).trim(),
        signerTitle:String(fd.get('signerTitle')||'Direktur Haura Institute').trim(),
        signerIdNumber:String(fd.get('signerIdNumber')||'').trim(),
        leftSignerName:String(fd.get('leftSignerName')||'').trim(),
        leftSignerTitle:String(fd.get('leftSignerTitle')||'').trim(),
        leftSignaturePath,
        signaturePath,
        stampPath,
        bodyTemplate:String(fd.get('bodyTemplate')||'').trim(),
        backEnabled:Boolean(fd.get('backEnabled')),
        backTitle:String(fd.get('backTitle')||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN').trim(),
        backSubtitle:String(fd.get('backSubtitle')||'Lampiran Transkrip Kompetensi Sertifikat Pelatihan').trim(),
        backCompetencies:String(fd.get('backCompetencies')||'').trim(),
        programCompetencies:nextProgramCompetencies,
        actionCodes:nextActionCodes,
        predicateRules:{
          minA:Number(fd.get('minA')??85),
          labelA:String(fd.get('labelA')||'Sangat Memuaskan').trim()||'Sangat Memuaskan',
          minB:Number(fd.get('minB')??75),
          labelB:String(fd.get('labelB')||'Memuaskan').trim()||'Memuaskan',
          minC:Number(fd.get('minC')??60),
          labelC:String(fd.get('labelC')||'Cukup').trim()||'Cukup',
          labelD:String(fd.get('labelD')||'Kurang').trim()||'Kurang'
        }
      };
      await B.saveCertConfig(nextCfg);
      state.cms.certConfig=nextCfg;
      toast('Konfigurasi sertifikat tersimpan permanen.');
      renderCertificateEditor();
      return;
    }
    if(kind==='publish-cert-batch'){
      adminOnly();
      const picks=[...document.querySelectorAll('.cert-pick:checked')].map(x=>x.value);
      if(!picks.length)throw new Error('Centang minimal satu peserta lunas terlebih dahulu.');
      const c=certificateData();
      const cfg=state.cms?.certConfig||{};
      const includeBack=isBackPageEnabled(c);
      const {jsPDF}=await import('../vendor/pdf.js');
      const totalChunks=Math.ceil(picks.length/CERT_PDF_CHUNK_SIZE);
      const publishedCerts=[];
      const updatedActionCodes={...(cfg.actionCodes||{})};

      for(let chunkIdx=0;chunkIdx<totalChunks;chunkIdx++){
        const slice=picks.slice(chunkIdx*CERT_PDF_CHUNK_SIZE,(chunkIdx+1)*CERT_PDF_CHUNK_SIZE);
        setBuffering(true,`Menerbitkan & mencetak sertifikat (${chunkIdx+1}/${totalChunks}) · ${slice.length} peserta…`);
        try{
          let pdf=null;
          for(let i=0;i<slice.length;i++){
            const enr=state.enrollments.find(e=>e.id===slice[i]);
            if(!enr)continue;
            const u=state.users.find(x=>x.id===enr.userId);
            const prog=state.programs.find(x=>x.id===enr.programId);
            const courseName=resolveCertificateCourseTitle(c, enr, prog);
            const scInfo=resolveParticipantScoreAndPredicate(enr);
            const predicateLabel=scInfo.predicate || computeAutoPredicate(scInfo.score) || 'Memuaskan';
            const activeProgId=enr.programId || c.programSelectId || '';
            const serial=(chunkIdx===0 && i===0 && c.serial) ? String(c.serial).trim() : nextAutoSerial(chunkIdx*CERT_PDF_CHUNK_SIZE+i, activeProgId);

            if(activeProgId && updatedActionCodes[activeProgId]){
              const numMatch=serial.match(/(\d+)$/);
              if(numMatch){
                updatedActionCodes[activeProgId]={
                  ...updatedActionCodes[activeProgId],
                  lastSeq:Math.max(Number(updatedActionCodes[activeProgId].lastSeq||0), Number(numMatch[1]))
                };
              }
            }

            const backTitle=String(c.backTitle||cfg.backTitle||'DAFTAR KOMPETENSI LULUSAN & MATERI PELATIHAN').trim();
            const backContent=(c.backContent && String(c.backContent).trim()!=='')
              ? String(c.backContent).trim()
              : resolveProgramCompetenciesText(activeProgId);

            updateCertificate(enr, serial, includeBack?{enabled:true,title:backTitle,content:backContent}:{enabled:false});
            const frontCanvas=await captureCertificate();
            const backCanvas=includeBack?await captureCertificateBack():null;

            if(!pdf){
              pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
              pdf.addImage(frontCanvas,'JPEG',0,0,297,210);
            }else{
              pdf.addPage('a4','landscape');
              pdf.addImage(frontCanvas,'JPEG',0,0,297,210);
            }
            if(backCanvas){
              pdf.addPage('a4','landscape');
              pdf.addImage(backCanvas,'JPEG',0,0,297,210);
            }

            const frontBlob=await new Promise(r=>frontCanvas.toBlob(r,'image/jpeg',0.92));
            const backBlob=backCanvas?await new Promise(r=>backCanvas.toBlob(r,'image/jpeg',0.92)):null;
            const rec=await B.publishCertificate({
              userId:enr.userId,
              enrollmentId:enr.id,
              programId:enr.programId,
              title:courseName,
              serial,
              score:scInfo.score,
              predicate:predicateLabel,
              issuedDate:c.issued||'',
              backEnabled:includeBack,
              backTitle,
              backContent,
              imageBlob:frontBlob,
              backImageBlob:backBlob,
              participantName:u?.fullTitleName||u?.name||enr.userId,
              institution:u?.institution||''
            });
            publishedCerts.push(rec);
          }
          if(pdf){
            const suffix=totalChunks>1?`_Bagian_${chunkIdx+1}_dari_${totalChunks}`:'';
            pdf.save(`Sertifikat_Terbit${suffix}_${slice.length}_Peserta.pdf`);
          }
        }finally{setBuffering(false);}
      }

      if(Object.keys(updatedActionCodes).length){
        await B.saveCertConfig({actionCodes:updatedActionCodes});
        state.cms.certConfig.actionCodes=updatedActionCodes;
      }

      updateCertificate();
      toast(`${publishedCerts.length} sertifikat diterbitkan & PDF diunduh.`);
      if(publishedCerts.length===1)modal('Sertifikat Diterbitkan',`<p>Sertifikat <b>${esc(publishedCerts[0].serial)}</b> sudah terbit dan tersimpan di akun peserta.</p>${img(publishedCerts[0].imagePath,'certificate-image','Sertifikat')}`);
      renderCertificateEditor();
    }
  }catch(e){fail(e);}finally{if(submitBtn)submitBtn.disabled=false;}
});

/* ============================================================================
12. INISIALISASI APLIKASI & DETEKSI STATUS KONEKSI (ONLINE / OFFLINE)
   ============================================================================ */
async function syncNetworkState(){
  const offline = isOffline();
  if(offline){
    const badge=$('#network-status-pill');
    if(badge){badge.hidden=false;badge.textContent='Mode Offline (Buku Digital)';}
    if(!me){
      const saved=OfflineAuth.getActiveAccount();
      if(saved){
        await enterOfflineSession(saved);
        return;
      }
    }else if(!isOfflineSession()){
      await enterOfflineSession({
        uid: me.uid,
        email: me.email,
        admin,
        profile,
        gate: getEffectiveGate()
      });
      return;
    }
    resetRenderHashes();
    publicRender();
    navRender();
    if(!$('#portal-view').hidden || me) dashboard();
    return;
  }

  const badge=$('#network-status-pill');
  if(badge)badge.hidden=true;
  resetRenderHashes();
  if(B?.configured){
    try{
      const cms=await B.readCMS();
      if(cms){
        state.cms={...state.cms,...cms,certConfig:{...state.cms.certConfig,...(cms.certConfig||{}),predicateRules:{...state.cms.certConfig.predicateRules,...(cms.certConfig?.predicateRules||{})}}};
        if(cms._serverTime)recordTrustedTime(cms._serverTime);
      }
    }catch{}
    if(B.F.currentUser){
      await handleSession(B.F.currentUser);
      return;
    }
  }
  publicRender();
  navRender();
  checkPublicVerification();
}

window.addEventListener('online', () => {
  toast('Koneksi internet kembali aktif.');
  syncNetworkState();
});
window.addEventListener('offline', () => {
  toast('Koneksi terputus — Mode Offline aktif (Login & Buku Digital).');
  syncNetworkState();
});

async function initHauraApp(){
  if(!document.getElementById('haura-hidden-fix')){
    const st=document.createElement('style');
    st.id='haura-hidden-fix';
    st.textContent='[hidden]{display:none !important;}';
    document.head.appendChild(st);
  }

  const closeBtn=$('#modal-close');
  if(closeBtn) closeBtn.onclick=close;
  const modalEl=$('#modal');
  if(modalEl) modalEl.addEventListener('click',event=>{if(event.target===modalEl)close();});

  // Render segera tombol Masuk Portal & Pendaftaran tanpa menunggu jaringan/DB
  publicRender();
  navRender();
  try{ installHelp(); }catch(e){ console.warn('installHelp:', e); }

  await openOfflineDB().catch(()=>{});
  await refreshOfflineBookIndex().catch(()=>{});

  if(isOffline()){
    const badge=$('#network-status-pill');
    if(badge){badge.hidden=false;badge.textContent='Mode Offline (Buku Digital)';}
    const saved=OfflineAuth.getActiveAccount();
    if(saved){
      await enterOfflineSession(saved);
    }else{
      resetRenderHashes();
      publicRender();
      navRender();
    }
    return;
  }

  let backend=null;
  try{
    backend=await import('./firebase.js');
  }catch(err){
    console.error('Gagal memuat modul ./firebase.js:', err);
    toast('Adapter server (./firebase.js) gagal dimuat: ' + (err?.message || 'Periksa konfigurasi firebase.js / jaringan'));
    return;
  }

  B=backend?.default||null;
  if(!B?.configured){
    if($('#hero-title')) $('#hero-title').textContent='Konfigurasi Google Drive / Apps Script belum diisi';
    if($('#hero-description')) $('#hero-description').textContent='Isi URL Web App Google Apps Script terlebih dahulu sebelum menjalankan portal.';
    resetRenderHashes();
    publicRender();
    navRender();
    return;
  }

  B.onAuth(async user=>{
    await handleSession(user);
    checkPublicVerification();
  });

  try{
    const cms=await B.readCMS();
    if(cms){
      state.cms={...state.cms,...cms,certConfig:{...state.cms.certConfig,...(cms.certConfig||{}),predicateRules:{...state.cms.certConfig.predicateRules,...(cms.certConfig?.predicateRules||{})}}};
      if(cms._serverTime)recordTrustedTime(cms._serverTime);
    }
  }catch(e){fail(e);}

  resetRenderHashes();
  publicRender();
  navRender();
  checkPublicVerification();

  if(!isOffline()){
    publicSubscriptions.push(B.watch('programs',[B.F.where('archived','==',false)],rows=>{state.programs=rows;schedulePublicRender();},fail));
    publicSubscriptions.push(B.watch('news',[],rows=>{state.news=rows;schedulePublicRender();},fail));
    publicSubscriptions.push(B.watch('donations',[],rows=>{state.donations=rows;schedulePublicRender();if(!isOffline()&&admin&&tab==='cms'&&!isUserBusy())renderCMS();},fail));
    publicSubscriptions.push(B.watch('alkes',[B.F.where('archived','==',false)],rows=>{
      state.alkes=rows;
      if(!isOffline()&&!isUserBusy()&&(tab==='alkes'||tab==='baju'||tab==='chat'||tab==='alkes-admin'||tab==='baju-admin'))scheduleRefreshSection();
    },fail));
  }
}

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded', initHauraApp);
}else{
  initHauraApp();
}
