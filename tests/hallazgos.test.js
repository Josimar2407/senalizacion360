import assert from 'node:assert/strict';
import test from 'node:test';
import { createScanCallback, searchComparatives } from '../src/utils/comparativeSearch.js';
import { getMaterialCardEntries } from '../src/utils/materialKeys.js';
import { allowsThreeForTwo, cleanGenericDescription, getComparativePromotion, getComparativePromotionPercent, parsePromotion } from '../src/utils/formatUtils.js';
import { createDescriptionResolver, upsertCatalog } from '../src/utils/catalog.js';

const matches = [
  { ean: '0123456789012', dept: '060', promoG: 'PROMO A' },
  { ean: '123456789012', dept: '045', promoG: 'PROMO B' },
  { ean: '1123456789012', dept: '060', promoG: 'PROMO A' },
];

test('H01: una sesión entrega un EAN de texto y bloquea lecturas repetidas', () => {
  const received = [];
  const first = createScanCallback(value => received.push(value));
  first('https://no-es-ean.example/123');
  first('0 123456789012');
  first('0123456789012');
  first('1123456789012');
  const second = createScanCallback(value => received.push(value));
  second('1123456789012');
  assert.deepEqual(received, ['0123456789012', '1123456789012']);
});

test('H01: el escaneo busca coincidencias exactas y conserva la búsqueda manual filtrada', () => {
  const depts = ['060'];
  const promos = ['060::PROMO A'];
  const search = (value, scanned) => searchComparatives(matches, depts, promos, { value, scanned });
  assert.deepEqual(search('0123456789012', true), { matches: matches.slice(0, 2), outsideFilters: true });
  assert.deepEqual(search('123456789012', true).matches, matches.slice(0, 2));
  assert.deepEqual(search('1123456789012', true).matches, [matches[2]]);
  assert.deepEqual(search('0000000000000', true), { matches: [], outsideFilters: false });
  assert.deepEqual(search('67890', false).matches, [matches[0], matches[2]]);
  assert.deepEqual(depts, ['060']);
  assert.deepEqual(promos, ['060::PROMO A']);
});

test('H01.1: escribir un EAN completo usa los mismos resultados exactos que escanear', () => {
  const product = { ean: '2500084267361', descH: '4373 26 SUMMER DAY', dept: '045', promoG: 'PROMO B' };
  const similarGTIN = { ean: '25000842673619', dept: '060', promoG: 'PROMO A' };
  const materials = [...matches, product, similarGTIN];
  const search = (value, scanned = false) => searchComparatives(materials, ['060'], ['060::PROMO A'], { value, scanned });

  assert.deepEqual(search(product.ean), { matches: [product], outsideFilters: true });
  assert.deepEqual(search(product.ean), search(product.ean, true));
  assert.deepEqual(search('0123456789012'), { matches: matches.slice(0, 2), outsideFilters: true });
  assert.deepEqual(search('123456789012').matches, matches.slice(0, 2));
  assert.deepEqual(search('0000000009997'), { matches: [], outsideFilters: false });
  assert.deepEqual(search('84267').matches, [similarGTIN]);
  assert.deepEqual(search('').matches, [matches[0], matches[2], similarGTIN]);
});

test('H01.1: las filas repetidas tienen claves de tarjeta distintas y conservan su clave de cantidad', () => {
  const duplicate = { ...matches[0], descH: 'Otra fila de la misma promoción' };
  const materials = [matches[0], duplicate, matches[2]];
  const entries = getMaterialCardEntries(materials);

  assert.deepEqual(entries.map(({ material }) => material), materials);
  assert.equal(new Set(entries.map(({ cardKey }) => cardKey)).size, materials.length);
  assert.equal(entries[0].quantityKey, entries[1].quantityKey);
  assert.equal(getMaterialCardEntries([matches[2]])[0].cardKey, entries[2].cardKey);
  assert.deepEqual(getMaterialCardEntries(materials.slice(0, 2)), entries.slice(0, 2));
});

test('H02: reconoce tipo, encabezado y descripción para los cinco ejemplos', () => {
  for (const [text, type, heading, description] of [
    ['OFERTA ESPECIAL EN TODOS LOS HORNOS DE MICROONDAS', 'offer', 'OFERTA', 'TODOS LOS HORNOS DE MICROONDAS'],
    ['3X2 EN TODO ALIMENTO, POLICHES Y PREMIOS PARA PERROS Y GATOS', 'quantity', '3X2', 'TODO ALIMENTO, POLICHES Y PREMIOS PARA PERROS Y GATOS'],
    ['HASTA EL 40% DE DESCUENTO EN TODA LA MARCA PRIMUS', 'upTo', 'HASTA 40% DE DESCUENTO', 'TODA LA MARCA PRIMUS'],
    ['20% DESC EN TODOS LOS DESODORANTES', 'percent', '20% DE DESCUENTO', 'TODOS LOS DESODORANTES'],
    ['30%DEC EN TODAS LAS CREMAS', 'percent', '30% DE DESCUENTO', 'TODAS LAS CREMAS'],
    ['HASTA 20% DE DESCUENTO EN GILLETTE', 'upTo', 'HASTA 20% DE DESCUENTO', 'GILLETTE'],
    ['30% DESCUENOT EN SELECCIÓN DE CREMAS CON 10% DE UREA', 'percent', '30% DE DESCUENTO', 'SELECCIÓN DE CREMAS CON 10% DE UREA'],
    ['40% DESCEUNTO EN PANTALLAS', 'percent', '40% DE DESCUENTO', 'PANTALLAS'],
  ]) {
    const result = parsePromotion(text);
    assert.deepEqual([result.type, result.heading, result.description], [type, heading, description]);
    assert.equal(cleanGenericDescription(text), description);
  }
});

test('H02: conserva valores ambiguos e internos y sólo habilita el formato 3X2 correspondiente', () => {
  for (const text of ['CREMA CON 10% DE UREA', '100% ALGODÓN', '20% DE DESCUENTO ENTRE MARCAS', 'DEL 10% AL 20% EN JABONES', '3X2 Y 20% EN JABONES']) {
    assert.equal(cleanGenericDescription(text), text);
    assert.equal(allowsThreeForTwo(parsePromotion(text)), false);
  }
  assert.equal(allowsThreeForTwo(parsePromotion('3 × 2 EN JABONES')), true);
  assert.equal(allowsThreeForTwo(parsePromotion('2X1 EN JABONES')), false);
  assert.equal(allowsThreeForTwo(parsePromotion('20% DESC EN PRODUCTO 3X2')), false);
  assert.equal(getComparativePromotionPercent('HASTA EL 40% DE DESCUENTO EN PRIMUS', 40), null);
  assert.equal(getComparativePromotion('HASTA EL 40% DE DESCUENTO EN PRIMUS', 40).type, 'upTo');
});

test('H06: una edición específica precede al catálogo y las ediciones nunca se limpian', () => {
  const record = { dept:'060', promoG:'3X2 EN JABONES' };
  const custom = 'OFERTA ESPECIAL EN mayúsculas y minúsculas';
  const resolve = createDescriptionResolver(upsertCatalog({}, 'generic', record, custom), [record]);
  assert.equal(resolve('generic', record), custom);
  assert.equal(resolve('generic', record, '30%DEC EN texto individual\nSegunda línea'), '30%DEC EN texto individual\nSegunda línea');
  assert.equal(createDescriptionResolver({}, [record])('generic', record), 'JABONES');
});
