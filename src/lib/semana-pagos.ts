import { diaChile, sabadoPago } from "./estado-pago";
import { chileDateToUtc } from "./timezone";

export function sumarDias(dia: Date, cantidad: number) {
  const fecha = new Date(dia);
  fecha.setUTCDate(fecha.getUTCDate() + cantidad);
  return fecha;
}

export function isoDia(dia: Date) {
  return dia.toISOString().slice(0, 10);
}

function inicioChile(dia: Date) {
  const inicio = chileDateToUtc(dia.getUTCFullYear(), dia.getUTCMonth() + 1, dia.getUTCDate());
  // En el cambio al horario de verano chileno el domingo comienza a la 01:00.
  return diaChile(inicio) < dia ? new Date(inicio.getTime() + 3_600_000) : inicio;
}

export function semanaPagos(fecha: string | undefined, ahora: Date) {
  const dia = fecha && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(fecha)
    ? new Date(fecha + "T00:00:00Z") : null;
  const sabado = dia && Number.isFinite(dia.getTime()) && isoDia(dia) === fecha
    ? sumarDias(dia, 6 - dia.getUTCDay()) : sabadoPago(ahora);
  const domingo = sumarDias(sabado, -6);
  return {
    domingo, sabado,
    intervalo: { gte: inicioChile(domingo), lt: inicioChile(sumarDias(sabado, 1)) },
  };
}

export function pendientesHasta(sabado: Date) {
  return {
    anuladoEn: null, modalidadPago: "SABADO", pagadoEn: null,
    fechaProgramada: { lte: sabado },
  } as const;
}
