// The demo page's wiring: a stand-in for the server, the adapter, then the pieces, in that order.
// Not for copying. A real page drops the fetch stub and points hx-post at the real server.
//
// Knobs for the tools and for looking (none of them is for a real page):
//   ?adapter=off   htmx's plain morph, to see what the adapter keeps
//   ?step=<ms>     the pause between stream events (default 900)
//   ?hold=1        the stream waits for window.__release() before each event after the first, so a check can
//                  look at the page between events and see that nothing moves by itself

import { install } from '../../htmx/htmx.client.js';
import { createBriefHandler, memoryStore, initialBrief } from './handler.js';

// htmx 4 and hx-sse are peers: a real page loads its own copies with <script> tags before this module. The demo
// takes the copies the adapter's tests use, so it runs with no install.
const load = src => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = new URL(src, import.meta.url).href;
  s.onload = resolve;
  s.onerror = () => reject(new Error(`could not load ${src}`));
  document.head.append(s);
});
await load('../../htmx/vendor/htmx.min.js');
await load('../../htmx/vendor/hx-sse.min.js');

const query = new URLSearchParams(location.search);
const realFetch = window.fetch.bind(window);

let release = () => {};
const gate = () => new Promise(resolve => { release = resolve; window.__waiting = true; }).then(() => { window.__waiting = false; });
window.__release = () => release();

const handler = createBriefHandler({
  store: memoryStore(initialBrief()),
  stepMs: Number(query.get('step') ?? 900),
  delay: query.get('hold') === '1' ? gate : undefined,
});

// The stubbed transport: htmx 4 uses fetch(), so answering /brief here is all a server needs to be.
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (url.pathname !== '/brief' && !url.pathname.startsWith('/brief/')) return realFetch(input, init);
  return handler(new Request(url.href, init));
};

const off = query.get('adapter') === 'off';
// The manifest tells the adapter which pieces have a shadow root. The library serves it at its root; a page that has none gets the adapter's default.
const manifest = await realFetch('/custom-elements.json').then(r => (r.ok ? r.json() : undefined), () => undefined);
if (!off) install(window.htmx, { manifest });
else document.getElementById('adapter-note').hidden = false;

// The server's first page, before any piece is defined.
const first = await handler(new Request(new URL('/brief', location.href)));
const app = document.getElementById('brief');
app.innerHTML = await first.text();
window.htmx.process(app);

// Then the pieces.
await Promise.all([
  import('../../core/index.js'),
  import('../../components/accordion/accordion.js'),
  import('../../components/badge/badge.js'),
  import('../../components/progress/progress.js'),
  import('../../components/tile-band/tile-band.js'),
  import('../../components/toast/toast.js'),
]);
await Promise.all(['sg-accordion', 'sg-badge', 'sg-progress', 'sg-tile-band', 'sg-toast-region'].map(t => customElements.whenDefined(t)));
await document.fonts.ready;
requestAnimationFrame(() => setTimeout(() => { window.__ready = true; }, 200));
