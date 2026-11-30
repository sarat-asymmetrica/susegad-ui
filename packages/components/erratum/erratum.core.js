// erratum: a correction slip pinned over a page. Pure; runs in Node.
export const HEAD = 'Correction';
export const LABELS = { said: 'Previously stated', true: 'Corrected to', why: 'Reason', changes: 'Impact', by: 'Issued by' };
export const READ = 'Mark as read';
export const SHOW = 'Show the correction';
export const INCOMPLETE = 'Correction incomplete; displaying original text.';
export const FIELDS = ['said', 'true', 'why', 'changes', 'by', 'date'];

const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?$/;
export function dateOf(value) {
  if (typeof value !== 'string') return '';
  const m = value.trim().match(ISO);
  if (!m) return '';
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const p = new Date(Date.UTC(y, mo - 1, d));
  if (p.getUTCFullYear() !== y || p.getUTCMonth() !== mo - 1 || p.getUTCDate() !== d) return '';
  return `${m[1]}-${m[2]}-${m[3]}`;
}
export function onDate(value) {
  const t = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(t.getTime())) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).formatToParts(t).map(x => [x.type, x.value]));
  return `${p.day} ${p.month} ${p.year}`;
}

export const variantOf = v => (String(v ?? '').trim().toLowerCase() === 'public' ? 'public' : 'page');
const stop = s => (/[.!?]$/.test(s) ? s : `${s}.`);
const text = v => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());

export function erratumModel(input) {
  const w = input?.window ? ` (${input.window})` : '';
  const n = input && !input.said && (input.printed != null || input.corrected != null)
    ? { ...input, said: input.printed, true: input.corrected, why: input.why ?? (input.lineKey ? `Line ${input.lineKey}${w} updated.` : ''), changes: input.changes ?? (input.lineKey ? `Replaces printed figure for ${input.lineKey}${w}.` : ''), by: input.by ?? 'Published correction', date: input.date ?? '' }
    : input;
  const f = Object.fromEntries(FIELDS.map(k => [k, text(n?.[k])]));
  const iso = dateOf(f.date);
  const variant = variantOf(n?.variant);
  const missing = FIELDS.filter(k => (k === 'date' ? !iso : !f[k]));
  const dateText = onDate(iso);
  const view = {
    variant,
    head: HEAD,
    rows: ['said', 'true', 'why', 'changes'].map(key => ({ key, label: LABELS[key], text: f[key] })),
    by: { label: LABELS.by, name: f.by, date: iso, dateText },
    compact: `${HEAD}, ${dateText}: ${f.true}`,
    read: variant === 'public' ? null : READ,
    show: SHOW,
    announcement: variant === 'public' ? '' : `${HEAD}: ${stop(f.true)} Previously stated: ${f.said}`,
  };
  return missing.length ? { ok: false, reason: 'incomplete', missing, line: INCOMPLETE, view } : { ok: true, reason: null, missing: [], line: '', view };
}

export function createOnce(say) {
  const told = new Set();
  return {
    offer(model) {
      const msg = model?.ok ? model.view.announcement : '';
      if (!msg) return false;
      const key = `${model.view.by.date}|${msg}`;
      if (told.has(key)) return false;
      told.add(key);
      say(msg);
      return true;
    },
  };
}
