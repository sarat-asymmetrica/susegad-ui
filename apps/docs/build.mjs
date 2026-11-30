// Builds the docs site into out/docs/, ready for any static host at any base path.
//
//   node apps/docs/build.mjs              build, then check the copy loads in a browser
//   node apps/docs/build.mjs --no-verify  build only
//
// No bundler. The library is plain ES modules with relative imports, so the
// build only has to:
//   1. copy the site's own files (not this script, check.mjs, the other checks or the README);
//   2. follow the import graph from those files into packages/ and copy every
//      module, stylesheet and asset it reaches, keeping the tree, so the
//      packages' own relative imports still resolve;
//   3. rewrite the site's `../../packages/` prefix to point at that copy;
//   4. write manifest.js with the scenes it found, so the built page never
//      probes the dev server;
//   5. take a poster of every piece (posters.mjs, cached) and generate the
//      index pages and one page per registry item (pages.mjs, site.core.js),
//      whose references join the import graph like any site file's.
// Every path stays relative, so out/docs works under / or /any/base/path/.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PACKAGES = path.join(ROOT, 'packages');
const TOOLS_HARNESS = path.join(ROOT, 'tools', 'harness');
// SG_DOCS_OUT builds somewhere else (a reviewer may be serving out/docs while a builder checks its own work)
const OUT = process.env.SG_DOCS_OUT ? path.resolve(process.env.SG_DOCS_OUT) : path.join(ROOT, 'out', 'docs');
const SKIP = new Set(['words', 'postcard.check.mjs', 'postcard-page.core.test.js', 'postcard-kit.core.test.js', 'postcard-email.mjs', 'postcard', 'build.mjs', 'check.mjs', 'site.check.mjs', 'hero.check.mjs', 'embed.check.mjs', 'door-shots.mjs', 'joined.mjs', 'door.check.mjs', 'door.core.test.js', 'npx.check.mjs', 'npx.core.test.js', 'pointers.check.mjs', 'pointers.core.test.js', 'private-list.mjs', 'header.check.mjs', 'ideas.html', 'pages.mjs', 'posters.mjs', 'posters.test.mjs', 'README.md']);
const rel = p => path.relative(ROOT, p).split(path.sep).join('/');

// ── what a file refers to ────────────────────────────────────────────
// Relative references in JS (static and literal dynamic imports, export-from,
// new URL(..., import.meta.url)), CSS (@import, url()) and HTML (src, href).
// Demo and recipe pages (registry entries) also carry root-absolute references
// (`/packages/...`, `/tools/harness/...`), since they are built to work at any
// depth once served at a host's root; the harness bootstrap (tools/harness/demo.js)
// also requests one such path as a plain string, not an import, so JS gets its
// own pattern for a quoted root-absolute asset path.
const REF_PATTERNS = {
  js: [
    /\b(?:import|export)\s[^'"`;]*?\sfrom\s*['"]([^'"]+)['"]/g,
    /\bimport\s*['"]([^'"]+)['"]/g,
    /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g,
    /new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g,
    /(['"])(\/[\w.-]+(?:\/[\w.-]+)*\.(?:css|js|mjs|json|woff2?|ttf|otf|png|jpe?g|svg|gif|webp))\1/g,
    // a runtime fetch() of the demo/recipe's own data (storybook-spread's story/spread.json)
    /\bfetch\(\s*['"]([^'"]+)['"]/g,
  ],
  css: [/@import\s+(?:url\()?\s*['"]?([^'")\s]+)['"]?\s*\)?/g, /url\(\s*['"]?([^'")]+)['"]?\s*\)/g],
  html: [
    /\b(?:src|href)\s*=\s*["']([^"']+)["']/g,
    // <sg-depth-photo depth="…" layers="…">: images it fetches itself (a file only
    // when the value names one, so a numeric depth="0.5" is not taken for a path)
    /\b(?:depth|layers)\s*=\s*["']([^"']+\.(?:png|jpe?g|webp|avif))["']/g,
  ],
};
const kindOf = file => (/\.m?js$/.test(file) ? 'js' : file.endsWith('.css') ? 'css' : /\.html?$/.test(file) ? 'html' : null);
// In JS a bare name is a package specifier; a leading `/` is root-absolute
// (resolved against `base`, not the file); anything else relative is resolved
// against the file's own directory.
const kindOfRef = (spec, kind) => {
  if (/^([a-z][a-z0-9+.-]*:|#)/i.test(spec)) return 'external'; // scheme (http:, data:, mailto:...) or a hash
  if (spec.startsWith('/')) return 'root';
  if (kind === 'js') return /^\.{1,2}\//.test(spec) ? 'relative' : 'external'; // bare specifier = package import
  return spec ? 'relative' : 'external';
};

function stripComments(src) {
  // a /** ... */ doc comment can show an import(...) as an example (core/component.js's
  // skins JSDoc does); it is prose, not code, so it refers to nothing on disk either
  // A whole-line // comment is prose too (stage3d.js shows an import map as an
  // example). Only whole lines, so a // inside a string mid-line (a URL) stays.
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

function refsOf(file, base = ROOT) {
  const kind = kindOf(file);
  if (!kind) return [];
  let src = fs.readFileSync(file, 'utf8');
  // an inline data: URI can hold url(...) of its own (an SVG filter); it refers to nothing on disk
  if (kind === 'css') src = src.replace(/url\(\s*"data:[^"]*"\s*\)|url\(\s*'data:[^']*'\s*\)/g, '');
  if (kind === 'js') src = stripComments(src);
  // markup shown as an example (<code>, <pre>, as the rendered docs are full of) is prose, not a reference
  if (kind === 'html') src = src.replace(/<pre\b[\s\S]*?<\/pre>|<code\b[\s\S]*?<\/code>/gi, '');
  // so is an attribute holding a data: URI (an inline SVG's own href='#id' and url(#id)); it refers to nothing on disk
  if (kind === 'html') src = src.replace(/=\s*"data:[^"]*"|=\s*'data:[^']*'/g, '=""');
  // Demo pages bootstrap their component with an inline `<script type="module">
  // import './x.js';</script>`, not a `<script src>`, so the module's body is
  // JS to scan too, not HTML: a classic (non-module) inline script has no
  // import syntax to speak of and is skipped.
  const blocks = kind === 'html'
    ? [{ text: src, kind: 'html' }, ...[...src.matchAll(/<script\b[^>]*\btype=["']module["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m => ({ text: stripComments(m[1]), kind: 'js' }))]
    : [{ text: src, kind }];
  // An import map's addresses are fetched like any import, so they must ship
  // too: a map into /node_modules/ loads under tools/serve.mjs and 404s on the site.
  if (kind === 'html') for (const m of src.matchAll(/<script\b[^>]*\btype=["']importmap["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const map = JSON.parse(m[1]);
    const addrs = [...Object.values(map.imports ?? {}), ...Object.values(map.scopes ?? {}).flatMap(Object.values)];
    blocks.push({ text: addrs.map(a => `import '${a}';`).join('\n'), kind: 'js' });
  }
  const out = new Set();
  for (const b of blocks) for (const re of REF_PATTERNS[b.kind]) for (const m of b.text.matchAll(re)) {
    const spec = m[m.length - 1].split(/[?#]/)[0];
    const kr = kindOfRef(spec, b.kind);
    if (kr === 'root') out.add(path.join(base, spec.slice(1)));
    else if (kr === 'relative') out.add(path.resolve(path.dirname(file), spec));
  }
  return [...out];
}

// ── 1. start clean ───────────────────────────────────────────────────
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const siteFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    // the words deck (words/) is for the people who write the site and names private paths: it is never published
    if (e.isDirectory()) { if (!(dir === HERE && SKIP.has(e.name))) walk(p); }
    else if (!(dir === HERE && SKIP.has(e.name))) siteFiles.push(p);
  }
})(HERE);

// ── 1b. posters and the generated pages ───────────────────────────────
// Generated straight into out/docs (they have no source file to copy), before
// the import graph is walked, so what they link to is copied too.
const registryPath = path.join(ROOT, 'registry', 'registry.json');
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
const { makePosters } = await import(pathToFileURL(path.join(HERE, 'posters.mjs')).href);
const { posters } = await makePosters({ root: ROOT, out: OUT, registry });
// decision 0023: a poster ships with its AVIF and WebP, or the build says so now and not in a reader's broken picture
const { checkTree } = await import(pathToFileURL(path.join(ROOT, 'tools', 'images.check.mjs')).href);
{
  const { errors } = checkTree(OUT);
  if (errors.length) {
    const lines = errors.slice(0, 8).map(e => `  ${e.rule}  ${e.path}: ${e.message}`);
    console.error(['images: ' + errors.length + ' error(s) in the poster step', ...lines].join('\n'));
    process.exit(1);
  }
}
// No pointers a reader cannot follow: a page that sends people to a private path, or to an agent's own report, fails the build
{
  const { checkPointers } = await import(pathToFileURL(path.join(HERE, 'pointers.check.mjs')).href);
  const { found, read } = await checkPointers(ROOT);
  if (found.length) {
    console.error(`pointers: ${found.length} reference(s) a reader cannot follow, in ${read} texts`);
    for (const f of found.slice(0, 20)) console.error(`  ${f.file}:${f.line}  ${f.what}  (${f.why})`);
    process.exit(1);
  }
  console.log(`pointers: ${read} texts read, nothing a reader cannot follow`);
}
const { writePages } = await import(pathToFileURL(path.join(HERE, 'pages.mjs')).href);
const generated = await writePages({
  root: ROOT, out: OUT, registry, posters,
  write: (to, text) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, text); },
});

// ── 2. which scenes and packages exist ───────────────────────────────
const { order } = await import(pathToFileURL(path.join(HERE, 'manifest.js')).href);
const scenes = order.filter(n => fs.existsSync(path.join(PACKAGES, 'scenes', n, 'index.js')));
const hasCore = fs.existsSync(path.join(PACKAGES, 'core', 'index.js'));
const missing = order.filter(n => !scenes.includes(n));

// Entries into packages/: whatever the site references, plus core and each
// scene, which the page imports by a computed name a scan cannot see, plus
// every registry item's own demo page (a component's demo.html, a recipe's
// index.html, a scene's demo.html), which the components gallery links to at
// its repo-relative, root-absolute URL. A demo page can in turn reach
// tools/harness/ (the shared demo bootstrap), so that folder is in scope too.
const ROOTS = [PACKAGES, TOOLS_HARNESS];
const queue = [];
const seen = new Set();
const notes = [];
const enqueue = (p, from) => {
  if (!ROOTS.some(r => p === r || p.startsWith(r + path.sep)) || seen.has(p)) return;
  if (!fs.existsSync(p) || !fs.statSync(p).isFile()) {
    notes.push(`${rel(from)} refers to ${rel(p)}, which does not exist`);
    return;
  }
  seen.add(p);
  queue.push(p);
};
for (const f of siteFiles) for (const r of refsOf(f)) enqueue(r, f);
// a generated page's references resolve inside out/docs; the file to copy is the same path in the repo
for (const f of generated.pages) for (const r of refsOf(f, OUT)) if (r.startsWith(OUT + path.sep)) enqueue(path.join(ROOT, path.relative(OUT, r)), f);
if (hasCore) enqueue(path.join(PACKAGES, 'core', 'index.js'), HERE);
// the scene pages' <sg-lazy> loader, which scene-page.js imports by a computed name
if (hasCore) enqueue(path.join(PACKAGES, 'core', 'lazy.js'), HERE);
for (const n of scenes) enqueue(path.join(PACKAGES, 'scenes', n, 'index.js'), HERE);

const demoEntries = [];
for (const item of registry.items) {
  // a template's pages refer to the library as susegad/..., which exists only in a site `susegad create` has made
  if (item.type === 'template') continue;
  const dir = path.dirname(path.join(ROOT, item.manifest));
  for (const name of ['demo.html', 'index.html']) {
    const f = path.join(dir, name);
    if (fs.existsSync(f)) demoEntries.push(f);
  }
}
for (const f of demoEntries) enqueue(f, registryPath);

while (queue.length) {
  const f = queue.shift();
  for (const r of refsOf(f)) enqueue(r, f);
}

// Fonts travel with their licences (the OFL asks for it): for every font file
// copied, bring the OFL.txt, LICENSE or README.md that sits beside it or in its folder's parent.
for (const p of [...seen]) {
  if (!/\.(woff2?|ttf|otf)$/.test(p)) continue;
  for (const dir of [path.dirname(p), path.dirname(path.dirname(p))]) {
    for (const name of ['OFL.txt', 'LICENSE', 'LICENSE.txt', 'README.md']) {
      const f = path.join(dir, name);
      if (fs.existsSync(f)) seen.add(f);
    }
  }
}

// ── 3. copy ──────────────────────────────────────────────────────────
let bytes = 0;
const write = (from, to, text) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (text != null) fs.writeFileSync(to, text);
  else fs.copyFileSync(from, to);
  bytes += fs.statSync(to).size;
};
// One rule for packages/ and tools/harness/: keep the file at its own
// repo-relative path, so /packages/... and /tools/harness/... resolve
// correctly once out/docs is served at a host's root.
for (const p of seen) write(p, path.join(OUT, path.relative(ROOT, p)));
write(registryPath, path.join(OUT, path.relative(ROOT, registryPath)));
// The postcard's email kit (rung 2a): the card image and the snippet that links to it, served beside the page at /postcard/.
// Made by postcard-email.mjs (the image) and committed; the build only copies them, so the site build needs no browser.
for (const [from, to] of [['postcard/email.jpg', 'postcard/email.jpg'], ['postcard/email.html', 'postcard/email.html']]) write(path.join(HERE, from), path.join(OUT, to));
// The shadcn view of the registry, served at /r/ (`npx shadcn add <site>/r/<item>.json`); built here, not committed.
for (const [name, text] of (await import('../../registry/shadcn.mjs')).shadcnView(registry, { root: ROOT })) write(null, path.join(OUT, 'r', name), text);

// The Custom Elements Manifest (tools/cem.mjs generates it at the repo root):
// an agent that cannot read the site asks the page for it, so mirror it at the
// site's root beside registry.json, the way rung 8 mirrors the registry.
const cemPath = path.join(ROOT, 'custom-elements.json');
if (fs.existsSync(cemPath)) write(cemPath, path.join(OUT, 'custom-elements.json'));

// The registry over HTTP (rung 8): every item's every file, copied at its
// own repo-relative path (the same one registry.json's `base` points at),
// whether the site's own pages reach it or not. This is deliberately
// outside the enqueue/seen graph above and step 4's reference check below:
// `susegad add --registry https://.../registry/registry.json` needs the
// registry's declared files to exist byte-for-byte (registry/build.mjs
// already hashed them), not to have every comment or dev-only path inside
// them resolve on this site -- that is a different, stricter question this
// step does not ask.
const registryOnly = new Set(); // paths that exist in OUT only because of this step, not the site's own graph
for (const item of registry.items) {
  for (const f of item.files) {
    const from = path.join(ROOT, f.path);
    const to = path.join(OUT, f.path);
    if (fs.existsSync(to)) continue; // already copied above (it's also reachable from the site)
    write(from, to);
    registryOnly.add(to);
  }
}

// A template made real, for "See it working": the site `susegad create` makes, built here with the same code path a
// builder runs, served under /templates/<name>/site/. The template's own source pages (copied above for the registry over
// HTTP, which `create --registry` needs byte for byte) point at susegad/... paths that exist only in a made site, so
// they cannot be shown to a visitor; this copy can. Step 4 below checks its references like any other page's.
{
  const { run: susegad } = await import(pathToFileURL(path.join(ROOT, 'packages', 'cli', 'bin', 'susegad.mjs')).href);
  const { tmpdir } = await import('node:os');
  // what a maker edits and a visitor never loads (the page generator, the manifest, the readmes) stays out of the shown copy
  const MAKER_FILES = /^(pages\.mjs|package\.json|susegad\.json|[^/]+\.md)$/;
  for (const item of registry.items.filter(i => i.type === 'template')) {
    const name = item.name.replace(/^template-/, '');
    const scratch = fs.mkdtempSync(path.join(tmpdir(), 'susegad-docs-site-'));
    try {
      const problems = [];
      const code = await susegad(['create', 'site', '--template', name, '--yes'], { cwd: scratch, out: () => {}, err: e => problems.push(e) });
      if (code !== 0) throw new Error(`susegad create --template ${name} failed: ${problems.join(' ')}`);
      const made = path.join(scratch, 'site');
      // A made site lives at its domain's root, so its offline pages (served by the worker at any depth) load from "/".
      // Shown here under a folder, those root paths are moved under it.
      const base = `/templates/${name}/site/`;
      const rebase = html => html.replace(/\b(src|href)="\/(?!\/)/g, `$1="${base}`);
      (function copy(dir) {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const from = path.join(dir, e.name);
          const rel = path.relative(made, from);
          if (e.isDirectory()) copy(from);
          else if (MAKER_FILES.test(rel.replaceAll('\\', '/'))) continue;
          else if (from.endsWith('.html')) write(null, path.join(OUT, 'templates', name, 'site', rel), rebase(fs.readFileSync(from, 'utf8')));
          else write(from, path.join(OUT, 'templates', name, 'site', rel));
        }
      })(made);
      console.log(`template ${name}: the made site is at /templates/${name}/site/`);
    } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
  }
}

// robots.txt: the template's own source pages stay served (`susegad create --registry <site>` fetches every file byte for
// byte), but they point at susegad/... paths that exist only in a made site, so a visitor who lands on one sees it unstyled.
// Crawlers are told to send nobody there; "See it working" (above) is the page to show. Anything already in a robots.txt stays.
{
  const f = path.join(OUT, 'robots.txt');
  const line = 'Disallow: /packages/templates/';
  let text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : 'User-agent: *\nAllow: /\n';
  if (!text.includes(line)) text = text.replace(/\s*$/, '\n') + line + '\n';
  // sitemap.xml: the generated pages, the hand-written ones and the made event site (front door 4: a public site is found)
  const { sitemapXml } = await import(pathToFileURL(path.join(HERE, 'sitemap.core.js')).href);
  const made = [];
  (function walk(dir) { if (!fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) made.push(path.relative(OUT, p)); } })(path.join(OUT, 'templates'));
  const pages = [...generated.pages.map(p => path.relative(OUT, p)), 'index.html', 'start.html', 'for-rafe.html', ...made];
  write(null, path.join(OUT, 'sitemap.xml'), sitemapXml(pages));
  const map = 'Sitemap: https://susegad.asymmetrica.ai/sitemap.xml';
  if (!text.includes(map)) text = text.replace(/\s*$/, '\n') + map + '\n';
  write(null, f, text);
}

// llms.txt and llms-full.txt (llmstxt.org): generated here, from the same
// registry.json, never written by hand. See apps/docs/llms.core.js.
{
  const { buildLlms } = await import(pathToFileURL(path.join(HERE, 'llms.core.js')).href);
  const readTexts = item => ({
    docs: item.docs && fs.existsSync(path.join(ROOT, item.docs)) ? fs.readFileSync(path.join(ROOT, item.docs), 'utf8') : undefined,
    prompt: item.prompt && fs.existsSync(path.join(ROOT, item.prompt)) ? fs.readFileSync(path.join(ROOT, item.prompt), 'utf8') : undefined,
  });
  const { txt, full } = buildLlms(registry, readTexts, {
    // how an agent makes a page, first, for the prompts the site hands visitors (front door 4)
    start: fs.readFileSync(path.join(HERE, 'words', 'llms-start.md'), 'utf8'),
    // The machine-readable files an agent can fetch straight from the site:
    // the element manifest (mirrored above) and the registry over HTTP.
    machineFiles: [
      { href: '/custom-elements.json', note: 'the Custom Elements Manifest: every sg- element, its attributes and its events' },
      { href: '/registry/registry.json', note: 'the registry index: every piece, its files and what it depends on' },
    ],
  });
  write(null, path.join(OUT, 'llms.txt'), txt);
  write(null, path.join(OUT, 'llms-full.txt'), full);
}

// ── 3b. _headers: security headers, generated so they cannot drift ───
// Cloudflare Workers static assets read a `_headers` file from the deploy
// directory (wrangler.jsonc points at out/docs). The requests that asked for
// these headers are docs/requests/2026-09-27-front-door-2.md §7 and
// docs/requests/2026-10-03-open-atelier.md (the cross-origin rules).
//
// Why script-src and style-src keep 'unsafe-inline': the pages carry 80
// inline bootstrap scripts (the demo pages' module bootstraps, the recipes'
// look switches, the veranda's stage and walk) and 35 pages set presentational
// style attributes, and a hash-strict script-src cannot ship through
// _headers at all: workerd (local and production alike) silently truncates
// _headers header values at about 2 KB, and the 78 hashes the built pages
// need measure 4.7 KB. A strict policy waits for a worker-first script that
// can set headers of any length (recorded in the ledger). What this CSP does
// hold, everywhere: no third-party script, style, font, image or connection;
// no plug-ins, no framing, no base hijack, no off-site form action. The
// library's scenes move styles through CSSOM, which 'self' already permits.
// The text itself lives in headers.core.js (its pure core, tested byte for
// byte, including the two cross-origin rules for /packages/* and /registry/*
// that let another site load a scene module or the registry from here).
{
  const { headersText } = await import(pathToFileURL(path.join(HERE, 'headers.core.js')).href);
  fs.writeFileSync(path.join(OUT, '_headers'), headersText());
  console.log('_headers: security headers written, cross-origin /packages and /registry, fonts and posters cached immutable');
}

for (const f of siteFiles) {
  const relToSite = path.relative(HERE, f);
  const to = path.join(OUT, relToSite);
  if (!kindOf(f)) { write(f, to); continue; }
  // apps/docs/<sub>/x reached packages at ../../(../)packages; out/docs/<sub>/x reaches them at ./ or ../
  const depth = relToSite.split(path.sep).length - 1;
  const fromPrefix = '../'.repeat(depth + 2) + 'packages/';
  const toPrefix = (depth ? '../'.repeat(depth) : './') + 'packages/';
  let text = fs.readFileSync(f, 'utf8').split(fromPrefix).join(toPrefix);
  if (relToSite === 'manifest.js') {
    const built = [...(hasCore ? ['core'] : []), ...scenes];
    text = text.replace('export const built = null;', `export const built = ${JSON.stringify(built)};`);
    if (!text.includes('export const built = [')) throw new Error('manifest.js: could not write the built list');
  }
  if (relToSite === 'index.html') {
    // the home page's doors, with their counts and posters (pages.mjs)
    const a = text.indexOf('<!-- site:doors:start -->'), b = text.indexOf('<!-- site:doors:end -->');
    if (a < 0 || b < a) throw new Error('index.html: the site:doors markers are missing');
    text = `${text.slice(0, a)}<!-- site:doors:start -->
      ${generated.doorsHtml}
      ${text.slice(b)}`;
  }
  // `create` is not on npm until the release step says so (npx-packages.json): until then a note stands beside the command
  if (JSON.parse(fs.readFileSync(path.join(HERE, 'npx-packages.json'), 'utf8')).createOnNpm) text = text.replace(/ *<p class="npm-note" data-npm-note>[\s\S]*?<\/p>\n?/g, '');
  // the header is one piece of code (site.core.js's bar), so the hand-written pages get it from the build too
  if (['index.html', 'start.html'].includes(relToSite)) {
    const { bar, hreflangLinks } = await import(pathToFileURL(path.join(HERE, 'site.core.js')).href);
    const here = { 'index.html': ['', '', 'en-IN'], 'start.html': ['start', 'start'] }[relToSite] ?? ['', ''];
    if (relToSite === 'index.html') text = text.replace('  <!-- site:hreflang -->', hreflangLinks());
    text = text.replace(/ *<header class="bar">[\s\S]*?<\/header>/, () => bar(here[0], 0, { path: here[1], alts: here[2] }));
  }
  if (relToSite === 'index.html') {
    const a = text.indexOf('<!-- site:newest:start -->'), b = text.indexOf('<!-- site:newest:end -->');
    if (a < 0 || b < a) throw new Error('index.html: the site:newest markers are missing');
    text = `${text.slice(0, a)}<!-- site:newest:start -->
      ${generated.newestHtml}
      ${text.slice(b)}`;
  }
  if (relToSite === 'index.html') {
    // front door 4: the showcase strip, paper strip, and strip of scenes (audience.core.js)
    for (const [key, html] of [['showcase', generated.showcaseHtml], ['paper', generated.paperHtml], ['scenes', generated.scenesHtml]]) {
      const a = text.indexOf(`<!-- site:${key}:start -->`), z = text.indexOf(`<!-- site:${key}:end -->`);
      if (a < 0 || z < a) throw new Error(`index.html: the site:${key} markers are missing`);
      text = `${text.slice(0, a)}<!-- site:${key}:start -->
      ${html}
      ${text.slice(z)}`;
    }
  }
  if (relToSite === '404.html') {
    // Workers' not_found_handling: "404-page" serves this file's body AT the
    // missing URL itself (e.g. /a/b/c), so its own relative links and
    // stylesheets would resolve against /a/b/ instead of the site root. A
    // <base> fixes every relative reference on the page in one line, without
    // touching the source file (which stays relative, so it still works when
    // served for real from apps/docs/404.html or out/docs/404.html directly,
    // one folder down from the root, in dev). Root-absolute hrefs would need
    // rewriting one by one and would still leave any relative link a future
    // edit adds broken; <base> covers those too.
    text = text.replace('<head>', '<head>\n  <base href="/">');
    if (!text.includes('<base href="/">')) throw new Error('404.html: could not inject <base>');
  }
  write(f, to, text);
}

// ── 4. every relative reference in the copy must resolve inside it ───
const broken = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    // A file present only because the registry mirror (above) copied it is
    // not part of the site's own page graph: its own internal references
    // (test fixtures, doc-comment examples) are not this check's business.
    if (registryOnly.has(p)) continue;
    // A root-absolute reference in the built copy means "resolve from the
    // site's own root once deployed", i.e. from out/docs, not from the repo.
    for (const r of refsOf(p, OUT)) {
      // Workers serves x.html at /x (html_handling), so a pretty link to a page resolves too
      // (and /scenes is scenes.html even though a scenes/ folder of scene pages sits beside it)
      const target = !path.extname(r) && fs.existsSync(`${r}.html`) ? `${r}.html`
        : fs.existsSync(r) && fs.statSync(r).isDirectory() ? path.join(r, 'index.html') : r;
      if (r !== OUT && !r.startsWith(OUT + path.sep)) broken.push(`${path.relative(OUT, p)} -> ${r} (outside out/docs)`);
      else if (!fs.existsSync(target)) broken.push(`${path.relative(OUT, p)} -> ${path.relative(OUT, r)}`);
    }
  }
})(OUT);

{
  const { checkBuiltNpx } = await import(pathToFileURL(path.join(HERE, 'npx.check.mjs')).href);
  const { bad, read } = checkBuiltNpx(OUT);
  if (bad.length) {
    for (const b of bad.slice(0, 20)) console.error(`  ${b.file}: "${b.snippet}" (${b.notItem ? `${b.name} is not an item in the registry` : `${b.name} is not a package on npm`})`);
    console.error(`npx: ${bad.length} command(s) name a package that is not on the pinned list (apps/docs/npx-packages.json)`);
    process.exit(1);
  }
  console.log(`npx: ${read} files read, every command names a package on npm`);
}
{
  const { checkBuiltPointers } = await import(pathToFileURL(path.join(HERE, 'pointers.check.mjs')).href);
  const { found, read } = checkBuiltPointers(OUT);
  if (found.length) {
    for (const f of found.slice(0, 20)) console.error(`  ${f.file}:${f.line}  ${f.what}  (${f.why})`);
    console.error(`pointers: ${found.length} reference(s) a reader cannot follow in the built site`);
    process.exit(1);
  }
  console.log(`pointers: ${read} built pages read, nothing a reader cannot follow`);
}
console.log(`built ${rel(OUT)}: ${siteFiles.length} site files, ${seen.size} package files, ${registryOnly.size} more for the registry over HTTP, ${(bytes / 1024).toFixed(1)} KB`);
console.log(`scenes: ${scenes.join(', ') || 'none'}${missing.length ? ` (not found, skipped: ${missing.join(', ')})` : ''}; core: ${hasCore ? 'yes' : 'no'}`);
console.log(`registry: ${registry.items.length} items, ${demoEntries.length} demo/entry pages shipped`);
notes.forEach(n => console.log(`  note: ${n}`));
if (broken.length) {
  broken.forEach(b => console.error(`  broken: ${b}`));
  console.error(`${broken.length} broken reference(s) in the built copy`);
  process.exit(1);
}

// ── 5. load the built copy under a base path and make sure it works ──
if (!process.argv.includes('--no-verify')) {
  const { chromium } = await import('playwright');
  const { startServer } = await import('../../tools/serve.mjs');
  // serve out/ so the site lives at /docs/, not at the root: the base path must not matter
  const server = await startServer({ root: path.join(ROOT, 'out'), quiet: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  page.on('request', r => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(server.url)) errors.push(`third-party request ${r.url()}`); });
  const url = `${server.url}/docs/`;
  try {
    await page.goto(url);
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => document.fonts.ready);
    const got = await page.evaluate(() => ({
      doors: document.querySelectorAll('.doors .door').length,
      drawn: [...document.querySelectorAll('sg-scene')].filter(s => s.shadowRoot?.querySelector('.stage canvas, .stage svg')).length,
      castoro: document.fonts.check('400 64px Castoro', 'Susegad'),
    }));
    console.log(`verify ${url}: doors=${got.doors} drawn=${got.drawn} castoro=${got.castoro} errors=${errors.length}`);
    errors.forEach(e => console.error(`  ${e}`));
    // four doors since front door 4: the home page's shelf under For developers has no pencil box row (it is on /developers)
    if (errors.length || got.doors < 4 || got.drawn !== 1 || !got.castoro) throw new Error('the built copy did not load cleanly');
    console.log('the built copy loads');
  } catch (err) {
    console.error(String(err.message || err));
    process.exitCode = 1;
  } finally {
    await browser.close();
    await server.close();
  }

  // ── 6. the deploy shape: out/docs served AT the root, every demo page, the 404 ──
  // wrangler.jsonc puts out/docs at the domain root with not_found_handling:
  // "404-page", which the /docs/ check above never exercises (it lives one
  // folder down and never hits a missing page). This is the shape the
  // components gallery's demo links, and the 404, actually run in.
  {
    const deployServer = await startServer({ root: OUT, quiet: true, notFoundHtml: '404.html' });
    const browser2 = await chromium.launch();
    const demoErrors = [];

    async function loadAndCheck(urlPath, { expectStatus = 200 } = {}) {
      const page = await browser2.newPage();
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(String(e)));
      page.on('requestfailed', r => {
        const why = r.failure()?.errorText ?? 'no reason given';
        // <audio preload="metadata"> takes the 206's header for the duration and then
        // cancels the rest itself: ERR_ABORTED on media is the browser's choice, not a
        // broken file (a missing one still fails below as a 404). The image tier's probe
        // (packages/image/measure.js) does the same with fetch: it reads a picture's
        // header for its size, then aborts the rest.
        if ((r.resourceType() === 'media' || r.resourceType() === 'fetch') && why === 'net::ERR_ABORTED') return;
        errors.push(`request failed ${r.url()} (${why})`);
      });
      page.on('response', r => { if (r.status() >= 400 && r.url() !== `${deployServer.url}${urlPath}`) errors.push(`${r.status()} ${r.url()}`); });
      page.on('request', r => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(deployServer.url)) errors.push(`third-party request ${r.url()}`); });
      let status = null;
      try {
        const resp = await page.goto(`${deployServer.url}${urlPath}`, { waitUntil: 'load', timeout: 20000 });
        status = resp?.status() ?? null;
        await page.waitForTimeout(400);
      } catch (err) {
        errors.push(`navigation failed: ${err.message || err}`);
      }
      if (status !== expectStatus) errors.push(`status ${status}, expected ${expectStatus}`);
      await page.close();
      return errors;
    }

    try {
      // every shipped demo/entry page, at the root-absolute URL the gallery links to
      for (const f of demoEntries) {
        const urlPath = '/' + path.relative(ROOT, f).split(path.sep).join('/');
        const errs = await loadAndCheck(urlPath);
        if (errs.length) { demoErrors.push([urlPath, errs]); console.error(`  FAIL ${urlPath}`); errs.forEach(e => console.error(`    ${e}`)); }
        else console.log(`  ok ${urlPath}`);
      }

      // the deep 404: a missing page several folders down, the way Workers serves it
      const page = await browser2.newPage();
      const cssReqs = [];
      page.on('response', r => { if (r.url().endsWith('.css')) cssReqs.push(r.status()); });
      const resp = await page.goto(`${deployServer.url}/a/b/does-not-exist`, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      const styled = await page.evaluate(() => {
        const art = document.querySelector('.rafe-art');
        const cs = art && getComputedStyle(art);
        return { hasMask: !!(cs && (cs.maskImage !== 'none' || cs.webkitMaskImage !== 'none')), heading: document.querySelector('h1')?.textContent };
      });
      await page.close();
      const status404ok = resp?.status() === 404;
      const cssOk = cssReqs.length > 0 && cssReqs.every(s => s === 200);
      console.log(`  deep 404 /a/b/does-not-exist: status=${resp?.status()} css=${cssReqs.join(',')} styled=${styled.hasMask} heading="${styled.heading}"`);
      if (!status404ok || !cssOk || !styled.hasMask) demoErrors.push(['/a/b/does-not-exist (404 page)', [`status404=${status404ok} css=${cssReqs.join(',')} styled=${styled.hasMask}`]]);

      console.log(`root-shape verify: ${demoEntries.length} demo page(s), 1 deep-404 check, ${demoErrors.length} failure(s)`);
      if (demoErrors.length) throw new Error(`${demoErrors.length} demo/404 page(s) failed at the deploy root`);
    } catch (err) {
      console.error(String(err.message || err));
      process.exitCode = 1;
    } finally {
      await browser2.close();
      await deployServer.close();
    }
  }
}
