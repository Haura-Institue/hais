// Bridge Apps Script v6.4.0: Resilient Triple-Layer Transport (Fetch POST + Safe JSONP + Auto-Recovering Iframe Bridge)
export function createBridge(config, currentUser) {
  const url = String(config.webAppUrl || '').trim();
  const configured = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url) && !url.includes('PASTE_URL');
  const channel = crypto.randomUUID(), pending = new Map();
  let target = null, origin = null, readyPromise = null, activeFrame = null;

  function resetIframe() {
    readyPromise = null;
    target = null;
    origin = null;
    if (activeFrame) {
      try { activeFrame.remove(); } catch {}
      activeFrame = null;
    }
  }

  function readyIframe() {
    if (!configured) return Promise.reject(new Error('URL Web App Apps Script belum diisi di js/drive-config.js.'));
    if (readyPromise) return readyPromise;
    readyPromise = new Promise((resolve, reject) => {
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.title = 'Penghubung data Haura';
      frame.referrerPolicy = 'origin';
      activeFrame = frame;

      const timeout = setTimeout(() => {
        resetIframe();
        reject(new Error('Koneksi ke server Google Apps Script lambat. Data disimpan lokal dan akan disinkronkan otomatis.'));
      }, 20000);

      const onMsg = event => {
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
        else p.reject(new Error(d.error || 'Operasi gagal pada server.'));
      };
      window.addEventListener('message', onMsg);
      frame.src = url + '?channel=' + encodeURIComponent(channel) + '&parentOrigin=' + encodeURIComponent(location.origin);
      document.body.append(frame);
    });
    return readyPromise;
  }

  async function callViaIframe(request) {
    try {
      await readyIframe();
    } catch (e) {
      resetIframe();
      throw e;
    }
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        resetIframe();
        reject(new Error('Waktu koneksi server habis. Silakan coba lagi.'));
      }, 45000);
      pending.set(id, { resolve, reject, timer });
      try {
        target.postMessage({ type: 'haura-call', channel, id, request }, origin);
      } catch (err) {
        clearTimeout(timer);
        pending.delete(id);
        resetIframe();
        reject(err);
      }
    });
  }

  function callViaJsonp(request) {
    return new Promise((resolve, reject) => {
      const cbName = '__haura_cb_' + crypto.randomUUID().replace(/-/g, '');
      const encoded = encodeURIComponent(JSON.stringify(request));
      const fullUrl = `${url}?callback=${cbName}&req=${encoded}`;
      // Batas aman URL GET di Android WebView & Chrome agar tidak terpotong
      if (fullUrl.length > 4200) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      const script = document.createElement('script');
      const cleanup = () => {
        delete window[cbName];
        script.remove();
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error('JSONP_TIMEOUT'));
      }, 22000);
      window[cbName] = (res) => {
        clearTimeout(timer);
        cleanup();
        if (res && res.ok) resolve(res.data);
        else reject(new Error(res?.error || 'Operasi gagal pada server.'));
      };
      script.onerror = () => {
        clearTimeout(timer);
        cleanup();
        reject(new Error('JSONP_SCRIPT_ERROR'));
      };
      script.src = fullUrl;
      document.head.appendChild(script);
    });
  }

  async function call(action, args = {}) {
    if (!configured) {
      throw new Error('URL Web App Google Apps Script belum dikonfigurasi di js/drive-config.js.');
    }
    const user = currentUser();
    const token = user ? await user.getIdToken() : '';
    const request = { action, args, token };

    // Jalur 1: Direct Fetch POST text/plain
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 35000);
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
        throw new Error('NON_JSON_RESPONSE');
      }
      if (parsed && typeof parsed === 'object') {
        if (parsed.ok) return parsed.data;
        throw new Error('SERVER_APP_ERROR:' + (parsed.error || 'Operasi gagal pada server.'));
      }
    } catch (fetchErr) {
      const msg = String(fetchErr?.message || '');
      if (msg.startsWith('SERVER_APP_ERROR:')) {
        throw new Error(msg.slice('SERVER_APP_ERROR:'.length));
      }
      // Jalur 2: Zero-CORS JSONP GET (untuk payload ringkas <= 4.2 KB)
      try {
        return await callViaJsonp(request);
      } catch (jsonpErr) {
        const jMsg = String(jsonpErr?.message || '');
        if (!['PAYLOAD_TOO_LARGE', 'JSONP_TIMEOUT', 'JSONP_SCRIPT_ERROR'].includes(jMsg)) {
          throw jsonpErr;
        }
        // Jalur 3: Iframe Bridge (untuk payload pelatihan lengkap / file besar)
        return await callViaIframe(request);
      }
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
