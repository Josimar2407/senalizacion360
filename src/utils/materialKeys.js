import { COMPARATIVE_QUANTITY_KEY } from './constants.js';
import { normalizeEAN } from './formatUtils.js';

const legacyKey = (material) => `${material.dept}::${material.promoG}::${material.ean ?? ''}`;

export function getMaterialQuantityKey(material) {
  if (normalizeEAN(material.ean)) return legacyKey(material);
  return JSON.stringify([material.dept, material.promoG, material.descH ?? '']);
}

export function getMaterialCardEntries(materials) {
  const occurrences = new Map();
  return materials.map((material) => {
    const quantityKey = getMaterialQuantityKey(material);
    const occurrence = occurrences.get(quantityKey) ?? 0;
    occurrences.set(quantityKey, occurrence + 1);
    // Las filas repetidas conservan su clave de captura, pero cada tarjeta necesita su propia clave de React.
    return { material, quantityKey, cardKey: JSON.stringify([quantityKey, occurrence]) };
  });
}

export function indexMaterialsByQuantityKey(materials) {
  const index = new Map();
  for (const material of materials) {
    const key = getMaterialQuantityKey(material);
    if (!index.has(key)) index.set(key, material);
  }
  return index;
}

export function restoreComparativeQuantities(quantities, materials) {
  const legacyKeys = new Map();
  for (const material of materials) {
    if (normalizeEAN(material.ean)) continue;
    const key = legacyKey(material);
    // La impresión V1 tomaba la primera fila cuando varias compartían la clave sin EAN.
    if (!legacyKeys.has(key)) legacyKeys.set(key, getMaterialQuantityKey(material));
  }

  const restored = { ...quantities };
  for (const [key, value] of Object.entries(quantities)) {
    const match = key.match(COMPARATIVE_QUANTITY_KEY);
    const materialKey = match && legacyKeys.get(match[1]);
    if (!materialKey) continue;
    const updated = `${materialKey}-${match[2]}`;
    restored[updated] ??= value;
    delete restored[key];
  }
  return restored;
}
