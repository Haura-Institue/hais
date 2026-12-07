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

  title.textContent = 'Instal Aplikasi & Build APK GitHub';
  body.innerHTML = `
    <div style="font-size:13.5px;line-height:1.55">
      <div style="background:rgba(8,123,75,.09);border:1px solid rgba(8,123,75,.25);padding:11px;border-radius:10px;margin-bottom:11px">
        <b>1. Instal Langsung (PWA Offline-First):</b>
        <ul style="margin:5px 0 0;padding-left:18px">
          <li><b>Android (Chrome):</b> Menu <b>⋮</b> → <b>Instal aplikasi</b>.</li>
          <li><b>iOS (Safari):</b> Tombol <b>Bagikan</b> → <b>Tambahkan ke Layar Utama</b>.</li>
        </ul>
      </div>
      <div style="background:rgba(8,39,64,.07);border:1px solid rgba(8,39,64,.2);padding:11px;border-radius:10px">
        <b>2. Build WebView .APK Otomatis di GitHub:</b>
        <ol style="margin:5px 0 0;padding-left:18px">
          <li>Upload seluruh folder ke repositori <b>GitHub</b> dan aktifkan <b>GitHub Pages</b> (Branch <code>main</code>).</li>
          <li>Workflow <code>.github/workflows/build-apk.yml</code> otomatis mengompilasi <b>Haura-Institute-WebView.apk</b> di tab <b>Actions</b> GitHub Anda.</li>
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
    el.textContent = 'Mode offline aktif — perubahan tersimpan lokal dan disinkronkan otomatis saat online.';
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
    } catch {}
  });
}
