// install() in Node, with a stand-in htmx: only the parts that need no DOM.

import test from 'node:test';
import assert from 'node:assert/strict';
import { install, shimParseHTMLUnsafe } from './htmx.client.js';

test('install registers the extension once; a second call returns the first install', () => {
  const calls = [];
  const htmx = { registerExtension: (name, ext) => calls.push([name, ext]) };
  const a = install(htmx, { doc: {}, registry: undefined });
  const b = install(htmx, { doc: {}, registry: undefined });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'susegad');
  assert.equal(a, b);
  const other = { registerExtension: (n, e) => calls.push([n, e]) };
  assert.notEqual(install(other, { doc: {}, registry: undefined }), a, 'another htmx gets its own');
  assert.equal(calls.length, 2);
});

test('install says so when htmx is missing', () => {
  assert.throws(() => install({}), /htmx 4 is not loaded/);
});

test('shimParseHTMLUnsafe wraps Chromium 143 2-arg throw to 1-arg and leaves working browsers untouched', () => {
  const brokenDoc = {
    parseHTMLUnsafe(html, opts) {
      if (arguments.length > 1) throw new TypeError('Failed to execute parseHTMLUnsafe');
      return `parsed:${html}`;
    },
  };
  assert.equal(shimParseHTMLUnsafe(brokenDoc), true);
  assert.equal(brokenDoc.parseHTMLUnsafe('<p>hi</p>', {}), 'parsed:<p>hi</p>');
  assert.equal(shimParseHTMLUnsafe(brokenDoc), false, 'idempotent once shimmed');

  const modernDoc = { parseHTMLUnsafe(html, opts) { return `ok:${html}:${!!opts}`; } };
  assert.equal(shimParseHTMLUnsafe(modernDoc), false);
  assert.equal(modernDoc.parseHTMLUnsafe('<p>hi</p>', {}), 'ok:<p>hi</p>:true');
});
