import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as XLSX from 'xlsx/xlsx.mjs';
import { createScanCallback, searchComparatives } from '../src/utils/comparativeSearch.js';
import { getComparativePromotion } from '../src/utils/formatUtils.js';
import { getMaterialQuantityKey } from '../src/utils/materialKeys.js';
import { importPromotions, PromotionImportError } from '../src/utils/importPromotions.js';

const headings = [
  'Departamento', 'Descripción Departamento', 'Descricpion Larga', 'Descripción del Material',
  'Código EAN/UPC', 'De:', 'A:', 'Porcentaje', 'Fecha de:', 'Fecha a:',
  'InvTotal', 'Bodega', 'Piso de Ventas', 'Bodega Externa', 'Bodega Externa 2', 'Centros', 'Centros',
];
const fixtureRow = [
  '060', 'ELECTRÓNICA', 'SELECCIÓN DE ARTÍCULOS', 'EDICIÓN, TAMAÑO GRANDE',
  '0123456789012', 3999.90, 2399.94, '40.00%', '15/12/2026', '23/12/2026',
  0, 2, 3, 0, 0, '1129', '',
];

function asWorkbook(rows, { bookType = 'xlsx', offset = false, date1904 = false } = {}) {
  const book = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(rows, { origin: offset ? 'B3' : 'A1' });
  if (offset) sheet['!ref'] = 'B3:' + XLSX.utils.encode_cell({ r: rows.length + 1, c: rows[0].length });
  if (typeof rows.at(-1)[4] === 'number') {
    const lastNumber = rows.length + (offset ? 2 : 0);
    sheet[(offset ? 'F' : 'E') + lastNumber].z = '0000000000000';
    sheet[(offset ? 'I' : 'H') + lastNumber].z = '0.00%';
  }
  if (date1904) book.Workbook = { WBProps: { date1904: true } };
  XLSX.utils.book_append_sheet(book, sheet, 'Promociones');
  return XLSX.write(book, { type: 'array', bookType });
}

function asTsv(rows) {
  return Buffer.from(rows.map(row => row.join('\t')).join('\r\n'), 'latin1');
}

test('H07: XLSX conserva el modelo, los ceros de una celda formateada y las fechas de Excel', () => {
  const row = [...fixtureRow];
  row.splice(4, 6, 123456789012, 3999.90, 2399.94, 0.4, 45897, 45900);
  const result = importPromotions(asWorkbook([headings, row], { offset: true }));
  assert.equal(result.rowCount, 1);
  const [material] = result.materials;
  assert.equal(material.ean, '0123456789012');
  assert.equal(material.deptName, 'ELECTRÓNICA');
  assert.equal(material.descH, 'EDICIÓN, TAMAÑO GRANDE');
  assert.equal(material.descuentoPct, 0.4);
  assert.equal(material.discountLabel, '40.00%');
  assert.equal(getComparativePromotion(material.promoG, material.discountLabel).percent, 40);
  assert.deepEqual([material.vigDesde, material.vigHasta], ['28/08/2025', '31/08/2025']);
  assert.deepEqual([material.precioRegular, material.precioPromocion, material.invTotal], [3999.90, 2399.94, 5]);
  assert.equal(material.centros, '1129');
  assert.deepEqual(result.promoDatesG['060::SELECCIÓN DE ARTÍCULOS'], { desde: '28/08/2025', hasta: '31/08/2025' });
});

test('H07: texto tabulado Windows-1252 con introducción, columnas reordenadas y vigencias DD.MM.AAAA', () => {
  const order = [4, 13, 2, 0, 1, 5, 6, 9, 8, 3, 10, 11, 12, 14, 7, 15, 16];
  const tsvHeadings = ['Dpt', 'Desc Depto.', ...headings.slice(2)];
  tsvHeadings[12] = 'Piso Vtas';
  tsvHeadings[13] = 'Bodega Ext';
  tsvHeadings[14] = 'Bodeg.Ext2';
  const row = [...fixtureRow];
  row.splice(5, 5, '3,999.90', '2,399.94', '40.00%', '15.12.2026', '23.12.2026');
  const repeated = row.map((value, i) => i === 3 ? 'OTRA FILA CON EL MISMO EAN' : value);
  const zeroStock = row.map((value, i) => [4, 11, 12].includes(i) ? '0' : value);
  const withOrder = (cells) => ['', ...order.map(i => cells[i])];
  const result = importPromotions(asTsv([
    ['Salida de lista'], ['Proveedor', 'Dato'], [], withOrder(tsvHeadings), [],
    withOrder(row), withOrder(repeated), withOrder(zeroStock),
  ]));
  assert.equal(result.rowCount, 3);
  assert.equal(result.materials.length, 2);
  const [first, second] = result.materials;
  assert.deepEqual([first.descH, second.descH], ['EDICIÓN, TAMAÑO GRANDE', 'OTRA FILA CON EL MISMO EAN']);
  assert.deepEqual([first.ean, first.vigDesde, first.vigHasta], ['0123456789012', '15/12/2026', '23/12/2026']);
  assert.deepEqual([first.precioRegular, first.precioPromocion, first.discountLabel], [3999.9, 2399.94, '40.00%']);

  let found;
  const scan = createScanCallback(value => {
    found = searchComparatives(result.materials, [], [], { value, scanned: true }).matches;
  });
  scan('0 123456789012');
  assert.deepEqual(found, result.materials);
  assert.equal(getMaterialQuantityKey(first), '060::SELECCIÓN DE ARTÍCULOS::0123456789012');
});

test('H07: mantiene XLS binario y el calendario Excel de 1904', () => {
  const binary = asWorkbook([headings, fixtureRow], { bookType: 'xls' });
  assert.deepEqual(importPromotions(binary).materials.map(({ ean }) => ean), ['0123456789012']);
  const rows = [headings, fixtureRow.map((value, i) => i === 8 ? 0 : i === 9 ? 1 : value)];
  const [row] = importPromotions(asWorkbook(rows, { date1904: true })).materials;
  assert.deepEqual([row.vigDesde, row.vigHasta], ['01/01/1904', '02/01/1904']);
});

test('H07: diferencia porcentajes explícitos, puntos y fracciones Excel sin formato', () => {
  const cases = [0.4, 40, '0.40%', '40%'];
  const rows = cases.map((percent, index) => fixtureRow.map((value, i) => i === 7 ? percent : i === 4 ? '012345678901' + index : value));
  const { materials } = importPromotions(asWorkbook([headings, ...rows]));
  const rates = materials.map(row => getComparativePromotion(row.promoG, row.discountLabel ?? row.descuentoPct).percent ?? null);
  assert.deepEqual(rates, [null, 40, 0.4, 40]);
});

test('H07: rechaza archivos incompletos o dañados con diagnóstico de columnas y filas', () => {
  const withoutEAN = headings.map((header, i) => i === 4 ? 'Otra columna' : header);
  assert.throws(() => importPromotions(asTsv([withoutEAN, fixtureRow])), {
    name: 'Error', message: /faltan Código EAN\/UPC/,
  });
  const invalid = fixtureRow.map((value, i) => i === 5 ? '3,99.90' : i === 8 ? '31.02.2026' : value);
  assert.throws(() => importPromotions(asTsv([headings, [], fixtureRow, invalid])), error =>
    error instanceof PromotionImportError && /Filas con datos inválidos: 1.*fila 4 \(De, Fecha de\)/.test(error.message));
  assert.throws(() => importPromotions(Buffer.from('no es Excel')), /El formato no se reconoce/);
});

const referenceCases = process.env.S360_H07_REFERENCE_CASES;
if (referenceCases) {
  test('H07: importa dos referencias locales con sus conteos y valores esperados', () => {
    const fixtures = JSON.parse(referenceCases);
    assert.equal(fixtures.length, 2);

    for (const { file, counts, sample } of fixtures) {
      const result = importPromotions(readFileSync(file));
      assert.deepEqual([result.rowCount, result.materials.length, result.deptList.length], counts);
      const material = result.materials.find(row => row.ean === sample.ean);
      assert.ok(material);
      for (const [field, expected] of Object.entries(sample)) {
        assert.deepEqual(material[field], expected);
      }
    }
  });
}

