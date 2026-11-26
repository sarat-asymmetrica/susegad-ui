import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { resolveOrder, GraphError } from './graph.js';
import { hashContent } from './hash.js';
import { targetPathFor, toPosix } from './paths.js';
import { CliError, fetchRemoteFile, loadRegistry, suggest } from './registry.js';
import { LOCKFILE, lockedHashes, readLock, writeLock } from './lockfile.js';
import { diffLines, formatPatch } from './linediff.js';

export const DEFAULT_DIR = 'src/lib';

/** --dir when given; else the current folder if it holds the lockfile (a site `create` made); else src/lib. */
export const targetDir = (args, cwd) => args.dir ?? (existsSync(join(cwd, LOCKFILE)) ? '.' : DEFAULT_DIR);
const TYPE_ORDER = ['package', 'scene', 'surface', 'component', 'recipe', 'adapter', 'template'];
const TYPE_HEADINGS = { package: 'Packages', scene: 'Scenes', component: 'Components', recipe: 'Recipes', adapter: 'Adapters', template: 'Templates' };
const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
const listing = names => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** @typedef {{ cwd: string, out: (s?: string) => void, registry?: string }} Ctx */

function knownItem(reg, name) {
  if (reg.items.has(name)) return reg.items.get(name);
  const guess = suggest(name, [...reg.items.keys()]);
  throw new CliError(`Unknown item "${name}".` +
    (guess ? ` Did you mean ${guess}?` : '') + `\nRun susegad list to see all registry items.`);
}

function order(reg, names) {
  try {
    return resolveOrder(reg.items, names);
  } catch (err) {
    if (err instanceof GraphError) throw new CliError(`${err.message}. Rebuild the registry index: run node registry/build.mjs in ${reg.root} for details.`);
    throw err;
  }
}

// list ------------------------------------------------------------------------

export async function list(args, ctx) {
  const reg = await loadRegistry(ctx.registry, ctx.cwd);
  if (args.json) { ctx.out(JSON.stringify(reg.index.items.map(({ name, type, title, description, version, useFor }) => ({ name, type, title, description, version, ...(useFor ? { useFor } : {}) })), null, 2)); return 0; }
  if (!reg.index.items.length) { ctx.out('The registry contains no items.'); return 0; }

  const width = Math.max(...reg.index.items.map(i => i.name.length)) + 2;
  ctx.out(`Registry items (${plural(reg.index.items.length, 'item')}):`);
  for (const type of TYPE_ORDER) {
    const items = reg.index.items.filter(i => i.type === type);
    if (!items.length) continue;
    ctx.out('');
    ctx.out(TYPE_HEADINGS[type]);
    for (const item of items) {
      const regs = item.registers.length ? `  [${item.registers.join(', ')}]` : '';
      const stab = item.stability && item.stability !== 'experimental' ? `  (${item.stability})` : '';
      const use = item.useFor?.length ? `  {${item.useFor.join(', ')}}` : '';
      ctx.out(`  ${item.name.padEnd(width)}${item.description || item.title || '(no description)'}${regs}${stab}${use}`);
    }
  }
  ctx.out('');
  ctx.out('Add an item: susegad add <name>    Inspect an item: susegad info <name>');
  if (reg.index.items.some(i => i.type === 'template')) ctx.out('Templates scaffold a full site. Start one in an empty directory: susegad create [dir] --template <name>.');
  return 0;
}

// info ------------------------------------------------------------------------

export async function info(args, ctx) {
  if (!args.items.length) throw new CliError('Specify an item to inspect, for example: susegad info scene-kolam');
  const reg = await loadRegistry(ctx.registry, ctx.cwd);
  const blocks = [];
  for (const name of args.items) {
    const item = knownItem(reg, name);
    const needs = order(reg, [name]).filter(n => n !== name);
    if (args.json) { blocks.push({ ...item, needs }); continue; }

    if (blocks.length) ctx.out('');
    blocks.push(item);
    ctx.out(`${item.title || item.name}  (${item.name} ${item.version}, ${item.type})`);
    if (item.description) ctx.out(item.description);
    ctx.out('');
    ctx.out(`Stability:        ${item.stability}${item.stabilityReason ? ` (${item.stabilityReason})` : ''}`);
    ctx.out(`Dependencies:     ${item.dependencies.length ? item.dependencies.join(', ') : 'none'}`);
    if (needs.length > item.dependencies.length) ctx.out(`All dependencies: ${needs.join(', ')}`);
    if (item.registers.length) ctx.out(`Registers:        ${item.registers.join(', ')}`);
    if (item.useFor?.length) ctx.out(`Use for:          ${item.useFor.join(', ')}`);
    if (item.budget) {
      const parts = [];
      if (item.budget.jsBytes !== undefined) parts.push(`${item.jsBytes} of ${item.budget.jsBytes} JS bytes${item.jsBytes > item.budget.jsBytes ? ' (over budget)' : ''}${item.codeBytes !== undefined ? ` (${item.codeBytes} without comments)` : ''}`);
      if (item.budget.frameMs !== undefined) parts.push(`${item.budget.frameMs} ms per frame`);
      ctx.out(`Budget:           ${parts.join(', ')}`);
    } else {
      ctx.out(`Size:             ${item.jsBytes} JS bytes`);
    }
    if (item.prompt) ctx.out(`Prompt:           ${item.prompt}`);
    if (item.docs) ctx.out(`Docs:             ${item.docs}`);
    ctx.out('');
    ctx.out(`Files (${item.files.length}, ${item.bytes} bytes) and target paths:`);
    const w = Math.max(...item.files.map(f => f.path.length)) + 2;
    for (const f of item.files) ctx.out(`  ${f.path.padEnd(w)}-> ${targetPathFor(f.path)}`);
  }
  if (args.json) ctx.out(JSON.stringify(blocks.length === 1 ? blocks[0] : blocks, null, 2));
  return 0;
}

// add -------------------------------------------------------------------------

/** Read a file the way a local registry serves it: bytes, or null when missing. */
const localRead = reg => p => {
  const src = join(reg.root, p);
  return existsSync(src) ? readFileSync(src) : null;
};

/** Read a file the way a remote registry serves it: fetched bytes, or null on 404. */
const remoteRead = reg => p => fetchRemoteFile(reg, p);

const readerFor = reg => (reg.remote ? remoteRead(reg) : localRead(reg));

/**
 * Work out what `add` would do, touching nothing. The only way the planner
 * reaches files is the `readFile` seam (a repo-relative path in, bytes or null
 * out), so planning stays testable with no network and no disk: local reads
 * and HTTP fetches feed the exact same plan.
 * Each file is new, same (already identical), update (unmodified locally,
 * updated upstream) or changed (modified locally).
 */
export async function planAdd(reg, names, target, readFile) {
  const read = readFile ?? readerFor(reg);
  for (const name of names) knownItem(reg, name);
  const lock = readLock(target);
  const baseline = lockedHashes(lock);
  const stale = [];
  const items = [];
  for (const name of order(reg, names)) {
    const item = reg.items.get(name);
    const files = [];
    for (const f of item.files) {
      const content = await read(f.path);
      if (content === null) { stale.push(`${f.path} is listed in the index but missing`); files.push(null); continue; }
      const hash = hashContent(content);
      if (hash !== f.hash) {
        stale.push(reg.remote
          ? `${f.path}: hash mismatch (got ${hash}, expected ${f.hash}); file may be corrupted or tampered with`
          : `${f.path} changed after the index was built`);
        files.push(null);
        continue;
      }
      const to = targetPathFor(f.path);
      const dest = join(target, to);
      let status = 'new';
      if (existsSync(dest)) {
        const current = hashContent(readFileSync(dest));
        if (current === hash) status = 'same';
        else if (baseline.get(to) === current) status = 'update';
        else status = 'changed';
      }
      files.push({ from: f.path, to, dest, content, hash, status });
    }
    items.push({ item, files, requested: names.includes(name) });
  }
  if (stale.length) {
    throw new CliError(reg.remote
      ? `Hash mismatch; aborted. Remote files from ${reg.file} do not match the index:\n` +
        stale.map(s => `  ${s}`).join('\n') +
        `\nRefetch the index and retry. If this persists, inspect the network path or server response.`
      : `Registry index at ${reg.file} is out of date:\n` +
        stale.map(s => `  ${s}`).join('\n') +
        `\nRebuild it with node registry/build.mjs in ${reg.root} and retry.`);
  }
  return { items, lock };
}

export async function add(args, ctx) {
  if (!args.items.length) throw new CliError('Specify an item to add, for example: susegad add scene-kolam\nRun susegad list to see all registry items.');
  const reg = await loadRegistry(ctx.registry, ctx.cwd);
  for (const name of args.items) {
    if (knownItem(reg, name).type === 'template') {
      throw new CliError(`${name} is a site template. Run \`susegad create my-site${name === 'template-event' ? '' : ` --template ${name.replace(/^template-/, '')}`}\` in an empty directory.`);
    }
  }
  const target = resolve(ctx.cwd, targetDir(args, ctx.cwd));
  const shown = p => toPosix(relative(ctx.cwd, p)) || '.';
  const { items, lock } = await planAdd(reg, args.items, target);

  const extras = items.filter(p => !p.requested).map(p => p.item.name);
  ctx.out(`Adding ${listing(args.items)}` +
    (extras.length ? `, plus ${plural(extras.length, 'dependency', 'dependencies')}: ${listing(extras)}.` : '.'));
  ctx.out('');

  const conflicts = items.flatMap(p => p.files.filter(f => f.status === 'changed'));
  if (conflicts.length && !args.overwrite) {
    ctx.out(`Aborted: ${plural(conflicts.length, 'locally modified file')} would be overwritten. No files were changed:`);
    ctx.out('');
    for (const f of conflicts) ctx.out(`  ${shown(f.dest)}`);
    ctx.out('');
    const names = args.items.join(' ');
    ctx.out(`Inspect differences:  susegad diff ${[...new Set(items.filter(p => p.files.some(f => f.status === 'changed')).map(p => p.item.name))].join(' ')}${args.dir ? ` --dir ${args.dir}` : ''}`);
    ctx.out(`Overwrite anyway:     susegad add ${names}${args.dir ? ` --dir ${args.dir}` : ''} --overwrite`);
    return 1;
  }

  const w = Math.max(...items.map(p => p.item.name.length)) + 2;
  let written = 0;
  for (const p of items) {
    const count = s => p.files.filter(f => f.status === s).length;
    const bits = [];
    if (count('new')) bits.push(`${count('new')} new`);
    if (count('update')) bits.push(`${count('update')} updated`);
    if (count('changed')) bits.push(`${count('changed')} overwritten`);
    if (count('same')) bits.push(`${count('same')} unchanged`);
    ctx.out(`  ${p.item.name.padEnd(w)}${p.item.version.padEnd(8)}${bits.join(', ')}`);
    if (args.dryRun) for (const f of p.files) ctx.out(`      ${f.status.padEnd(8)}${shown(f.dest)}`);
    written += p.files.filter(f => f.status !== 'same').length;
  }
  ctx.out('');

  if (args.dryRun) {
    ctx.out(`Dry run: no files were written. Without --dry-run, ${plural(written, 'file')} would be written to ${shown(join(target, 'susegad'))}.`);
    return 0;
  }

  commit(items, lock, target);

  if (written) ctx.out(`Copied ${plural(written, 'file')} into ${shown(join(target, 'susegad'))}. Edit them locally as needed.`);
  else ctx.out(`All files in ${shown(join(target, 'susegad'))} are already up to date.`);
  ctx.out(`Recorded file hashes in ${shown(join(target, LOCKFILE))} to detect local edits.`);

  const usage = usageHint(reg, items, target, ctx.cwd, args.base);
  if (usage.length) {
    ctx.out('');
    ctx.out(args.base ? `To use on a page served from ${args.base}/:` : 'To use on a page:');
    for (const l of usage) ctx.out('  ' + l);
  }
  return 0;
}

/** Write a plan's files, then the lockfile, which records the registry's hash for each one. */
export function commit(items, lock, target, skip = () => false) {
  for (const p of items) {
    const files = p.files.filter(f => !skip(f));
    const skipped = p.files.filter(skip).map(f => f.to);
    // a file written with create's choices in it differs from the registry's bytes: remember what it wrote
    const written = Object.fromEntries(files.filter(f => hashContent(f.content) !== f.hash).map(f => [f.to, hashContent(f.content)]));
    for (const f of files) {
      if (f.status === 'same') continue;
      mkdirSync(dirname(f.dest), { recursive: true });
      writeFileSync(f.dest, f.content);
    }
    const before = lock.items[p.item.name];
    lock.items[p.item.name] = {
      version: p.item.version,
      type: p.item.type,
      hash: p.item.hash,
      requested: p.requested || !!before?.requested,
      files: Object.fromEntries(files.map(f => [f.to, f.hash])),
      written, skipped,
    };
  }
  mkdirSync(target, { recursive: true });
  writeLock(target, lock);
}

function usageHint(reg, planned, target, cwd, pageRoot) {
  const shown = planned.filter(p => p.requested && ['scene', 'component', 'recipe'].includes(p.item.type));
  if (!shown.length) return [];
  const dirOf = item => item.manifest.slice(0, item.manifest.lastIndexOf('/'));
  const own = (item, file) => item.files.find(f => f.path === `${dirOf(item)}/${file}`);
  const base = item => dirOf(item).split('/').at(-1);
  // index.js for packages and scenes, <name>.js for components, recipe.js for recipes
  const entry = item => own(item, 'index.js') ?? own(item, `${base(item)}.js`) ?? own(item, 'recipe.js');
  // --base names the page's own web root, when it differs from where the command was run
  // (a page served from site/ needs vendor/..., not ./site/vendor/...). Default: cwd itself.
  const from = pageRoot ? resolve(cwd, pageRoot) : cwd;
  const rel = p => { const r = toPosix(relative(from, join(target, targetPathFor(p)))); return r.startsWith('.') ? r : './' + r; };

  const imports = [];
  const core = planned.find(p => p.item.name === 'core');
  if (core && entry(core.item) && shown.some(p => p.item.type === 'scene')) imports.push(rel(entry(core.item).path));
  for (const p of shown) if (entry(p.item)) imports.push(rel(entry(p.item).path));
  if (!imports.length) return [];

  // Every copied component's stylesheet too, dependencies included: a recipe needs its pieces styled.
  const styled = planned.filter(p => shown.includes(p) || p.item.type === 'component');
  const links = styled.flatMap(p => p.item.files.filter(f => f.path.startsWith(dirOf(p.item) + '/') && /\.css$/.test(f.path) && !f.path.includes('/skins/')))
    .map(f => `<link rel="stylesheet" href="${rel(f.path)}">`);
  const lines = [...links, '<script type="module">', ...imports.map(i => `  import '${i}';`), '</script>'];
  for (const p of shown) {
    if (p.item.type === 'scene') lines.push(`<sg-scene name="${p.item.name.replace(/^scene-/, '')}"></sg-scene>`);
    if (p.item.type === 'recipe') {
      const readme = p.item.docs ?? own(p.item, 'README.md')?.path;
      const demo = own(p.item, 'index.html');
      if (readme) lines.push(`<!-- Mount guide for ${p.item.name}: ${rel(readme)} -->`);
      if (demo) lines.push(`<!-- Example page: ${rel(demo.path)} -->`);
    }
  }
  return lines;
}

// diff ------------------------------------------------------------------------

export async function diff(args, ctx) {
  const reg = await loadRegistry(ctx.registry, ctx.cwd);
  const target = resolve(ctx.cwd, targetDir(args, ctx.cwd));
  const lock = readLock(target);
  const names = args.items.length ? args.items : Object.keys(lock.items).sort();
  if (!names.length) {
    ctx.out(`No Susegad UI items have been added to ${toPosix(relative(ctx.cwd, target)) || '.'} yet. Start with: susegad add <name>`);
    return 0;
  }

  const read = readerFor(reg);
  let differs = 0;
  for (const [n, name] of names.entries()) {
    const item = knownItem(reg, name);
    const locked = lock.items[name];
    if (n) ctx.out('');
    if (!locked) {
      ctx.out(`${name} has not been added to ${toPosix(relative(ctx.cwd, target)) || '.'}. Install it with: susegad add ${name}${args.dir ? ` --dir ${args.dir}` : ''}`);
      differs++;
      continue;
    }
    ctx.out(locked.version === item.version ? `${name} ${item.version}` : `${name}: local ${locked.version}, registry ${item.version}`);
    const rows = [];
    const seen = new Set();
    for (const f of item.files) {
      const to = targetPathFor(f.path);
      seen.add(to);
      if (locked.skipped?.includes(to)) continue;   // create left it out on purpose (--lang)
      const dest = join(target, to);
      if (!existsSync(dest)) {
        rows.push(to in locked.files
          ? ['missing', to, 'missing locally; run susegad add to restore']
          : ['added', to, 'new in registry; run susegad add to install']);
        continue;
      }
      const mine = readFileSync(dest);
      const hash = hashContent(mine);
      if (hash === f.hash || hash === locked.written?.[to]) { rows.push(['same', to, '']); continue; }   // or exactly as create wrote it
      // Only now do we need the registry's copy, so a clean diff fetches nothing.
      const theirs = await read(f.path);
      const d = diffLines(theirs ? theirs.toString('utf8') : '', mine.toString('utf8'));
      const counts = `+${d.added} -${d.removed} lines`;
      if (!(to in locked.files)) rows.push(['differs', to, `new in registry, local file differs; ${counts}`, d]);
      else if (hash === locked.files[to]) rows.push(['older', to, `updated upstream; ${counts}`, d]);
      else rows.push(['edited', to, `modified locally; ${counts}`, d]);
    }
    for (const to of Object.keys(locked.files)) {
      if (!seen.has(to)) rows.push(['gone', to, 'removed from registry; safe to delete if unused']);
    }
    const off = rows.filter(r => r[0] !== 'same');
    const same = rows.length - off.length;
    const w = Math.max(0, ...off.map(r => r[1].length)) + 2;
    for (const [status, to, note, d] of off) {
      ctx.out(`  ${status.padEnd(9)}${to.padEnd(w)}${note}`);
      if (args.patch && d?.ops) for (const l of formatPatch(d.ops)) ctx.out(`      ${l}`);
    }
    differs += off.length;
    if (!off.length) ctx.out(`  All ${plural(same, 'file')} match the registry.`);
    else if (same) ctx.out(`  ${plural(same, 'other file')} match${same === 1 ? 'es' : ''} the registry.`);
  }
  return differs ? 1 : 0;
}
