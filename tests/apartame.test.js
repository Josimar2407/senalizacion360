import assert from "node:assert/strict";
import test from "node:test";
import { calculateApartameDeposit, getApartameOffer, priceInCents } from "../src/utils/apartame.js";
import { APARTAME_FORMAT, APARTAME_SIZES, COMPARATIVE_QUANTITY_KEY, QUARTER_APARTAME_FORMAT } from "../src/utils/constants.js";

test("calcula el anticipo con el precio promocional y redondea al siguiente múltiplo de $5", () => {
  assert.equal(calculateApartameDeposit(909.93), 275);
  assert.equal(calculateApartameDeposit(629.93), 190);
  assert.equal(calculateApartameDeposit(475.93), 145);
  assert.equal(calculateApartameDeposit(1049.93), 315);
  assert.equal(calculateApartameDeposit("$1,299.90"), 390);
  assert.equal(calculateApartameDeposit(50), 15);
  assert.equal(calculateApartameDeposit(50.01), 20);
  assert.equal(calculateApartameDeposit(49.99), 15);
  assert.equal(priceInCents("$1,299.90"), 129990);
});

test("requiere precios positivos y válidos para Apartame", () => {
  for (const price of [undefined, null, "", "N/D", "909.93 pesos", "9,09.93", 0, -10, NaN, Infinity, true]) {
    assert.equal(calculateApartameDeposit(price), null);
    assert.match(getApartameOffer({ dept: "090", precioRegular: 1299.90, precioPromocion: price }).issue, /precios/);
  }

  assert.match(getApartameOffer({ dept: "090", precioRegular: "", precioPromocion: 909.93 }).issue, /precios/);
});

test("acepta los códigos comprobados de los departamentos participantes", () => {
  const prices = { precioRegular: 1299.90, precioPromocion: 909.93 };
  for (const dept of ["045", "060", "090", "091", "093", 45, 60, 90, 91, 93]) {
    assert.deepEqual(getApartameOffer({ dept, ...prices }), { deposit: 275 });
  }

  assert.match(getApartameOffer({ dept: "010", ...prices }).issue, /departamento no participa/);
  assert.match(getApartameOffer({ dept: "", ...prices }).issue, /departamento no participa/);
});

test("distingue las cuatro cantidades de carta y 1/4, normales y Apartame", () => {
  const material = "090::20% DE DESCUENTO EN JUGUETES::0123456789012";
  const quantities = {
    [`${material}-tcarta`]: 2,
    [`${material}-${APARTAME_FORMAT}`]: 3,
    [`${material}-cuarto`]: 4,
    [`${material}-${QUARTER_APARTAME_FORMAT}`]: 5,
  };
  const formats = Object.entries(quantities).map(([key, quantity]) => {
    const [, materialKey, format] = key.match(COMPARATIVE_QUANTITY_KEY);
    assert.equal(materialKey, material);
    return [format, quantity];
  });
  assert.deepEqual(formats, [["tcarta", 2], [APARTAME_FORMAT, 3], ["cuarto", 4], [QUARTER_APARTAME_FORMAT, 5]]);
  assert.equal(APARTAME_SIZES[APARTAME_FORMAT], "tcarta");
  assert.equal(APARTAME_SIZES[QUARTER_APARTAME_FORMAT], "cuarto");
});
