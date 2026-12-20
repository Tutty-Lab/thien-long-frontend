import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localDateTime, utcDateTime } from '../src/studio-time';
import { translate } from '../src/domain/media-contract';
test('TL-F20 TL-F22 TL-F26 translation fallback', () => {
  assert.equal(translate({ de: 'DE', vi: 'VI' }, 'en'), 'DE');
  assert.equal(translate({ vi: 'VI', en: 'EN' }, 'de'), 'VI');
  assert.equal(translate({ de: '', en: 'EN' }, 'vi'), 'EN');
  assert.equal(translate({ de: 'DE', vi: 'VI' }, 'vi'), 'VI');
});
test('TL-F22 TL-F26 scheduled times respect Berlin summer and winter', () => {
  assert.equal(localDateTime('2026-07-01T00:00:00Z'), '2026-07-01T02:00');
  assert.equal(utcDateTime('2026-01-01T01:00'), '2026-01-01T00:00:00.000Z');
  assert.equal(utcDateTime('2026-03-29T02:30'), null);
});
