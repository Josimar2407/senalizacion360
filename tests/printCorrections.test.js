import assert from "node:assert/strict";
import test from "node:test";
import { cleanGenericDescription, fmtMXN, getComparativePromotionPercent } from "../src/utils/formatUtils.js";

test("limpia los cinco prefijos de los hallazgos y conserva porcentajes interiores", () => {
  const examples = [
    ["30% DESCUENTO EN SMARTWATCH", "SMARTWATCH"],
    ["20% DE DESCUENTO EN TODOS LOS DESODORANTES", "TODOS LOS DESODORANTES"],
    ["20% DESC EN TODAS LAS CREMAS", "TODAS LAS CREMAS"],
    ["20%DEC EN SELECCIÓN DE JUGUETES", "SELECCIÓN DE JUGUETES"],
    ["40% DE DESCEUNTO EN PANTALLAS", "PANTALLAS"],
    ["7,5% DESCUENTO EN CREMA CON 10% DE UREA", "CREMA CON 10% DE UREA"],
  ];
  for (const [original, expected] of examples) assert.equal(cleanGenericDescription(original), expected);
});

test("formatea pesos con miles y dos decimales sin completar precios faltantes", () => {
  for (const [value, expected] of [
    [909.93, "$909.93"], [1299.9, "$1,299.90"], [14499.9, "$14,499.90"],
    [18999.9, "$18,999.90"], ["$18,999.90", "$18,999.90"], [0, "$0.00"],
    ["", ""], [null, ""], ["N/D", ""],
  ]) assert.equal(fmtMXN(value), expected);
});

test("usa el descuento de la promoción o el campo explícito del Excel", () => {
  for (const [promotion, field, expected] of [
    ["30% DESCUENTO EN SMARTWATCH", 0.3, 30],
    ["DESCUENTO DEL 20% EN PANTALLAS", null, 20],
    ["SELECCIÓN DE AUDIO", "27,5 %", 27.5],
    ["CAFETERAS", 15, 15],
    ["OFERTA EN CREMAS CON 10% DE UREA", null, null],
    ["PRECIOS ESPECIALES EN PANTALLAS", 23.68, null],
    ["PANTALLAS", 0.3, null],
    ["DEL 10% AL 20% EN JUGUETES", 20, null],
  ]) assert.equal(getComparativePromotionPercent(promotion, field), expected, promotion);
});
