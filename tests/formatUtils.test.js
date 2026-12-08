import assert from "node:assert/strict";
import test from "node:test";
import { cleanGenericDescription } from "../src/utils/formatUtils.js";

test("elimina el prefijo inicial con distintos porcentajes", () => {
  const examples = [
    ["20% DE DESCUENTO EN TODOS LOS DESODORANTES GILLETTE", "TODOS LOS DESODORANTES GILLETTE"],
    ["20% DESCUENTO EN GILLETTE", "GILLETTE"],
    ["30% DE DESCUENTO EN TODAS LAS FRAGANCIAS", "TODAS LAS FRAGANCIAS"],
    ["15% DE DESCUENTO EN SELECCIÓN DE JABONES", "SELECCIÓN DE JABONES"],
    ["100% DE DESCUENTO EN ARTÍCULOS SELECCIONADOS", "ARTÍCULOS SELECCIONADOS"],
    ["7,5% DE DESCUENTO EN DOVE", "DOVE"],
    ["12.5% DE DESCUENTO EN NIVEA", "NIVEA"],
  ];

  for (const [input, expected] of examples) {
    assert.equal(cleanGenericDescription(input), expected);
  }
});

test("reconoce las abreviaciones y las erratas permitidas al inicio", () => {
  const examples = [
    ["20% DE DESCUENTO EN TODOS LOS DESODORANTES", "TODOS LOS DESODORANTES"],
    ["20% DE DESCUENOT EN TODAS LAS CREMAS", "TODAS LAS CREMAS"],
    ["30% DE DESCEUNTO EN TODAS LAS PLAYERAS", "TODAS LAS PLAYERAS"],
    ["20% DESC EN TODA LA PERFUMERÍA", "TODA LA PERFUMERÍA"],
    ["15% DCTO EN SELECCIÓN DE JUGUETES", "SELECCIÓN DE JUGUETES"],
    ["40 % DE DESCUENTO EN TODOS LOS ZAPATOS", "TODOS LOS ZAPATOS"],
    ["10% DESCUENOT EN TODO EL CALZADO", "TODO EL CALZADO"],
    ["10% DESCEUNTO EN TODAS LAS CREMAS", "TODAS LAS CREMAS"],
    ["12,5 % DE DESC EN TODA LA LÍNEA NIVEA, EXCEPTO 2 PACK", "TODA LA LÍNEA NIVEA, EXCEPTO 2 PACK"],
    ["  15.5\u00a0% dCtO\t eN   Crema con 10% de urea", "Crema con 10% de urea"],
  ];

  for (const [input, expected] of examples) {
    assert.equal(cleanGenericDescription(input), expected);
  }
});

test("tolera espacios y mayúsculas sin reescribir el resto", () => {
  assert.equal(
    cleanGenericDescription("  20 \t%  De   dEsCuEnTo   eN \n Selección  de artículos Gillette  "),
    "Selección  de artículos Gillette  ",
  );
});

test("conserva el texto largo y las menciones de descuento dentro de la descripción", () => {
  const description = "TODOS LOS DESODORANTES Y ANTITRANSPIRANTES EN AEROSOL, BARRA Y GEL DE GILLETTE, "
    + "INCLUYE LAS PRESENTACIONES INDICADAS EN TIENDA Y LOS PRODUCTOS CON 10% DE DESCUENTO EN EL ENVASE";

  assert.equal(cleanGenericDescription(`40% DE DESCUENTO EN ${description}`), description);
});

test("deja intactas las descripciones sin el patrón inicial completo", () => {
  const descriptions = [
    "  TODOS LOS DESODORANTES GILLETTE  ",
    "TODAS LAS FRAGANCIAS",
    "Selección de jabones",
    "OFERTA CON 20% DE DESCUENTO EN GILLETTE",
    "HASTA 20% DE DESCUENTO ENTRE MARCAS",
    "DEL 10% AL 20% DE DESCUENTO EN GILLETTE",
    "20% DE DESCUENTO ENTRE MARCAS PARTICIPANTES",
    "20% DE DESCUENTO",
    "20% DE DESCUNETO EN GILLETTE",
    "20% DTO EN GILLETTE",
    "20% DCTO ENCAJES Y CINTAS",
    "CREMA CON 10% DE UREA",
    "KIT 15% DCTO EN TAMAÑO VIAJE",
  ];

  for (const description of descriptions) {
    assert.equal(cleanGenericDescription(description), description);
  }
});

test("acepta descripciones vacías o ausentes", () => {
  assert.equal(cleanGenericDescription(""), "");
  assert.equal(cleanGenericDescription("  "), "  ");
  assert.equal(cleanGenericDescription(null), "");
  assert.equal(cleanGenericDescription(undefined), "");
});
