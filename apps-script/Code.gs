/**
 * HAURA INSTITUTE v6.1.0 — Google Apps Script Backend (Google Drive Storage + Auth + RPC Bridge)
 * Cara Deploy:
 * 1. Buka https://script.google.com -> Proyek Baru -> tempel kode ini ke Code.gs
 * 2. Klik Deploy -> New deployment -> Web app
 *    - Execute as: Me (Email Anda)
 *    - Who has access: Anyone (Siapa saja)
 * 3. Salin URL Web App (/exec) ke file js/drive-config.js
 */

const FOLDER_NAME = 'Haura_Institute_DB_v6';
const DB_FILE_NAME = 'haura_database.json';
const ADMIN_EMAILS = [
  'ahmadfudhali@gmail.com',
  'admin@haurainstitute.id',
  'haurainstitute@gmail.com'
];

const COLLECTIONS = [
  'settings', 'programs', 'news', 'enrollments', 'certificates',
  'evaluations', 'evaluationSubmissions', 'ebooks', 'ebookAccess',
  'charityDonations', 'chatPayments', 'alkesOrders', 'alkesCatalog',
  'expenses', 'accessPayments', 'users', 'communityPosts', 'directMessages'
];

function getRootFolder_() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(FOLDER_NAME);
}

function getSubFolder_(name) {
  const root = getRootFolder_();
  const it = root.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return root.createFolder(name);
}

function loadDb_() {
  const root = getRootFolder_();
  const files = root.getFilesByName(DB_FILE_NAME);
  let db = { rev: 1, settings: [], programs: [], news: [], enrollments: [], certificates: [], evaluations: [], evaluationSubmissions: [], ebooks: [], ebookAccess: [], charityDonations: [], chatPayments: [], alkesOrders: [], alkesCatalog: [], expenses: [], accessPayments: [], users: [], communityPosts: [], directMessages: [], sessions: {}, authSecrets: {}, presence: {} };
  if (files.hasNext()) {
    try {
      const parsed = JSON.parse(files.next().getBlob().getDataAsString('UTF-8'));
      db = Object.assign(db, parsed);
    } catch (e) {}
  } else {
    db.settings = [{
      id: 'portal',
      logoText: 'HAURA',
      heroTitle: 'Tumbuh bersama. Merawat lebih baik.',
      heroDescription: 'Pelatihan keperawatan, komunitas Hai Link, modul digital bersuara, konsultasi klinis, dan bimbingan kompetensi dalam satu portal terpadu.',
      bankAccount: 'Bank Mandiri / BRI a.n. Haura Institute',
      chatFee: 50000,
      certConfig: {
        frameStyle: 'classic-gold',
        orientation: 'landscape',
        directorName: 'Ns. Ahmad Fudhali, S.Kep., M.Tr.Kep.',
        directorRole: 'Direktur Haura Institute',
        leftSignerName: 'Tim Akademik Haura Institute',
        leftSignerRole: 'Koordinator Diklat'
      }
    }];
    saveDb_(db);
  }
  return db;
}

function saveDb_(db) {
  db.rev = Number(db.rev || 1) + 1;
  const root = getRootFolder_();
  const files = root.getFilesByName(DB_FILE_NAME);
  const json = JSON.stringify(db);
  if (files.hasNext()) {
    files.next().setContent(json);
  } else {
    root.createFile(DB_FILE_NAME, json, MimeType.PLAIN_TEXT);
  }
}

function sha256Hex_(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return raw.map(b => ('0' + ((b < 0 ? b + 256 : b).toString(16))).slice(-2)).join('');
}

function nowIso_() {
  return new Date().toISOString();
}

function timeObj_() {
  return { __hauraTime: nowIso_() };
}

function isAdminUser_(db, uid) {
  if (!uid) return false;
  const u = (db.users || []).find(x => x.id === uid);
  if (!u) return false;
  return u.role === 'admin' || ADMIN_EMAILS.indexOf(String(u.email || '').toLowerCase()) >= 0;
}

function authFromToken_(db, token) {
  if (!token || !db.sessions || !db.sessions[token]) return null;
  const sess = db.sessions[token];
  if (sess.expiresAt && Number(sess.expiresAt) < Date.now()) return null;
  return sess.uid;
}

function requireAuth_(db, token) {
  const uid = authFromToken_(db, token);
  if (!uid) throw new Error('Sesi berakhir atau tidak valid. Silakan masuk kembali.');
  return uid;
}

function requireAdmin_(db, token) {
  const uid = requireAuth_(db, token);
  if (!isAdminUser_(db, uid)) throw new Error('Akses ditolak. Khusus Administrator.');
  return uid;
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const req = JSON.parse(raw);
    const data = hauraRpc(req);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, data: data }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: (err && err.message) ? err.message : String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function authorizeSetup() {
  // Jalankan fungsi ini sekali di editor Apps Script untuk memberi izin akses Google Drive
  const db = loadDb_();
  Logger.log('Database siap. Total pengguna: ' + (db.users || []).length);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.callback && p.req) {
    const safeCb = String(p.callback).replace(/[^A-Za-z0-9_$.]/g, '');
    try {
      const req = JSON.parse(p.req);
      const data = hauraRpc(req);
      const out = safeCb + '(' + JSON.stringify({ ok: true, data: data }) + ');';
      return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JAVASCRIPT);
    } catch (err) {
      const msg = (err && err.message) ? err.message : String(err);
      const out = safeCb + '(' + JSON.stringify({ ok: false, error: msg }) + ');';
      return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
  }
  if (p.view === 'account') {
    return buildAccountHtml_(p.mode || 'login', p.channel || '', p.parentOrigin || '*');
  }
  return buildBridgeHtml_(p.channel || '', p.parentOrigin || '*');
}

function buildBridgeHtml_(channel, parentOrigin) {
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body><script>
    const CHANNEL = ${JSON.stringify(channel)};
    const targetWin = window.top || window.parent;
    targetWin.postMessage({ type: 'haura-ready', channel: CHANNEL }, '*');
    window.addEventListener('message', function(ev) {
      const d = ev.data;
      if (!d || d.channel !== CHANNEL || d.type !== 'haura-call') return;
      google.script.run
        .withSuccessHandler(function(res) {
          targetWin.postMessage({ type: 'haura-result', channel: CHANNEL, id: d.id, ok: true, data: res }, '*');
        })
        .withFailureHandler(function(err) {
          targetWin.postMessage({ type: 'haura-result', channel: CHANNEL, id: d.id, ok: false, error: (err && err.message) || String(err) }, '*');
        })
        .hauraRpc(d.request);
    });
  </script></body></html>`;
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function buildAccountHtml_(mode, channel, parentOrigin) {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    body{font-family:sans-serif;margin:0;padding:18px;color:#123044;background:#fff}
    .tabs{display:flex;gap:6px;margin-bottom:14px}
    .tab{flex:1;padding:9px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;font-weight:700;cursor:pointer}
    .tab.active{background:#082740;color:#fff;border-color:#082740}
    label{display:block;font-size:12px;font-weight:700;margin:8px 0 4px}
    input{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px}
    button.submit{width:100%;margin-top:14px;padding:11px;border:0;border-radius:9px;background:#087b4b;color:#fff;font-weight:700;font-size:14px;cursor:pointer}
    .msg{margin-top:10px;font-size:13px;color:#b91c1c;font-weight:600}
  </style></head><body>
  <div class="tabs" id="mode-tabs">
    <button type="button" class="tab ${mode === 'login' ? 'active' : ''}" onclick="setMode('login')">Masuk</button>
    <button type="button" class="tab ${mode === 'register' ? 'active' : ''}" onclick="setMode('register')">Daftar Baru</button>
  </div>
  <form id="f" onsubmit="submitForm(event)">
    <div id="reg-fields" style="display:${mode === 'register' ? 'block' : 'none'}">
      <label>Nama Lengkap & Gelar</label><input id="fullName" placeholder="Ns. Nama Lengkap, S.Kep.">
      <label>Institusi / Kampus / RS</label><input id="institution" placeholder="RSUD / Universitas / Klinik">
      <label>Angkatan / Batch</label><input id="batch" placeholder="Umum / Gelombang 1">
    </div>
    <div id="auth-fields" style="display:${mode === 'change' ? 'none' : 'block'}">
      <label>Email</label><input id="email" type="email" placeholder="nama@email.com">
      <label>Password</label><input id="password" type="password" placeholder="Minimal 6 karakter">
    </div>
    <div id="change-fields" style="display:${mode === 'change' ? 'block' : 'none'}">
      <label>Password Lama</label><input id="oldPass" type="password">
      <label>Password Baru</label><input id="newPass" type="password">
    </div>
    <button class="submit" type="submit" id="btn">Proses</button>
    <div class="msg" id="msg"></div>
  </form>
  <script>
    let curMode = ${JSON.stringify(mode)};
    let sessionToken = '';
    const CHANNEL = ${JSON.stringify(channel)};
    window.parent.postMessage({ type: 'haura-account-ready', channel: CHANNEL }, '*');
    window.addEventListener('message', ev => {
      if (ev.data && ev.data.channel === CHANNEL && ev.data.type === 'haura-account-session') {
        sessionToken = ev.data.token || '';
      }
    });
    if (curMode === 'change') document.getElementById('mode-tabs').style.display = 'none';
    function setMode(m) {
      curMode = m;
      document.getElementById('reg-fields').style.display = m === 'register' ? 'block' : 'none';
      document.querySelectorAll('.tab').forEach((b, i) => b.classList.toggle('active', (i === 0 && m === 'login') || (i === 1 && m === 'register')));
    }
    function submitForm(e) {
      e.preventDefault();
      const btn = document.getElementById('btn');
      const msg = document.getElementById('msg');
      btn.disabled = true; msg.textContent = 'Memproses...';
      const payload = {
        mode: curMode,
        token: sessionToken,
        fullName: document.getElementById('fullName').value,
        institution: document.getElementById('institution').value,
        batch: document.getElementById('batch').value,
        email: document.getElementById('email').value,
        password: document.getElementById('password').value,
        oldPass: document.getElementById('oldPass').value,
        newPass: document.getElementById('newPass').value
      };
      google.script.run
        .withSuccessHandler(res => {
          window.parent.postMessage({ type: 'haura-account-done', channel: CHANNEL, data: res }, '*');
        })
        .withFailureHandler(err => {
          btn.disabled = false;
          msg.textContent = (err && err.message) || String(err);
        })
        .hauraAccountAction(payload);
    }
  </script></body></html>`;
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function hauraAccountAction(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const db = loadDb_();
    const mode = p.mode || 'login';
    if (mode === 'change') {
      const uid = requireAuth_(db, p.token);
      const sec = db.authSecrets[uid];
      if (!sec || sec.hash !== sha256Hex_(sec.salt + ':' + p.oldPass)) {
        throw new Error('Password lama tidak sesuai.');
      }
      if (!p.newPass || p.newPass.length < 6) throw new Error('Password baru minimal 6 karakter.');
      const salt = Utilities.getUuid();
      db.authSecrets[uid] = { salt: salt, hash: sha256Hex_(salt + ':' + p.newPass) };
      saveDb_(db);
      const user = db.users.find(u => u.id === uid);
      return { token: p.token, user: { uid: uid, email: user.email } };
    }

    const email = String(p.email || '').trim().toLowerCase();
    const pass = String(p.password || '');
    if (!email || !pass) throw new Error('Email dan password wajib diisi.');

    if (mode === 'register') {
      if (pass.length < 6) throw new Error('Password minimal 6 karakter.');
      if ((db.users || []).some(u => String(u.email || '').toLowerCase() === email)) {
        throw new Error('Email sudah terdaftar. Silakan masuk.');
      }
      const uid = 'USR-' + Utilities.getUuid().slice(0, 12);
      const isAdm = ADMIN_EMAILS.indexOf(email) >= 0;
      const salt = Utilities.getUuid();
      db.authSecrets[uid] = { salt: salt, hash: sha256Hex_(salt + ':' + pass) };
      const newUser = {
        id: uid,
        uid: uid,
        email: email,
        fullName: String(p.fullName || email.split('@')[0]).trim(),
        name: String(p.fullName || email.split('@')[0]).trim(),
        institution: String(p.institution || '').trim(),
        batch: String(p.batch || 'Umum').trim(),
        phone: String(p.phone || '').trim(),
        role: isAdm ? 'admin' : 'member',
        status: 'approved',
        chatAccess: isAdm,
        memberCode: 'HI-' + Math.floor(100000 + Math.random() * 900000),
        createdAt: timeObj_()
      };
      db.users.push(newUser);
      const token = Utilities.getUuid();
      db.sessions[token] = { uid: uid, expiresAt: Date.now() + 30 * 86400000 };
      saveDb_(db);
      return { token: token, user: { uid: uid, email: email } };
    }

    // Login
    const user = (db.users || []).find(u => String(u.email || '').toLowerCase() === email);
    if (!user) throw new Error('Akun tidak ditemukan.');
    const sec = db.authSecrets[user.id];
    if (!sec || sec.hash !== sha256Hex_(sec.salt + ':' + pass)) {
      throw new Error('Password salah.');
    }
    const token = Utilities.getUuid();
    db.sessions[token] = { uid: user.id, expiresAt: Date.now() + 30 * 86400000 };
    saveDb_(db);
    return { token: token, user: { uid: user.id, email: user.email } };
  } finally {
    lock.releaseLock();
  }
}

function hauraRpc(req) {
  const action = req.action;
  const args = req.args || {};
  const token = req.token || '';

  if (action === 'ping') {
    return { ok: true, serverTime: Date.now() };
  }

  if (action === 'accountAction') {
    args.token = token;
    return hauraAccountAction(args);
  }

  if (action === 'fileRead' || action === 'fileReadBatch') {
    return handleFileRead_(action, args);
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const db = loadDb_();

    if (action === 'snapshot') {
      const sinceRev = Number(args.sinceRev || 0);
      if (sinceRev > 0 && sinceRev === Number(db.rev || 1)) {
        return { notModified: true, rev: db.rev, __serverTime: Date.now() };
      }
      const out = { rev: db.rev, __serverTime: Date.now() };
      COLLECTIONS.forEach(c => { out[c] = db[c] || []; });
      return out;
    }

    if (action === 'identity') {
      const uid = requireAuth_(db, token);
      return { uid: uid, serverTime: Date.now() };
    }

    if (action === 'pingPresence') {
      const uid = requireAuth_(db, token);
      if (!db.presence) db.presence = {};
      db.presence[uid] = Date.now();
      return { onlineUids: db.presence, serverTime: Date.now() };
    }

    if (action === 'authLogout') {
      if (token && db.sessions) delete db.sessions[token];
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'authReset') {
      requireAdmin_(db, token);
      const tempPass = 'Haura' + Math.floor(1000 + Math.random() * 9000);
      const salt = Utilities.getUuid();
      db.authSecrets[args.uid] = { salt: salt, hash: sha256Hex_(salt + ':' + tempPass) };
      saveDb_(db);
      return { tempPassword: tempPass };
    }

    if (action === 'fileWrite') {
      requireAuth_(db, token);
      const folder = getSubFolder_('files');
      const safeName = String(args.path || '').replace(/\//g, '__');
      const existing = folder.getFilesByName(safeName);
      while (existing.hasNext()) existing.next().setTrashed(true);
      const bytes = Utilities.base64Decode(args.base64 || '');
      const blob = Utilities.newBlob(bytes, args.mime || 'application/octet-stream', safeName);
      folder.createFile(blob);
      return args.path;
    }

    if (action === 'fileRemove') {
      requireAuth_(db, token);
      const folder = getSubFolder_('files');
      const safeName = String(args.path || '').replace(/\//g, '__');
      const existing = folder.getFilesByName(safeName);
      while (existing.hasNext()) existing.next().setTrashed(true);
      return true;
    }

    if (action === 'mutate') {
      const uid = requireAuth_(db, token);
      const isAdm = isAdminUser_(db, uid);
      (args.ops || []).forEach(op => {
        if (!db[op.c]) db[op.c] = [];
        if (op.op === 'remove') {
          if (!isAdm && op.c !== 'communityPosts') throw new Error('Akses hapus ditolak.');
          db[op.c] = db[op.c].filter(x => x.id !== op.id);
        } else {
          const idx = db[op.c].findIndex(x => x.id === op.id);
          const clean = resolveServerTimes_(op.data || {});
          if (idx >= 0) {
            db[op.c][idx] = Object.assign({}, db[op.c][idx], clean);
          } else {
            db[op.c].push(Object.assign({ id: op.id }, clean));
          }
        }
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'createCommunityPost') {
      const uid = requireAuth_(db, token);
      const post = {
        id: 'POST-' + Utilities.getUuid().slice(0, 10),
        kind: args.kind || 'post',
        userId: uid,
        authorName: args.authorName || 'Anggota',
        authorInstitution: args.authorInstitution || '',
        authorBatch: args.authorBatch || '',
        authorPhotoPath: args.authorPhotoPath || '',
        text: args.text || '',
        imagePath: args.imagePath || '',
        expiresAtMs: args.kind === 'story' ? Date.now() + 86400000 : 0,
        likes: [],
        comments: [],
        createdAt: timeObj_()
      };
      db.communityPosts.push(post);
      saveDb_(db);
      return post;
    }

    if (action === 'toggleLikePost') {
      const uid = requireAuth_(db, token);
      const p = db.communityPosts.find(x => x.id === args.postId);
      if (p) {
        if (!Array.isArray(p.likes)) p.likes = [];
        const i = p.likes.indexOf(uid);
        if (i >= 0) p.likes.splice(i, 1);
        else p.likes.push(uid);
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'commentPost') {
      const uid = requireAuth_(db, token);
      const u = db.users.find(x => x.id === uid) || {};
      const p = db.communityPosts.find(x => x.id === args.postId);
      if (p) {
        if (!Array.isArray(p.comments)) p.comments = [];
        p.comments.push({
          id: 'CMT-' + Utilities.getUuid().slice(0, 8),
          userId: uid,
          authorName: u.fullName || u.name || 'Anggota',
          text: args.text || '',
          createdAt: nowIso_()
        });
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'deleteCommunityContent') {
      const uid = requireAuth_(db, token);
      const isAdm = isAdminUser_(db, uid);
      db.communityPosts = db.communityPosts.filter(p => !(p.id === args.postId && (p.userId === uid || isAdm)));
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'sendDirectMessage') {
      const uid = requireAuth_(db, token);
      const dm = {
        id: 'DM-' + Utilities.getUuid().slice(0, 10),
        fromUid: uid,
        toUid: args.toUid,
        text: args.text || '',
        imagePath: args.imagePath || '',
        readAtMs: 0,
        createdAt: timeObj_()
      };
      db.directMessages.push(dm);
      saveDb_(db);
      return dm;
    }

    if (action === 'markDirectRead') {
      const uid = requireAuth_(db, token);
      let changed = false;
      db.directMessages.forEach(m => {
        if (m.fromUid === args.peerUid && m.toUid === uid && !m.readAtMs) {
          m.readAtMs = Date.now();
          changed = true;
        }
      });
      if (changed) saveDb_(db);
      return { ok: true };
    }

    if (action === 'paidEnroll') {
      const uid = requireAuth_(db, token);
      const u = db.users.find(x => x.id === uid) || {};
      const prog = db.programs.find(x => x.id === args.programId);
      if (!prog) throw new Error('Program tidak ditemukan.');
      const fee = Number(prog.totalFee ?? prog.price ?? 0);
      const amt = Number(args.amount || 0);
      const payId = 'PAY-' + Utilities.getUuid().slice(0, 8);
      const enr = {
        id: 'ENR-' + Utilities.getUuid().slice(0, 10),
        userId: uid,
        participantName: u.fullName || u.name || u.email,
        institution: u.institution || '',
        programId: prog.id,
        programTitle: prog.title,
        billedTotal: fee,
        paidAmount: fee === 0 ? 0 : 0,
        paymentStatus: fee === 0 ? 'paid_full' : 'pending',
        payments: amt > 0 ? [{
          id: payId,
          amount: amt,
          method: 'transfer',
          label: amt >= fee ? 'Pembayaran Lunas' : 'Pembayaran DP',
          proofPath: args.proofPath || '',
          status: 'pending',
          createdAt: nowIso_()
        }] : [],
        createdAt: timeObj_()
      };
      db.enrollments.push(enr);
      saveDb_(db);
      return enr;
    }

    if (action === 'submitPayment') {
      const uid = requireAuth_(db, token);
      const enr = db.enrollments.find(x => x.id === args.enrollmentId && x.userId === uid);
      if (!enr) throw new Error('Data pendaftaran tidak ditemukan.');
      if (!Array.isArray(enr.payments)) enr.payments = [];
      enr.payments.push({
        id: 'PAY-' + Utilities.getUuid().slice(0, 8),
        amount: Number(args.amount || 0),
        method: 'transfer',
        label: 'Angsuran / Pelunasan',
        proofPath: args.proofPath || '',
        status: 'pending',
        createdAt: nowIso_()
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'confirmPayment') {
      requireAdmin_(db, token);
      const enr = db.enrollments.find(x => x.id === args.enrollmentId);
      if (!enr) throw new Error('Pendaftaran tidak ditemukan.');
      const pay = (enr.payments || []).find(p => p.id === args.paymentId);
      if (!pay) throw new Error('Bukti pembayaran tidak ditemukan.');
      pay.status = args.decision;
      if (args.decision === 'confirmed') {
        pay.confirmedAt = nowIso_();
        pay.receiptNumber = 'KW-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000));
        enr.paidAmount = Number(enr.paidAmount || 0) + Number(pay.amount || 0);
        if (args.markAsPaidFull || enr.paidAmount >= Number(enr.billedTotal || 0)) {
          enr.paymentStatus = 'paid_full';
          if (args.markAsPaidFull) enr.forcePaidFull = true;
        }
      }
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'recordCashPayment') {
      requireAdmin_(db, token);
      const enr = db.enrollments.find(x => x.id === args.enrollmentId);
      if (!enr) throw new Error('Pendaftaran tidak ditemukan.');
      if (!Array.isArray(enr.payments)) enr.payments = [];
      const amt = Number(args.amount || 0);
      enr.payments.push({
        id: 'PAY-' + Utilities.getUuid().slice(0, 8),
        amount: amt,
        method: 'cash',
        label: args.label || 'Pembayaran Tunai',
        status: 'confirmed',
        confirmedAt: nowIso_(),
        receiptNumber: 'KW-' + new Date().getFullYear() + '-' + String(Math.floor(1000 + Math.random() * 9000)),
        createdAt: nowIso_()
      });
      enr.paidAmount = Number(enr.paidAmount || 0) + amt;
      if (args.markAsPaidFull || enr.paidAmount >= Number(enr.billedTotal || 0)) {
        enr.paymentStatus = 'paid_full';
        if (args.markAsPaidFull) enr.forcePaidFull = true;
      }
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'verifyReceipt') {
      const no = String(args.receiptNumber || '').trim().toUpperCase();
      for (let i = 0; i < db.enrollments.length; i++) {
        const e = db.enrollments[i];
        const p = (e.payments || []).find(x => x.status === 'confirmed' && String(x.receiptNumber || '').toUpperCase() === no);
        if (p) {
          return { valid: true, participantName: e.participantName, programTitle: e.programTitle, amount: p.amount, confirmedAt: p.confirmedAt };
        }
      }
      return { valid: false };
    }

    if (action === 'bulkEnrollBatch') {
      requireAdmin_(db, token);
      const prog = db.programs.find(x => x.id === args.programId);
      if (!prog) throw new Error('Program tidak ditemukan.');
      const batch = String(args.batch || '').trim().toLowerCase();
      const targets = db.users.filter(u => String(u.batch || '').trim().toLowerCase() === batch);
      let count = 0;
      targets.forEach(u => {
        if (!db.enrollments.some(e => e.userId === u.id && e.programId === prog.id)) {
          db.enrollments.push({
            id: 'ENR-' + Utilities.getUuid().slice(0, 10),
            userId: u.id,
            participantName: u.fullName || u.name || u.email,
            institution: u.institution || '',
            programId: prog.id,
            programTitle: prog.title,
            billedTotal: Number(prog.totalFee ?? prog.price ?? 0),
            paidAmount: 0,
            paymentStatus: 'pending',
            payments: [],
            createdAt: timeObj_()
          });
          count++;
        }
      });
      saveDb_(db);
      return { count: count };
    }

    if (action === 'subscribeChat') {
      const uid = requireAuth_(db, token);
      const u = db.users.find(x => x.id === uid) || {};
      const fee = Number((db.settings[0] && db.settings[0].chatFee) || 50000);
      db.chatPayments.push({
        id: 'SBAR-' + Utilities.getUuid().slice(0, 8),
        userId: uid,
        userName: u.fullName || u.name || u.email,
        amount: fee,
        proofPath: args.proofPath || '',
        status: 'pending',
        createdAt: timeObj_()
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'reviewChatPayment') {
      requireAdmin_(db, token);
      const cp = db.chatPayments.find(x => x.id === args.paymentId);
      if (cp) {
        cp.status = args.decision;
        if (args.decision === 'confirmed') {
          const u = db.users.find(x => x.id === cp.userId);
          if (u) u.chatAccess = true;
        }
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'subscribeAccess') {
      const uid = requireAuth_(db, token);
      const u = db.users.find(x => x.id === uid) || {};
      const gate = (db.settings[0] && db.settings[0].subscriptionGate) || {};
      db.accessPayments.push({
        id: 'ACC-' + Utilities.getUuid().slice(0, 8),
        userId: uid,
        userName: u.fullName || u.name || u.email,
        amount: Number(gate.price || 50000),
        proofPath: args.proofPath || '',
        status: 'pending',
        createdAt: timeObj_()
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'reviewAccessPayment') {
      requireAdmin_(db, token);
      const ap = db.accessPayments.find(x => x.id === args.paymentId);
      if (ap) {
        ap.status = args.decision;
        if (args.decision === 'confirmed') {
          const u = db.users.find(x => x.id === ap.userId);
          const days = Number((db.settings[0] && db.settings[0].subscriptionGate && db.settings[0].subscriptionGate.durationDays) || 365);
          if (u) {
            u.accessStatus = 'active';
            u.accessExpiresAtMs = Date.now() + days * 86400000;
          }
        }
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'setUserAccess') {
      requireAdmin_(db, token);
      const u = db.users.find(x => x.id === args.uid);
      if (u && typeof args.chatAccess === 'boolean') {
        u.chatAccess = args.chatAccess;
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'orderAlkes') {
      const uid = requireAuth_(db, token);
      const u = db.users.find(x => x.id === uid) || {};
      const items = args.items || [];
      const total = items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || 1), 0);
      db.alkesOrders.push({
        id: 'PO-' + Utilities.getUuid().slice(0, 8),
        userId: uid,
        userName: u.fullName || u.name || u.email,
        items: items,
        totalAmount: total,
        shippingNote: args.shippingNote || '',
        proofPath: args.proofPath || '',
        status: 'pending',
        createdAt: timeObj_()
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'reviewAlkesOrder') {
      requireAdmin_(db, token);
      const ord = db.alkesOrders.find(x => x.id === args.orderId);
      if (ord) {
        ord.status = args.decision;
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'donate') {
      db.charityDonations.push({
        id: 'AMAL-' + Utilities.getUuid().slice(0, 8),
        donorName: args.donorName || 'Hamba Allah',
        amount: Number(args.amount || 0),
        note: args.note || '',
        proofPath: args.proofPath || '',
        status: 'pending',
        createdAt: timeObj_()
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'reviewDonation') {
      requireAdmin_(db, token);
      const d = db.charityDonations.find(x => x.id === args.donationId);
      if (d) {
        d.status = args.decision;
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'addExpense') {
      requireAdmin_(db, token);
      db.expenses.push({
        id: 'EXP-' + Utilities.getUuid().slice(0, 8),
        category: args.category || 'Operasional',
        programId: args.programId || 'ALL',
        description: args.description || '',
        amount: Number(args.amount || 0),
        createdAt: timeObj_()
      });
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'removeExpense') {
      requireAdmin_(db, token);
      db.expenses = db.expenses.filter(x => x.id !== args.expenseId);
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'saveCertConfig') {
      requireAdmin_(db, token);
      if (!db.settings.length) db.settings.push({ id: 'portal' });
      db.settings[0].certConfig = args.certConfig || {};
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'recallCertificate') {
      requireAdmin_(db, token);
      const c = db.certificates.find(x => x.id === args.certificateId);
      if (c) {
        c.recalled = true;
        saveDb_(db);
      }
      return { ok: true };
    }

    if (action === 'distributeEbook') {
      requireAdmin_(db, token);
      const eb = {
        id: 'EB-' + Utilities.getUuid().slice(0, 8),
        title: args.title || 'Modul Digital',
        description: args.description || '',
        physicalPrice: Number(args.physicalPrice || 0),
        htmlPath: args.htmlPath || '',
        isPublic: args.isPublic !== false,
        createdAt: timeObj_()
      };
      db.ebooks.push(eb);
      saveDb_(db);
      return eb;
    }

    if (action === 'saveEvaluation') {
      requireAdmin_(db, token);
      const ev = {
        id: 'EV-' + Utilities.getUuid().slice(0, 8),
        title: args.title || 'Evaluasi',
        programId: args.programId || '',
        passingScore: Number(args.passingScore || 75),
        questions: args.questions || [],
        createdAt: timeObj_()
      };
      db.evaluations.push(ev);
      saveDb_(db);
      return ev;
    }

    if (action === 'startEvaluation') {
      requireAuth_(db, token);
      return { startedAt: Date.now() };
    }

    if (action === 'submitEvaluation') {
      const uid = requireAuth_(db, token);
      const ev = db.evaluations.find(x => x.id === args.evaluationId);
      if (!ev) throw new Error('Evaluasi tidak ditemukan.');
      const qs = ev.questions || [];
      const ans = args.answers || [];
      let correct = 0;
      qs.forEach((q, i) => { if (Number(ans[i]) === Number(q.answerIndex)) correct++; });
      const score = qs.length ? Math.round((correct / qs.length) * 100) : 100;
      db.evaluationSubmissions = db.evaluationSubmissions.filter(s => !(s.evaluationId === ev.id && s.userId === uid));
      db.evaluationSubmissions.push({
        id: 'SUB-' + Utilities.getUuid().slice(0, 8),
        evaluationId: ev.id,
        userId: uid,
        score: score,
        submittedAt: timeObj_()
      });
      saveDb_(db);
      return { score: score };
    }

    if (action === 'resetEvaluationSubmission') {
      requireAdmin_(db, token);
      db.evaluationSubmissions = db.evaluationSubmissions.filter(s => !(s.evaluationId === args.evaluationId && s.userId === args.userId));
      saveDb_(db);
      return { ok: true };
    }

    if (action === 'exportBackup') {
      requireAdmin_(db, token);
      return db;
    }

    if (action === 'restoreBackup') {
      requireAdmin_(db, token);
      if (args.backup && typeof args.backup === 'object') {
        saveDb_(args.backup);
      }
      return { ok: true };
    }

    throw new Error('Aksi tidak dikenali: ' + action);
  } finally {
    lock.releaseLock();
  }
}

function resolveServerTimes_(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (obj.__serverTime === true) return timeObj_();
  const out = {};
  Object.keys(obj).forEach(k => { out[k] = resolveServerTimes_(obj[k]); });
  return out;
}

function handleFileRead_(action, args) {
  const folder = getSubFolder_('files');
  const readOne = (path) => {
    if (!path) return null;
    const safeName = String(path).replace(/\//g, '__');
    const it = folder.getFilesByName(safeName);
    if (!it.hasNext()) return null;
    const blob = it.next().getBlob();
    const mime = blob.getContentType();
    if (mime === 'text/html') {
      return { mime: mime, html: blob.getDataAsString('UTF-8') };
    }
    return { mime: mime, base64: Utilities.base64Encode(blob.getBytes()) };
  };
  if (action === 'fileRead') {
    return readOne(args.path);
  }
  const map = {};
  (args.paths || []).forEach(p => { map[p] = readOne(p); });
  return map;
}
