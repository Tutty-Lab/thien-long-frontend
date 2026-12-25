import {test} from 'node:test';
import assert from 'node:assert/strict';
import {additiveCodes, allergenCodes, markCodes} from '../src/domain/admin-contracts.js';
import {ADDITIVES, additiveText, allergenText, ALLERGENS, CEREALS, MARKS, markSearch, markText, NUTS} from '../src/lib/allergens.js';
import {parsePublicMenu} from '../src/lib/menu.js';
test('empty public catalog is authoritative, not a fallback catalog',()=>{assert.deepEqual(parsePublicMenu([]),[])});
test('public menu preserves current sale and rejects invalid API bodies',()=>{const item={id:'1',name:'Pho',category:'Main',description:'',image:'',price:13,sale:null};assert.equal(parsePublicMenu([item])[0].sale,null);assert.equal(parsePublicMenu([{...item,sale:11.5}])[0].sale,11.5);for(const body of [{error:'Unavailable'},null,[{...item,price:'13'}]])assert.throws(()=>parsePublicMenu(body))});
test('a dish says what the shop stated, and silence stays silence', () => {
  const item = {id: '1', name: 'Pho', category: 'Main', description: 'mit Erdnüssen', image: '', price: 13, sale: null};
  const read = (extra: object) => parsePublicMenu([{...item, ...extra}])[0];
  assert.deepEqual([read({}).allergens, read({}).marks], [null, []]);
  assert.deepEqual(read({allergens: []}).allergens, []);
  assert.deepEqual(read({allergens: ['soy', 3, null]}).allergens, ['soy']);
});
test('allergens are written the way the law asks, in every language', () => {
  assert.equal(allergenText(['cashews', 'soy', 'wheat', 'enhancer'], 'de'), 'Gluten (Weizen), Soja, Nüsse (Cashewkerne)');
  assert.equal(additiveText(['cashews', 'preservative', 'enhancer'], 'de'), 'mit Geschmacksverstärker, mit Konservierungsstoff');
  assert.equal(allergenText(['wheat', 'fish'], 'vi'), 'gluten (lúa mì), cá');
  assert.equal(allergenText(['enhancer'], 'en'), '');
  assert.equal(allergenText(['milk', 'insects'], 'en'), 'milk, insects', 'a word this page does not know yet is not swallowed');
  const words = {...CEREALS, ...NUTS, ...ALLERGENS, ...ADDITIVES, ...MARKS};
  assert.deepEqual(Object.keys(words).sort(), [...allergenCodes, ...additiveCodes, ...markCodes].sort());
  for (const [code, word] of Object.entries(words)) for (const lang of ['de', 'vi', 'en'] as const) assert.ok(word[lang], code + ' ' + lang);
});
test('vegan includes vegetarian without saying it twice', () => {
  assert.deepEqual(markText(['vegetarian', 'vegan', 'halal'], 'de'), ['Vegan', 'Halal']);
  assert.match(markSearch(['vegan']), /Vegetarisch/);
  assert.equal(markSearch([]), '');
});
