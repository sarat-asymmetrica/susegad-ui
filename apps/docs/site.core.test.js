import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KINDS, NAV, slugOf, pathOf, up, roman, sceneGroups, neighbours, navLinks, page, posterImg, card,
  indexPage, scenePage, itemPage, pencilBoxPage, homeDoors, redirectFor, esc, social, posterImage, OG_DEFAULT, bar,
} from './site.core.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const scene = (n, title = n) => ({ name: `scene-${n}`, type: 'scene', title, description: `${title}, a scene.` });
const comp = (n, extra = {}) => ({ name: n, type: 'component', title: n[0].toUpperCase() + n.slice(1), description: `The ${n}.`, registers: ['quiet', 'warm', 'playful'], ...extra });

test('slugs and paths: scenes drop their prefix, every kind has its folder', () => {
  assert.equal(slugOf(scene('paus')), 'paus');
  assert.equal(pathOf(scene('paus')), 'scenes/paus');
  assert.equal(pathOf(comp('badge')), 'components/badge');
  assert.equal(pathOf({ name: 'booking', type: 'recipe' }), 'recipes/booking');
  assert.equal(pathOf({ name: 'core', type: 'package' }), 'foundations/core');
  assert.equal(up(0), '');
  assert.equal(up(1), '../');
});

test('roman numerals past the old table of 24', () => {
  assert.deepEqual([1, 4, 9, 14, 19, 22, 24, 28, 29].map(roman), ['I', 'IV', 'IX', 'XIV', 'XIX', 'XXII', 'XXIV', 'XXVIII', 'XXIX']);
});

test('scene groups: volumes numbered in order, unnumbered groups, and no scene lost', () => {
  const items = ['paus', 'kolam', 'tinto', 'ferry', 'zed'].map(n => scene(n));
  const groups = sceneGroups([
    { title: 'Volume I', ids: ['paus', 'kolam', 'missing'] },
    { title: 'Volume III', ids: ['tinto'] },
    { title: 'The studio', ids: ['ferry'], plates: false },
  ], items);
  assert.deepEqual(groups.map(g => g.title), ['Volume I', 'Volume III', 'The studio', 'More scenes']);
  assert.deepEqual(groups.flatMap(g => g.items.map(x => [slugOf(x.item), x.plate])), [['paus', 'I'], ['kolam', 'II'], ['tinto', 'III'], ['ferry', null], ['zed', null]]);
});

test('a scene named in two groups appears once, in the first', () => {
  const groups = sceneGroups([{ title: 'A', ids: ['shet'] }, { title: 'B', ids: ['shet'] }], [scene('shet')]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].title, 'A');
});

test('neighbours at the ends and in the middle', () => {
  assert.deepEqual(neighbours([1, 2, 3], 0), { prev: null, next: 2 });
  assert.deepEqual(neighbours([1, 2, 3], 1), { prev: 1, next: 3 });
  assert.deepEqual(neighbours([1, 2, 3], 2), { prev: 2, next: null });
});

test('nav: every section, the current one marked, prefixed for depth', () => {
  const html = navLinks('scenes', 1);
  assert.equal((html.match(/<a /g) || []).length, NAV.length);
  assert.match(html, /href="\.\.\/scenes" aria-current="page"/);
  assert.doesNotMatch(html, /href="\.\.\/showcase" aria-current/);
});

test("nav: an index behind the developer's door marks Developers as its section, and nothing else", () => {
  for (const key of ['components', 'recipes', 'foundations', 'pencil-box', 'handoff']) {
    const html = navLinks(key, 1);
    assert.match(html, /href="\.\.\/developers" aria-current="true"/, key);
    assert.equal((html.match(/aria-current/g) || []).length, 1, key);
  }
  assert.doesNotMatch(navLinks('', 0), /aria-current/, 'the home page marks nothing');
});

test("the header is one piece of code: the home page leaves it to the build, and the nav is NAV", () => {
  const home = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  assert.match(home, /<header class="bar"><!-- the build writes the header/);
  const got = [...bar('', 0).match(/<nav class="nav"[^>]*>([\s\S]*?)<\/nav>/)[1].matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map(m => [m[1], m[2]]);
  assert.deepEqual(got, NAV.map(n => [n.key, n.label]));
});

test('a page: shared shell, assets at the right depth, text escaped', () => {
  const html = page({ title: 'A <b>', description: 'x "y"', depth: 1, active: 'scenes', main: '<p>hi</p>', scripts: ['scene-page.js'] });
  assert.match(html, /<title>A &lt;b&gt; · Susegad UI<\/title>/);
  assert.match(html, /content="x &quot;y&quot;"/);
  for (const href of ['../prefs.js', '../packages/tokens/tokens.css', '../docs.css', '../site.css', '../door.css', '../shell.js', '../scene-page.js', '../for-rafe']) assert.ok(html.includes(`"${href}"`), href);
  assert.match(html, /class="brand" href="\.\.\/"/);
  assert.match(html, /id="main"/);
});

test('posters: none without a poster; the swap hook and lazy by default', () => {
  assert.equal(posterImg('badge', undefined, 0), '');
  const img = posterImg('badge', { w: 640, h: 400 }, 1);
  assert.match(img, /src="\.\.\/posters\/badge\.warm\.light\.jpg"/);
  assert.match(img, /data-poster="\.\.\/posters\/badge"/);
  assert.match(img, /loading="lazy"/);
  assert.doesNotMatch(posterImg('badge', { w: 1, h: 1 }, 0, { eager: true }), /loading=/);
  // decision 0023: AVIF, then WebP, then the JPG img that carries the size
  assert.match(img, /^<picture><source type="image\/avif" srcset="\.\.\/posters\/badge\.warm\.light\.avif"><source type="image\/webp" srcset="\.\.\/posters\/badge\.warm\.light\.webp"><img /);
  assert.match(img, /width="640" height="400"/);
});

test('a card links its page by its title and never shows a stray count', () => {
  const html = card(comp('badge', { useFor: [] }), { depth: 0, poster: undefined });
  assert.match(html, /<h3 class="s-card-title"><a href="components\/badge">Badge<\/a><\/h3>/);
  assert.match(html, /s-card-plain/);
  assert.doesNotMatch(html, />0</, 'an empty useFor must not print 0');
});

test('an index page lists every item of its kind and runs no live preview', () => {
  const items = ['badge', 'toast', 'check'].map(n => comp(n));
  const html = indexPage('component', { items, posters: { badge: { w: 640, h: 400 } } });
  for (const n of ['badge', 'toast', 'check']) assert.ok(html.includes(`href="components/${n}"`), n);
  assert.doesNotMatch(html, /<iframe|<sg-scene/);
  assert.match(html, /aria-current="(page|true)"/);
  assert.match(html, /index-page\.js/);
  assert.ok(html.indexOf('>Badge<') < html.indexOf('>Check<') && html.indexOf('>Check<') < html.indexOf('>Toast<'), 'alphabetical');
});

test('the scenes index: groups, scene numbers, no search script', () => {
  const groups = sceneGroups([{ title: 'Volume I', note: 'noise', ids: ['paus'] }], [scene('paus', 'Monsoon')]);
  const html = indexPage('scene', { groups, posters: {} });
  assert.match(html, /Volume I <span class="s-group-note">noise<\/span>/);
  assert.match(html, /Scene I/);
  assert.match(html, /href="scenes\/paus"/);
  assert.doesNotMatch(html, /index-page\.js|<sg-scene/);
});

const meta = { title: 'Monsoon, through the glass', word: 'Paus', gloss: 'rain', caption: 'A window.', W: 900, H: 600, alt: 'A window in the rain', techniques: ['wobble'], prompt: 'Draw a <window>.', map: [['a phrase', 'wobble', 'why'], { phrase: 'p2', technique: 'noise', why: 'w2' }] };

test('a scene page: one drawing, its words as HTML, prompt and map folded, prev/next', () => {
  const list = [scene('kolam'), scene('paus'), scene('tinto')];
  const html = scenePage(list[1], meta, { list, index: 1, plate: 'II', group: 'Volume I', poster: { w: 900, h: 600 }, extras: [{ href: 'world.html', title: 'Words in the world' }], demo: null, techniqueName: id => id.toUpperCase() });
  assert.equal((html.match(/<sg-scene/g) || []).length, 1);
  assert.match(html, /<sg-scene class="stage" name="paus"/);
  assert.match(html, /<h1 id="scene-title" class="plate-title">Monsoon, through the glass<\/h1>/);
  assert.match(html, /Draw a &lt;window&gt;\./, 'the prompt is escaped');
  assert.match(html, /<details class="fold" id="prompt">/);
  assert.match(html, /<details class="fold" id="map">/);
  assert.doesNotMatch(html, /<details[^>]* open/, 'folded by default');
  assert.match(html, /<dt>p2<\/dt><dd><span class="term">NOISE<\/span>w2<\/dd>/, 'object map entries too');
  assert.match(html, /href="\.\.\/pencil-box#t-wobble"/);
  assert.match(html, /rel="prev"[\s\S]*Kolam|href="\.\.\/scenes\/kolam" rel="prev"/);
  assert.match(html, /href="\.\.\/scenes\/tinto" rel="next"/);
  assert.match(html, /Words in the world/);
  // the poster is the first paint, inside <sg-lazy>, before the (hidden) scene; the scene's module is the lazy src
  assert.match(html, /<sg-lazy src="\.\.\/packages\/scenes\/paus\/index\.js"[^>]*>\s*<picture>[\s\S]*<img class="poster"[^>]*fetchpriority="high"[^>]*>\s*<\/picture>\s*<sg-scene [^>]*name="paus"[^>]* hidden><\/sg-scene>/);
  assert.match(html, /<source type="image\/avif" srcset="\.\.\/posters\/scene-paus\.warm\.light\.avif">/);
  assert.doesNotMatch(html, /scene-still/);
  assert.match(html, /Scene II/);
});

test('an item page: docs and prompt as given markup, deps linked, demo button, install line', () => {
  const list = [comp('badge'), comp('check')];
  const html = itemPage(list[0], { list, index: 0, poster: undefined, demo: '/packages/components/badge/demo.html', docsHtml: '<h2 id="use">Use</h2>', promptHtml: '<p>Make a badge.</p>', deps: [{ name: 'core', type: 'package', title: 'Core' }] });
  assert.match(html, /<h2 id="use">Use<\/h2>/);
  assert.match(html, /<p>Make a badge\.<\/p>/);
  assert.match(html, /href="\.\.\/foundations\/core">Core</);
  assert.match(html, /href="\/packages\/components\/badge\/demo\.html">Open live demo/);
  assert.match(html, /npx @susegad\/cli add badge/);
  assert.match(html, /href="\.\.\/components\/check" rel="next"/);
  assert.doesNotMatch(html, /\.md"/);
});

test('an item page with no docs says so plainly', () => {
  const html = itemPage(comp('x'), { list: [comp('x')], index: 0, demo: null, docsHtml: '', promptHtml: '', deps: [] });
  assert.match(html, /Documentation for this component is pending/);
  assert.doesNotMatch(html, /Open live demo|id="prompt"/);
});

test('the pencil box: each technique with the scenes that use it', () => {
  const html = pencilBoxPage({ wobble: ['wobbly ink', 'lines drawn by hand'], lone: ['lonely', 'unused'] }, [{ item: scene('paus'), meta: { word: 'Paus', techniques: ['wobble'] } }]);
  assert.match(html, /id="t-wobble"[\s\S]*href="scenes\/paus">Paus</);
  assert.match(html, /id="t-lone"><dt>lonely<\/dt><dd>unused<\/dd>/);
});

test('home doors: a picture each where there is one, a count, a line, and a way into the bloom toy', () => {
  const html = homeDoors([{ type: 'scene', count: 28 }, { type: 'component', count: 57 }, { type: 'package', count: 16 }], { 'scene-kolam': { w: 9, h: 6 }, 'sig-bloom': { w: 9, h: 6 } }, 22, { art: { scene: 'scene-kolam', component: 'sig-dialog', package: 'sig-bloom' } });
  assert.match(html, /href="scenes">Scenes<\/a> <span class="door-count">28</);
  assert.match(html, /href="foundations">Foundations</);
  assert.equal((html.match(/<img/g) || []).length, 2, 'the dialog has no picture in these fixtures, so it shows words alone');
  assert.match(html, /door-component">\s*<div class="door-art door-art-plain"/);
  assert.match(html, /href="templates#bloom">Try the greeting card demo</);
  assert.match(html, /href="pencil-box">Drawing techniques<\/a> <span class="door-count">22</);
});

test('old anchors land where the thing lives now', () => {
  const s = ['paus', 'kolam'];
  assert.equal(redirectFor('#paus', s), 'scenes/paus');
  assert.equal(redirectFor('#paus-prompt', s), 'scenes/paus#prompt');
  assert.equal(redirectFor('#kolam-map', s), 'scenes/kolam#map');
  assert.equal(redirectFor('#pencil-box', s), 'pencil-box');
  assert.equal(redirectFor('#scenes', s), 'scenes');
  assert.equal(redirectFor('#t-wobble', s), 'pencil-box#t-wobble');
  assert.equal(redirectFor('#main', s), null, 'the skip link stays');
  assert.equal(redirectFor('#ideas', s), 'developers#ideas', "the three ideas live on the developer's door now");
  assert.equal(redirectFor('', s), null);
});

test('every kind has a page folder distinct from the source tree', () => {
  // out/docs/packages holds the library's own files, so no kind may live at /packages
  assert.ok(Object.values(KINDS).every(k => !['packages', 'tools', 'registry', 'posters'].includes(k.key)));
  assert.equal(esc('<&">'), '&lt;&amp;&quot;&gt;');
});

test('sentences: whole sentences up to the limit, never a cut mid-sentence when one fits', async () => {
  const { sentences } = await import('./site.core.js');
  assert.equal(sentences('One two. Three four. Five six.', 20), 'One two. Three four.');
  assert.equal(sentences('One two. Three four.', 6), 'One two.', 'the first sentence, even a little over');
  assert.equal(sentences('A very long first sentence indeed.', 10), 'A very lon…', 'but never a whole paragraph');
  assert.equal(sentences('No full stop at all', 50), 'No full stop at all');
  assert.equal(sentences('Uses 0.5 and v1.2 inside. Then more.', 30), 'Uses 0.5 and v1.2 inside.', 'a dot inside a number is not an end');
});

test('the use-this-scene box: the site URL in every line, copyable, keyboard reachable', () => {
  const list = [scene('paus')];
  const html = scenePage(list[0], meta, { list, index: 0, plate: null, group: 'More scenes', poster: undefined, extras: [], demo: null, techniqueName: id => id });
  assert.match(html, /<div class="scene-use">/);
  assert.match(html, /<h2 class="use-title">Use this scene<\/h2>/);
  // every line loads from the site, never a repo-relative path that only works here
  const box = html.match(/<pre class="use-code"[^>]*>([\s\S]*?)<\/pre>/)[1];
  assert.match(box, /&lt;link rel=&quot;stylesheet&quot; href=&quot;https:\/\/susegad\.asymmetrica\.ai\/packages\/tokens\/tokens\.css&quot;&gt;/);
  assert.match(box, /&lt;script type=&quot;module&quot; src=&quot;https:\/\/susegad\.asymmetrica\.ai\/packages\/scenes\/paus\/index\.js&quot;&gt;&lt;\/script&gt;/);
  assert.match(box, /&lt;sg-scene name=&quot;paus&quot; register=&quot;warm&quot;&gt;&lt;\/sg-scene&gt;/);
  assert.doesNotMatch(box, /src="\.\/|href="\.\./, 'nothing repo-relative in what gets copied');
  assert.match(html, /<button class="copy" type="button" data-copy="use-paus-text">Copy<\/button>/);
  assert.match(html, /tabindex="0" role="region" aria-label="Snippet to copy"/, 'a keyboard can reach a scrollable snippet');
});

test("the nav leads with the showcase and carries every reader's door, the accessibility door among them", () => {
  assert.equal(NAV[0].key, 'showcase', 'someone who wants a page sees what it makes first');
  for (const key of ['start', 'for-teams', 'developers']) assert.ok(NAV.some(n => n.key === key), key);
  assert.ok(NAV.some(n => n.key === 'accessibility'), 'a compliance reader finds the Trust door in the nav');
});

test('link previews: absolute URLs, the default card, a piece previews with its own poster', () => {
  const home = page({ title: 'Scenes', description: 'All the scenes', depth: 0, main: '', path: 'scenes' });
  assert.match(home, /<meta property="og:url" content="https:\/\/susegad\.asymmetrica\.ai\/scenes">/);
  assert.match(home, /<meta property="og:image" content="https:\/\/susegad\.asymmetrica\.ai\/og\.jpg\?v=2">/);
  assert.match(home, /<meta name="twitter:card" content="summary_large_image">/);
  const own = social({ title: 'Vad', description: 'd', path: 'scenes/vad', image: posterImage({ name: 'scene-vad', title: 'Vad' }, { w: 688, h: 459 }) });
  assert.match(own, /og:image" content="https:\/\/susegad\.asymmetrica\.ai\/posters\/scene-vad\.warm\.light\.jpg"/);
  assert.match(own, /og:image:width" content="688"/);
  assert.equal(posterImage({ name: 'x', title: 'x' }, undefined), OG_DEFAULT);
});

test('a template page says how to start it, with create and not add, and has a pathOf', () => {
  const t = { name: 'template-event', type: 'template', title: 'Event page', description: 'A starter site.', registers: ['quiet', 'warm', 'playful'] };
  assert.equal(pathOf(t), 'templates/event');
  const html = itemPage(t, { list: [t], index: 0, poster: undefined, demo: null, docsHtml: '', promptHtml: '', deps: [] });
  assert.match(html, /npx @susegad\/cli create my-site --template event/);
  assert.doesNotMatch(html, /susegad add template-event/);
});

test('a template page offers the site the build made from it, in plain words', () => {
  const t = { name: 'template-event', type: 'template', title: 'Event page', description: 'A starter site.', registers: ['quiet', 'warm', 'playful'] };
  const html = itemPage(t, { list: [t], index: 0, poster: undefined, demo: '/templates/event/site/', docsHtml: '', promptHtml: '', deps: [] });
  assert.match(html, /href="\/templates\/event\/site\/">Live preview<\/a>/);
  assert.doesNotMatch(html, /Open live demo/);
});
