import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agruparCompras,
  diasPeriodo,
  fechaCaja,
  ingresoVenta,
  preciosPorDia,
  resumen,
} from "../src/lib/ganancias";

const hoy = new Date("2026-12-20");
const fruta = {
  producto: "FRAMBUESA",
  dia: "2026-12-19",
  kg: 100,
  costo: 207000,
  precio: 2500,
} as const;
test("agrupa varios precios de compra en la fecha de Chile y usa el precio de cada día", () => {
  const compra = {
    producto: fruta.producto,
    createdAt: new Date("2026-12-20T02:59:00Z"),
    kilos: 50,
    montoTotal: 100000,
  };
  const lotes = agruparCompras(
    [
      compra,
      { ...compra, montoTotal: 107000 },
      { ...compra, createdAt: new Date("2026-12-20T03:00:00Z") },
    ],
    [
      {
        producto: fruta.producto,
        fecha: new Date(fruta.dia),
        precioKilo: 2500,
      },
      { producto: fruta.producto, fecha: hoy, precioKilo: 1800 },
    ],
  );
  assert.deepEqual(lotes[0], fruta);
  assert.equal(resumen(lotes).ganancia, 33000);
  assert.equal(resumen(lotes).margen, 33000 / 340000);
  assert.equal(resumen(lotes).rentabilidad, 33000 / 307000);
  assert.equal(resumen([lotes[1]]).ganancia, -10000);
});
test("una corrección histórica suma la misma diferencia al día, semana y mes", () => {
  const anterior = resumen([fruta]);
  assert.equal(anterior.ganancia, 43000);
  for (const vista of ["dia", "semana", "mes"]) {
    const dias = diasPeriodo(new Date(fruta.dia), vista, hoy);
    const filas = [fruta, { ...fruta, dia: "2026-12-17" }].filter((l) =>
      dias.includes(l.dia),
    );
    const nuevo = resumen(
      filas.map((l) => (l.dia === fruta.dia ? { ...l, precio: 2600 } : l)),
    );
    assert.equal(nuevo.ganancia!, resumen(filas).ganancia! + 10000);
    assert.equal(nuevo.costo, resumen(filas).costo);
  }
});
test("un precio pendiente no se convierte en pérdida ni afecta los porcentajes", () => {
  const pendiente = { ...fruta, producto: "MORA" as const, precio: null };
  assert.equal(resumen([]).ganancia, null);
  assert.equal(resumen([pendiente]).ganancia, null);
  const parcial = resumen([fruta, pendiente]);
  assert.equal(parcial.pendientes, 1);
  assert.equal(parcial.costo, 207000);
  assert.equal(parcial.ganancia, 43000);
  assert.equal(parcial.margen, 43000 / 250000);
  assert.equal(ingresoVenta(1.2345, 2500), 3088);
});
test("semana de domingo a sábado, mes bisiesto y límite de hoy", () => {
  assert.deepEqual(diasPeriodo(new Date("2026-12-01"), "semana", hoy), [
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
  ]);
  assert.equal(diasPeriodo(new Date("2024-02-10"), "mes", hoy).length, 29);
  assert.equal(diasPeriodo(hoy, "mes", hoy).length, 20);
  assert.equal(fechaCaja("2026-02-30", hoy), null);
  assert.equal(fechaCaja("2026-12-21", hoy), null);
});

test("mantiene el precio por fruta entre semanas y años hasta el siguiente cambio", () => {
  const inicial = {
    producto: fruta.producto,
    fecha: new Date("2026-12-23"),
    precioKilo: 2700,
    precioVigente: 2700,
  };
  const ventas = [
    inicial,
    { ...inicial, fecha: new Date("2027-02-01"), precioKilo: 2900, precioVigente: 2900 },
    { ...inicial, fecha: new Date("2027-01-02"), precioKilo: 2600, precioVigente: null },
  ];
  const precio = preciosPorDia(ventas);
  assert.equal(precio("FRAMBUESA", "2026-12-22"), null);
  assert.equal(precio("MORA", "2027-01-01"), null);
  assert.equal(precio("FRAMBUESA", "2027-01-01"), 2700);
  assert.equal(precio("FRAMBUESA", "2027-01-02"), 2600);
  assert.equal(precio("FRAMBUESA", "2027-01-31"), 2700);
  assert.equal(precio("FRAMBUESA", "2027-02-01"), 2900);
  assert.equal(precio("FRAMBUESA", "2028-01-01"), 2900);
  const lotes = agruparCompras([{
    producto: fruta.producto,
    createdAt: new Date("2027-01-31T15:00:00Z"),
    kilos: 10,
    montoTotal: 21000,
  }], ventas);
  assert.equal(resumen(lotes).ganancia, 6000);
});

test("corregir el día del cambio en Caja conserva la tarifa posterior", () => {
  const precio = preciosPorDia([{
    producto: fruta.producto,
    fecha: hoy,
    precioKilo: 2500,
    precioVigente: 2700,
  }]);
  assert.equal(precio(fruta.producto, "2026-12-20"), 2500);
  assert.equal(precio(fruta.producto, "2026-12-21"), 2700);
});
