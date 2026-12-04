// Backend Drive Super-Cepat: Cache Snapshot Delta (rev), Batch File Reader, IndexedDB Cache & Kompresi Foto
import { driveConfig } from './drive-config.js';
import { createBridge, revive, selectRows } from './drive-client.js';

const SESSION_KEY = 'haura_session_v1';
const SNAP_CACHE_KEY = 'haura_snap_cache_v1';
const FILE_DB_NAME = 'haura_drive_files_cache_v1';

let activeUser = null;
let serverOffsetMs = 0;
let currentRev = 0;
let snapshotData = {};
const authListeners = new Set();
const watchers = new Set();
const memFileCache = new Map();
let pollTimer = null;
let syncInFlight = null;

function loadSavedAuth() {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user?.uid) return null;
    return {
      uid: parsed.user.uid,
      email: parsed.user.email || '',
      token: parsed.token,
      getIdToken: async () => parsed.token
    };
  } catch { return null; }
}

function saveAuth(sessionObj) {
  if (!sessionObj?.token || !sessionObj?.user?.uid) return;
  try {
    const payload = JSON.stringify({ token: sessionObj.token, user: sessionObj.user });
    localStorage.setItem(SESSION_KEY, payload);
    sessionStorage.setItem(SESSION_KEY, payload);
  } catch {}
  activeUser = {
    uid: sessionObj.user.uid,
    email: sessionObj.user.email || '',
    token: sessionObj.token,
    getIdToken: async () => sessionObj.token
  };
}

function clearAuth() {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
  activeUser = null;
}

// Hydrate snapshot from localStorage for instant 0ms startup
try {
  const cachedSnap = JSON.parse(localStorage.getItem(SNAP_CACHE_KEY) || 'null');
  if (cachedSnap && typeof cachedSnap === 'object') {
    snapshotData = revive(cachedSnap);
  }
} catch {}

activeUser = loadSavedAuth();
const bridge = createBridge(driveConfig, () => activeUser);

function updateServerClock(serverTime) {
  const n = Number(serverTime || 0);
  if (Number.isFinite(n) && n > 0) {
    serverOffsetMs = n - Date.now();
    document.dispatchEvent(new CustomEvent('haura-server-time', { detail: { serverTime: n } }));
  }
}

function emitWatchers(err = null) {
  for (const w of watchers) {
    try {
      if (err) {
        w.onError?.(err);
        continue;
      }
      if (w.docId) {
        const rows = snapshotData[w.collection] || [];
        const found = rows.find(r => r.id === w.docId) || null;
        w.onData({ exists: () => Boolean(found), id: w.docId, data: () => found });
      } else {
        const rows = selectRows(snapshotData[w.collection] || [], w.filters);
        w.onData(rows);
      }
    } catch (e) { console.warn('Watcher error:', e); }
  }
}

async function syncSnapshot(forceFull = false) {
  if (!bridge.configured || !navigator.onLine) return;
  if (syncInFlight) return syncInFlight;
  syncInFlight = (async () => {
    try {
      const args = (!forceFull && currentRev > 0) ? { sinceRev: currentRev } : {};
      const res = await bridge.call('snapshot', args);
      if (res?.__serverTime) updateServerClock(res.__serverTime);
      if (res?.notModified) {
        return;
      }
      if (res && typeof res === 'object') {
        currentRev = Number(res.rev || 0);
        const cleaned = {};
        for (const [k, v] of Object.entries(res)) {
          if (k === '__serverTime' || k === 'rev' || k === 'notModified') continue;
          cleaned[k] = revive(v);
        }
        snapshotData = cleaned;
        try { localStorage.setItem(SNAP_CACHE_KEY, JSON.stringify(res)); } catch {}
        emitWatchers();
      }
    } catch (err) {
      if (/Sesi berakhir|Sesi tidak valid/i.test(err?.message || '')) {
        clearAuth();
        for (const cb of authListeners) cb(null);
      }
    } finally {
      syncInFlight = null;
    }
  })();
  return syncInFlight;
}

function ensurePoller() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    if (navigator.onLine && !document.hidden) syncSnapshot(false);
  }, Number(driveConfig.pollMs || 25000));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && navigator.onLine) syncSnapshot(false);
  });
}

// IndexedDB File Cache + Batch Reader
let fileDbPromise = null;
function openFileCacheDB() {
  if (fileDbPromise) return fileDbPromise;
  fileDbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('No IDB'));
    const req = indexedDB.open(FILE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('files')) {
        req.result.createObjectStore('files', { keyPath: 'path' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return fileDbPromise;
}

async function idbGetFile(path) {
  try {
    const db = await openFileCacheDB();
    return await new Promise(resolve => {
      const tx = db.transaction('files', 'readonly');
      const req = tx.objectStore('files').get(path);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch { return null; }
}

async function idbPutFile(path, dataUrl) {
  try {
    const db = await openFileCacheDB();
    await new Promise(resolve => {
      const tx = db.transaction('files', 'readwrite');
      tx.objectStore('files').put({ path, dataUrl, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

const batchQueue = new Map();
let batchTimer = null;

function flushFileBatch() {
  batchTimer = null;
  const entries = [...batchQueue.entries()];
  batchQueue.clear();
  if (!entries.length) return;
  const paths = entries.map(([p]) => p);
  bridge.call('fileReadBatch', { paths }).then(map => {
    for (const [p, resolvers] of entries) {
      const item = map?.[p];
      if (item?.base64 && item?.mime) {
        const url = `data:${item.mime};base64,${item.base64}`;
        memFileCache.set(p, url);
        idbPutFile(p, url);
        resolvers.forEach(r => r.resolve(url));
      } else {
        resolvers.forEach(r => r.reject(new Error('Berkas tidak ditemukan.')));
      }
    }
  }).catch(err => {
    for (const [, resolvers] of entries) {
      resolvers.forEach(r => r.reject(err));
    }
  });
}

async function fileURL(path) {
  if (!path) return '';
  if (path.startsWith('data:') || path.startsWith('blob:') || path.startsWith('./')) return path;
  if (memFileCache.has(path)) return memFileCache.get(path);
  const cached = await idbGetFile(path);
  if (cached?.dataUrl) {
    memFileCache.set(path, cached.dataUrl);
    return cached.dataUrl;
  }
  return new Promise((resolve, reject) => {
    const list = batchQueue.get(path) || [];
    list.push({ resolve, reject });
    batchQueue.set(path, list);
    if (batchQueue.size >= 20) {
      clearTimeout(batchTimer);
      flushFileBatch();
    } else if (!batchTimer) {
      batchTimer = setTimeout(flushFileBatch, 35);
    }
  });
}

async function readHtmlFile(path) {
  const res = await bridge.call('fileRead', { path });
  return res?.html || '';
}

// Client-side image compression for instant mobile uploads
async function compressImageIfNeeded(file, targetPath) {
  if (!file || !file.type?.startsWith('image/')) return file;
  if (file.size <= 350 * 1024 && !targetPath.startsWith('profiles/')) return file;
  return new Promise(resolve => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = targetPath.startsWith('profiles/') ? 640 : (targetPath.startsWith('public/frames/') ? 1600 : 1280);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) { height = Math.round((height * maxDim) / width); width = maxDim; }
        else { width = Math.round((width * maxDim) / height); height = maxDim; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      canvas.toBlob(blob => {
        resolve(blob || file);
      }, outMime, 0.84);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(blob);
  });
}

async function uploadFile(path, fileOrBlob, onProgress = null) {
  onProgress?.(15, 'Mengoptimalkan ukuran berkas…');
  const processed = await compressImageIfNeeded(fileOrBlob, path);
  const mime = processed.type || fileOrBlob.type || 'application/octet-stream';
  onProgress?.(45, 'Mengonversi data…');
  const base64 = await blobToBase64(processed);
  onProgress?.(70, 'Mengunggah ke Google Drive…');
  await bridge.call('fileWrite', { path, mime, base64 });
  if (mime.startsWith('image/')) {
    const dUrl = `data:${mime};base64,${base64}`;
    memFileCache.set(path, dUrl);
    idbPutFile(path, dUrl);
  }
  onProgress?.(100, 'Selesai!');
  return path;
}

async function deleteFile(path) {
  if (!path) return;
  memFileCache.delete(path);
  try { await bridge.call('fileRemove', { path }); } catch {}
}

function accountFrame(mode = 'login') {
  const channel = crypto.randomUUID();
  const src = `${driveConfig.webAppUrl}?view=account&mode=${encodeURIComponent(mode)}&channel=${encodeURIComponent(channel)}&parentOrigin=${encodeURIComponent(location.origin)}`;
  const frameId = 'haura-acc-' + channel.slice(0, 8);
  const statusId = 'haura-acc-st-' + channel.slice(0, 8);

  const onMsg = event => {
    const d = event.data;
    if (!d || d.channel !== channel) return;
    if (!/^https:\/\/(?:[a-z0-9-]+\.)?googleusercontent\.com$/.test(event.origin) && event.origin !== 'https://script.google.com') return;
    if (d.type === 'haura-account-ready') {
      const stEl = document.getElementById(statusId);
      if (stEl) stEl.remove();
      if (mode === 'change' && activeUser?.token) {
        event.source?.postMessage({ type: 'haura-account-session', channel, token: activeUser.token }, event.origin);
      }
    }
    if (d.type === 'haura-account-done' && d.data) {
      window.removeEventListener('message', onMsg);
      saveAuth(d.data);
      updateServerClock(d.data.serverTime);
      const dlg = document.getElementById('modal');
      if (dlg?.open) dlg.close();
      currentRev = 0;
      syncSnapshot(true);
      for (const cb of authListeners) cb(activeUser);
    }
  };
  window.addEventListener('message', onMsg);

  setTimeout(() => {
    const stEl = document.getElementById(statusId);
    if (stEl && stEl.isConnected) {
      stEl.innerHTML = `<div style="background:#fef3c7;border:1px solid #fde68a;padding:10px;border-radius:8px;color:#78350f;font-size:13px;margin-bottom:8px">
        <b>Menghubungkan ke server Google Apps Script…</b><br>
        Jika formulir belum muncul setelah 10 detik, pastikan <code>SITE_ORIGIN</code> di Script Properties berisi <code>${location.origin}</code> dan akses Web App disetel ke <b>Anyone</b>.
      </div>`;
    }
  }, 6000);

  return `
    <div id="${statusId}" style="font-size:13px;color:#526878;margin-bottom:8px">⏳ Memuat formulir aman Haura Institute…</div>
    <iframe id="${frameId}" title="Formulir Akun" src="${src}" style="width:100%;min-height:390px;border:0;border-radius:10px;background:#fff"></iframe>
  `;
}

export const B = {
  configured: bridge.configured,
  storageConfigured: bridge.configured,
  getServerTime: () => Date.now() + serverOffsetMs,
  errorMessage: err => err?.message || String(err || 'Terjadi kesalahan.'),
  fileURL,
  readHtmlFile,
  uploadFile,
  deleteFile,
  clearFiles: () => memFileCache.clear(),
  accountFrame,
  dbInstance: () => ({}),
  F: {
    where: (field, op, value) => ({ type: 'where', field, op, value }),
    orderBy: (field, direction = 'asc') => ({ type: 'orderBy', field, direction }),
    limit: count => ({ type: 'limit', count }),
    serverTimestamp: () => ({ __serverTime: true }),
    getIdTokenResult: async user => {
      const uRow = (snapshotData.users || []).find(u => u.id === user?.uid);
      return { claims: { admin: Boolean(uRow?.role === 'admin' || user?.email === (snapshotData.users || []).find(x => x.id === user?.uid && x.institution === 'Haura Institute' && x.accessExpiresAtMs >= 4102444800000)?.email) } };
    },
    doc: (_db, collection, docId) => ({ collection, docId }),
    onSnapshot: (ref, onData, onError) => {
      const entry = { collection: ref.collection, docId: ref.docId, filters: [], onData, onError };
      watchers.add(entry);
      ensurePoller();
      if (snapshotData[ref.collection]) {
        const found = (snapshotData[ref.collection] || []).find(r => r.id === ref.docId) || null;
        setTimeout(() => onData({ exists: () => Boolean(found), id: ref.docId, data: () => found }), 0);
      }
      syncSnapshot(false);
      return () => watchers.delete(entry);
    }
  },
  watch(collection, filters, onData, onError) {
    const entry = { collection, docId: null, filters: filters || [], onData, onError };
    watchers.add(entry);
    ensurePoller();
    if (snapshotData[collection]) {
      setTimeout(() => onData(selectRows(snapshotData[collection] || [], filters || [])), 0);
    }
    syncSnapshot(false);
    return () => watchers.delete(entry);
  },
  async read(collection, id) {
    if (navigator.onLine) {
      try {
        const res = await bridge.call('read', { c: collection, id });
        return revive(res);
      } catch {}
    }
    return (snapshotData[collection] || []).find(r => r.id === id) || null;
  },
  async set(collection, id, data) {
    await bridge.call('mutate', { ops: [{ op: 'set', c: collection, id, data }] });
    await syncSnapshot(true);
  },
  async patch(collection, id, data) {
    await bridge.call('mutate', { ops: [{ op: 'patch', c: collection, id, data }] });
    await syncSnapshot(true);
  },
  async remove(collection, id) {
    await bridge.call('mutate', { ops: [{ op: 'remove', c: collection, id }] });
    await syncSnapshot(true);
  },
  async call(action, args = {}) {
    const res = await bridge.call(action, args);
    if (!['snapshot', 'read', 'fileRead', 'fileReadBatch', 'verifyReceipt'].includes(action)) {
      syncSnapshot(true);
    }
    return revive(res);
  },
  async verifyReceipt(receiptNumber) {
    return bridge.call('verifyReceipt', { receiptNumber });
  },
  onAuthStateChanged(cb) {
    authListeners.add(cb);
    setTimeout(() => cb(activeUser), 0);
    return () => authListeners.delete(cb);
  },
  async logout() {
    try {
      if (activeUser && navigator.onLine) await bridge.call('authLogout', {});
    } catch {}
    clearAuth();
    currentRev = 0;
    for (const cb of authListeners) cb(null);
  },
  forceSync: () => syncSnapshot(true)
};
