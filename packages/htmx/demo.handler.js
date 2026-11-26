// The demo's "server": plain data in, Susegad markup out, written with htmx.server.js only.
// It touches no DOM and no network (the stream only waits between events), so the same file runs in the
// demo page, in Node tests, and as the shape of a Cloudflare Worker's handler. demo.js stands it behind a
// stubbed transport.

import { sg, html, partial, fragments, sseEvent, sseHeaders, sseStream } from './htmx.server.js';

export const initialState = () => ({
  changes: 0,
  progress: 0.4,
  who: 'Sarat',
  invoices: [
    { buyer: "St. Anne's convent kitchen", due: 38500 },
    { buyer: 'Furtado & Sons, Aldona', due: 12000 },
    { buyer: 'Café <Ponda> "Chai Stop"', due: 4500 }, // data that would break a page that did not escape it
  ],
});

const rupees = n => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** The inside of #app: every piece the demo shows, built from the state. */
export function renderApp(state) {
  const { changes, progress, who, invoices } = state;
  const pct = Math.round(progress * 100);
  const rows = invoices.map(i => html`<tr><td>${i.buyer}</td><td data-money="${i.due}">${rupees(i.due)}</td></tr>`);
  return fragments(
    html`<header id="strip">
  ${sg('sg-progress', { id: 'sync', label: 'Syncing the ledger' }, html`<progress value="${progress}" max="1">${pct}%</progress>`)}
  <p id="count">${changes === 1 ? '1 change today' : `${changes} changes today`}</p>
</header>`,
    html`<sg-tabs id="tabs">
  <nav aria-label="Ledger views">
    <ul>
      <li><a href="#overview">Overview</a></li>
      <li><a href="#invoices">Invoices</a></li>
      <li><a href="#notes">Notes</a></li>
    </ul>
  </nav>
  <section id="overview"><h2>Overview</h2><p id="overview-text">${changes === 0 ? 'Not updated yet.' : changes === 1 ? 'Updated once.' : `Updated ${changes} times.`}</p></section>
  <section id="invoices"><h2>Invoices</h2><p id="invoices-text">${invoices.length} open.</p></section>
  <section id="notes"><h2>Notes</h2><p>Nothing yet.</p></section>
</sg-tabs>`,
    html`<aside id="neighbour"><p>Beside the tabs: change ${changes}.</p></aside>`,
    html`<p><button id="opener" type="button" commandfor="ask-dialog" command="show-modal">Ask the house</button></p>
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
</sg-dialog>`,
    html`<sg-field id="who-field">
  <label for="who">Your name</label>
  <input id="who" name="who" value="${who}">
</sg-field>`,
    html`<sg-data-table id="ledger">
  <table>
    <caption>Open invoices</caption>
    <thead><tr><th scope="col" data-sort="buyer">Buyer</th><th scope="col" data-sort="due" data-money-col>Due</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</sg-data-table>`,
    html`<sg-scene id="sc" name="kolam" progress="${progress}"><h2>Season ledger</h2><p>${invoices.length} invoices</p></sg-scene>`,
  );
}

const ok = body => ({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: String(body) });

/**
 * Answer one request. `state` is changed in place (the demo keeps it in memory). Returns
 * { status, headers, body } where body is a string or, for the stream, a ReadableStream.
 */
export function handle({ method, path, state }) {
  if (method === 'GET' && path === '/demo/refresh') {
    state.changes += 1;
    state.progress = Math.min(1, state.progress + 0.1);
    return ok(renderApp(state));
  }
  if (method === 'POST' && path === '/demo/invoice') {
    state.changes += 1;
    state.invoices.push({ buyer: `New buyer ${state.invoices.length + 1}`, due: 1000 * (state.invoices.length + 1) });
    return ok(renderApp(state));
  }
  if (method === 'POST' && path === '/demo/sync') {
    const steps = [['Reading the bank file', 0.55], ['Matching 12 receipts', 0.8], ['Ledger up to date', 1]];
    async function* events() {
      for (const [say, value] of steps) {
        yield sseEvent({
          data: fragments(
            partial({ target: '#sync progress', swap: 'outerMorph' }, html`<progress value="${value}" max="1">${Math.round(value * 100)}%</progress>`),
            partial({ target: '#count' }, say),
          ),
        });
        await new Promise(r => setTimeout(r, 450));
      }
      state.progress = 1;
    }
    return { status: 200, headers: sseHeaders(), body: sseStream(events()) };
  }
  return { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' }, body: String(html`<p>Nothing at ${path}.</p>`) };
}
