// Rewrites the finished receipts in demo.html from the fixtures, so the page reads the same with scripts off as with them.
//
//   node packages/components/receipt/fixtures/render-demo.mjs          rewrite
//   node packages/components/receipt/fixtures/render-demo.mjs --check  exit 1 if demo.html is out of date
//
// receipt.test.js runs the same comparison, so a changed fixture or core fails there until this has been run.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { receiptModel, receiptMarkup } from '../receipt.core.js';

const dir = new URL('../', import.meta.url);
const read = f => readFileSync(fileURLToPath(new URL(f, dir)), 'utf8');
const fixtures = JSON.parse(read('fixtures/receipts.json'));
export const RECEIPTS = Object.fromEntries(Object.entries(fixtures).map(([k, v]) => [k, receiptMarkup(receiptModel(v))]));
export function render(html) {
  for (const [name, markup] of Object.entries(RECEIPTS)) html = html.replace(new RegExp(`(<!--rc:${name}-->)[\\s\\S]*?(<!--/rc:${name}-->)`), (_, a, b) => a + markup + b);
  return html;
}
if (process.argv[1]?.endsWith('render-demo.mjs')) {
  const now = read('demo.html'), next = render(now);
  if (process.argv.includes('--check')) { if (now !== next) { console.error('demo.html is out of date: run node packages/components/receipt/fixtures/render-demo.mjs'); process.exit(1); } }
  else { writeFileSync(fileURLToPath(new URL('demo.html', dir)), next); console.log('demo.html written'); }
}
