import assert from 'node:assert/strict';
import test from 'node:test';
import { qrPath } from '../src/lib/qr';
import { tablesOf } from '../src/lib/tables';

test('tables are read the way an owner writes them', () => {
  assert.deepEqual(tablesOf('1-3, A1-A3; T1').tables, ['1', '2', '3', 'A1', 'A2', 'A3', 'T1']);
  assert.deepEqual(tablesOf(' 7 ,7, 6 – 8 ').tables, ['7', '6', '8'], 'no table gets two codes');
  assert.deepEqual(tablesOf('B1-3').tables, ['B1', 'B2', 'B3']);
  assert.deepEqual(tablesOf('Bar 1').tables, ['Bar-1']);
  assert.deepEqual(tablesOf('').tables, []);
  assert.deepEqual(tablesOf('1-2, Sân 9, 9-3, A1-B4, 1-5000, ?x=1'), { tables: ['1', '2'], wrong: ['Sân 9', '9-3', 'A1-B4', '1-5000', '?x=1'] });
});

test('a code has room for the longest address a table can get', () => {
  const link = 'https://' + 'a'.repeat(63) + '.pages.dev/online-bestellen/?tisch=' + 'A'.repeat(16) + '&tenant=' + 'b'.repeat(64);
  assert.ok(qrPath(link).size > 40);
});
