import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SCENES,
  SURPRISE_NOTES,
  THEMES,
  ShelfStore,
  characters,
  decodeGift,
  encodeGift,
  hashText,
  melodyFor,
  normalizeGift,
  pickSurprise,
  pitchHeight
} from './app.js';

const gift = {
  to: 'みか 👩🏽‍🚀',
  msg: '雪の夜に、あたたかい思いを。🎄✨',
  scene: 'train',
  theme: 'evergreen',
  from: 'ゆう'
};

test('gift links round-trip UTF-8 notes, names, and emoji', () => {
  const encoded = encodeGift(gift);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')), gift);
  assert.deepEqual(decodeGift('#gift=' + encoded), gift);
  assert.deepEqual(decodeGift(encoded), gift);
});

test('optional sender and unexpected fields stay out of the payload', () => {
  const minimal = { to: 'Jun', msg: 'Happy holidays', scene: 'cabin', theme: 'midnight' };
  assert.deepEqual(decodeGift(encodeGift({ ...minimal, from: ' ', id: 'ignored' })), minimal);
});

test('limits keep whole emoji sequences and accept Japanese at the boundary', () => {
  const emoji = '👩🏽‍🚀';
  const exact = '雪'.repeat(79) + emoji;
  const normalized = normalizeGift({ ...gift, to: 'あ'.repeat(31) + emoji + '後', msg: exact + '後' });
  assert.equal(characters(normalized.to).length, 32);
  assert.equal(normalized.to, 'あ'.repeat(31) + emoji);
  assert.equal(characters(normalized.msg).length, 80);
  assert.equal(normalized.msg, exact);
  assert.deepEqual(decodeGift(encodeGift(normalized)), normalized);
});

test('bad links fail safely and a one-line note normalizes line separators', () => {
  const base64url = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  for (const invalid of [
    null, '', '#gift=', '#gift=_', '#gift=?!', '#gift=' + 'a'.repeat(16001), '_w',
    base64url(null), base64url([]), base64url({ ...gift, scene: 'constructor' }),
    base64url({ ...gift, to: ' ' }), base64url({ ...gift, msg: 13 }),
    base64url({ ...gift, theme: 'unknown' })
  ]) assert.equal(decodeGift(invalid), null);
  assert.throws(() => encodeGift({ ...gift, msg: '' }), TypeError);
  assert.equal(normalizeGift({ ...gift, msg: '雪\nだね' }).msg, '雪 だね');
});

test('the same note produces the same eight pitches across calls', () => {
  const expected = [79, 76, 74, 74, 79, 79, 84, 84];
  assert.deepEqual(melodyFor('メリークリスマス！🎄'), expected);
  assert.deepEqual(melodyFor('メリークリスマス！🎄'), expected);
  assert.notDeepEqual(melodyFor('Snow much love!'), expected);
  assert.deepEqual(melodyFor('Café ☕'), melodyFor('Cafe\u0301 ☕'));
  assert.equal(hashText('hello'), 0x4f9f2cab);
});

test('songs stay on the selected major pentatonic scale and end on its root', () => {
  const roots = [65, 67, 69, 72];
  for (const note of ['', '❄️', 'A little warmth', '星の夜', ...Array.from({ length: 60 }, (_, i) => 'wish ' + i)]) {
    const pitches = melodyFor(note);
    const root = roots[hashText(note.normalize('NFC')) % roots.length];
    assert.equal(pitches.length, 8);
    assert.ok(pitches.every(pitch => Number.isInteger(pitch) && [0, 2, 4, 7, 9].includes((pitch - root) % 12)));
    assert.ok([root, root + 12].includes(pitches.at(-1)));
  }
});

test('melody dots use the same ascending pitch heights across different tunes', () => {
  assert.equal(pitchHeight(65), 0);
  assert.equal(pitchHeight(78), 50);
  assert.equal(pitchHeight(91), 100);

  const pitches = [...new Set([
    ...melodyFor('Snow much love!'),
    ...melodyFor('メリークリスマス！🎄')
  ])].sort((a, b) => a - b);
  const heights = pitches.map(pitchHeight);
  assert.ok(heights.every((height, index) => height >= 0 && height <= 100
    && (index === 0 || height > heights[index - 1])));
});

test('ShelfStore works without localStorage and prevents duplicate gifts and duplicate bell rings', async () => {
  const initial = await ShelfStore.getAll();
  assert.equal(initial.length, 6);
  assert.ok(initial.every(item => item.bells === 0 && item.belled === false));

  // Adding a seed globe returns the existing seed instead of duplicating it.
  const seedDup = await ShelfStore.add({
    to: 'June',
    msg: 'A little warmth for a snowy night.',
    scene: 'cabin',
    theme: 'midnight'
  });
  assert.equal(seedDup.id, 'seed-june');
  assert.equal((await ShelfStore.getAll()).length, 6);

  // Adding a new gift persists in memory fallback and deduplicates exact repeats.
  const created = await ShelfStore.add(gift);
  assert.ok(created && created.id.startsWith('made-'));
  const repeated = await ShelfStore.add({ ...gift });
  assert.equal(repeated.id, created.id);
  assert.equal((await ShelfStore.getAll()).length, 7);

  // Bell rings once per globe per device and ignores unknown ids.
  assert.equal(await ShelfStore.bell('missing-id'), 0);
  assert.equal(await ShelfStore.bell(created.id), 1);
  assert.equal(await ShelfStore.bell(created.id), 1);
  assert.equal(await ShelfStore.bell('seed-june'), 1);
  assert.equal(await ShelfStore.bell('seed-june'), 1);
  const after = await ShelfStore.getAll();
  assert.equal(after.find(item => item.id === created.id)?.belled, true);
  assert.equal(after.find(item => item.id === 'seed-june')?.bells, 1);
});

test('all 5 scenes including Tokyo Alley and Starry Pine round-trip with backward compatibility', () => {
  assert.deepEqual(Object.keys(SCENES), ['cabin', 'train', 'cat', 'alley', 'pine']);
  for (const [scene, label] of Object.entries(SCENES)) {
    assert.ok(label.length > 0);
    const sample = { to: 'Hana', msg: 'Warm winter wishes ✨', scene, theme: 'midnight' };
    const encoded = encodeGift(sample);
    assert.deepEqual(decodeGift('#gift=' + encoded), sample);
  }
  // Verify v1/v2 encoded payload for legacy scene id still decodes identically.
  const legacyPayload = Buffer.from(JSON.stringify({
    to: 'June',
    msg: 'Snow much love!',
    scene: 'cabin',
    theme: 'cranberry'
  })).toString('base64url');
  assert.deepEqual(decodeGift('#gift=' + legacyPayload), {
    to: 'June',
    msg: 'Snow much love!',
    scene: 'cabin',
    theme: 'cranberry'
  });
});

test('pickSurprise returns valid random note, scene, and theme without repeating current values', () => {
  const current = { msg: SURPRISE_NOTES[0], scene: 'cabin', theme: 'midnight' };
  const seenScenes = new Set();
  const seenThemes = new Set();
  for (let i = 0; i < 40; i++) {
    const r = (i * 0.273) % 1;
    const picked = pickSurprise(current, () => r);
    assert.ok(SURPRISE_NOTES.includes(picked.msg));
    assert.ok(Object.hasOwn(SCENES, picked.scene));
    assert.ok(Object.hasOwn(THEMES, picked.theme));
    assert.notEqual(picked.msg, current.msg);
    assert.notEqual(picked.scene, current.scene);
    assert.notEqual(picked.theme, current.theme);
    seenScenes.add(picked.scene);
    seenThemes.add(picked.theme);
  }
  assert.ok(seenScenes.has('alley'));
  assert.ok(seenScenes.has('pine'));
  assert.equal(seenScenes.size, 4);
  assert.equal(seenThemes.size, 2);
});

test('ShelfStore resists seed-id collisions, prototype keys, and QuotaExceededError fallback', async () => {
  const prevWindow = globalThis.window;
  try {
    let stored = '';
    let quotaFull = false;
    globalThis.window = {
      localStorage: {
        getItem() { return stored; },
        setItem(_key, value) {
          if (quotaFull) throw new DOMException('Quota exceeded', 'QuotaExceededError');
          stored = value;
        }
      }
    };

    // First write clears any prior Node-run memoryState via successful setItem.
    await ShelfStore.bell('seed-mika');
    stored = JSON.stringify({
      gifts: [
        { id: 'seed-june', to: 'Impostor', msg: 'Should be ignored', scene: 'cabin', theme: 'midnight' },
        { id: 'made-custom', to: 'Sora', msg: 'Winter sky ✨', scene: 'pine', theme: 'evergreen' },
        { id: 'made-custom', to: 'Dup', msg: 'Duplicate id ignored', scene: 'alley', theme: 'midnight' }
      ],
      bells: { 'made-custom': 2, 'seed-june': -5 },
      belled: {}
    });
    const items = await ShelfStore.getAll();
    assert.equal(items.filter(item => item.id === 'seed-june').length, 1);
    assert.equal(items.find(item => item.id === 'seed-june')?.to, 'June');
    assert.equal(items.find(item => item.id === 'seed-june')?.bells, 0);
    assert.equal(items.filter(item => item.id === 'made-custom').length, 1);
    assert.equal(items.find(item => item.id === 'made-custom')?.bells, 2);
    assert.equal(items.find(item => item.id === 'made-custom')?.belled, true);

    // Prototype keys and non-string ids cannot ring bells.
    assert.equal(await ShelfStore.bell('toString'), 0);
    assert.equal(await ShelfStore.bell('constructor'), 0);
    assert.equal(await ShelfStore.bell(null), 0);

    // When localStorage hits QuotaExceededError, updates stay live in memory for the session.
    quotaFull = true;
    const added = await ShelfStore.add({
      to: 'Haru',
      msg: 'Snowflake melody ❄️',
      scene: 'alley',
      theme: 'cranberry'
    });
    assert.ok(added && added.id.startsWith('made-'));
    assert.equal(await ShelfStore.bell(added.id), 1);
    assert.equal(await ShelfStore.bell(added.id), 1);
    const afterQuota = await ShelfStore.getAll();
    assert.equal(afterQuota.find(item => item.id === added.id)?.bells, 1);
    assert.equal(afterQuota.find(item => item.id === added.id)?.belled, true);
  } finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
});
