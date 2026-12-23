import assert from "node:assert/strict";
import { test } from "node:test";
import { agruparPesajes, calcularPago } from "../src/lib/pago";

test("agrupa pesajes intercalados y trunca por fruta antes de aplicar su precio", () => {
  const grupos = agruparPesajes(
    [
      { producto: "MORA", kilos: 2.31, bandejas: 1 },
      { producto: "FRAMBUESA", kilos: 3.09, bandejas: 0 },
      { producto: "MORA", kilos: 2.31, bandejas: 1 },
    ],
    250,
  );
  assert.deepEqual(
    grupos.map((g) => [g.producto, g.peso?.neto, g.bandejas]),
    [
      ["MORA", 4100, 2],
      ["FRAMBUESA", 3000, 0],
    ],
  );
  const pagos = grupos.map(
    (g) =>
      calcularPago(
        g.kilos,
        g.bandejas,
        g.gramosBandeja,
        g.producto === "MORA" ? 1500 : 2600,
      )?.montoTotal,
  );
  assert.deepEqual(pagos, [6150, 7800]);
});

test("un pesaje inválido no se compensa con los kilos de otro producto", () => {
  const grupos = agruparPesajes(
    [
      { producto: "FRUTILLA", kilos: 5, bandejas: 0 },
      { producto: "MORA", kilos: 0.2, bandejas: 1 },
    ],
    250,
  );
  assert.equal(grupos[1].peso, null);
});

import { cotizarCompra, type PesajeProducto } from "../src/lib/pago";

const filas: PesajeProducto[] = [
  { producto: "FRAMBUESA", kilos: 4.59, bandejas: 2 },
  { producto: "MORA", kilos: 2.34, bandejas: 1 },
];
const precios = {
  FRAMBUESA: { precioKilo: 2600, modoPrecio: "dia" },
  MORA: { precioKilo: 1800, modoPrecio: "personalizado" },
} as const;

test("una compra mixta tiene un solo pago y suma netos por fruta", () => {
  assert.deepEqual(cotizarCompra(filas, 250, precios).pago, {
    kilos: 6,
    montoTotal: 14000,
  });
  assert.equal(cotizarCompra(filas, 0, precios).pago, null);
  assert.equal(cotizarCompra(filas, 250, { MORA: precios.MORA }).pago, null);
});

test("dos pesajes de la misma fruta conservan el cálculo anterior", () => {
  const compra = cotizarCompra(
    filas.map((f) => ({ ...f, producto: "MORA" })),
    250,
    precios,
  );
  assert.equal(compra.grupos.length, 1);
  assert.deepEqual(compra.pago, { kilos: 6.1, montoTotal: 10980 });
});
