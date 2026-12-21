import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularPago, leerKilos, promedioPorBandeja } from "../src/lib/pago";

for (const [fruta, minimo, maximo] of [
  ["FRAMBUESA", 1950, 2500],
  ["MORA", 2000, 2800],
] as const) {
  test(`${fruta} incluye ambos límites y compara antes de redondear`, () => {
    for (const limite of [minimo, maximo]) {
      const bruto = (limite + 150) * 4;
      const evaluar = (gramos: number) =>
        promedioPorBandeja(fruta, { kilos: gramos / 1000, bandejas: 4 }, 150);
      assert.deepEqual(evaluar(bruto), { kilos: limite / 1000, enRango: true });
      assert.equal(evaluar(bruto - 1)?.enRango, limite === maximo);
      assert.equal(evaluar(bruto + 1)?.enRango, limite === minimo);
    }
  });
}

test("descuenta cada bandeja y cambia de rango según la fruta", () => {
  const fila = { kilos: leerKilos("24,500"), bandejas: 10 };
  for (const fruta of ["ARANDANO", "FRUTILLA"] as const) {
    assert.deepEqual(promedioPorBandeja(fruta, fila, 150), { kilos: 2.3, enRango: null });
  }
  assert.equal(promedioPorBandeja("FRAMBUESA", fila, 150)?.enRango, true);
  assert.equal(promedioPorBandeja("FRAMBUESA", fila, 500)?.enRango, true);
  assert.equal(promedioPorBandeja("MORA", fila, 500)?.enRango, false);
});

test("el promedio conserva la precisión y el pago sigue truncado", () => {
  assert.deepEqual(promedioPorBandeja("FRAMBUESA", { kilos: 2.1, bandejas: 1 }, 150),
    { kilos: 1.95, enRango: true });
  assert.deepEqual(calcularPago(2.1, 1, 150, 1000), { kilos: 1.9, tara: 0.15, montoTotal: 1900 });
});

test("sin datos válidos no se muestra promedio", () => {
  for (const [kilos, bandejas, tara] of [
    [NaN, 1, 150], [2, 0, 150], [2, 1.5, 150], [2, 1, null],
    [2, 1, 0], [0.3, 2, 150], [0.1, 2, 150],
  ] as const) {
    assert.equal(promedioPorBandeja("MORA", { kilos, bandejas }, tara), null);
  }
});
