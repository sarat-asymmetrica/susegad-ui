#!/usr/bin/env node
// folio: build a sealed single-file document, and check one.
//
//   folio build <page.html> [--out file.html] [--budget 1.5MB] [--page A4|Letter] [--pdf [file.pdf]]
//   folio verify <file.html>

import { readFile } from 'node:fs/promises';

const HELP = `folio: bundle a page into a single sealed HTML document and verify its integrity.

  folio build <page.html> [options]
      --out <file>           Output path (default: <page>.folio.html)
      --budget <size>        Fail when output exceeds size, e.g. 1.5MB (default: 3MB)
      --page A4|Letter|auto  Print paper size (default: A4; auto uses reader paper)
      --pdf [file]           Export PDF via headless Chromium
      --no-check             Skip offline load verification

  folio verify <file.html>
      Verify file integrity against its embedded SHA-256 seal. Exits 0 on match, 1 on mismatch.
`;

const [cmd, file, ...rest] = process.argv.slice(2);
const flag = name => { const i = rest.indexOf(name); return i < 0 ? undefined : rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[i + 1] : true; };

if (!cmd || cmd === 'help' || cmd === '--help' || !file) {
  process.stdout.write(HELP);
  process.exit(cmd && cmd !== 'help' && cmd !== '--help' ? 2 : 0);
}

if (cmd === 'verify') {
  const { verify } = await import('../build/seal.mjs');
  const r = verify(await readFile(file, 'utf8'));
  console.log(r.reason);
  if (r.digest) console.log(`Seal:   ${r.digest}\nActual: ${r.actual}`);
  process.exit(r.ok ? 0 : 1);
}

if (cmd === 'build') {
  const { build } = await import('../build/index.mjs');
  let r;
  try {
    r = await build(file, {
    out: typeof flag('--out') === 'string' ? flag('--out') : undefined,
    budget: typeof flag('--budget') === 'string' ? flag('--budget') : undefined,
    page: ['Letter', 'auto'].includes(flag('--page')) ? flag('--page') : 'A4',
    pdf: flag('--pdf'),
    check: !rest.includes('--no-check'),
    });
  } catch (e) {
    if (e.name !== 'MarkdownError') throw e;
    console.log(`${file} has ${e.problems.length === 1 ? '1 issue' : `${e.problems.length} issues`} to fix:`);
    for (const p of e.problems) console.log(`  line ${p.line}: ${p.message}`);
    process.exit(1);
  }
  console.log(`\n${r.table}\n`);
  for (const w of r.warnings) console.log(`note: ${w}`);
  console.log(`Wrote ${r.out}${r.pdf ? ` and ${r.pdf}` : ''}.`);
  console.log(`Sealed: sha256 ${r.digest}. Runtime style hashes added to CSP: ${r.runtimeHashes}.`);
  if (r.load) {
    const fine = !r.load.requests.length && !r.load.errors.length && !r.load.csp.length;
    console.log(fine
      ? `Offline check passed: 0 network requests, 0 errors, 0 CSP violations; ${r.load.drawn} of ${r.load.scenes} scenes rendered.`
      : `Offline check failed:\n${[...r.load.requests.map(u => `  requested ${u}`), ...r.load.csp.map(e => `  policy: ${e}`), ...r.load.errors.map(e => `  error: ${e}`)].join('\n')}`);
    if (!fine) process.exitCode = 1;
  }
  if (!r.ok) { console.log(`Over budget: trim the largest assets listed above.`); process.exitCode = 1; }
} else {
  process.stdout.write(HELP);
  process.exit(2);
}
