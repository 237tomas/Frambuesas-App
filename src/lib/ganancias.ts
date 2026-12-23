import type { Producto } from "@/generated/prisma/enums";
import { diaChile } from "./estado-pago";
import { isoDia, sumarDias } from "./semana-pagos";

export function fechaCaja(valor: unknown, hoy: Date) {
  if (typeof valor !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(valor))
    return null;
  const fecha = new Date(valor + "T00:00:00Z");
  return fecha <= hoy && isoDia(fecha) === valor ? fecha : null;
}

export function ingresoVenta(kg: number, precio: number | null) {
  return precio === null
    ? null
    : Math.round((Math.round(kg * 1000) * precio) / 1000);
}

type Compra = {
  createdAt: Date;
  producto: Producto;
  kilos: number;
  montoTotal: number;
};
type Venta = {
  fecha: Date;
  producto: Producto;
  precioKilo: number;
  precioVigente?: number | null;
};

export function preciosPorDia(ventas: Venta[]) {
  const historial = [...ventas].sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  return (producto: Producto, dia: string) => {
    for (const venta of historial) {
      if (venta.producto !== producto) continue;
      const fecha = isoDia(venta.fecha);
      if (fecha === dia) return venta.precioKilo;
      if (fecha < dia && venta.precioVigente != null) return venta.precioVigente;
    }
    return null;
  };
}

export type Lote = {
  dia: string;
  producto: Producto;
  kg: number;
  costo: number;
  precio: number | null;
};

export function agruparCompras(compras: Compra[], ventas: Venta[]) {
  const precioDia = preciosPorDia(ventas);
  const grupos = new Map<string, Lote>();
  for (const compra of compras) {
    const dia = isoDia(diaChile(compra.createdAt));
    const { producto } = compra;
    const clave = dia + producto;
    const lote = grupos.get(clave) ?? {
      dia,
      producto,
      kg: 0,
      costo: 0,
      precio: precioDia(producto, dia),
    };
    lote.kg += compra.kilos;
    lote.costo += compra.montoTotal;
    grupos.set(clave, lote);
  }
  return [...grupos.values()].sort((a, b) => a.dia.localeCompare(b.dia));
}

export function resumen(lotes: Lote[]) {
  let costo = 0,
    venta = 0,
    kg = 0,
    pendientes = 0;
  for (const lote of lotes) {
    kg += lote.kg;
    const ingreso = ingresoVenta(lote.kg, lote.precio);
    // El costo sin precio sigue en egresos, pero no es una pérdida.
    if (ingreso === null) {
      pendientes++;
      continue;
    }
    costo += lote.costo;
    venta += ingreso;
  }
  const ganancia = venta - costo;
  return {
    kg,
    costo,
    venta,
    pendientes,
    ganancia: pendientes === lotes.length ? null : ganancia,
    rentabilidad: costo ? ganancia / costo : null,
    margen: venta ? ganancia / venta : null,
  };
}

export function diasPeriodo(fecha: Date, vista: string, hoy: Date) {
  const mes = new Date(
    Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), 1),
  );
  const inicio =
    vista === "mes"
      ? mes
      : vista === "semana"
        ? sumarDias(fecha, -fecha.getUTCDay())
        : fecha;
  const fin =
    vista === "mes"
      ? new Date(Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth() + 1, 0))
      : vista === "semana"
        ? sumarDias(inicio, 6)
        : fecha;
  const dias: string[] = [];
  for (let dia = inicio; dia <= fin && dia <= hoy; dia = sumarDias(dia, 1))
    dias.push(isoDia(dia));
  return dias;
}
