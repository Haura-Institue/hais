// Bridge Apps Script v6.1.1: Direct Fetch POST (kebal multi-login Google & blokir iframe) + Iframe Fallback
export function createBridge(config, currentUser) {
  const url = String(config.webAppUrl || '').trim();
  const configured = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url) && !url.includes('PASTE_URL');
  const channel = crypto.randomUUID(), pending = new Map();
  let target, origin, readyPromise;

  function readyIframe() {
    if (!configured) return Promise.reject(new Error('URL Web App Apps Script belum diisi di js/drive-config.js.'));
    if (readyPromise) return readyPromise;
    readyPromise = new Promise((resolve, reject) => {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.title = 'Penghubung data Haura';
      frame.referrerPolicy = 'no-referrer';
      const timeout = setTimeout(() => {
        readyPromise = null;
        reject(new Error('Server Apps Script belum merespons. Pastikan deployment Web App diatur ke "Anyone" (Siapa saja).'));
      }, 22000);
      window.addEventListener('message', event => {
        const d = event.data;
        if (!d || d.channel !== channel) return;
        if (!/^https:\/\/(?:[a-z0-9-]+\.)?googleusercontent\.com$/.test(event.origin) && event.origin !== 'https://script.google.com') return;
        if (d.type === 'haura-ready' && !target) {
          target = event.source;
          origin = event.origin;
          clearTimeout(timeout);
          resolve();
          return;
        }
        if (event.source !== target || event.origin !== origin || d.type !== 'haura-result') return;
        const p = pending.get(d.id);
        if (!p) return;
        clearTimeout(p.timer);
        pending.delete(d.id);
        if (d.ok) p.resolve(d.data);
        else p.reject(new Error(d.error || 'Operasi gagal.'));
      });
      frame.src = url + '?channel=' + encodeURIComponent(channel) + '&parentOrigin=' + encodeURIComponent(location.origin);
      document.body.append(frame);
    });
    return readyPromise;
  }

  async function callViaIframe(request) {
    await readyIframe();
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Waktu koneksi habis. Silakan coba lagi.'));
      }, 60000);
      pending.set(id, { resolve, reject, timer });
      target.postMessage({ type: 'haura-call', channel, id, request }, origin);
    });
  }

  async function call(action, args = {}) {
    if (!configured) {
      throw new Error('URL Web App Google Apps Script belum dikonfigurasi. Buka js/drive-config.js lalu isi webAppUrl dengan URL /exec hasil deploy Code.gs Anda.');
    }
    const user = currentUser();
    const token = user ? await user.getIdToken() : '';
    const request = { action, args, token };

    // Jalur Utama: Direct Fetch POST text/plain (tanpa preflight CORS, bebas dari bug multi-akun Google iframe)
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 55000);
      const res = await fetch(url, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(request),
        signal: controller.signal
      });
      clearTimeout(timer);
      const text = await res.text();
      let parsed = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        // Jika Apps Script mengembalikan halaman HTML error (misal belum deploy ulang atau akses belum Anyone)
        if (/Maaf, saat ini tidak dapat membuka file|Sorry, unable to open the file|ServiceLogin/i.test(text)) {
          throw new Error('Web App Apps Script tidak dapat diakses publik. Pastikan Code.gs sudah di-deploy ulang dengan akses "Anyone" (Siapa saja) dan URL /exec di js/drive-config.js sudah benar.');
        }
        throw new Error('Respons server tidak valid. Pastikan Code.gs sudah di-deploy sebagai Web App.');
      }
      if (parsed && typeof parsed === 'object') {
        if (parsed.ok) return parsed.data;
        throw new Error(parsed.error || 'Operasi gagal pada server.');
      }
    } catch (fetchErr) {
      // Fallback ke iframe postMessage hanya jika fetch gagal karena jaringan/CORS
      if (/Web App Apps Script tidak dapat diakses|Respons server tidak valid|Operasi gagal|Email|Password|Sesi|Akses ditolak/i.test(String(fetchErr?.message || ''))) {
        throw fetchErr;
      }
      return callViaIframe(request);
    }
  }

  function warmUp() {
    if (configured && navigator.onLine) {
      call('ping', {}).catch(() => {});
    }
  }

  return { configured, call, warmUp };
}

export function revive(value) {
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === 'object') {
    if (typeof value.__hauraTime === 'string') {
      return { __hauraTime: value.__hauraTime, toDate: () => new Date(value.__hauraTime) };
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, revive(v)]));
  }
  return value;
}

export function selectRows(rows, filters = []) {
  let out = [...rows];
  for (const f of filters.filter(f => f.type === 'where')) out = out.filter(r => r[f.field] === f.value);
  for (const f of filters.filter(f => f.type === 'orderBy')) out.sort((a, b) => {
    const av = a[f.field]?.__hauraTime ?? a[f.field], bv = b[f.field]?.__hauraTime ?? b[f.field];
    return (av < bv ? -1 : av > bv ? 1 : 0) * (f.direction === 'desc' ? -1 : 1);
  });
  for (const f of filters.filter(f => f.type === 'limit')) out = out.slice(0, f.count);
  return out;
}
