import type { MetodoPago } from "@/generated/prisma/enums";
import { getChileDateParts } from "./timezone";

export const medios = { EFECTIVO: "Efectivo", TRANSFERENCIA: "Transferencia" };

export function diaChile(instante: Date) {
  const { year, month, day } = getChileDateParts(instante);
  return new Date(Date.UTC(year, month - 1, day));
}

// Las fechas de calendario de PostgreSQL se representan a medianoche UTC.
export function sabadoPago(instante: Date) {
  const dia = diaChile(instante);
  dia.setUTCDate(dia.getUTCDate() + 6 - dia.getUTCDay());
  return dia;
}

export function fechaPago(dia: Date) {
  return dia.toLocaleDateString("es-CL", {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric",
  });
}

export function datosPago(opcion: MetodoPago | "SABADO", ahora: Date) {
  if (opcion === "SABADO") {
    return { modalidadPago: "SABADO", fechaProgramada: sabadoPago(ahora), metodoPago: null, pagadoEn: null } as const;
  }
  return { modalidadPago: "INMEDIATO", fechaProgramada: null, metodoPago: opcion, pagadoEn: ahora } as const;
}
