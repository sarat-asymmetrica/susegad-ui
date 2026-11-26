// The booking quote as words and figures, pure. Every number comes from the
// booking kernels' quote(); this only groups the nights and says what the
// figures are, including which ones are not settled yet.

import { RATES } from '../../kernels/booking/rates.js';
import { quote, rupees } from '../../kernels/booking/pricing.js';
import { shortDate, diffDays } from '../../kernels/booking/dates.js';
import { digitsOf } from '../../components/otp/otp.core.js';

/** UI copy for pricing quotes and reservation holds. */
export const STRINGS = {
  empty: 'Select your dates to see pricing.',
  half: d => `Arriving ${d}. Select your departure date to see pricing.`,
  stay: (a, d, n) => `${a} to ${d}, ${n} ${n === 1 ? 'night' : 'nights'}`,
  guests: n => `${n} ${n === 1 ? 'guest' : 'guests'}`,
  weeknight: n => (n === 1 ? 'weeknight' : 'weeknights'),
  weekend: n => (n === 1 ? 'Friday or Saturday night' : 'Friday and Saturday nights'),
  times: (n, rate) => `${n} × ${rupees(rate)}`,
  subtotal: 'Rooms',
  gst: rate => `GST (${Math.round(rate * 100)}%)`,
  noGst: 'GST',
  noGstWhy: 'None below ₹7,500/night',
  total: 'Total',
  deposit: 'Refundable deposit',
  gstExclusive: 'Rates exclude GST, itemised separately.',
  gstInclusive: 'Rates include GST; the tax share is itemised separately.',
  provisional: 'Rates and deposit are provisional and may change before bookings open.',
  prototype: 'Demo mode: holding dates here reserves nothing and charges nothing.',
  held: 'Held',
  // Second line of the stamp in demo mode; remove in production
  heldDetail: 'Demo',
  heldMessage: (stay, guests, room) => `${stay}, ${guests}, ${room}. Demo mode: no reservation or charge was made.`,
  refused: 'Unavailable for selected dates',
  noScriptPrice: 'The host will confirm pricing in their reply.',
  minimumStays: 'Minimum stay is 3 nights (4 nights over Christmas week).',
  roomOnly: room => `Standard rates cover the whole house. The host will confirm pricing for ${room} in their reply.`,
  breakfast: 'Breakfast is arranged directly with the host and is not included in this total.',
  noScript: 'With JavaScript disabled, this form submits without saving your details; live pricing and holds require JavaScript.',
};

/**
 * The rooms, as the house names them. Only the whole house is on the rate card.
 * UNVERIFIED: the room names and where each room is are on the owner's list to
 * confirm. The labels say no more than the Portuguese words themselves (sotão,
 * the space under the roof; balcão, the front porch; quintal, the back yard).
 */
export const ROOMS = {
  whole: { name: 'the whole house', label: 'The whole house' },
  sotao: { name: 'the Sotão', label: 'Sotão, under the roof' },
  balcao: { name: 'the Balcão', label: 'Balcão, at the front of the house' },
  quintal: { name: 'the Quintal', label: 'Quintal, at the back of the house' },
};

/**
 * The quote for a stay, ready to show: grouped lines, GST on its own line,
 * the total, the deposit, and whether any of it is provisional.
 * @param {string|null} arrival @param {string|null} departure @param {number} guests @param {any} [rates]
 */
export function quoteView(arrival, departure, guests = 2, rates = RATES, room = 'whole') {
  if (!arrival) return { state: 'empty', message: STRINGS.empty };
  if (!departure) return { state: 'half', message: STRINGS.half(shortDate(arrival)) };
  const r = ROOMS[room] ?? ROOMS.whole;
  if (r !== ROOMS.whole) {
    // no figure the card does not have: a single room is priced by the house, not here
    const q = quote(arrival, departure, rates);
    return { state: 'room', ok: q.ok, reasons: q.reasons, stay: STRINGS.stay(shortDate(arrival), shortDate(departure), diffDays(arrival, departure)), guests: STRINGS.guests(guests), room: r.name, message: STRINGS.roomOnly(r.name) };
  }
  const q = quote(arrival, departure, rates);
  const groups = new Map();
  for (const n of q.nights) {
    const key = `${n.band}|${n.weekend}|${n.rate}`;
    const g = groups.get(key) ?? { label: n.label, weekend: n.weekend, rate: n.rate, count: 0, provisional: n.provisional };
    g.count++;
    groups.set(key, g);
  }
  const lines = [...groups.values()].map(g => ({
    label: `${g.label}, ${g.count} ${g.weekend ? STRINGS.weekend(g.count) : STRINGS.weeknight(g.count)}`,
    detail: STRINGS.times(g.count, g.rate),
    amount: rupees(g.count * g.rate),
    provisional: g.provisional,
  }));
  const n = diffDays(arrival, departure);
  return {
    state: q.ok ? 'ok' : 'refused',
    ok: q.ok,
    reasons: q.reasons,
    stay: STRINGS.stay(shortDate(arrival), shortDate(departure), n),
    guests: STRINGS.guests(guests),
    room: r.name,
    lines,
    subtotal: { label: STRINGS.subtotal, amount: rupees(q.subtotal) },
    gst: q.gst ? { label: STRINGS.gst(q.gstRate), amount: rupees(q.gst) } : { label: STRINGS.noGst, amount: STRINGS.noGstWhy },
    total: { label: STRINGS.total, amount: rupees(q.total), value: q.total },
    deposit: { label: STRINGS.deposit, amount: rupees(q.deposit), provisional: !!rates.deposit.provisional },
    gstNote: q.gstMode === 'inclusive' ? STRINGS.gstInclusive : STRINGS.gstExclusive,
    provisional: q.provisional || !!rates.deposit.provisional,
  };
}

/** The Held stamp's words for a stay. */
export const heldMessage = (v) => STRINGS.heldMessage(v.stay, v.guests, v.room ?? ROOMS.whole.name);

// ── the phone code (the demo's OTP) ──────────────────────────────────────

/** UI copy for phone verification. */
export const CODE_STRINGS = {
  send: 'Send code',
  resend: 'Resend code',
  label: phone => `Enter the 6-digit code sent to ${phone}`,
  sent: (phone, code) => `Demo mode: nothing is sent. Verification code for ${phone} is ${code}.`,
  mismatch: 'Incorrect verification code. Check and try again.',
  phoneFirst: 'Enter your mobile number first.',
  confirmFirst: 'Send a verification code to confirm this number.',
  verified: 'Mobile number verified.',
  noScript: 'With JavaScript disabled, your number is confirmed by reply.',
};

/** The six-digit code "sent" to a phone, seeded so a demo and its tests agree. */
export function codeFor(seed, phone, attempt = 1) {
  let h = 2166136261;
  for (const ch of `${seed}|${phone.replace(/\D/g, '')}|${attempt}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return String(h % 1000000).padStart(6, '0');
}

/** '482913' as people read it aloud: '482 913'. */
export const spaced = code => `${code.slice(0, 3)} ${code.slice(3)}`;

/** Digits typed in any script (Devanagari, Kannada, full width…), as ASCII: the OTP's own map. */
export const asciiDigits = text => digitsOf(text);

/** Does what was typed match the code that was sent? */
export const codeMatches = (typed, sent) => !!sent && asciiDigits(typed) === sent;
