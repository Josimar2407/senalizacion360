import * as XLSX from 'xlsx/xlsx.mjs';
import { fmtDmy, toDate } from './dateUtils.js';

const aliases = {
  dept: ['Departamento', 'Dpt', 'Depto'],
  deptName: ['Descripción Departamento', 'Descripción de Departamento', 'Desc Depto'],
  promoG: ['Descricpion Larga', 'Descripción Larga', 'Descripción de la Promoción', 'Promoción'],
  descH: ['Descripción del Material', 'Descripción Material'],
  ean: ['Código EAN/UPC', 'EAN/UPC', 'EAN', 'UPC'],
  precioRegular: ['De', 'Precio Regular'],
  precioPromocion: ['A', 'Precio Promoción', 'Precio Promocional'],
  descuentoPct: ['Porcentaje', 'Porcentaje de Descuento', 'Descuento (%)'],
  vigDesde: ['Fecha de', 'Fecha de Inicio', 'Vigencia Desde'],
  vigHasta: ['Fecha a', 'Fecha de Fin', 'Vigencia Hasta'],
  invTotal: ['InvTotal', 'Inv Total', 'Inventario Total', 'Existencias'],
  invBodega: ['Bodega'],
  invPiso: ['Piso de Ventas', 'Piso Vtas'],
  ext1: ['Bodega Externa', 'Bodega Ext'],
  ext2: ['Bodega Externa 2', 'Bodeg Ext2'],
  centros: ['Centros'],
};
const required = [
  'dept', 'deptName', 'promoG', 'descH', 'ean', 'precioRegular',
  'precioPromocion', 'descuentoPct', 'vigDesde', 'vigHasta',
];
const stockFields = ['invTotal', 'invBodega', 'invPiso', 'ext1', 'ext2'];
const text = (value) => String(value ?? '').trim();
const normalizeHeader = (value) => text(value).normalize('NFD')
  .replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fieldsByHeader = new Map(Object.entries(aliases).flatMap(([field, names]) =>
  names.map((name) => [normalizeHeader(name), field])));

export class PromotionImportError extends Error {}

function readWorkbook(data) {
  const bytes = new Uint8Array(data);
  const hasSignature = (signature) => signature.every((part, index) => bytes[index] === part);
  const isWorkbook = hasSignature([0x50, 0x4b, 0x03, 0x04])
    || hasSignature([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
    || (bytes[0] === 0x09 && [0x00, 0x02, 0x04, 0x08].includes(bytes[1]));

  if (isWorkbook) {
    try {
      return XLSX.read(bytes, { type: 'array' });
    } catch {
      throw new PromotionImportError('No se pudo leer el libro de Excel. Revisa que el archivo esté completo y se pueda abrir.');
    }
  }

  let contents;
  if (hasSignature([0xff, 0xfe]) || hasSignature([0xfe, 0xff])) {
    contents = new TextDecoder(bytes[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes);
  } else {
    try {
      contents = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      contents = new TextDecoder('windows-1252').decode(bytes);
    }
  }

  if (!contents.includes('\t') || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(contents)) {
    throw new PromotionImportError('El formato no se reconoce. Elige un libro XLS/XLSX o un archivo de promociones separado por tabulaciones.');
  }
  return XLSX.read(contents, { type: 'string', FS: '\t', raw: true });
}

function findTable(workbook) {
  let best = { columns: new Map(), duplicates: new Set() };
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet['!ref']) continue;
    const start = XLSX.utils.decode_range(sheet['!ref']).s;
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: '', blankrows: true });
    for (const [index, row] of rows.entries()) {
      const columns = new Map();
      const duplicates = new Set();
      for (const [column, heading] of row.entries()) {
        const field = fieldsByHeader.get(normalizeHeader(heading));
        if (!field) continue;
        // En ambos reportes «Centros» aparece dos veces. El modelo usa la primera.
        if (!columns.has(field)) columns.set(field, start.c + column);
        else if (field !== 'centros') duplicates.add(field);
      }
      const missing = required.filter((field) => !columns.has(field));
      const hasStock = stockFields.some((field) => columns.has(field));
      if (!missing.length && hasStock && !duplicates.size) {
        return { sheet, rows, columns, headerIndex: index, startRow: start.r };
      }
      if (columns.size > best.columns.size) best = { columns, duplicates };
    }
  }

  if (!best.columns.size) throw new PromotionImportError('No se encontró una fila de encabezados de promociones.');
  const missing = required.filter((field) => !best.columns.has(field)).map((field) => aliases[field][0]);
  if (!stockFields.some((field) => best.columns.has(field))) missing.push('existencias (InvTotal o inventario por ubicación)');
  const details = [];
  if (missing.length) details.push('faltan ' + missing.join(', '));
  if (best.duplicates.size) details.push('se repiten ' + [...best.duplicates].map((field) => aliases[field][0]).join(', '));
  throw new PromotionImportError('No se pudo identificar la tabla de promociones: ' + details.join('. ') + '.');
}

function readNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const normalized = text(value);
  if (!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(normalized)) return null;
  const number = Number(normalized.replaceAll(',', ''));
  return Number.isFinite(number) ? number : null;
}

function readIdentifier(cell) {
  if (typeof cell?.v === 'number' && /^\d+$/.test(text(cell.w))) return text(cell.w);
  return text(cell?.v);
}

function readDate(value, date1904) {
  if (typeof value === 'number') {
    const parts = XLSX.SSF.parse_date_code(value, { date1904 });
    return parts?.d ? new Date(parts.y, parts.m - 1, parts.d) : null;
  }
  const source = text(value);
  const dayFirst = /^(\d{1,2})([./])(\d{1,2})\2(\d{4})$/.exec(source);
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(source);
  if (!dayFirst && !iso) return null;
  const [day, month, year] = dayFirst
    ? [dayFirst[1].padStart(2, '0'), dayFirst[3].padStart(2, '0'), dayFirst[4]]
    : [iso[3], iso[2], iso[1]];
  const formatted = [day, month, year].join('/');
  const date = toDate(formatted);
  return fmtDmy(date) === formatted ? date : null;
}

function readMaterial(cell, date1904) {
  const invalid = new Set();
  const content = (field) => {
    const entry = cell(field);
    if (entry?.t === 'e') {
      invalid.add(field);
      return undefined;
    }
    return entry?.v;
  };
  const readRequiredText = (field) => {
    const value = text(content(field));
    if (!value) invalid.add(field);
    return value;
  };
  const readAmount = (field, mustExist = false) => {
    const value = content(field);
    const amount = readNumber(value);
    if (amount === null && (mustExist || text(value))) invalid.add(field);
    return amount;
  };

  const dept = readRequiredText('dept') && readIdentifier(cell('dept'));
  const deptName = readRequiredText('deptName');
  const promoG = readRequiredText('promoG');
  const descH = readRequiredText('descH');
  const eanValue = content('ean');
  const ean = readIdentifier(cell('ean'));
  if (ean && (!/^\d+$/.test(ean) || (typeof eanValue === 'number' && !Number.isSafeInteger(eanValue)))) {
    invalid.add('ean');
  }

  const precioRegular = readAmount('precioRegular', true);
  const precioPromocion = readAmount('precioPromocion', true);
  if (precioRegular < 0) invalid.add('precioRegular');
  if (precioPromocion < 0) invalid.add('precioPromocion');

  const percentValue = content('descuentoPct');
  const percentText = text(cell('descuentoPct')?.w ?? percentValue);
  const discountLabel = percentText.endsWith('%') ? percentText : '';
  if (percentText) {
    const percent = /^(?:\d+(?:[.,]\d+)?|\.\d+)\s*%?$/.test(percentText)
      ? Number(percentText.replace(/\s*%$/, '').replace(',', '.'))
      : NaN;
    if (!Number.isFinite(percent) || percent > 100) invalid.add('descuentoPct');
  }

  const desde = readDate(content('vigDesde'), date1904);
  const hasta = readDate(content('vigHasta'), date1904);
  if (!desde) invalid.add('vigDesde');
  if (!hasta || (desde && hasta < desde)) invalid.add('vigHasta');

  const [total, bodega, piso, externa, externa2] = stockFields.map((field) => readAmount(field));
  if ([total, bodega, piso, externa, externa2].every((amount) => amount === null)) invalid.add('invTotal');
  const invBodega = bodega ?? 0;
  const invPiso = piso ?? 0;
  const ext1 = externa ?? 0;
  const ext2 = externa2 ?? 0;
  const invTotal = total > 0 ? total : invBodega + invPiso + ext1 + ext2;
  const centros = text(content('centros'));

  return {
    invalid,
    material: {
      dept, deptName, promoG, descH, ean, invBodega, invPiso, ext1, ext2, invTotal,
      precioRegular, precioPromocion, descuentoPct: typeof percentValue === 'number' ? percentValue : text(percentValue),
      ...(discountLabel && { discountLabel }),
      centros, vigDesde: fmtDmy(desde), vigHasta: fmtDmy(hasta),
    },
  };
}

export function importPromotions(data) {
  const workbook = readWorkbook(data);
  const { sheet, rows, columns, headerIndex, startRow } = findTable(workbook);
  const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
  const materials = [];
  const depts = new Map();
  const errors = [];
  let invalidRows = 0;
  let rowCount = 0;
  for (let index = headerIndex + 1; index < rows.length; index++) {
    if (!rows[index].some((value) => text(value))) continue;
    rowCount++;
    const row = startRow + index;
    const cell = (field) => columns.has(field) ? sheet[XLSX.utils.encode_cell({ r: row, c: columns.get(field) })] : undefined;
    const { material, invalid } = readMaterial(cell, date1904);
    if (invalid.size) {
      invalidRows++;
      if (errors.length < 4) {
        errors.push('fila ' + (row + 1) + ' (' + [...invalid].map((field) => aliases[field][0]).join(', ') + ')');
      }
      continue;
    }
    const { dept, deptName, invTotal } = material;
    if (!depts.has(dept)) depts.set(dept, { code: dept, name: deptName, label: dept + ' ' + deptName });
    if (invTotal > 0) materials.push(material);
  }
  if (invalidRows) {
    throw new PromotionImportError('Archivo rechazado. Filas con datos inválidos: ' + invalidRows + '. Revisa ' + errors.join('; ') + '.');
  }
  if (!rowCount) throw new PromotionImportError('La tabla de promociones no contiene registros.');

  const deptList = [...depts.values()].sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }));
  materials.sort((a, b) => b.invTotal - a.invTotal);

  // Conserva la vigencia más amplia de cada promoción visible dentro de su departamento.
  const windows = new Map();
  for (const m of materials) {
    const key = m.dept + '::' + m.promoG;
    const desde = toDate(m.vigDesde);
    const hasta = toDate(m.vigHasta);
    const previous = windows.get(key);
    windows.set(key, {
      desde: previous && previous.desde < desde ? previous.desde : desde,
      hasta: previous && previous.hasta > hasta ? previous.hasta : hasta,
    });
  }
  const promoDatesG = Object.fromEntries([...windows].map(([key, { desde, hasta }]) =>
    [key, { desde: fmtDmy(desde), hasta: fmtDmy(hasta) }]));
  return { deptList, materials, promoDatesG, rowCount };
}

