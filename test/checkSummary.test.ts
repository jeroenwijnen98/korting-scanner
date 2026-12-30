import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goneNotice, storesDownNotice } from '../public/js/utils/checkSummary.js';
import { saved } from './savedProduct.ts';
import type { CheckSummary } from '../src/types.ts';

const ALL_FINE: CheckSummary = { storesDown: [], unchecked: [], gone: [] };

test('the gone notice names the gone saved products by title', () => {
  const products = [{ ...saved('ah-1', null), title: 'Koffiebonen' }, { ...saved('dirk-2', null), title: 'Thee' }, saved('bol-3', null)];
  assert.equal(goneNotice({ ...ALL_FINE, gone: ['dirk-2', 'ah-1'] }, products), 'Thee, Koffiebonen');
});

test('the gone notice falls back to the id of a saved product the list does not know', () => {
  const products = [{ ...saved('ah-1', null), title: 'Koffiebonen' }];
  assert.equal(goneNotice({ ...ALL_FINE, gone: ['ah-1', 'dirk-2'] }, products), 'Koffiebonen, dirk-2');
});

test('the gone notice is null when nothing is gone', () => {
  assert.equal(goneNotice(ALL_FINE, [saved('ah-1', null)]), null);
});

test('the stores-down notice names the stores and counts their saved products', () => {
  assert.equal(storesDownNotice({ ...ALL_FINE, storesDown: ['ah', 'dirk'], unchecked: ['ah-1', 'dirk-2', 'dirk-3'] }),
    'AH, Dirk. Bonus van 3 producten onbekend.');
  assert.equal(storesDownNotice(ALL_FINE), null);
});
