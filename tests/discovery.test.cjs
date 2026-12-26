const test = require('node:test');
const assert = require('node:assert/strict');
const { itinerary, chronology, readRoute, extraStory, related } = require('../src/lib/discovery.ts');
const { recommendations, visit, startThread } = require('../src/lib/thread.ts');
const pack = require('../content/museums/tv/pack.json');
test('time budgets, thematic choices, chronology and catalog order', () => {
  const ids = pack.exhibits.map((e) => e.id);
  assert.deepEqual(
    [15, 30, 60].map((n) => itinerary(pack, n, 'За кадром').length),
    [3, 6, 12],
  );
  assert.ok(itinerary(pack, 15, 'За кадром').every((e) => e.tags.includes('За кадром')));
  assert.equal(chronology(pack)[0].id, '101');
  assert.deepEqual(
    pack.exhibits.map((e) => e.id),
    ids,
  );
});
test('shared demo preserves order and rejects unknown, duplicate and unavailable cards', () => {
  assert.deepEqual(
    readRoute(pack, '112,105,101').map((e) => e.id),
    ['112', '105', '101'],
  );
  for (const v of ['101,105,101', '999,101', '../101', '101,', '101,,105', null, ['101'], '101, 105'])
    assert.deepEqual(readRoute(pack, v), []);
  const hidden = {
    ...pack,
    exhibits: pack.exhibits.map((e) => (e.id === '101' ? { ...e, available: false } : e)),
  };
  assert.deepEqual(readRoute(hidden, '101'), []);
  assert.ok(!related(hidden, hidden.exhibits[4]).some((x) => x.item.id === '101'));
});
test('second branch advances and rewards depend on distinct cards', () => {
  const t = startThread('Изобретения', '101');
  const opts = recommendations(pack, t);
  const selected = opts[1];
  const next = visit(t, selected);
  assert.equal(next.current, selected.exhibit.id);
  assert.ok(recommendations(pack, next).every((x) => !next.visited.includes(x.exhibit.id)));
  assert.equal(extraStory(pack, ['101', '101', '105']), undefined);
  const reward = extraStory(pack, ['101', '105', '111']);
  assert.equal(reward.item.visitKind, 'story');
  assert.ok(!['101', '105', '111'].includes(reward.item.id));
});
test('scanner accepts only a local demo route and enumerated reading mode', () => {
  const { demoCode } = require('../src/lib/discovery.ts');
  const site = 'https://example.test';
  const path = '/demo?route=111,101&level=kid';
  assert.equal(demoCode(site + path, site), path);
  for (const code of [
    site + '.other' + path,
    site + path + '&to=home',
    site + path.replace('kid', 'other'),
    site + path.replace('111', '..'),
  ])
    assert.equal(demoCode(code, site), undefined);
});
