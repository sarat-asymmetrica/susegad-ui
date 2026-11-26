import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redact, redactHtml, renderThread, runs, clockOf, dayOf, leakIn, bubbleOutline, arrival, STRINGS } from './chat-thread.core.js';
import { palettes, resolveRoles, contrast, toRgb } from '../../tokens/tokens.js';

test('redact takes out phone numbers in the usual shapes, and keeps only the kind', () => {
  for (const n of ['+91 98765 43210', '+919876543210', '98765-43210', '9876543210', '+44 20 7946 0958']) {
    const r = redact(`call ${n} now`);
    assert.deepEqual(r, [{ text: 'call ' }, { redacted: 'phone', label: STRINGS.redacted.phone }, { text: ' now' }], n);
  }
});

test('redact leaves dates, times, prices and short numbers alone', () => {
  for (const s of ['on 2026-09-27 at 10:12', '₹25,500 for 3 nights', 'order 4412', 'room 12, 4 guests']) {
    assert.deepEqual(redact(s), [{ text: s }], s);
  }
});

test('redact takes out names as whole words, any case, and emails', () => {
  const r = redact('Ask Rohan or rohan.k@example.com; Rohanda is someone else, ROHAN too', { names: ['Rohan'] });
  assert.deepEqual(r.map(x => x.redacted ?? x.text), ['Ask ', 'name', ' or ', 'email', '; Rohanda is someone else, ', 'name', ' too']);
});

test('redactHtml never carries the original characters, and escapes what it keeps', () => {
  const html = redactHtml('<b>Call</b> +91 98765 43210, ask for Rohan', { names: ['Rohan'] });
  assert.ok(!/98765|43210|Rohan/.test(html), html);
  assert.match(html, /&lt;b&gt;Call&lt;\/b&gt; <span class="sg-redacted" data-kind="phone">number removed<\/span>/);
});

test('renderThread: a list with a name, dividers, runs, ticks and no leaks', () => {
  const html = renderThread([
    { day: '2026-03-04' },
    { from: 'them', who: 'Maya', text: 'Hi, this is Maya, 9876543210', time: '2026-03-04T10:12' },
    { from: 'them', who: 'Maya', text: 'Friday?', time: '2026-03-04T10:13' },
    { from: 'me', who: 'Studio', text: 'Yes', time: '2026-03-04T10:31', status: 'read' },
  ], { label: 'With Maya', redact: { names: ['Rohan'] } });
  assert.match(html, /<ol aria-label="With Maya">/);
  assert.match(html, /<li class="sg-chat-day"><time datetime="2026-03-04">4 March 2026<\/time><\/li>/);
  assert.equal((html.match(/data-run="continue"/g) || []).length, 1);
  assert.match(html, /data-from="me" data-status="read"/);
  assert.ok(!html.includes('9876543210'));
});

test('runs: same side and sender continue; a day divider or another speaker breaks it', () => {
  assert.deepEqual(runs([{ from: 'them', who: 'A' }, { from: 'them', who: 'A' }, { day: 'x' }, { from: 'them', who: 'A' }, { from: 'me', who: 'B' }, { from: 'them', who: 'C' }]),
    [false, true, false, false, false, false]);
});

test('clock and day read the written digits, never a time zone', () => {
  assert.equal(clockOf('2026-03-04T23:59:00Z'), '23:59');
  assert.equal(dayOf('2026-12-01'), '1 December 2026');
  assert.equal(dayOf('nonsense'), '');
});

test('leakIn spots a marker that still holds the original', () => {
  assert.equal(leakIn('number removed'), '');
  assert.match(leakIn('+91 98765'), /digits/);
  assert.match(leakIn('a@b.co'), /@/);
  assert.match(leakIn('this is the whole original sentence'), /short label/);
});

test('the bubble is deterministic, two passes, and its tail points out on the speaker\'s side', () => {
  const a = bubbleOutline(200, 60, 's', { side: 'left' });
  assert.deepEqual(a, bubbleOutline(200, 60, 's', { side: 'left' }));
  assert.equal(a.d.length, 2);
  const minX = Math.min(...a.points[0].map(p => p[0]));
  assert.ok(minX < -3, `left tail reaches out to ${minX}`);
  const b = bubbleOutline(200, 60, 's', { side: 'right' });
  assert.ok(Math.max(...b.points[0].map(p => p[0])) > 203);
  const c = bubbleOutline(200, 60, 's', { side: 'left', tail: false });
  for (const [x, y] of c.points[0]) assert.ok(x > -2 && x < 202 && y > -2 && y < 62, `${x},${y}`);
});

test('the bounce happens only at full motion, and a batch is staggered but capped', () => {
  for (const m of ['still', 'state', 'ambient']) assert.equal(arrival(m), null, m);
  const a = arrival('full', 0), z = arrival('full', 40);
  assert.equal(a.frames.at(-1).transform, 'none');
  assert.ok(z.timing.delay <= 350);
  for (const f of a.frames) assert.deepEqual(Object.keys(f).filter(k => !['opacity', 'transform', 'offset'].includes(k)), [], 'transform and opacity only');
});

// Contrast: the playful bubbles, every palette and theme.
for (const name of Object.keys(palettes)) for (const theme of ['light', 'dark']) {
  test(`AA: ${name} ${theme}: playful bubble text reads at 4.5:1`, () => {
    const r = resolveRoles(name, theme), hex = k => toRgb(r[k].hex);
    for (const ink of ['text', 'text-soft']) assert.ok(contrast(hex(ink), hex('selection')) >= 4.5, `${ink} on selection: ${contrast(hex(ink), hex('selection')).toFixed(2)}`);
    assert.ok(contrast(hex('on-accent'), hex('accent')) >= 4.5);
    assert.ok(contrast(hex('surface'), hex('text')) >= 4.5, 'redacted bar');
  });
}

test('a reaction is read as words; unknown emoji still say something', async () => {
  const { reactionLabel } = await import('./chat-thread.core.js');
  assert.equal(reactionLabel('❤️'), 'Reacted with heart');
  assert.equal(reactionLabel(' 👍 '), 'Reacted with thumbs up');
  assert.equal(reactionLabel('🦀'), 'Reacted with an emoji');
});

test('renderThread writes a reply that says what it is, redacted, and a reaction read once', () => {
  const html = renderThread([
    { from: 'them', who: 'Maya', text: 'Call Rohan', time: '2026-03-04T10:12' },
    { from: 'me', who: 'Studio', text: 'Will do', reply: { who: 'Maya', text: 'Call Rohan on 9876543210' }, reaction: '❤️' },
  ], { redact: { names: ['Rohan'] } });
  assert.match(html, /<blockquote class="sg-chat-reply"><span class="sg-chat-sr">Replying to: <\/span><span class="sg-chat-reply-who">Maya<\/span> <span class="sg-chat-reply-text">Call <span class="sg-redacted"/);
  assert.match(html, /<span class="sg-chat-reaction" role="img" aria-label="Reacted with heart"><span aria-hidden="true">❤️<\/span><\/span><\/li>/);
  assert.ok(!/Rohan|9876543210/.test(html));
});

// ── the note variant, the channel line and the composer (GOAL-WRIGHT-PIECES, rung 2, S1) ──

test('channelShown: the line shows on the first message and then only when the channel changes', async () => {
  const { channelShown } = await import('./chat-thread.core.js');
  const at = cs => channelShown(cs.map(channel => ({ from: 'me', channel })));
  assert.deepEqual(at(['WhatsApp', 'WhatsApp', 'WhatsApp']), [true, false, false]);
  assert.deepEqual(at(['WhatsApp', 'The app', 'The app', 'WhatsApp']), [true, true, false, true], 'every change shows, going back included');
  assert.deepEqual(at(['WhatsApp', 'whatsapp ', 'WhatsApp']), [true, false, false], 'case and spacing are not a change');
});

test('channelShown: a message with no channel never shows a line and never resets the one before; a day divider does not reset it either', async () => {
  const { channelShown } = await import('./chat-thread.core.js');
  const out = channelShown([{ channel: 'WhatsApp' }, { from: 'them' }, { day: '2026-03-07' }, { channel: 'WhatsApp' }, { channel: '   ' }, { channel: 'The app' }]);
  assert.deepEqual(out, [true, false, false, false, false, true]);
  assert.deepEqual(channelShown([]), []);
});

test('renderThread: a note is a note on paper, signed through hand, with its source in the source slot and a grave rule only when asked', () => {
  const html = renderThread([
    { from: 'them', who: 'Studio', variant: 'note', text: 'The booking moved to Friday.', source: 'Booking sheet, 4 March 2026', signed: 'Studio (AI)', time: '2026-03-04T10:31' },
    { from: 'them', who: 'Studio', variant: 'note', grave: true, text: 'The deposit was refused.', signed: 'Studio (AI)' },
    { from: 'them', who: 'Studio', variant: 'note', text: 'Unsigned.' },
    { from: 'me', who: 'Maya', text: 'Thank you', grave: true, signed: 'ignored on a bubble', source: 'ignored on a bubble' },
  ]);
  const lis = html.match(/<li [^>]*>[\s\S]*?<\/li>/g);
  assert.match(lis[0], /^<li data-from="them" variant="note" signed="Studio \(AI\)">/);
  assert.match(lis[0], /<small slot="source">Booking sheet, 4 March 2026<\/small>/);
  assert.match(lis[0], /<span class="sg-chat-signed">Studio \(AI\)<\/span><\/li>$/, 'the signature is the last thing in the note, real text');
  assert.ok(lis[0].indexOf('sg-chat-text') < lis[0].indexOf('slot="source"') && lis[0].indexOf('slot="source"') < lis[0].indexOf('sg-chat-signed'), 'words, then source, then signature');
  assert.ok(!/ grave/.test(lis[0]) && / grave/.test(lis[1]), 'grave only where asked');
  assert.ok(!/sg-chat-signed|signed=/.test(lis[2]), 'a note with no signed text invents no signature');
  assert.ok(!/variant|grave|sg-chat-signed|slot="source"|signed=/.test(lis[3]), 'the other party keeps a plain bubble: note words on a bubble are ignored');
});

test('renderThread: a note that says nothing a person could read is signed with the library default, and a signature is escaped in its attribute', () => {
  const html = renderThread([{ from: 'them', variant: 'note', text: 'x', signed: '​⁠ ' }, { from: 'them', variant: 'note', text: 'y', signed: '"><b>' }]);
  assert.match(html, /<span class="sg-chat-signed">\(AI\)<\/span>/);
  assert.match(html, /signed="&quot;&gt;&lt;b&gt;"/);
  assert.ok(!html.includes('"><b>'), html);
});

test('renderThread: a note\'s signature, source and channel are redacted like every other word, in the attribute and in the page', () => {
  const html = renderThread([{ from: 'them', variant: 'note', channel: 'Rohan\'s phone 9876543210', text: 'a', source: 'Ask Rohan, 9876543210', signed: 'Rohan 9876543210' }], { redact: { names: ['Rohan'] } });
  assert.ok(!/Rohan|9876543210/.test(html), html);
});

test('renderThread: the channel line is written only where the channel changes, in the words of the library, and the item keeps its channel', () => {
  const html = renderThread([
    { day: '2026-03-04' },
    { from: 'me', who: 'Maya', text: 'one', channel: 'WhatsApp' },
    { from: 'them', who: 'Studio', text: 'two', channel: 'WhatsApp' },
    { from: 'me', who: 'Maya', text: 'three', channel: 'The app' },
  ]);
  const lines = [...html.matchAll(/<span class="sg-chat-channel">([^<]*)<\/span>/g)].map(m => m[1]);
  assert.deepEqual(lines, ['Via WhatsApp', 'Via The app']);
  assert.equal((html.match(/ channel="/g) || []).length, 3, 'each item keeps its channel so the element can decide again when a server appends');
  assert.match(html, /<li data-from="me" channel="WhatsApp"><span class="sg-chat-channel">Via WhatsApp<\/span>/);
});

test('renderComposer: three ways in, each a native control with a name, and nothing a person has not asked for', async () => {
  const { renderComposer, STRINGS: S } = await import('./chat-thread.core.js');
  const html = renderComposer({ action: '/say' });
  assert.match(html, /<form class="sg-chat-composer" action="\/say" method="post" enctype="multipart\/form-data" aria-label="Write a message">/);
  assert.match(html, /<label class="sg-chat-sr" for="sg-chat-say">Write a message<\/label>/);
  assert.match(html, /<input id="sg-chat-say" name="message" type="text" autocomplete="off" enterkeyhint="send" placeholder="Write a message">/);
  assert.match(html, /<button type="submit">Send<\/button>/);
  assert.match(html, /<input type="file" name="photo" accept="image\/\*">/);
  assert.match(html, /<input type="file" name="voice" accept="audio\/\*" capture>/);
  assert.match(html, /<span class="sg-chat-way-text">Add a photo<\/span>/);
  assert.match(html, /<span class="sg-chat-way-text">Add a voice note<\/span>/);
  assert.equal(S.composer.send, 'Send');
  assert.ok(!/autofocus/.test(html), 'a composer never takes focus on its own');
  assert.ok(!/<script|on\w+=/i.test(html));
});

test('renderComposer: the words, the ids and the target are the builder\'s and are escaped; a way can be left out', async () => {
  const { renderComposer } = await import('./chat-thread.core.js');
  const html = renderComposer({ id: 'say-2', name: 'body', label: 'Message "to" <us>', send: 'Send it', photo: false, voice: 'Record', action: '/s?a=1&b=2' });
  assert.match(html, /aria-label="Message &quot;to&quot; &lt;us&gt;"/);
  assert.match(html, /id="say-2" name="body"/);
  assert.match(html, /action="\/s\?a=1&amp;b=2"/);
  assert.ok(!/name="photo"/.test(html) && /name="voice"/.test(html));
  assert.match(html, /<span class="sg-chat-way-text">Record<\/span>/);
});

test('renderThread: a composer goes after the list, inside the element', () => {
  const html = renderThread([{ from: 'me', text: 'hi' }], { composer: { action: '/say' } });
  assert.match(html, /<\/ol>\n<form class="sg-chat-composer"[\s\S]*<\/form>\n<\/sg-chat-thread>$/);
});

test('the note\'s inks: text, soft text and faint text read at 4.5:1 on paper in every palette and theme', () => {
  for (const name of Object.keys(palettes)) for (const theme of ['light', 'dark']) {
    const r = resolveRoles(name, theme), c = k => toRgb(r[k].hex);
    for (const ink of ['text', 'text-soft', 'text-faint']) {
      assert.ok(contrast(c(ink), c('surface-raised')) >= 4.5, `${name} ${theme}: ${ink} on paper ${contrast(c(ink), c('surface-raised')).toFixed(2)}`);
    }
  }
});

test('runs: a note never continues a run and nothing continues it', () => {
  assert.deepEqual(runs([{ from: 'them', who: 'A' }, { from: 'them', who: 'A', variant: 'note' }, { from: 'them', who: 'A' }, { from: 'them', who: 'A' }]), [false, false, false, true]);
});

test('a note signed in Devanagari, Persian or with an emoji keeps its joiners (the signature rule belongs to the hand piece)', async () => {
  const { noteSignature } = await import('./chat-thread.core.js');
  for (const w of ['क्ष\u200Dत्र', 'می\u200Cخواهم', '👩\u200D🍳 Asha']) assert.equal(noteSignature(w), w);
  assert.equal(noteSignature('\u200D'), '(AI)');
});
