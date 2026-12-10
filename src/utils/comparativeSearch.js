import { digitsOnly, normalizeEAN } from './formatUtils.js';

export function createScanCallback(onEAN) {
  let accepted = false;
  return (value) => {
    const text = String(value ?? '').trim();
    if (accepted || !/^\d[\d -]*$/.test(text)) return;
    accepted = true;
    onEAN(digitsOnly(text));
  };
}

export function isExactEANSearch(query, scanned) {
  return Boolean(query) && (scanned || /^\d{12,14}$/.test(query));
}

export function searchComparatives(materials, selectedDepts, selectedPromos, search) {
  const depts = new Set(selectedDepts);
  const promos = new Set(selectedPromos);
  const inFilters = (material) => depts.has(material.dept)
    && (promos.size === 0 || promos.has(`${material.dept}::${material.promoG}`));
  const query = digitsOnly(search.value);
  const ean = normalizeEAN(query);

  if (isExactEANSearch(query, search.scanned)) {
    const matches = materials.filter((material) => normalizeEAN(material.ean) === ean);
    return { matches, outsideFilters: matches.some((material) => !inFilters(material)) };
  }

  const matches = materials.filter((material) => inFilters(material) && (
    !query || digitsOnly(material.ean).includes(query) || normalizeEAN(material.ean) === ean
  ));
  return { matches, outsideFilters: false };
}
