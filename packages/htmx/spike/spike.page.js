// The spike page's own script. It stands in for a server: window.fetch answers /api/* from
// window.__routes, so a morph sees exactly the markup a Worker would send. Nothing here is
// part of the adapter; the spike (spike.mjs) drives it and writes down what happened.

import '/packages/core/index.js';
import '/packages/components/tabs/tabs.js';
import '/packages/components/dialog/dialog.js';
import '/packages/components/field/field.js';
import '/packages/components/progress/progress.js';
import '/packages/components/data-table/data-table.js';
import '/packages/scenes/kolam/index.js';

/** The page a server would render, from plain data. `n` changes the neighbours, never the pieces. */
window.__page = ({ n = 0, progress = 0.4, rows = 3 } = {}) => `
<header id="strip">
  <sg-progress id="sync" label="Syncing the ledger"><progress value="${progress}" max="1">${Math.round(progress * 100)}%</progress></sg-progress>
  <p id="count">${n} changes today</p>
</header>
<sg-tabs id="tabs">
  <nav aria-label="Ledger views">
    <ul>
      <li><a href="#overview">Overview</a></li>
      <li><a href="#invoices">Invoices</a></li>
      <li><a href="#notes">Notes</a></li>
    </ul>
  </nav>
  <section id="overview"><h2>Overview</h2><p id="overview-text">Updated ${n} times.</p></section>
  <section id="invoices"><h2>Invoices</h2><p>${rows} open.</p></section>
  <section id="notes"><h2>Notes</h2><p>Nothing yet.</p></section>
</sg-tabs>
<sg-progress id="busy" label="Waiting for the bank"><progress max="1">Working</progress></sg-progress>
<aside id="neighbour"><p>Beside the tabs: update ${n}.</p></aside>
<button id="opener" type="button" commandfor="ask-dialog" command="show-modal">Ask the house</button>
<sg-dialog id="ask">
  <dialog id="ask-dialog">
    <h2>Ask the house</h2>
    <p>Tell us your dates.</p>
    <form method="dialog">
      <label for="msg">Your question</label>
      <textarea id="msg" name="msg" rows="3"></textarea>
      <menu><button type="submit" value="dismiss">Cancel</button><button type="submit" value="ok">Send</button></menu>
    </form>
  </dialog>
</sg-dialog>
<sg-field id="who-field">
  <label for="who">Your name</label>
  <input id="who" name="who" value="Sarat">
</sg-field>
<sg-data-table id="ledger">
  <table>
    <caption>Open invoices</caption>
    <thead><tr><th scope="col" data-sort="buyer">Buyer</th><th scope="col" data-sort="due" data-money-col>Due</th></tr></thead>
    <tbody>${Array.from({ length: rows }, (_, i) => `<tr><td>Buyer ${i + 1}</td><td data-money="${(i + 1) * 1000 + n}">${(i + 1) * 1000 + n}</td></tr>`).join('')}</tbody>
  </table>
</sg-data-table>
<sg-scene id="sc" name="kolam" progress="0.5"><h2>Season ledger</h2><p>${n} entries</p></sg-scene>`;

window.__routes = {};
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  const route = url.pathname.startsWith('/api/') ? window.__routes[url.pathname] : null;
  if (!route) return realFetch(input, init);
  (window.__requests ??= []).push({ path: url.pathname, method: init.method ?? 'GET', headers: init.headers });
  const r = typeof route === 'function' ? await route(init) : route;
  if (r.delay) {
    // a slow server that gives up when the request is aborted, as a real fetch does
    await new Promise((res, rej) => {
      const t = setTimeout(res, r.delay);
      init.signal?.addEventListener('abort', () => { clearTimeout(t); rej(init.signal.reason instanceof Error ? init.signal.reason : Object.assign(new Error('aborted'), { name: 'AbortError' })); }, { once: true });
    });
  }
  if (r.stream) {
    const enc = new TextEncoder();
    const body = new ReadableStream({
      async start(c) { for (const chunk of r.stream) { await new Promise(res => setTimeout(res, chunk.wait ?? 0)); c.enqueue(enc.encode(chunk.text ?? chunk)); } c.close(); },
    });
    return new Response(body, { status: r.status ?? 200, headers: { 'content-type': 'text/event-stream', ...r.headers } });
  }
  return new Response(r.body, { status: r.status ?? 200, headers: { 'content-type': 'text/html', ...r.headers } });
};

document.getElementById('app').innerHTML = window.__page();
htmx.process(document.getElementById('app'));
await Promise.all(['sg-tabs', 'sg-dialog', 'sg-field', 'sg-progress', 'sg-data-table', 'sg-scene'].map(t => customElements.whenDefined(t)));
await document.fonts.ready;
requestAnimationFrame(() => setTimeout(() => window.__demoReady(), 400));
