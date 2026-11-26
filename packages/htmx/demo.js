// The demo page's wiring: a stand-in for the server, the adapter, and the pieces, in that order.
// Order matters: the adapter records the server's markup for each piece BEFORE the piece is defined
// (and so enhances itself), which is what lets a morph leave the piece's own work alone.

import { install } from './htmx.client.js';
import { initialState, handle, renderApp } from './demo.handler.js';

const state = initialState();
const realFetch = window.fetch.bind(window);

// The stubbed transport: htmx 4 uses fetch(), so answering /demo/* here is all a "server" needs to be.
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (!url.pathname.startsWith('/demo/')) return realFetch(input, init);
  const reply = handle({ method: (init.method ?? 'GET').toUpperCase(), path: url.pathname, state });
  return new Response(reply.body, { status: reply.status, headers: reply.headers });
};

// ?adapter=off shows what htmx's plain morph does to the same page; ?late=1 installs the adapter after the pieces
// have enhanced themselves (what happens when the load order is wrong). Neither is for a real page.
const query = new URLSearchParams(location.search);
const manifest = await realFetch('/custom-elements.json').then(r => (r.ok ? r.json() : undefined), () => undefined);
if (query.get('adapter') !== 'off' && query.get('late') !== '1') install(window.htmx, { manifest });

// The server's first page, before any piece is defined.
document.getElementById('app').innerHTML = String(renderApp(state));
window.htmx.process(document.getElementById('app'));

// Then the pieces.
await Promise.all([
  import('/packages/core/index.js'),
  import('/packages/components/tabs/tabs.js'),
  import('/packages/components/dialog/dialog.js'),
  import('/packages/components/field/field.js'),
  import('/packages/components/progress/progress.js'),
  import('/packages/components/data-table/data-table.js'),
  import('/packages/scenes/kolam/index.js'),
]);
await Promise.all(['sg-tabs', 'sg-dialog', 'sg-field', 'sg-progress', 'sg-data-table', 'sg-scene'].map(t => customElements.whenDefined(t)));
if (query.get('late') === '1' && query.get('adapter') !== 'off') install(window.htmx, { manifest });

// What the adapter decided, shown as it happens.
const log = document.getElementById('log');
const label = el => `${el.localName}${el.id ? '#' + el.id : ''}`;
const words = { skip: 'left alone', patch: 'patched in place', renew: 'rebuilt, state carried over', native: 'morphed by htmx, attributes guarded' };
document.addEventListener('sg-htmx-decision', e => {
  document.getElementById('log-empty')?.remove();
  const li = document.createElement('li');
  const b = document.createElement('b'); b.textContent = label(e.target);
  const span = document.createElement('span'); span.textContent = ` ${words[e.detail.action] ?? e.detail.action}`;
  li.append(b, span);
  log.prepend(li);
  while (log.children.length > 12) log.lastChild.remove();
});
document.addEventListener('htmx:before:request', () => { log.replaceChildren(); });

await document.fonts.ready;
requestAnimationFrame(() => setTimeout(() => window.__demoReady(), 300));
