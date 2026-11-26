// The server for the weekly brief: a Request in, a Response out. Written with htmx.server.js only, and with
// web-standard APIs only (Request, Response, ReadableStream, URL), so the same file is a Cloudflare Worker's
// fetch handler, a Node 18+ server's request function (README shows the few lines), and, in the demo page,
// the thing a stubbed fetch() calls.
//
//   import { createBriefHandler, memoryStore, initialBrief } from './handler.js';
//   const fetch = createBriefHandler({ store: memoryStore(initialBrief()) });   // a Worker: export default { fetch }
//
// Pure core: render* turn a state object into markup, markHandled and applyCheck turn a state into the next state,
// and figures reads the five numbers off a state. Side-effect edge: createBriefHandler, which reads and writes the store you pass and waits between stream events with the
// delay you pass. Nothing here runs at import: no clock, no randomness, no ids, no network. State lives in the
// store you pass in; a real deployment keeps it in its own (D1, KV or a Durable Object).

import { sg, html, raw, partial, fragments, sseEvent, sseHeaders, sseStream } from '../../htmx/htmx.server.js';

// ── the week's data ─────────────────────────────────────────────────────────────

/** A fresh week. A function, so each store starts from its own copy. */
export function initialBrief() {
  return {
    business: 'Fátima Tailoring, Panjim',
    week: 'Week of 9 November',
    lastChecked: 'Monday at 8:40 am',
    checked: false,
    handledEarlier: 2, // handled before the cards below, Monday and Tuesday
    items: [
      {
        id: 'cloth', kind: 'pay', status: 'open', title: 'Pay Rodrigues Textiles', amount: 14200, dueDay: 13, dueLabel: 'Fri 13 Nov',
        body: 'Cotton and lining for the Christmas orders. The invoice is ₹14,200.',
        more: { summary: 'What the invoice covers', text: 'Invoice 2291: 40 metres of cotton, 12 metres of lining and two spools of gold thread.' },
      },
      {
        id: 'bridal', kind: 'receive', status: 'open', title: 'Collect payment for the Fernandes bridal order', amount: 3500, dueDay: 16, dueLabel: 'Mon 16 Nov',
        body: 'The advance for six blouses in cream and gold is ₹3,500, due before the first fitting.',
        more: { summary: 'What they agreed', text: 'Six blouses by 12 December, with the first fitting before 28 November.' },
      },
      {
        // text a customer could type, that breaks a page which does not escape it: <Ponda> and <L> vanish as unknown tags, <S> strikes the rest through
        id: 'chai', kind: 'task', status: 'open', title: 'Café <Ponda> "Chai Stop" wants 20 aprons', amount: 0, dueDay: 18, dueLabel: 'Wed 18 Nov',
        body: 'Their note: rush order & "no hurry on the colour".',
        more: { summary: 'Sizes they sent', text: 'Sizes <S> and <L> only: 12 small, 8 large, in navy or green.' },
      },
      {
        id: 'licence', kind: 'pay', status: 'open', title: 'Renew the shop licence', amount: 1200, dueDay: 20, dueLabel: 'Fri 20 Nov',
        body: 'The panchayat office closes at 1 pm on Fridays. Take the old licence and the receipt.',
        more: null,
      },
      {
        id: 'lobo', kind: 'task', status: 'handled', title: "Collect Mrs. Lobo's wedding fabric", amount: 0, dueDay: 10, dueLabel: 'Tue 10 Nov',
        body: 'Picked up from the Mapusa market on Tuesday.',
        more: null,
      },
    ],
  };
}

/** The one item the shared inbox turns up on the first check. A function, so each store gets its own copy. */
export function newItem() {
  return {
    id: 'dsouza', kind: 'receive', status: 'open', isNew: true, title: "Alter Mrs. D'Souza's sari blouse", amount: 600, dueDay: 14, dueLabel: 'Sat 14 Nov',
    body: 'A message from this morning: she needs it by Saturday and can come in on Thursday.',
    more: { summary: 'Her message', text: "Please take in the back by an inch. I'll come Thursday evening." },
  };
}

/** A store held in memory, for the demo and for tests. get() returns a copy and set() keeps one, as a database would. */
export function memoryStore(initial) {
  let state = structuredClone(initial);
  return { get: () => structuredClone(state), set: next => { state = structuredClone(next); } };
}

// ── pure: figures and next states ───────────────────────────────────────────────

const SLUG = /^[a-z0-9-]+$/;
const slug = id => { if (!SLUG.test(String(id))) throw new TypeError(`an item id is lowercase letters, digits and hyphens: ${JSON.stringify(id)}`); return String(id); };

/** Rupees with Indian grouping (1,23,456), without Intl, so the output is the same in every runtime. */
export function rupees(n) {
  const s = String(Math.round(n));
  const last3 = s.slice(-3), rest = s.slice(0, -3);
  return `₹${rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : ''}${last3}`;
}

/** The five figures of the strip. Money going out (kind 'pay') and money coming in (kind 'receive') are never added together. */
export function figures(state) {
  const open = state.items.filter(i => i.status === 'open');
  const handled = state.items.filter(i => i.status === 'handled').length + state.handledEarlier;
  const next = open.length ? open.reduce((a, b) => (b.dueDay < a.dueDay ? b : a)) : null;
  const total = kind => open.filter(i => i.kind === kind).reduce((sum, i) => sum + (i.amount || 0), 0);
  return {
    open: open.length,
    handled,
    toPay: total('pay'),
    toReceive: total('receive'),
    next: next ? next.dueLabel : 'Nothing due',
  };
}

/** Mark one item handled. Returns { state, found, already }; the state passed in is not changed. */
export function markHandled(state, id) {
  const item = state.items.find(i => i.id === id);
  if (!item) return { state, found: false, already: false };
  if (item.status === 'handled') return { state, found: true, already: true };
  return { state: { ...state, items: state.items.map(i => (i.id === id ? { ...i, status: 'handled', isNew: false } : i)) }, found: true, already: false };
}

/** The first check turns up one new item; a later check finds nothing new. Returns { state, added }. */
export function applyCheck(state) {
  if (state.checked) return { state: { ...state, lastChecked: 'earlier today' }, added: null };
  const added = newItem();
  return { state: { ...state, checked: true, lastChecked: 'earlier today', items: [...state.items, added] }, added };
}

// ── pure: markup ────────────────────────────────────────────────────────────────

/** The strip of figures: a description list, one label and one figure each. */
export function renderStats(state) {
  const f = figures(state);
  const row = (label, value) => html`<div class="brief-stat"><dt>${label}</dt><dd>${value}</dd></div>`;
  return html`<dl id="stats" class="brief-stats">${[row('Open', f.open), row('Done this week', f.handled), row('To pay', rupees(f.toPay)), row('To receive', rupees(f.toReceive)), row('Next deadline', f.next)]}</dl>`;
}

/** One card. `focus` marks the heading as the place focus should land (htmx focuses the first autofocus in what it swaps). */
export function renderCard(item, { base = '/brief', focus = false } = {}) {
  const id = slug(item.id), done = item.status === 'handled';
  const badge = done ? sg('sg-badge', { tone: 'success' }, 'Done')
    : item.isNew ? sg('sg-badge', { tone: 'info' }, 'New')
      : sg('sg-badge', { tone: 'warning' }, `Due ${item.dueLabel}`);
  const more = item.more
    ? html`<sg-accordion id="more-${id}"><details id="more-${id}-d"><summary>${item.more.summary}</summary><p>${item.more.text}</p></details></sg-accordion>`
    : '';
  const action = done ? ''
    : html`<p class="brief-card__actions"><button type="button" class="brief-button" id="handle-${id}" hx-post="${base}/items/${id}/handled" hx-swap="none" aria-label="Mark done: ${item.title}">Mark done</button></p>`;
  return html`<article id="item-${id}" class="brief-card" data-state="${done ? 'handled' : 'open'}" aria-labelledby="item-${id}-h">
  <header class="brief-card__head">
    <h3 id="item-${id}-h" class="brief-card__title"${focus ? raw(' tabindex="-1" autofocus') : ''}>${item.title}</h3>
    ${badge}
  </header>
  <p class="brief-card__body">${item.body}</p>
  ${more}
  ${action}
</article>`;
}

/** The list of cards as it stands. A stream that adds a card sends the whole list, and htmx morphs it into the page. */
export const renderCards = (state, { base = '/brief' } = {}) => fragments(state.items.map(i => renderCard(i, { base })));

/** The progress of a check: a determinate bar the server moves, one event at a time. */
export function renderProgress(value) {
  const pct = Math.round(value * 100);
  return sg('sg-progress', { id: 'check-progress', label: 'Checking for updates' }, html`<progress value="${value}" max="1">${pct}%</progress>`);
}

/** The words the check shows, as a live line. */
export const renderStatus = text => html`${text}`;

/** The whole region the page shows: heading, figures, the check, and the cards. */
export function renderBrief(state, { base = '/brief' } = {}) {
  return fragments(
    html`<header class="brief-head">
  <h2 id="brief-h">${state.business}</h2>
  <p class="brief-week">${state.week}</p>
</header>`,
    renderStats(state),
    html`<sg-tile-band tones="blue" seed="brief"><hr></sg-tile-band>`,
    html`<div class="brief-check">
  <p><button type="button" class="brief-button" id="check" hx-post="${base}/check" hx-swap="none" hx-sync="this:drop">Check for updates</button></p>
  <p id="check-status" class="brief-check__line" role="status">Last checked ${state.lastChecked}.</p>
  <div id="check-progress"></div>
</div>`,
    html`<div id="cards" class="brief-cards">${renderCards(state, { base })}</div>`,
  );
}

const toast = (tone, title, text) => partial({ target: 'sg-toast-region', swap: 'beforeend' }, sg('sg-toast', { tone }, html`<strong class="sg-toast-title">${title}</strong> ${text}`));

/** What one "Mark done" answers with: the card, the strip and a confirmation, in one response. */
export function renderHandled(state, item, { base = '/brief', already = false } = {}) {
  return fragments(
    partial({ target: `#item-${slug(item.id)}`, swap: 'outerMorph' }, renderCard({ ...item, status: 'handled' }, { base, focus: true })),
    partial({ target: '#stats', swap: 'outerMorph' }, renderStats(state)),
    already ? toast('info', 'Already done', item.title) : toast('success', 'Marked done', item.title),
  );
}

/** One event of a check: the bar, the line under the button, and whatever else changed. */
export function checkEvent({ value, say, state, added, base = '/brief' }) {
  return sseEvent({
    data: fragments(
      partial({ target: '#check-progress', swap: 'outerMorph' }, renderProgress(value)),
      partial({ target: '#check-status', swap: 'innerHTML' }, renderStatus(say)),
      added ? partial({ target: '#cards', swap: 'innerMorph' }, renderCards(state, { base })) : '',
      added ? partial({ target: '#stats', swap: 'outerMorph' }, renderStats(state)) : '',
    ),
  });
}

// ── the edge: routes, store, delay ──────────────────────────────────────────────

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const page = (body, status = 200, extra = {}) => new Response(String(body), { status, headers: { 'content-type': 'text/html; charset=utf-8', ...extra } });

/**
 * The fetch handler. `store` has get() and set(state), each sync or async. `delay(ms)` is awaited between
 * stream events; a test passes one that returns at once. `base` is where the routes are mounted.
 *
 *   GET  {base}                      the whole region
 *   POST {base}/items/{id}/handled   hx-partials: the card, the strip, a toast
 *   POST {base}/check                text/event-stream: the bar, the list with its new card, the strip, a closing line
 */
export function createBriefHandler({ store, delay = wait, stepMs = 600, base = '/brief' } = {}) {
  if (!store || typeof store.get !== 'function' || typeof store.set !== 'function') throw new TypeError('createBriefHandler needs a store with get() and set()');
  const notAllowed = allow => new Response('Method not allowed', { status: 405, headers: { allow: allow.join(', '), 'content-type': 'text/plain; charset=utf-8' } });

  return async function fetch(request) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path !== base && !path.startsWith(`${base}/`)) return page(html`<p>Nothing at ${url.pathname}.</p>`, 404);
    const rest = path.slice(base.length);

    if (rest === '') {
      if (method !== 'GET') return notAllowed(['GET']);
      return page(renderBrief(await store.get(), { base }));
    }

    const handled = rest.match(/^\/items\/([^/]+)\/handled$/);
    if (handled) {
      if (method !== 'POST') return notAllowed(['POST']);
      let id;
      try { id = decodeURIComponent(handled[1]); } catch { id = ''; } // a malformed escape is an item that is not there
      const state = await store.get();
      const result = markHandled(state, id);
      // htmx 4 swaps a 404 body like any other, so errors render inside a toast
      if (!result.found) return page(fragments(toast('error', 'Item not found', 'Reload the brief to view the latest items.')), 404);
      if (!result.already) await store.set(result.state);
      const item = result.state.items.find(i => i.id === id);
      return page(renderHandled(result.state, item, { base, already: result.already }));
    }

    if (rest === '/check') {
      if (method !== 'POST') return notAllowed(['POST']);
      async function* events() {
        yield checkEvent({ value: 0.25, say: 'Checking shared inbox.', base });
        await delay(stepMs);
        yield checkEvent({ value: 0.6, say: 'Reading bank statement.', base });
        await delay(stepMs);
        const { state, added } = applyCheck(await store.get());
        await store.set(state);
        yield checkEvent({ value: 0.85, say: added ? `Found a new order: ${added.title}.` : 'No updates in the inbox.', state, added, base });
        await delay(stepMs);
        yield checkEvent({ value: 1, say: added ? 'Checked just now. 1 new item.' : 'Checked just now. No updates since the last check.', base });
      }
      return new Response(sseStream(events()), { status: 200, headers: sseHeaders() });
    }

    return page(html`<p>Nothing at ${url.pathname}.</p>`, 404);
  };
}
