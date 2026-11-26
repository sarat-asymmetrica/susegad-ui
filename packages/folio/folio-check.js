// Folio seal check: select this HTML file to verify its SHA-256 integrity
// digest locally in the browser via Web Crypto. Nothing is sent over the network.
(() => {
  const meta = document.querySelector('meta[name="folio-integrity"]');
  const input = document.getElementById('folio-check-file');
  const out = document.getElementById('folio-check-result');
  if (!meta || !input || !out) return;
  const digest = meta.content.replace(/^sha256-/, '');
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    out.textContent = 'Verifying…';
    try {
      const text = (await file.text()).split(digest).join('0'.repeat(64));
      const actual = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
      out.textContent = actual === digest
        ? 'Verified: this file matches its SHA-256 seal.'
        : 'Verification failed: file contents do not match its SHA-256 seal.';
      out.dataset.result = actual === digest ? 'match' : 'changed';
    } catch {
      out.textContent = 'Unable to verify in this browser. Run folio verify on the file instead.';
    }
  });
})();
