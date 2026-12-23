import assert from "node:assert/strict";
import { test } from "node:test";
import { kilosPorFruta, type LineaFruta } from "../src/lib/productos";

function linea(producto: LineaFruta["producto"], kilos: number) {
  return { producto, kilos, bandejas: 0, precioKilo: 1000, montoTotal: kilos * 1000 };
}

const mixta = {
  producto: null, precioKilo: null, kilos: 50, bandejas: 0, montoTotal: 50000,
  detalles: [linea("FRAMBUESA", 25), linea("MORA", 25)],
};

test("separa frutas aunque tengan el mismo peso", () => {
  assert.equal(kilosPorFruta([mixta]), "25 kg · Frambuesa\n25 kg · Mora");
});

test("agrupa solo la misma fruta entre entregas y conserva los decimales", () => {
  const mora = { ...linea("MORA", 2.5), detalles: [] };
  assert.equal(kilosPorFruta([mora]), "2,5 kg · Mora");
  assert.equal(kilosPorFruta([mixta, mora]), "25 kg · Frambuesa\n27,5 kg · Mora");
});
