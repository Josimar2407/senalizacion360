import { priceInCents } from "./formatUtils.js";
export { priceInCents } from "./formatUtils.js";

// Códigos de departamento del catálogo: Bebé, Electrónica, Juguetería y Coleccionables.
const APARTAME_DEPARTMENTS = new Set(["045", "060", "090", "091", "093"]);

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
