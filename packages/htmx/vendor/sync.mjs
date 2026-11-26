// Copies the pinned htmx build into this folder, so the demo runs with no server and no node_modules:
//   node packages/htmx/vendor/sync.mjs
// The adapter itself never bundles htmx (it is a peer). This copy is for the demo page and the checks only.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const PINNED = '4.0.1';
const dist = 'node_modules/htmx.org/dist';
const version = JSON.parse(readFileSync('node_modules/htmx.org/package.json', 'utf8')).version;
if (version !== PINNED) throw new Error(`htmx.org ${version} is installed; the vendored copy is pinned at ${PINNED}`);

const files = [['htmx.min.js', 'htmx.min.js'], ['ext/hx-sse.min.js', 'hx-sse.min.js']];
const lines = [];
for (const [from, to] of files) {
  copyFileSync(`${dist}/${from}`, `packages/htmx/vendor/${to}`);
  const bytes = readFileSync(`packages/htmx/vendor/${to}`);
  lines.push(`- \`${to}\`: ${bytes.length} bytes, sha256 \`${createHash('sha256').update(bytes).digest('hex')}\``);
}
copyFileSync('node_modules/htmx.org/LICENSE', 'packages/htmx/vendor/LICENSE');
writeFileSync('packages/htmx/vendor/PROVENANCE.md', `# Where these files come from

htmx ${PINNED} (Zero-Clause BSD, see LICENSE), copied unchanged from the npm package \`htmx.org@${PINNED}\` (dist-tag \`next\`, published 1 November 2026) by \`node packages/htmx/vendor/sync.mjs\`.

${lines.join('\n')}

They exist so the demo page and the adapter's checks run with no server and no \`node_modules\`. The adapter does not import or bundle them: htmx is a peer of \`@susegad/htmx\`, and a project loads its own copy.
`);
console.log(lines.join('\n'));
