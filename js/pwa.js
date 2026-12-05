let deferredPrompt = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function syncInstallButtons() {
  const isInstalled = standalone();
  const topBtn = document.querySelector('#install-button');
  const dropBtn = document.querySelector('#dropdown-install-btn');
  if (topBtn) topBtn.hidden = true;
  if (dropBtn) dropBtn.hidden = isInstalled;
}
syncInstallButtons();

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredPrompt = event;
  syncInstallButtons();
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  syncInstallButtons();
});
matchMedia('(display-mode: standalone)').addEventListener('change', syncInstallButtons);

export async function installHelp() {
  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
      syncInstallButtons();
      return;
    } catch {}
  }
  const body = document.querySelector('#modal-body');
  const title = document.querySelector('#modal-title');
  const dlg = document.querySelector('#modal');
  if (!body || !title || !dlg) return;

  title.textContent = 'Instal Aplikasi & Build APK dari GitHub';
  body.innerHTML = `
    <div style="font-size:14px;line-height:1.6">
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;padding:12px;border-radius:10px;margin-bottom:12px">
        <b>1. Instal Langsung di Perangkat (Mode Offline Aktif):</b>
        <ul style="margin:6px 0 0;padding-left:18px">
          <li><b>Android (Chrome):</b> Ketuk ikon menu <b>⋮</b> pojok kanan atas → pilih <b>Instal aplikasi</b> / <b>Tambahkan ke Layar Utama</b>.</li>
          <li><b>iPhone / iPad (Safari):</b> Ketuk ikon <b>Bagikan (Share)</b> → pilih <b>Tambahkan ke Layar Utama</b>.</li>
          <li><b>Laptop (Chrome / Edge):</b> Klik ikon <b>Instal</b> di sisi kanan bilah alamat browser.</li>
        </ul>
      </div>
      <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:12px;border-radius:10px">
        <b>2. Membuat File .APK Android via GitHub (WebView / TWA Offline-First):</b>
        <ol style="margin:6px 0 0;padding-left:18px">
          <li>Unggah seluruh file portal ini ke repositori <b>GitHub</b> dan aktifkan <b>GitHub Pages</b> (Settings → Pages → Branch <code>main</code>).</li>
          <li>Aplikasi ini sudah dilengkapi <code>manifest.webmanifest</code>, <code>sw.js</code>, dan ikon logo resolusi penuh (192px & 512px) di folder <code>assets/icons/</code>.</li>
          <li>Buka <a href="https://www.pwabuilder.com" target="_blank" rel="noopener">pwabuilder.com</a>, masukkan URL GitHub Pages Anda, lalu pilih <b>Package for Stores → Android</b> untuk mengunduh <b>.APK</b> lengkap dengan logo Haura Institute!</li>
        </ol>
      </div>
    </div>
  `;
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else dlg.setAttribute('open', '');
}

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
