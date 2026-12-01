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

export function getComparativePromotionPercent(promotion, spreadsheetPercent) {
  const text = String(promotion ?? "").trim();
  if (isRangePercent(text) || /^hasta\s+\d/i.test(text) || /\d\s*%\s*(?:(?:al|a)\s+|[–-]\s*)\d/i.test(text)) return null;

  const namedDiscount = text.match(/^(?:ofertas?\s+|descuento\s+(?:del?\s+)?)?\d+(?:[.,]\d+)?\s*%/i);
  if (!namedDiscount && /^(?:ofertas?|precios?\s+especial(?:es)?)\b/i.test(text)) return null;

  const field = namedDiscount?.[0] ?? String(spreadsheetPercent ?? "").trim();
  if (!namedDiscount && !/^\d+(?:[.,]\d+)?\s*%?$/.test(field)) return null;
  const value = extractSinglePercent(field.endsWith("%") ? field : `${field}%`);
  // Una fracción sin formato no indica si la celda representa puntos o un porcentaje de Excel.
  return value > 0 && value <= 100 && (value >= 1 || field.endsWith("%")) ? value : null;
}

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
export const cleanGenericDescription = (description) => {
  const original = String(description ?? "");
  const percent = original.match(/^\s*\d+(?:[.,]\d+)?\s*%/);
  if (!percent) return original;

  const rest = original.slice(percent[0].length);
  const longMarker = /^\s*(?:(?:de\s+)?(?:descuento|descuenot|desceunto)|dcto)\.?\s+en(?=[\s:–-]|$)/i;
  const shortMarker = /^\s*(?:(?:de\s+)?(?:desc|dec|off)\.?(?=[\s:–-]|$)(?:\s+en(?=[\s:–-]|$))?|en(?=[\s:–-]|$))/i;
  const marker = rest.match(longMarker) || rest.match(shortMarker);
  if (marker) return rest.slice(marker[0].length).replace(/^[\s:–-]+/, "");

  // Un conector de rango o una leyenda sin reconocer requiere conservar el texto completo.
  if (/^\s*(?:(?:de|descuento|dto|dcto)\b|(?:a|al)\s+\d|[–-]\s*\d+(?:[.,]\d+)?\s*%)/i.test(rest)) return original;
  return !rest || /^[\s:–-]/.test(rest) ? rest.replace(/^[\s:–-]+/, "") : original;
};

export const stripLeadingPercent = (txt) => {
  let s = String(txt || "");
  s = s.replace(/^\s*(?:hasta\s+)?\d{1,3}\s*%(?:\s*(?:off|desc(?:\.|uento)?|de\s*desc(?:\.|uento)?))?\s*/i, "");
  s = s.replace(/^[\-:–\s]+/, "");
  return s.trim();
};
