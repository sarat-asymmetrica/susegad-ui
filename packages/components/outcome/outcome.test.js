import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOptions, outcomeModel, markup, valueOf, INCOMPLETE, DEFAULT_LEGEND, DEFAULT_NAME } from './outcome.core.js';

test('options as text: lines or bars, trimmed, empties dropped', () => {
  assert.deepEqual(parseOptions('Called back\n Booked | Nothing happened \n\n').map(o => o.label), ['Called back', 'Booked', 'Nothing happened']);
});
test('options as an array of strings or { value, label }', () => {
  const o = parseOptions(['A', { value: 'b-1', label: 'B' }, { label: 'C' }]);
  assert.deepEqual(o.map(x => [x.value, x.label]), [['a', 'A'], ['b-1', 'B'], ['c', 'C']]);
});
test('values come from the label, fold case and accents, and never collide', () => {
  assert.equal(valueOf('Nothing happened'), 'nothing-happened');
  assert.equal(valueOf('Café, bought'), 'cafe-bought');
  const o = parseOptions('Yes\nyes\nYES');
  assert.deepEqual(o.map(x => x.value), ['yes', 'yes-2', 'yes-3']);
  assert.equal(valueOf('!!!', 3), 'option-3');
});
test('Konkani and Marathi labels keep their letters in the value', () => {
  assert.ok(valueOf('काहीच घडलें ना').includes('काहीच'));
});
test('the model has a name, a legend, options and a quiet value', () => {
  const m = outcomeModel({ options: 'Called back\nNothing happened', quiet: 'Nothing happened', name: 'result', legend: 'How it went' });
  assert.equal(m.ok, true);
  assert.equal(m.name, 'result');
  assert.equal(m.legend, 'How it went');
  assert.equal(m.quietValue, 'nothing-happened');
  assert.deepEqual(m.options.map(o => o.quiet), [false, true]);
});
test('quiet matches by value or by label, in any case', () => {
  assert.equal(outcomeModel({ options: 'A\nB', quiet: 'b' }).quietValue, 'b');
  assert.equal(outcomeModel({ options: ['A', { value: 'z', label: 'Zed' }], quiet: 'ZED' }).quietValue, 'z');
  assert.equal(outcomeModel({ options: 'A\nB', quiet: 'nothing' }).quietValue, null);
});
test('defaults are plain: a legend, a name, nothing chosen', () => {
  const m = outcomeModel({ options: 'A\nB' });
  assert.equal(m.legend, DEFAULT_LEGEND);
  assert.equal(m.name, DEFAULT_NAME);
  assert.ok(m.options.every(o => o.checked === false));
});
test('the chosen value is checked; an unknown value chooses nothing', () => {
  assert.deepEqual(outcomeModel({ options: 'A\nB', value: 'b' }).options.map(o => o.checked), [false, true]);
  assert.deepEqual(outcomeModel({ options: 'A\nB', value: 'q' }).options.map(o => o.checked), [false, false]);
});
test('fewer than two options is refused with one plain line', () => {
  for (const options of ['', 'Only', [], undefined]) {
    const m = outcomeModel({ options });
    assert.equal(m.ok, false);
    assert.equal(m.line, INCOMPLETE);
  }
});
test('the quiet option is never styled: every option has the same keys, and none is a tone, class or colour', () => {
  const m = outcomeModel({ options: 'Good\nBad\nNothing happened', quiet: 'Nothing happened' });
  const keys = o => Object.keys(o).sort().join();
  assert.equal(new Set(m.options.map(keys)).size, 1);
  assert.equal(keys(m.options[0]), 'checked,id,label,quiet,value');
  assert.ok(!Object.keys(m).some(k => /tone|colou?r|class|style|good|bad/i.test(k)));
});
test('hostile labels stay as the characters they are in the model', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const m = outcomeModel({ options: `${evil}\njavascript:alert(1)` });
  assert.equal(m.options[0].label, evil);
  assert.equal(m.options[1].label, 'javascript:alert(1)');
});
test('markup escapes every string, so server-built HTML shows hostile text as text', () => {
  const evil = '<img src=x onerror=alert(1)>';
  const html = markup(outcomeModel({ options: `${evil}\nB`, legend: '"><script>x</script>', name: 'a"b' }));
  assert.ok(!html.includes('<img') && !html.includes('<script'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.match(html, /<fieldset/);
  assert.match(html, /<legend>/);
  assert.equal((html.match(/type="radio"/g) || []).length, 2);
  assert.ok(html.includes('data-quiet') === false);
});
test('markup marks the quiet option with data-quiet and the chosen one checked', () => {
  const html = markup(outcomeModel({ options: 'A\nB', quiet: 'B', value: 'a' }));
  assert.equal((html.match(/data-quiet/g) || []).length, 1);
  assert.equal((html.match(/ checked/g) || []).length, 1);
});
test('default strings: British, sentence case, no exclamation mark, no emoji, no em dash', () => {
  for (const s of [INCOMPLETE, DEFAULT_LEGEND]) {
    assert.ok(!/[!—]|\p{Extended_Pictographic}/u.test(s), s);
    assert.match(s, /^[A-Z][a-z]/);
  }
});
