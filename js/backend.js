// Backend client v5.0.0 — Hybrid Offline-First + Optimistic UI + Auto Image Compression + Video Blob URLs
import { createBridge, revive, selectRows } from './drive-client.js';
import { driveConfig } from './drive-config.js';

const SESSION_KEY = 'haura_drive_session_v1';
const SNAP_CACHE_KEY = 'haura_snap_cache_v5';
const OFFLINE_QUEUE_KEY = 'haura_offline_queue_v5';
const FILE_DB_NAME = 'haura_files_cache_v5';
const FILE_STORE = 'files';

let session = null;
try {
  const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  if (saved?.token && saved?.user?.uid) session = saved;
} catch {}

let snapshotData = null;
let currentRev = 0;
let serverOffsetMs = 0;
let onlineUidsMap = {};
try {
  const cachedSnap = JSON.parse(localStorage.getItem(SNAP_CACHE_KEY) || 'null');
  if (cachedSnap && typeof cachedSnap === 'object') {
    snapshotData = cachedSnap;
    currentRev = Number(cachedSnap.rev || 0);
  }
} catch {}

let offlineQueue = [];
try {
  const q = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
  if (Array.isArray(q)) offlineQueue = q;
} catch {}

function saveOfflineQueue() {
  try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue.slice(-60))); } catch {}
}

let activeAccountFrame = null;
function currentUser() {
  if (!session?.token || !session?.user?.uid) return null;
  return {
    uid: session.user.uid,
    email: session.user.email || '',
    getIdToken: async () => session?.token || ''
  };
}

const bridge = createBridge(driveConfig, currentUser);
const authListeners = new Set();
const snapListeners = new Set();
const objectUrlCache = new Map();
const pendingFileFetches = new Map();
let batchQueue = new Map();
let batchTimer = null;

function notifyAuth() {
  const u = currentUser();
  for (const fn of authListeners) {
    try { fn(u); } catch (e) { console.error(e); }
  }
}

function saveSession(next) {
  session = next;
  try {
    if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
  notifyAuth();
}

function persistSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return;
  snapshotData = raw;
  if (raw.rev) currentRev = Number(raw.rev);
  if (raw.__serverTime) serverOffsetMs = Number(raw.__serverTime) - Date.now();
  try {
    // Simpan snapshot tanpa payload biner besar agar selalu muat di localStorage
    localStorage.setItem(SNAP_CACHE_KEY, JSON.stringify(raw));
  } catch {}
}

function notifySnapListeners() {
  for (const l of snapListeners) {
    try { l.emit(); } catch (e) { console.error(e); }
  }
}

// IndexedDB cache untuk foto, video, dan HTML modul agar langsung terbuka saat offline
function openFileDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('No IDB'));
    const req = indexedDB.open(FILE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(FILE_STORE)) {
        req.result.createObjectStore(FILE_STORE, { keyPath: 'path' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedFile(path) {
  try {
    const db = await openFileDB();
    return await new Promise(resolve => {
      const tx = db.transaction(FILE_STORE, 'readonly');
      const req = tx.objectStore(FILE_STORE).get(path);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function putCachedFile(path, record) {
  try {
    const db = await openFileDB();
    await new Promise(resolve => {
      const tx = db.transaction(FILE_STORE, 'readwrite');
      tx.objectStore(FILE_STORE).put({ path, ...record, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

function base64ToBlobUrl(base64, mime) {
  const bin = atob(base64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  return URL.createObjectURL(blob);
}

/* ============================================================================
   KOMPRESI GAMBAR OTOMATIS (AGAR HEMAT PENYIMPANAN DRIVE & CEPAT UPLOAD)
   ============================================================================ */
async function compressImageFile(file, path = '') {
  if (!file || !file.type || !file.type.startsWith('image/')) return null;
  // Tentukan dimensi maksimal & kualitas sesuai fungsi gambar
  let maxDim = 1080;
  let quality = 0.75;
  let keepPng = false;

  if (/^profiles\//.test(path)) {
    maxDim = 512;
    quality = 0.78;
  } else if (/^covers\//.test(path)) {
    maxDim = 1280;
    quality = 0.75;
  } else if (/^community\//.test(path)) {
    maxDim = 1080;
    quality = 0.74;
  } else if (/^public\/(?:logo|sign|partners|frames)\//.test(path)) {
    maxDim = 900;
    quality = 0.85;
    keepPng = file.type === 'image/png';
  } else if (/^(?:certificates|public\/certs)\//.test(path)) {
    maxDim = 1600;
    quality = 0.86;
  }

  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext('2d');
        if (!keepPng) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Gunakan WebP atau JPEG yang jauh lebih ringan dari PNG/kamera mentah
        let outMime = keepPng ? 'image/png' : 'image/webp';
        let dataUrl = canvas.toDataURL(outMime, quality);
        if (!keepPng && !dataUrl.startsWith('data:image/webp')) {
          outMime = 'image/jpeg';
          dataUrl = canvas.toDataURL(outMime, quality);
        }
        const b64 = dataUrl.split(',')[1] || '';
        resolve({ base64: b64, mime: outMime });
      };
      img.onerror = () => resolve(null);
      img.src = String(reader.result || '');
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

function fileToBase64Raw(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
}

let inflightRefresh = null;
async function refreshSnapshot(forceFull = false) {
  if (!navigator.onLine) return snapshotData;
  if (inflightRefresh && !forceFull) return inflightRefresh;
  inflightRefresh = (async () => {
    try {
      const args = (!forceFull && currentRev > 0 && snapshotData) ? { sinceRev: currentRev } : {};
      const data = await bridge.call('snapshot', args);
      if (data?.notModified) {
        if (data.__serverTime) serverOffsetMs = Number(data.__serverTime) - Date.now();
        return snapshotData;
      }
      if (data) {
        persistSnapshot(data);
        notifySnapListeners();
      }
      return snapshotData;
    } finally {
      inflightRefresh = null;
    }
  })();
  return inflightRefresh;
}

let pollHandle = null;
function startPolling() {
  if (pollHandle) return;
  const interval = Number(driveConfig.pollMs || 20000);
  pollHandle = setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      refreshSnapshot(false).catch(() => {});
      if (session?.token) pingPresence().catch(() => {});
    }
  }, interval);
}

async function pingPresence() {
  if (!session?.token || !navigator.onLine) return onlineUidsMap;
  try {
    const res = await bridge.call('pingPresence', {});
    if (res?.onlineUids) {
      onlineUidsMap = res.onlineUids;
      if (res.serverTime) serverOffsetMs = Number(res.serverTime) - Date.now();
    }
  } catch {}
  return onlineUidsMap;
}

// Proses antrean offline otomatis saat koneksi kembali online
async function flushOfflineQueue() {
  if (!navigator.onLine || !offlineQueue.length || !session?.token) return;
  const pending = [...offlineQueue];
  offlineQueue = [];
  saveOfflineQueue();
  for (const item of pending) {
    try {
      await bridge.call(item.action, item.args);
    } catch {
      offlineQueue.push(item);
    }
  }
  saveOfflineQueue();
  await refreshSnapshot(true).catch(() => {});
}

window.addEventListener('online', () => {
  flushOfflineQueue();
  refreshSnapshot(true).catch(() => {});
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && navigator.onLine) {
    refreshSnapshot(false).catch(() => {});
    if (session?.token) pingPresence().catch(() => {});
  }
});

function rowsFor(collectionName) {
  if (!snapshotData) return [];
  if (collectionName.startsWith('conversations/')) {
    const raw = snapshotData[collectionName];
    return Array.isArray(raw) ? revive(raw) : [];
  }
  const raw = snapshotData[collectionName];
  return Array.isArray(raw) ? revive(raw) : [];
}

function flushBatchFiles() {
  const paths = [...batchQueue.keys()];
  const callbacks = new Map(batchQueue);
  batchQueue.clear();
  batchTimer = null;
  if (!paths.length) return;

  bridge.call('fileReadBatch', { paths }).then(async filesMap => {
    for (const p of paths) {
      const item = filesMap?.[p];
      const resolvers = callbacks.get(p) || [];
      if (item && (item.base64 || item.html)) {
        await putCachedFile(p, item);
        let url = '';
        if (item.base64) {
          if (item.mime && item.mime.startsWith('video/')) {
            url = base64ToBlobUrl(item.base64, item.mime);
          } else {
            url = `data:${item.mime};base64,${item.base64}`;
          }
          objectUrlCache.set(p, url);
        }
        resolvers.forEach(r => r(url));
      } else {
        resolvers.forEach(r => r(''));
      }
      pendingFileFetches.delete(p);
    }
  }).catch(() => {
    for (const p of paths) {
      const resolvers = callbacks.get(p) || [];
      resolvers.forEach(r => r(''));
      pendingFileFetches.delete(p);
    }
  });
}

function openAccountModal(mode = 'login') {
  if (!bridge.configured) {
    throw new Error('Isi js/drive-config.js dengan URL Web App Google Apps Script (/exec).');
  }
  if (activeAccountFrame) {
    activeAccountFrame.remove();
    activeAccountFrame = null;
  }
  return new Promise((resolve, reject) => {
    const channel = crypto.randomUUID();
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:10020;background:rgba(8,39,64,.62);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;border-radius:16px;width:100%;max-width:440px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.35)';
    const topBar = document.createElement('div');
    topBar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:#082740;color:#fff';
    topBar.innerHTML = `<strong style="font-size:14px">${mode === 'register' ? 'Daftar' : mode === 'change' ? 'Ganti Password' : 'Masuk'}</strong><button type="button" aria-label="Tutup" style="background:none;border:0;color:#fff;font-size:22px;cursor:pointer;line-height:1">×</button>`;
    const iframe = document.createElement('iframe');
    iframe.title = 'Akun Haura Institute';
    iframe.style.cssText = 'width:100%;height:445px;border:0;display:block;background:#fff';
    iframe.src = `${driveConfig.webAppUrl}?view=account&mode=${encodeURIComponent(mode)}&channel=${encodeURIComponent(channel)}&parentOrigin=${encodeURIComponent(location.origin)}`;

    const cleanup = () => {
      window.removeEventListener('message', onMsg);
      overlay.remove();
      activeAccountFrame = null;
    };
    topBar.querySelector('button').onclick = () => {
      cleanup();
      resolve(null);
    };
    overlay.onclick = e => {
      if (e.target === overlay) {
        cleanup();
        resolve(null);
      }
    };

    const onMsg = event => {
      const d = event.data;
      if (!d || d.channel !== channel) return;
      if (d.type === 'haura-account-ready' && session?.token) {
        try {
          iframe.contentWindow.postMessage({ type: 'haura-account-session', channel, token: session.token }, event.origin);
        } catch {}
      }
      if (d.type === 'haura-account-done' && d.data?.token) {
        saveSession({ token: d.data.token, user: d.data.user });
        cleanup();
        refreshSnapshot(true).catch(() => {});
        pingPresence().catch(() => {});
        resolve(d.data);
      }
    };
    window.addEventListener('message', onMsg);
    box.append(topBar, iframe);
    overlay.append(box);
    document.body.append(overlay);
    activeAccountFrame = overlay;
  });
}

export const B = {
  configured: bridge.configured,
  serverNow: () => Date.now() + serverOffsetMs,
  getOnlineUids: () => onlineUidsMap,
  isUserOnline: (uid) => {
    if (!uid) return false;
    if (session?.user?.uid === uid && navigator.onLine) return true;
    const seen = Number(onlineUidsMap[uid] || 0);
    if (!seen) return false;
    return (Date.now() + serverOffsetMs - seen) <= 180000;
  },
  pingPresence,

  onAuth(fn) {
    authListeners.add(fn);
    Promise.resolve().then(() => fn(currentUser()));
    if (session?.token && bridge.configured) {
      bridge.call('identity').then(res => {
        if (res?.serverTime) serverOffsetMs = Number(res.serverTime) - Date.now();
        pingPresence().catch(() => {});
      }).catch(err => {
        if (/Sesi berakhir|Sesi tidak valid|Akses ditolak/i.test(String(err?.message || ''))) {
          saveSession(null);
        }
      });
    }
    return () => authListeners.delete(fn);
  },

  async login() { return openAccountModal('login'); },
  async register() { return openAccountModal('register'); },
  async changePassword() { return openAccountModal('change'); },

  async logout() {
    try { if (session?.token) await bridge.call('authLogout'); } catch {}
    saveSession(null);
    await refreshSnapshot(true).catch(() => {});
  },

  async adminResetUser(uid) {
    return bridge.call('authReset', { uid });
  },

  col(name) { return { __col: name }; },
  doc(name, id) { return { __doc: true, c: name, id }; },
  where(field, _op, value) { return { type: 'where', field, value }; },
  orderBy(field, direction = 'asc') { return { type: 'orderBy', field, direction }; },
  limit(count) { return { type: 'limit', count }; },
  query(target, ...filters) { return { __query: true, c: target.__col, filters }; },
  serverTimestamp() { return { __serverTime: true }; },

  onSnapshot(target, onNext, onError) {
    const listener = {
      emit() {
        if (target.__doc) {
          const rows = rowsFor(target.c);
          const found = rows.find(r => r.id === target.id) || null;
          onNext({ exists: () => !!found, id: target.id, data: () => found });
        } else {
          const colName = target.__query ? target.c : target.__col;
          const filters = target.__query ? target.filters : [];
          const rows = selectRows(rowsFor(colName), filters);
          onNext({
            docs: rows.map(r => ({ id: r.id, data: () => r })),
            forEach: cb => rows.forEach(r => cb({ id: r.id, data: () => r }))
          });
        }
      }
    };
    snapListeners.add(listener);
    if (snapshotData) {
      Promise.resolve().then(() => listener.emit());
    }
    if (bridge.configured) {
      startPolling();
      refreshSnapshot(false).catch(err => { if (onError) onError(err); });
    }
    return () => snapListeners.delete(listener);
  },

  // Optimistic local cache updates (membuat aplikasi terasa instan 0ms)
  optimisticPatch(c, id, patch) {
    if (!snapshotData) return;
    if (!Array.isArray(snapshotData[c])) snapshotData[c] = [];
    const idx = snapshotData[c].findIndex(x => x.id === id);
    if (idx >= 0) {
      snapshotData[c][idx] = Object.assign({}, snapshotData[c][idx], patch);
    } else {
      snapshotData[c].push(Object.assign({ id }, patch));
    }
    persistSnapshot(snapshotData);
    notifySnapListeners();
  },

  optimisticRemove(c, id) {
    if (!snapshotData || !Array.isArray(snapshotData[c])) return;
    snapshotData[c] = snapshotData[c].filter(x => x.id !== id);
    persistSnapshot(snapshotData);
    notifySnapListeners();
  },

  async setDoc(ref, data, opts = {}) {
    this.optimisticPatch(ref.c, ref.id, data);
    const op = { op: opts.merge ? 'patch' : 'set', c: ref.c, id: ref.id, data };
    if (!navigator.onLine) {
      offlineQueue.push({ action: 'mutate', args: { ops: [op] } });
      saveOfflineQueue();
      return;
    }
    await bridge.call('mutate', { ops: [op] });
    await refreshSnapshot(true);
  },

  async updateDoc(ref, data) {
    this.optimisticPatch(ref.c, ref.id, data);
    const op = { op: 'patch', c: ref.c, id: ref.id, data };
    if (!navigator.onLine) {
      offlineQueue.push({ action: 'mutate', args: { ops: [op] } });
      saveOfflineQueue();
      return;
    }
    await bridge.call('mutate', { ops: [op] });
    await refreshSnapshot(true);
  },

  async addDoc(colRef, data) {
    const id = crypto.randomUUID();
    this.optimisticPatch(colRef.__col, id, data);
    const op = { op: 'set', c: colRef.__col, id, data };
    if (!navigator.onLine) {
      offlineQueue.push({ action: 'mutate', args: { ops: [op] } });
      saveOfflineQueue();
      return { id };
    }
    await bridge.call('mutate', { ops: [op] });
    await refreshSnapshot(true);
    return { id };
  },

  async deleteDoc(ref) {
    this.optimisticRemove(ref.c, ref.id);
    await bridge.call('mutate', { ops: [{ op: 'remove', c: ref.c, id: ref.id }] });
    await refreshSnapshot(true);
  },

  async uploadFile(path, file) {
    if (!file) throw new Error('Pilih berkas terlebih dahulu.');
    let base64 = '';
    let mime = file.type || 'application/octet-stream';

    if (mime.startsWith('image/')) {
      const compressed = await compressImageFile(file, path);
      if (compressed && compressed.base64) {
        base64 = compressed.base64;
        mime = compressed.mime;
      } else {
        base64 = await fileToBase64Raw(file);
      }
    } else {
      base64 = await fileToBase64Raw(file);
    }

    const resPath = await bridge.call('fileWrite', { path, mime, base64 });
    let url = '';
    if (mime.startsWith('video/')) {
      url = base64ToBlobUrl(base64, mime);
    } else if (mime.startsWith('image/')) {
      url = `data:${mime};base64,${base64}`;
    }
    if (url) objectUrlCache.set(path, url);
    await putCachedFile(path, { mime, base64 });
    return resPath;
  },

  async uploadHtmlFile(path, htmlString) {
    const bytes = new TextEncoder().encode(htmlString);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const base64 = btoa(bin);
    const res = await bridge.call('fileWrite', { path, mime: 'text/html', base64 });
    await putCachedFile(path, { mime: 'text/html', html: htmlString });
    return res;
  },

  async removeFile(path) {
    if (!path) return;
    objectUrlCache.delete(path);
    await bridge.call('fileRemove', { path });
  },

  async fileURL(path) {
    if (!path) return '';
    if (objectUrlCache.has(path)) return objectUrlCache.get(path);
    const cached = await getCachedFile(path);
    if (cached?.base64) {
      let url = '';
      if (cached.mime && cached.mime.startsWith('video/')) {
        url = base64ToBlobUrl(cached.base64, cached.mime);
      } else {
        url = `data:${cached.mime};base64,${cached.base64}`;
      }
      objectUrlCache.set(path, url);
      return url;
    }
    if (!navigator.onLine) return '';
    if (pendingFileFetches.has(path)) return pendingFileFetches.get(path);

    const promise = new Promise(resolve => {
      if (!batchQueue.has(path)) batchQueue.set(path, []);
      batchQueue.get(path).push(resolve);
      if (!batchTimer) batchTimer = setTimeout(flushBatchFiles, 35);
    });
    pendingFileFetches.set(path, promise);
    return promise;
  },

  async readHtmlFile(path) {
    const cached = await getCachedFile(path);
    if (cached?.html) return cached.html;
    const res = await bridge.call('fileRead', { path });
    if (res?.html) {
      await putCachedFile(path, { mime: 'text/html', html: res.html });
      return res.html;
    }
    return '';
  },

  // Hai Link (Komunitas Sosial Media)
  async createCommunityPost(payload) {
    if (!navigator.onLine && !payload.imagePath) {
      const tempId = 'TMP-' + crypto.randomUUID().slice(0, 8);
      this.optimisticPatch('communityPosts', tempId, {
        kind: payload.kind || 'post',
        userId: session?.user?.uid || '',
        authorName: payload.authorName || 'Anda',
        authorInstitution: payload.authorInstitution || '',
        authorBatch: payload.authorBatch || '',
        authorPhotoPath: payload.authorPhotoPath || '',
        text: payload.text || '',
        imagePath: '',
        expiresAtMs: payload.kind === 'story' ? Date.now() + 86400000 : 0,
        likes: [],
        comments: [],
        createdAt: { __hauraTime: new Date().toISOString() }
      });
      offlineQueue.push({ action: 'createCommunityPost', args: payload });
      saveOfflineQueue();
      return { id: tempId };
    }
    const res = await bridge.call('createCommunityPost', payload);
    if (res?.id) this.optimisticPatch('communityPosts', res.id, res);
    refreshSnapshot(true).catch(() => {});
    return res;
  },

  async toggleLikePost(postId) {
    const uid = session?.user?.uid;
    if (uid && snapshotData?.communityPosts) {
      const p = snapshotData.communityPosts.find(x => x.id === postId);
      if (p) {
        const likes = Array.isArray(p.likes) ? [...p.likes] : [];
        const i = likes.indexOf(uid);
        if (i >= 0) likes.splice(i, 1);
        else likes.push(uid);
        this.optimisticPatch('communityPosts', postId, { likes });
      }
    }
    const res = await bridge.call('toggleLikePost', { postId });
    refreshSnapshot(true).catch(() => {});
    return res;
  },

  async commentPost(postId, text, authorMeta = {}) {
    const uid = session?.user?.uid;
    if (uid && snapshotData?.communityPosts) {
      const p = snapshotData.communityPosts.find(x => x.id === postId);
      if (p) {
        const comments = Array.isArray(p.comments) ? [...p.comments] : [];
        comments.push({
          id: 'TMP-' + Date.now(),
          userId: uid,
          authorName: authorMeta.name || 'Anda',
          authorPhotoPath: authorMeta.photoPath || '',
          text,
          createdAt: new Date().toISOString()
        });
        this.optimisticPatch('communityPosts', postId, { comments });
      }
    }
    const res = await bridge.call('commentPost', { postId, text });
    refreshSnapshot(true).catch(() => {});
    return res;
  },

  async deleteCommunityContent(payload) {
    if (payload.mode === 'single' && payload.postId) {
      this.optimisticRemove('communityPosts', payload.postId);
    }
    const res = await bridge.call('deleteCommunityContent', payload);
    await refreshSnapshot(true);
    return res;
  },

  // Direct Chat Antar Akun + Read Receipts
  async sendDirectMessage(payload) {
    const uid = session?.user?.uid;
    const tempId = 'DM-TMP-' + Date.now();
    if (uid) {
      this.optimisticPatch('directMessages', tempId, {
        fromUid: uid,
        toUid: payload.toUid,
        text: payload.text || '',
        imagePath: payload.imagePath || '',
        readAtMs: 0,
        createdAt: { __hauraTime: new Date().toISOString() }
      });
    }
    if (!navigator.onLine && !payload.imagePath) {
      offlineQueue.push({ action: 'sendDirectMessage', args: payload });
      saveOfflineQueue();
      return { id: tempId };
    }
    const res = await bridge.call('sendDirectMessage', payload);
    this.optimisticRemove('directMessages', tempId);
    if (res?.id) this.optimisticPatch('directMessages', res.id, res);
    refreshSnapshot(true).catch(() => {});
    return res;
  },

  async markDirectRead(peerUid) {
    const uid = session?.user?.uid;
    if (!uid || !peerUid) return;
    let hasUnread = false;
    if (Array.isArray(snapshotData?.directMessages)) {
      const now = Date.now();
      snapshotData.directMessages.forEach(m => {
        if (m.fromUid === peerUid && m.toUid === uid && !m.readAtMs) {
          m.readAtMs = now;
          hasUnread = true;
        }
      });
      if (hasUnread) {
        persistSnapshot(snapshotData);
        notifySnapListeners();
      }
    }
    if (hasUnread && navigator.onLine) {
      bridge.call('markDirectRead', { peerUid }).catch(() => {});
    }
  },

  // Backup & Restore Admin
  async exportBackup() {
    return bridge.call('exportBackup', {});
  },
  async restoreBackup(backup) {
    const res = await bridge.call('restoreBackup', { backup });
    await refreshSnapshot(true);
    return res;
  },

  // Transaksi & Administrasi
  async paidEnroll(programId, amount, proofPath) {
    const res = await bridge.call('paidEnroll', { programId, amount, proofPath });
    await refreshSnapshot(true);
    return res;
  },
  async submitPayment(enrollmentId, amount, proofPath) {
    const res = await bridge.call('submitPayment', { enrollmentId, amount, proofPath });
    await refreshSnapshot(true);
    return res;
  },
  async recordCashPayment(payload) {
    const res = await bridge.call('recordCashPayment', payload);
    await refreshSnapshot(true);
    return res;
  },
  async bulkEnrollBatch(payload) {
    const res = await bridge.call('bulkEnrollBatch', payload);
    await refreshSnapshot(true);
    return res;
  },
  async confirmPayment(enrollmentId, paymentId, decision, note = '', markAsPaidFull = false) {
    const res = await bridge.call('confirmPayment', { enrollmentId, paymentId, decision, note, markAsPaidFull });
    await refreshSnapshot(true);
    return res;
  },
  async verifyReceipt(receiptNumber) {
    return bridge.call('verifyReceipt', { receiptNumber });
  },
  async subscribeAccess(proofPath) {
    const res = await bridge.call('subscribeAccess', { proofPath });
    await refreshSnapshot(true);
    return res;
  },
  async reviewAccessPayment(paymentId, decision, note = '') {
    const res = await bridge.call('reviewAccessPayment', { paymentId, decision, note });
    await refreshSnapshot(true);
    return res;
  },
  async setUserAccess(payload) {
    const res = await bridge.call('setUserAccess', payload);
    await refreshSnapshot(true);
    return res;
  },
  async saveEvaluation(payload) {
    const res = await bridge.call('saveEvaluation', payload);
    await refreshSnapshot(true);
    return res;
  },
  async saveCertConfig(certConfig) {
    const res = await bridge.call('saveCertConfig', { certConfig });
    await refreshSnapshot(true);
    return res;
  },
  async recallCertificate(certificateId) {
    const res = await bridge.call('recallCertificate', { certificateId });
    await refreshSnapshot(true);
    return res;
  },
  async distributeEbook(payload) {
    const res = await bridge.call('distributeEbook', payload);
    await refreshSnapshot(true);
    return res;
  },
  async startEvaluation(evaluationId) {
    return bridge.call('startEvaluation', { evaluationId });
  },
  async submitEvaluation(evaluationId, answers) {
    const res = await bridge.call('submitEvaluation', { evaluationId, answers });
    await refreshSnapshot(true);
    return res;
  },
  async resetEvaluationSubmission(evaluationId, userId) {
    const res = await bridge.call('resetEvaluationSubmission', { evaluationId, userId });
    await refreshSnapshot(true);
    return res;
  },
  async donate(payload) {
    const res = await bridge.call('donate', payload);
    await refreshSnapshot(true);
    return res;
  },
  async reviewDonation(payload) {
    const res = await bridge.call('reviewDonation', payload);
    await refreshSnapshot(true);
    return res;
  },
  async subscribeChat(proofPath) {
    const res = await bridge.call('subscribeChat', { proofPath });
    await refreshSnapshot(true);
    return res;
  },
  async reviewChatPayment(paymentId, decision, note = '') {
    const res = await bridge.call('reviewChatPayment', { paymentId, decision, note });
    await refreshSnapshot(true);
    return res;
  },
  async orderAlkes(items, shippingNote, proofPath) {
    const res = await bridge.call('orderAlkes', { items, shippingNote, proofPath });
    await refreshSnapshot(true);
    return res;
  },
  async reviewAlkesOrder(orderId, decision, note = '') {
    const res = await bridge.call('reviewAlkesOrder', { orderId, decision, note });
    await refreshSnapshot(true);
    return res;
  },
  async addExpense(payload) {
    const res = await bridge.call('addExpense', payload);
    await refreshSnapshot(true);
    return res;
  },
  async removeExpense(expenseId) {
    const res = await bridge.call('removeExpense', { expenseId });
    await refreshSnapshot(true);
    return res;
  },

  errorMessage(err) {
    return String(err?.message || err || 'Terjadi kesalahan. Silakan coba lagi.');
  }
};
