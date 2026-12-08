import { cleanGenericBody, cleanGenericDescription, normalizeEAN, stripLeadingPercent } from './formatUtils.js';

const KEY = 'S360_CATALOG_V1';
const legacyKey = (text) => stripLeadingPercent(cleanGenericBody(text)).toUpperCase();
const hasDescription = (text) => typeof text === 'string' && text.trim() !== '';

function canonicalKey(kind, record) {
  if (kind === 'generic') return JSON.stringify(['generic', record.dept, record.gen ?? record.promoG]);

  const ean = normalizeEAN(record.ean);
  return ean
    ? JSON.stringify(['ean', ean])
    : JSON.stringify(['material', record.dept, record.promoG, record.descH ?? '']);
}

export function loadCatalog() {
  try {
    const catalog = JSON.parse(localStorage.getItem(KEY));
    return catalog && typeof catalog === 'object' && !Array.isArray(catalog) ? catalog : {};
  } catch {
    return {};
  }
}

export function upsertCatalog(current, kind, record, description) {
  if (!hasDescription(description)) return current;
  const catalog = { ...current, ...loadCatalog(), [canonicalKey(kind, record)]: description };
  try { localStorage.setItem(KEY, JSON.stringify(catalog)); } catch {}
  return catalog;
}

export function createDescriptionResolver(catalog, materials) {
  const owners = new Map();
  const claim = (raw, key) => {
    const alias = legacyKey(raw);
    if (!alias) return;
    if (!owners.has(alias)) owners.set(alias, new Set());
    owners.get(alias).add(key);
  };

  for (const record of materials) {
    const product = canonicalKey('comparative', record);
    claim(record.promoG, canonicalKey('generic', record));
    claim(record.descH, product);
    claim(record.ean, product);
  }

  // Las claves V1 pueden ser UPC o EAN sin normalizar. No se fusionan valores en conflicto.
  const legacyEAN = new Map();
  for (const [alias, description] of Object.entries(catalog)) {
    if (!/^\d[\d .-]*$/.test(alias) || !hasDescription(description)) continue;
    const ean = normalizeEAN(alias);
    const key = canonicalKey('comparative', { ean });
    const aliasOwners = owners.get(alias);
    if (aliasOwners && (aliasOwners.size !== 1 || !aliasOwners.has(key))) continue;
    if (!legacyEAN.has(ean)) legacyEAN.set(ean, new Set());
    legacyEAN.get(ean).add(description);
  }

  return (kind, record, specificDescription) => {
    if (hasDescription(specificDescription)) return specificDescription;
    const key = canonicalKey(kind, record);
    if (hasDescription(catalog[key])) return catalog[key];

    const unambiguousDescription = (raw) => {
      const alias = legacyKey(raw);
      const candidates = owners.get(alias);
      if (candidates?.size === 1 && candidates.has(key) && hasDescription(catalog[alias])) return catalog[alias];
      return undefined;
    };

    if (kind === 'generic') {
      const original = record.gen ?? record.promoG;
      return unambiguousDescription(original) ?? cleanGenericDescription(original);
    }

    const matches = legacyEAN.get(normalizeEAN(record.ean));
    if (matches?.size === 1) return matches.values().next().value;
    if (matches) return String(record.descH ?? '');
    return unambiguousDescription(record.ean) ?? unambiguousDescription(record.descH) ?? String(record.descH ?? '');
  };
}
