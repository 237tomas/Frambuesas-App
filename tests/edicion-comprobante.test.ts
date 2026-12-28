import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularEdicion, corregirPago, fechaCorregida, esquemaEdicion, type Edicion } from "../src/lib/edicion-comprobante";
import { diaChile } from "../src/lib/estado-pago";
import { isoDia } from "../src/lib/semana-pagos";

const datos: Edicion = {
  fecha: "2026-12-28", pago: "EFECTIVO", clienteId: "uno", observaciones: "",
  gramos: "100", netos: false,
  filas: [
    { producto: "FRAMBUESA", kilos: "2,18", bandejas: "1" },
    { producto: "MORA", kilos: "3.025", bandejas: "0" },
    { producto: "FRAMBUESA", kilos: "2.19", bandejas: "1" },
  ],
  precios: { FRAMBUESA: "1000", MORA: "2000" },
};

test("edición mixta agrupa y descuenta la tara antes de truncar", () => {
  const c = calcularEdicion(datos)!;
  assert.equal(c.kilos, 7.1);
  assert.equal(c.montoTotal, 10100);
  assert.equal(c.bandejas, 2);
  assert.equal(c.pesajes.length, 3);
  assert.equal(c.lineas.length, 2);
  assert.equal(calcularEdicion({ ...datos, gramos: "0" }), null);
  assert.equal(calcularEdicion({ ...datos, precios: {} }), null);
  assert.equal(calcularEdicion({ ...datos, gramos: "3000" }), null);
  assert.equal(esquemaEdicion.safeParse({ ...datos, pago: "OTRO" }).success, false);
});

test("netos históricos conservan montos y no descuentan bandejas dos veces", () => {
  const fila = { producto: "MORA" as const, kilos: "3.025", bandejas: "3" };
  const original = [{ producto: fila.producto, kilos: 3.025, bandejas: 3, precioKilo: 2000, montoTotal: 6051 }];
  const d = { ...datos, netos: true, filas: [fila] };
  assert.equal(calcularEdicion(d, original)?.montoTotal, 6051);
  assert.equal(calcularEdicion({ ...d, precios: { MORA: "3000" } }, original)?.montoTotal, 9075);
  const c = calcularEdicion({ ...d, filas: [{ ...fila, kilos: "3,1" }] })!;
  assert.equal(c.montoTotal, 6200);
  assert.equal(c.bruto, null);
  assert.deepEqual(c.pesajes, []);
  assert.equal(calcularEdicion({ ...d, filas: [fila, fila] }, original), null);
});

test("cambio de mes y de año, sábado pendiente y conservación del pago real", () => {
  const ahora = new Date("2026-12-28T15:00:00Z");
  const original = new Date("2026-11-20T21:00:00Z");
  const fecha = fechaCorregida("2026-12-28", original, ahora)!;
  assert.equal(isoDia(diaChile(fecha)), "2026-12-28");
  assert.ok(fecha <= ahora);
  assert.equal(fechaCorregida("2026-12-29", original, ahora), null);
  assert.equal(fechaCorregida("2026-11-31", original, ahora), null);
  const pendiente = corregirPago("SABADO", fecha, original, ahora);
  assert.equal(isoDia(pendiente.fechaProgramada!), "2027-01-02");
  assert.equal(pendiente.pagadoEn, null);
  assert.equal(pendiente.metodoPago, null);
  assert.equal(corregirPago("PAGADO", fecha, original, ahora).pagadoEn, original);
  assert.equal(corregirPago("TRANSFERENCIA", fecha, original, ahora).pagadoEn, fecha);
  assert.equal(corregirPago("EFECTIVO", fecha, null, ahora).fechaProgramada, null);
});
