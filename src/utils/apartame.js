// Códigos de departamento del catálogo: Bebé, Electrónica, Juguetería y Coleccionables.
const APARTAME_DEPARTMENTS = new Set(["045", "060", "090", "091", "093"]);

export function priceInCents(value) {
  let amount = value;
  if (typeof value === "string") {
    const text = value.trim();
    if (!/^\$?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return null;
    amount = Number(text.replace(/[$,\s]/g, ""));
  }
  if (typeof amount !== "number") return null;

  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

export function calculateApartameDeposit(promotionalPrice) {
  const cents = priceInCents(promotionalPrice);
  if (cents === null) return null;

  // El 30 % dividido entre $5 equivale a 3/5000 del precio expresado en centavos.
  const multiplesOfFive = (BigInt(cents) * 3n + 4999n) / 5000n;
  return Number(multiplesOfFive) * 5;
}

export function getApartameOffer(material) {
  const department = String(material.dept ?? "").trim().padStart(3, "0");
  if (!APARTAME_DEPARTMENTS.has(department)) {
    return { issue: "Este departamento no participa en Apartame." };
  }

  const deposit = calculateApartameDeposit(material.precioPromocion);
  if (deposit === null || priceInCents(material.precioRegular) === null) {
    return { issue: "Apartame requiere precios regular y promocional válidos." };
  }
  return { deposit };
}
