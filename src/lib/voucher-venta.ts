import type { Producto } from "@/generated/prisma/enums";
import { productos } from "./productos";
import { leerKilos } from "./pago";

export type FilaVenta = {
  producto: Producto;
  bandejas: string;
  kilos: string;
  precioKilo: string;
};

type Cantidades = { bandejas: number; gramosNetos: number; precioKilo: number };

export function leerFila(fila: FilaVenta) {
  const bandejas = Number(fila.bandejas);
  const gramosNetos = Math.round(leerKilos(fila.kilos) * 1000);
  const precioKilo = Number(fila.precioKilo);
  if (
    !productos.includes(fila.producto) ||
    !/^\d+$/.test(fila.bandejas) ||
    !/^\d+$/.test(fila.precioKilo) ||
    bandejas > 2147483647 ||
    !(gramosNetos > 0 && gramosNetos <= 2147483647) ||
    precioKilo <= 0 ||
    precioKilo > 2147483647 ||
    !Number.isSafeInteger(gramosNetos * precioKilo)
  )
    return null;
  return { producto: fila.producto, bandejas, gramosNetos, precioKilo };
}

export function subtotal({ gramosNetos, precioKilo }: Cantidades) {
  return Math.round((gramosNetos * precioKilo) / 1000);
}

export function totales(filas: Cantidades[]) {
  let bandejas = 0,
    gramos = 0,
    monto = 0;
  for (const fila of filas) {
    bandejas += fila.bandejas;
    gramos += fila.gramosNetos;
    monto += subtotal(fila);
  }
  return { bandejas, kilos: gramos / 1000, monto };
}

export function semanasDelMes(dias: string[]) {
  const semanas: string[][] = [];
  for (const dia of dias) {
    if (!semanas.length || new Date(dia).getUTCDay() === 0) semanas.push([]);
    semanas[semanas.length - 1].push(dia);
  }
  return semanas;
}
