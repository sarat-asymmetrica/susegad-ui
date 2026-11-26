// outcome: one-tap chips over a native radio group. Pure; runs in Node.
//
//   parseOptions(text | array)           -> [{ value, label }]
//   outcomeModel({ options, name, legend, quiet, value }) -> { ok, name, legend, options, quietValue } | { ok:false, line }
//   markup(model)                        -> the same fieldset as an HTML string (for a server; every string escaped)
//
// The quiet option ("nothing happened") is a fact about the data, never about the drawing: it carries `quiet: true`
// and nothing else. No option has a tone, a class or a colour, so no renderer can be asked to make one good or bad.
// Text is data: labels and legends come back untouched, the element sets them with textContent, and `markup` escapes.

export const DEFAULT_LEGEND = 'Outcome';
export const DEFAULT_NAME = 'outcome';
export const INCOMPLETE = 'At least two options are required.';

const fold = s => String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A form value from a label: letters and digits of any script joined by hyphens; `option-N` when nothing is left. */
export function valueOf(label, n = 1) {
  const v = fold(label).replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '');
  return v || `option-${n}`;
}

/** Options from a string (one per line, or split by "|"), or an array of strings and { value, label }. Values never collide. */
export function parseOptions(input) {
  const raw = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/\r?\n|\|/) : [];
  const seen = new Map(), out = [];
  for (const item of raw) {
    const label = String(typeof item === 'object' && item ? item.label ?? '' : item ?? '').trim();
    if (!label) continue;
    let value = typeof item === 'object' && item && String(item.value ?? '').trim() ? String(item.value).trim() : valueOf(label, out.length + 1);
    const n = (seen.get(value) ?? 0) + 1;
    seen.set(value, n);
    if (n > 1) value = `${value}-${n}`;
    out.push({ value, label });
  }
  return out;
}

export function outcomeModel({ options, name, legend, quiet, value } = {}) {
  const list = parseOptions(options);
  if (list.length < 2) return { ok: false, line: INCOMPLETE };
  const q = typeof quiet === 'string' && quiet.trim() ? fold(quiet.trim()) : null;
  const hit = q ? list.find(o => fold(o.value) === q) ?? list.find(o => fold(o.label) === q) : null;
  const chosen = value != null && list.some(o => o.value === String(value)) ? String(value) : null;
  return {
    ok: true,
    name: String(name ?? '').trim() || DEFAULT_NAME,
    legend: String(legend ?? '').trim() || DEFAULT_LEGEND,
    quietValue: hit?.value ?? null,
    options: list.map((o, i) => ({ value: o.value, label: o.label, id: `o${i + 1}`, quiet: o === hit, checked: o.value === chosen })),
  };
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** The fieldset a page without JavaScript needs, as a string. `uid` keeps ids unique when several are on a page. */
export function markup(model, uid = 'sgo') {
  if (!model.ok) return `<p>${esc(model.line)}</p>`;
  const chips = model.options.map(o =>
    `<label class="sg-outcome-chip"${o.quiet ? ' data-quiet' : ''}><input type="radio" name="${esc(model.name)}" value="${esc(o.value)}" id="${esc(uid)}-${o.id}"${o.checked ? ' checked' : ''}><span class="sg-outcome-text">${esc(o.label)}</span></label>`);
  return `<fieldset><legend>${esc(model.legend)}</legend>${chips.join('')}</fieldset>`;
}
