// src/utils/formatUtils.js
export const toNum = (x) => Number(String(x ?? "").replace(/[^\d.-]/g, "")) || 0;
export const digitsOnly = (s) => String(s ?? "").replace(/\D/g, "");
export const normalizeEAN = (raw) => {
  const d = digitsOnly(raw);
  if (!d) return "";
  if (d.length === 12) return "0" + d;      // UPC→EAN13
  if (d.length === 14) return d.slice(-13);   // quitar DPs
  return d;
};
export const fmt2Dec = (v) => {
  const n = Number(v);
  return isNaN(n) ? "" : n.toFixed(2);
};
const mxnFormat = new Intl.NumberFormat("es-MX", {
  style: "currency", currency: "MXN", minimumFractionDigits: 2, maximumFractionDigits: 2,
});

export function priceInCents(value, { allowZero = false } = {}) {
  let amount = value;
  if (typeof value === "string") {
    const text = value.trim();
    if (!/^\$?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return null;
    amount = Number(text.replace(/[$,\s]/g, ""));
  }
  if (typeof amount !== "number") return null;

  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) && cents >= (allowZero ? 0 : 1) ? cents : null;
}

export const fmtMXN = (value) => {
  const cents = priceInCents(value, { allowZero: true });
  return cents === null ? "" : mxnFormat.format(cents / 100);
};

export const isRangePercent = (txt) => /\bdel\s+\d{1,3}\s*%?\s+(?:al|a)\s+\d{1,3}\s*%/i.test(String(txt || ""));
export const extractSinglePercent = (txt) => {
  const s = String(txt || "");
  if (isRangePercent(s)) return null;
  const m = s.match(/(?:^|[^\d.,])(\d{1,3}(?:[.,]\d+)?)\s*%/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

export function getComparativePromotion(promotion, spreadsheetPercent) {
  const result = parsePromotion(promotion);
  if (result.type !== 'plain') return result;

  const field = String(spreadsheetPercent ?? '').trim();
  if (!/^\d+(?:[.,]\d+)?\s*%?$/.test(field)) return result;
  const value = Number(field.replace(/\s*%$/, '').replace(',', '.'));
  // Sin formato, una fracción de Excel no permite distinguir puntos de un porcentaje.
  if (value <= 0 || value > 100 || (value < 1 && !field.endsWith('%'))) return result;
  return { ...result, type: 'percent', percent: value, heading: percentHeading(value) };
}

export const getComparativePromotionPercent = (promotion, spreadsheetPercent) => {
  const result = getComparativePromotion(promotion, spreadsheetPercent);
  return result.type === 'percent' ? result.percent : null;
};

export const cleanGenericBody = (txt) => {
  const orig = String(txt || "");
  const s = orig.toLowerCase();
  if (isRangePercent(s)) return orig;
  const idxEn = s.indexOf(" en ");
  if (idxEn < 0) {
    return orig.toUpperCase();
  }
  let body = orig.slice(idxEn).trim();   // "EN TODA LA LÍNEA NIVEA..."
  body = body.replace(/^en\s+/i, "EN ");

  // Todo en mayúsculas por consistencia
  return body.toUpperCase();
};
const percentHeading = (percent, upto = false) => (upto ? 'HASTA ' : '') + percent + '% DE DESCUENTO';
const dropSeparator = (text) => text.replace(/^[\s:–-]+/, '');

export function parsePromotion(value) {
  const original = String(value ?? '');
  const plain = { type: 'plain', heading: 'OFERTA', description: original };
  const ambiguous = { ...plain, type: 'ambiguous' };
  if (isRangePercent(original) || /^\s*\d+(?:[.,]\d+)?\s*%\s*(?:(?:al|a)\s+|[–-]\s*)\d/i.test(original)) return ambiguous;

  const quantity = original.match(/^\s*(\d+)\s*[x×]\s*(\d+)(?=$|[\s:–-])/i);
  if (quantity) {
    const rest = original.slice(quantity[0].length);
    const marker = rest.match(/^\s*en(?=$|[\s:–-])/i);
    if (!marker && rest.trim()) return ambiguous;
    return {
      type: 'quantity',
      heading: quantity[1] + 'X' + quantity[2],
      description: dropSeparator(marker ? rest.slice(marker[0].length) : rest),
    };
  }

  const percent = original.match(/^\s*(?:(hasta\s+(?:el\s+)?)|ofertas?\s+|descuento\s+(?:del?\s+)?)?(\d+(?:[.,]\d+)?)\s*%/i);
  if (percent) {
    const number = Number(percent[2].replace(',', '.'));
    if (number > 100) return ambiguous;
    const rest = original.slice(percent[0].length);
    if (/^\s*(?:(?:al|a)\s+|[–-]\s*)\d+(?:[.,]\d+)?\s*%/i.test(rest)) return ambiguous;
    const longMarker = /^\s*(?:(?:de\s+)?(?:descuento|descuenot|desceunto)|dcto)\.?\s+en(?=[\s:–-]|$)/i;
    const shortMarker = /^\s*(?:(?:de\s+)?(?:desc|dec|off)\.?(?=[\s:–-]|$)(?:\s+en(?=[\s:–-]|$))?|en(?=[\s:–-]|$))/i;
    const marker = rest.match(longMarker) || rest.match(shortMarker);
    const upto = Boolean(percent[1]);
    const suspicious = /^\s*(?:(?:de|descuento|dto|dcto|algod[oó]n|poli[eé]ster|alcohol|urea)\b|(?:a|al)\s+\d)/i.test(rest);
    if (!marker && suspicious && !upto) return ambiguous;
    if (!marker && rest && !/^[\s:–-]/.test(rest)) return ambiguous;
    return {
      type: upto ? 'upTo' : 'percent',
      percent: number,
      heading: percentHeading(number, upto),
      description: marker ? dropSeparator(rest.slice(marker[0].length)) : upto && rest.trim() ? original : dropSeparator(rest),
    };
  }

  const offer = original.match(/^\s*ofertas?(?:\s+especial(?:es)?)?\s+en(?=[\s:–-]|$)/i);
  if (offer) return { ...plain, type: 'offer', description: dropSeparator(original.slice(offer[0].length)) };
  if (/^\s*(?:ofertas?|precios?\s+especial(?:es)?)\b/i.test(original)) return { ...plain, type: 'offer' };
  return plain;
}

export const cleanGenericDescription = (value) => parsePromotion(value).description;

export const allowsThreeForTwo = (promotion) => promotion.type === 'quantity' && promotion.heading === '3X2';

export const stripLeadingPercent = (txt) => {
  let s = String(txt || "");
  s = s.replace(/^\s*(?:hasta\s+)?\d{1,3}\s*%(?:\s*(?:off|desc(?:\.|uento)?|de\s*desc(?:\.|uento)?))?\s*/i, "");
  s = s.replace(/^[\-:–\s]+/, "");
  return s.trim();
};
