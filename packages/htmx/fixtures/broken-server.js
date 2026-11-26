// A deliberately broken copy of htmx.server.js, for htmx.fixtures.test.js: the server tests must go red
// against it. Each fault is one planted edit on the real source, and plant() throws if its needle is
// missing, so a fault can never silently stop being planted. Never import this from the adapter.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

let src = readFileSync(fileURLToPath(new URL('../htmx.server.js', import.meta.url)), 'utf8');
const plant = (needle, replacement) => {
  if (!src.includes(needle)) throw new Error(`broken-server: needle not found, the fault is not planted: ${needle}`);
  src = src.replace(needle, replacement);
};

// fault 1: text is not escaped
plant("export const escapeText = value => String(value ?? '').replace(/[&<>]/g, c => TEXT[c]);", "export const escapeText = value => String(value ?? '');");
// fault 2: the attribute escape forgets double quotes
plant("/[&<>\"'`]/g, c => ATTR[c]", "/[&<>'`]/g, c => ATTR[c]");
// fault 3: event-handler attributes are allowed
plant("if (/^on/i.test(name)) throw", "if (false) throw");
// fault 4: a swap is not checked
plant("if (!SWAP.test(swap)) throw", "if (false) throw");
// fault 5: a multi-line event is written as one data line
plant(String.raw`for (const line of content(data).split(/\r\n|\r|\n/)) lines.push(`+'`data: ${line}`);', 'lines.push(`data: ${content(data)}`);');
// fault 6: a line break is allowed in an event name
plant(String.raw`if (/[\r\n\0]/.test(s)) throw`, 'if (false) throw');
// fault 8: an array is placed without escaping its plain items (the 2026-11-06 review's B1)
plant("Array.isArray(v) ? v.map(place).join('') : isSafe(v)", "Array.isArray(v) ? v.map(x => isSafe(x) ? x.value : String(x)).join('') : isSafe(v)");
// fault 9: false prints "false"
plant("v == null || v === false ? ''", "v == null ? ''");
// fault 10: hx-on attributes are allowed (S1)
plant("if (HX_ON.test(name)) throw", "if (false) throw");
// fault 11: a js: prefix in an hx-* value is allowed (S1)
plant("if (JS_PREFIX.test(v)) throw", "if (false) throw");
// fault 12: a [filter] in hx-trigger is allowed (S1)
plant("if (HX_TRIGGER.test(name) && v.includes('[')) throw", "if (false) throw");
// fault 13: Safe is matched by instanceof again (P4)
plant("v != null && typeof v === 'object' && v[BRAND] === true && typeof v.value === 'string'", "v instanceof Safe");
// fault 14: a script URL in href, action or formaction is allowed (S1b)
plant("if (value !== true && URL_ATTR.test(name)", "if (false && URL_ATTR.test(name)");
// fault 7: work at module scope
src += '\nexport const startedAt = Date.now();\n';

export const { Safe, raw, escapeText, escapeAttr, attrs, content, sg, html, partial, fragments, sseEvent, sseKeepAlive, sseHeaders, sseStream } =
  await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
