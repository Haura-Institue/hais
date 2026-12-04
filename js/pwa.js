let deferredPrompt = null;
const button = document.querySelector('#install-button');
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const sync = () => { if (button) button.hidden = standalone(); };
sync();

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredPrompt = event;
  sync();
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  if (button) button.hidden = true;
});
matchMedia('(display-mode: standalone)').addEventListener('change', sync);

export async function installHelp() {
  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
      return;
    } catch {}
  }
  const body = document.querySelector('#modal-body');
  const title = document.querySelector('#modal-title');
  const dlg = document.querySelector('#modal');
  if (!body || !title || !dlg) return;

  title.textContent = 'Instal Aplikasi Haura Institute';
  body.innerHTML = `
    <div style="font-size:14px;line-height:1.6">
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:10px;margin-bottom:12px">
        <b>Instal di Perangkat (Android, iOS & Desktop):</b>
        <ul style="margin:6px 0 0;padding-left:18px">
          <li><b>Android (Chrome):</b> Ketuk ikon menu <b>⋮</b> di pojok kanan atas → pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke Layar Utama</b>.</li>
          <li><b>iPhone / iPad (Safari):</b> Ketuk ikon <b>Bagikan (Share)</b> → pilih <b>Tambahkan ke Layar Utama</b>.</li>
          <li><b>Laptop (Chrome / Edge):</b> Klik ikon <b>Instal</b> di sisi kanan bilah alamat browser.</li>
        </ul>
      </div>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:12px;border-radius:10px">
        <b>Paket APK Android:</b>
        <p style="margin:6px 0 0">Buka <a href="https://www.pwabuilder.com" target="_blank" rel="noopener">pwabuilder.com</a>, masukkan URL GitHub Pages aplikasi ini, lalu pilih <b>Package for Stores → Android</b> untuk mengunduh file <b>.APK</b> resmi.</p>
      </div>
    </div>
  `;
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else dlg.setAttribute('open', '');
}

button?.addEventListener('click', installHelp);

const network = () => {
  const el = document.querySelector('#network-status');
  if (!el) return;
  el.hidden = navigator.onLine;
  if (!navigator.onLine) {
    el.textContent = 'Mode offline aktif — Data tersimpan lokal dan akan otomatis tersinkron saat internet kembali terhubung.';
  }
};
window.addEventListener('online', network);
window.addEventListener('offline', network);
network();

if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), {
        scope: new URL('../', import.meta.url).pathname
      });
      const announce = () => {
        const notice = document.querySelector('#update-notice');
        if (notice) notice.hidden = false;
      };
      if (registration.waiting) announce();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) announce();
        });
      });
      document.querySelector('#update-button')?.addEventListener('click', () => {
        registration.waiting?.postMessage({ type: 'SKIP_WAITING' });
      });
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!reloading && registration.active && !document.querySelector('#update-notice')?.hidden) {
          reloading = true;
          location.reload();
        }
      });
    } catch (error) {
      console.warn('Service worker belum aktif:', error.message);
    }
  });
}
