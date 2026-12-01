import assert from "node:assert/strict";
import test from "node:test";
import { COMPARATIVE_QUANTITY_KEY, GENERIC_QUANTITY_KEY, HEADERS_P2 } from "../src/utils/constants.js";
import { cleanGenericDescription, extractSinglePercent } from "../src/utils/formatUtils.js";

test("quita solo las variantes de prefijo inicial y conserva el mensaje comercial", () => {
  const examples = [
    ["20%", ""],
    ["20% DESC", ""],
    ["20%DEC", ""],
    ["20% TODOS LOS DESODORANTES", "TODOS LOS DESODORANTES"],
    ["20% DESC TODAS LAS CREMAS", "TODAS LAS CREMAS"],
    ["30%DEC: TODO EL CALZADO", "TODO EL CALZADO"],
    ["40% DE DESCEUNTO EN TODA LA LÍNEA", "TODA LA LÍNEA"],
    ["7,5% DESC EN SELECCIÓN DE CREMAS CON 10% DE UREA", "SELECCIÓN DE CREMAS CON 10% DE UREA"],
    ["15% DESCARTABLES Y PAÑUELOS", "DESCARTABLES Y PAÑUELOS"],
    ["3x2 EN TODOS LOS JABONES", "3x2 EN TODOS LOS JABONES"],
    ["20% AL 40% EN TODA LA LÍNEA", "20% AL 40% EN TODA LA LÍNEA"],
    ["20% – 40% EN TODA LA LÍNEA", "20% – 40% EN TODA LA LÍNEA"],
  ];
  for (const [description, expected] of examples) {
    assert.equal(cleanGenericDescription(description), expected, description);
  }
  assert.equal(extractSinglePercent("7,5% DESC EN CREMAS CON 10% DE UREA"), 7.5);
});

test("los formatos activos excluyen 1/8 y conservan las demás claves", () => {
  const promotion = "090::20% DESC EN JUGUETES";
  const material = `${promotion}::0123456789012`;
  assert.equal(GENERIC_QUANTITY_KEY.test(`${promotion}::octavo`), false);
  assert.equal(COMPARATIVE_QUANTITY_KEY.test(`${material}-octavo`), false);

  for (const format of Object.keys(HEADERS_P2)) {
    assert.deepEqual(`${promotion}::${format}`.match(GENERIC_QUANTITY_KEY).slice(1), ["090", "20% DESC EN JUGUETES", format]);
    assert.deepEqual(`${material}-${format}`.match(COMPARATIVE_QUANTITY_KEY).slice(1), [material, format]);
  }
});
