import assert from 'node:assert/strict';
import test from 'node:test';
import { createDescriptionResolver, loadCatalog, upsertCatalog } from '../src/utils/catalog.js';
import { getMaterialQuantityKey, indexMaterialsByQuantityKey, restoreComparativeQuantities } from '../src/utils/materialKeys.js';

const promo = '20% DE DESCUENTO EN TODAS LAS CREMAS';
const first = { dept: '060', promoG: promo, descH: 'Crema día en frasco', ean: '123456789012' };
const second = { dept: '045', promoG: promo, descH: 'Crema noche en frasco', ean: '123456789013' };

test('separa genéricos por departamento y conserva lo escrito en el catálogo V1', (t) => {
  let stored = JSON.stringify({ 'EN TODAS LAS CREMAS': 'Corrección ambigua anterior' });
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem(key) { assert.equal(key, 'S360_CATALOG_V1'); return stored; },
    setItem(key, value) { assert.equal(key, 'S360_CATALOG_V1'); stored = value; },
  } });
  t.after(() => {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    else delete globalThis.localStorage;
  });

  const custom = '100% DE DESCUENTO EN la marca impresa\nSolo versión de muestra';
  const before = loadCatalog();
  const updated = upsertCatalog(before, 'generic', { dept: first.dept, gen: promo }, custom);
  const resolve = createDescriptionResolver(loadCatalog(), [first, second]);
  assert.equal(resolve('generic', first), custom);
  assert.equal(resolve('generic', second), 'TODAS LAS CREMAS');
  assert.equal(updated['EN TODAS LAS CREMAS'], before['EN TODAS LAS CREMAS']);
  assert.equal(Object.keys(JSON.parse(stored)).length, 2);
});

test('recupera correcciones V1 inequívocas y no propaga una descripción antigua compartida', () => {
  const legacy = { 'EN TODAS LAS CREMAS': 'Promoción de crema', 'EN FRASCO': 'Presentación anterior' };
  const single = createDescriptionResolver(legacy, [first]);
  assert.equal(single('generic', first), 'Promoción de crema');
  assert.equal(single('comparative', first), 'Presentación anterior');

  const multiple = createDescriptionResolver(legacy, [first, second]);
  assert.equal(multiple('comparative', first), first.descH);
  assert.equal(multiple('comparative', second), second.descH);
  assert.equal(multiple('generic', first), 'TODAS LAS CREMAS');
});

test('resuelve UPC y EAN equivalentes sin mezclar artículos ni seleccionar alias en conflicto', () => {
  const padded = { ...first, ean: '0 123456789012' };
  const legacy = { [first.ean]: 'Corrección UPC' };
  assert.equal(createDescriptionResolver(legacy, [padded, second])('comparative', padded), 'Corrección UPC');

  const conflicting = { ...legacy, '0123456789012': 'Corrección EAN distinta' };
  assert.equal(createDescriptionResolver(conflicting, [first, padded])('comparative', first), first.descH);
  const catalog = upsertCatalog(conflicting, 'comparative', padded, 'Texto nuevo del mismo producto');
  const resolve = createDescriptionResolver(catalog, [first, padded, second]);
  assert.equal(resolve('comparative', first), 'Texto nuevo del mismo producto');
  assert.equal(resolve('comparative', second), second.descH);
  assert.equal(catalog['0123456789012'], conflicting['0123456789012']);
  assert.equal(catalog[first.ean], legacy[first.ean]);
});

test('sin EAN distingue las filas por departamento, promoción y descripción original', () => {
  const one = { ...first, ean: '' };
  const two = { ...second, dept: one.dept, ean: '' };
  const catalog = upsertCatalog({}, 'comparative', one, 'Crema de día personalizada');
  const resolve = createDescriptionResolver(catalog, [one, two]);
  assert.equal(resolve('comparative', one), 'Crema de día personalizada');
  assert.equal(resolve('comparative', two), two.descH);
  assert.notEqual(getMaterialQuantityKey(one), getMaterialQuantityKey(two));
  assert.equal(indexMaterialsByQuantityKey([one, two]).get(getMaterialQuantityKey(two)), two);

  const legacy = `${one.dept}::${one.promoG}::-cuarto`;
  const key = `${getMaterialQuantityKey(one)}-cuarto`;
  assert.deepEqual(restoreComparativeQuantities({ [legacy]: 3 }, [one, two]), { [key]: 3 });
  assert.deepEqual(restoreComparativeQuantities({ [legacy]: 3, [key]: 4 }, [one, two]), { [key]: 4 });
  assert.equal(getMaterialQuantityKey(first), `${first.dept}::${first.promoG}::${first.ean}`);
});
