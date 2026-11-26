// Server helpers for htmx 4 pages built from Susegad pieces. Pure functions over strings: no DOM, no
// network, no clock, no randomness, and nothing runs when the module loads, so it imports cleanly in
// Node and in a Cloudflare Worker (where random work at module scope crashes the import).
//
//   import { sg, html, partial, sseEvent } from './htmx.server.js';
//   const card = sg('sg-progress', { label: 'Syncing' }, html`<progress value="${0.4}" max="1">40%</progress>`);
//   partial({ target: '#sync', swap: 'outerMorph' }, card)   // <hx-partial hx-target="#sync" hx-swap="outerMorph">…
//   sseEvent({ data: partial(…) })                            // one event for a POST that streams text/event-stream
//
// Everything that reaches the page as text or an attribute value is escaped. HTML you built from these
// helpers travels as a Safe value, so it is never escaped twice; a plain string is always data.

const BRAND = Symbol.for('susegad.safe');
const TEXT = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const ATTR = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

/** Markup that is already safe to place in a page. Made only by raw(), sg(), html`` and partial(). */
export class Safe {
  constructor(value) { this.value = String(value); }
  toString() { return this.value; }
  get [BRAND]() { return true; }
}

/** Mark a string as trusted markup. Only for markup you wrote or built with these helpers, never for user data. */
export const raw = value => new Safe(value);

// Recognised by a registered-symbol brand, not instanceof, so two copies of this module in one bundle do not escape each other's markup.
const isSafe = v => v != null && typeof v === 'object' && v[BRAND] === true && typeof v.value === 'string';

/** Text for element content: & < > escaped. */
export const escapeText = value => String(value ?? '').replace(/[&<>]/g, c => TEXT[c]);

/** Text for a double- or single-quoted attribute value (not for an unquoted one; always write the quotes): & < > " ' ` escaped. */
export const escapeAttr = value => String(value ?? '').replace(/[&<>"'`]/g, c => ATTR[c]);

// Names are never escaped, they are refused: an attribute or tag name with a space, quote, slash or angle bracket would change the markup.
const TAG = /^sg-[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const ATTR_NAME = /^[a-zA-Z_:][-a-zA-Z0-9_:.]*$/;

// Where htmx 4.0.1 runs a string from the page as script (read in htmx.js and hx-sse.js, see the docs):
//   hx-on, hx-on:<event>, hx-on-<event>, hx-on::<event> (any spelling after the prefix, with or without data-)
//   a value starting js: or javascript: on hx-get/post/put/patch/delete/action (the request), hx-confirm, hx-vals, hx-headers
//   a bracketed filter in hx-trigger: click[expression]
//   a value starting js: or javascript: on href, action or formaction of a boosted element (the request action, htmx.js:347 and 518)
// Attribute names and values are untrusted here (a layout written by a model reaches this function), so
// each of those places is refused rather than escaped: escaping cannot make script safe.
const HX_ON = /^(?:data-)?hx-on/i;
const HX_NAME = /^(?:data-)?hx-/i;
const HX_TRIGGER = /^(?:data-)?hx-trigger(?::|$)/i;
const JS_PREFIX = /^\s*(?:js|javascript):/i;
// href, action and formaction: refused with or without hx-boost (an ancestor can boost). A browser drops tabs and newlines inside a scheme, so those are removed before the test.
// vbscript: and data:text/html are refused as well: an old engine runs the first, and the second is a navigation to attacker HTML.
const URL_ATTR = /^(?:href|action|formaction)$/i;
const SCRIPT_URL = /^[\s\0-\x1f]*(?:(?:js|javascript|vbscript):|data:\s*text\/html)/i;

/**
 * Attributes as a string. A value of true gives a bare attribute (`hidden`); false, null and undefined
 * leave it out; numbers and strings are escaped. Refused (TypeError), because they are script:
 * names starting with `on`; every `hx-on` spelling (`hx-on:click`, `hx-on-click`, `data-hx-on::after-request`);
 * an `hx-*` value that starts with `js:` or `javascript:`; an `href`, `action` or `formaction` that starts with
 * `js:`, `javascript:`, `vbscript:` or `data:text/html` (htmx runs the first two on a boosted element); and an `hx-trigger` with a `[filter]`.
 */
export function attrs(map = {}) {
  let out = '';
  for (const [name, value] of Object.entries(map)) {
    if (value === false || value == null) continue;
    if (!ATTR_NAME.test(name)) throw new TypeError(`attribute name not allowed: ${JSON.stringify(name)}`);
    if (/^on/i.test(name)) throw new TypeError(`event-handler attribute not allowed: ${name}`);
    if (HX_ON.test(name)) throw new TypeError(`hx-on attribute not allowed, htmx runs it as script: ${name}`);
    if (value !== true && HX_NAME.test(name)) {
      const v = String(value);
      if (JS_PREFIX.test(v)) throw new TypeError(`${name}: a value starting with js: or javascript: is script to htmx and is not allowed`);
      if (HX_TRIGGER.test(name) && v.includes('[')) throw new TypeError(`${name}: a [filter] in hx-trigger is script to htmx and is not allowed`);
    }
    if (value !== true && URL_ATTR.test(name) && SCRIPT_URL.test(String(value).replace(/[\t\n\r]/g, ''))) throw new TypeError(`${name}: a script URL (js:, javascript:, vbscript:, data:text/html) is not allowed`);
    out += value === true ? ` ${name}` : ` ${name}="${escapeAttr(value)}"`;
  }
  return out;
}

/** Children as a string: a Safe value passes through, an array is joined, anything else is text and is escaped. */
export function content(children) {
  if (children == null || children === false) return '';
  if (Array.isArray(children)) return children.map(content).join('');
  return isSafe(children) ? children.value : escapeText(children);
}

/**
 * One Susegad element as a Safe string. `tag` must be an sg-* name. A child that sets `slot` is the
 * caller's to write: pass it as markup, e.g. html`<span slot="title">${title}</span>`.
 *
 *   sg('sg-progress', { label: 'Syncing' }, html`<progress value="${0.4}" max="1">40%</progress>`)
 */
export function sg(tag, attributes = {}, ...children) {
  if (!TAG.test(tag)) throw new TypeError(`not a Susegad tag: ${JSON.stringify(tag)}`);
  return new Safe(`<${tag}${attrs(attributes)}>${content(children)}</${tag}>`);
}

/**
 * A tagged template: the literal parts are markup you wrote, every ${value} is data and is escaped
 * (as text; inside an attribute value the same escaping keeps it inside the quotes). A Safe value
 * or an array of them is placed as it is (any plain item in an array is escaped, in text or in an attribute).
 * `false`, `null` and `undefined` print nothing, so `${cond && html`<li>…</li>`}` works. Put values only in element content or inside quotes.
 */
export function html(strings, ...values) {
  // One rule at every depth: a Safe leaf is placed as it is, nothing/false prints nothing, any other leaf
  // is data and takes the attribute escape (a superset of the text one), so an array is safe in a quote.
  const place = v => Array.isArray(v) ? v.map(place).join('') : isSafe(v) ? v.value : v == null || v === false ? '' : escapeAttr(v);
  let out = strings[0];
  values.forEach((v, i) => { out += place(v) + strings[i + 1]; });
  return new Safe(out);
}

// The swap styles htmx 4 knows, plus the modifiers it reads after the style (`outerMorph swap:100ms`, `innerHTML scroll:top`).
const SWAP = /^(?:innerHTML|outerHTML|innerMorph|outerMorph|outerSync|textContent|beforebegin|afterbegin|beforeend|afterend|before|after|prepend|append|delete|none)(?: [a-zA-Z][a-zA-Z0-9:.#\-_\[\] ]*)?$/;

/**
 * An `<hx-partial>` envelope: htmx 4 swaps its content into `target` with `swap`. The same envelope
 * works in a normal response and inside a server-sent event. `target` is any CSS selector; it is
 * escaped as an attribute, so a hostile selector cannot leave its quotes.
 */
export function partial({ target, swap = 'innerHTML' } = {}, ...children) {
  if (typeof target !== 'string' || !target.trim()) throw new TypeError('partial needs a target selector');
  if (/[\x00-\x1f\x7f]/.test(target)) throw new TypeError('a target selector may not contain control characters');
  if (!SWAP.test(swap)) throw new TypeError(`not an htmx swap: ${JSON.stringify(swap)}`);
  return new Safe(`<hx-partial${attrs({ 'hx-target': target, 'hx-swap': swap })}>${content(children)}</hx-partial>`);
}

/** Several partials, or any markup, in one response body. */
export const fragments = (...parts) => new Safe(content(parts));

/**
 * One server-sent event as the text to write to the stream. `data` is split on line breaks into one
 * `data:` line each, which is what the format requires and what keeps a newline in your markup from
 * ending the event early. `event` and `id` may not contain a line break (that would let data start a
 * field of its own); `retry` must be a whole number of milliseconds. htmx 4 swaps an event with no
 * `event` name; a named event is dispatched on the page as a DOM event instead.
 */
export function sseEvent({ data = '', event, id, retry } = {}) {
  const lines = [];
  const oneLine = (field, v) => {
    const s = String(v);
    if (/[\r\n\0]/.test(s)) throw new TypeError(`${field} may not contain a line break`);
    lines.push(`${field}: ${s}`);
  };
  if (event != null) oneLine('event', event);
  if (id != null) oneLine('id', id);
  if (retry != null) {
    if (!Number.isInteger(retry) || retry < 0) throw new TypeError('retry must be a whole number of milliseconds');
    lines.push(`retry: ${retry}`);
  }
  for (const line of content(data).split(/\r\n|\r|\n/)) lines.push(`data: ${line}`);
  return `${lines.join('\n')}\n\n`;
}

/** A comment line that keeps a quiet connection open through proxies. */
export const sseKeepAlive = (note = 'keep-alive') => `: ${String(note).replace(/[\r\n]/g, ' ')}\n\n`;

/** Headers for a response that streams events: pass them to `new Response(stream, { headers })`. */
export const sseHeaders = () => ({
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-cache, no-transform',
  'x-accel-buffering': 'no',
});

/**
 * A ReadableStream of events from an async iterable of sseEvent() strings, for Node 18+ and Workers.
 * Nothing is read until the response is consumed.
 */
export function sseStream(events, { encoder = new TextEncoder() } = {}) {
  const it = events[Symbol.asyncIterator]?.() ?? events[Symbol.iterator]();
  return new ReadableStream({
    async pull(controller) {
      const { value, done } = await it.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(value));
    },
    async cancel() { await it.return?.(); },
  });
}
