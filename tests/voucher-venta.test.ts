import { test } from "node:test";
import assert from "node:assert/strict";
import { leerFila, semanasDelMes, totales } from "../src/lib/voucher-venta";
import { diasPeriodo } from "../src/lib/ganancias";

const fruta = {
  producto: "FRAMBUESA",
  bandejas: "25",
  kilos: "102,5",
  precioKilo: "2500",
} as const;

test("suma kilos netos sin tara ni truncamiento y calcula por fruta", () => {
  const mora = leerFila({
    producto: "MORA",
    bandejas: "12",
    kilos: "48.3",
    precioKilo: "1800",
  });
  assert.deepEqual(totales([leerFila(fruta)!, mora!]), {
    bandejas: 37,
    kilos: 150.8,
    monto: 343190,
  });
  assert.deepEqual(totales([leerFila({ ...fruta, kilos: "1,001" })!]), {
    bandejas: 25,
    kilos: 1.001,
    monto: 2503,
  });
});

test("rechaza pesos inválidos y precios o bandejas no enteros", () => {
  for (const cambio of [
    { kilos: "1.2345" },
    { kilos: "0" },
    { kilos: "-10" },
    { precioKilo: "0" },
    { precioKilo: "1.1" },
    { bandejas: "" },
    { bandejas: "1.5" },
  ]) {
    assert.equal(leerFila({ ...fruta, ...cambio }), null);
  }
});

test("las semanas empiezan el domingo y respetan los límites del mes y de hoy", () => {
  const hoy = new Date("2027-01-03");
  const diciembre = diasPeriodo(new Date("2026-12-31"), "mes", hoy);
  const semanas = semanasDelMes(diciembre);
  assert.deepEqual(semanas.flat(), diciembre);
  assert.equal(semanas[1][0], "2026-12-06");
  assert.equal(semanas.at(-1)?.at(-1), "2026-12-31");
  assert.deepEqual(semanasDelMes(diasPeriodo(hoy, "mes", hoy)), [
    ["2027-01-01", "2027-01-02"],
    ["2027-01-03"],
  ]);
});
