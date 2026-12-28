import { sabadoPago } from "./estado-pago";
import { pendientesHasta } from "./semana-pagos";
import { prisma } from "./prisma";

export type GrupoPago = {
  clienteId: string;
  fecha: Date;
  ids: string[];
  total: number;
};

export class GrupoModificado extends Error {}

export async function pagarGrupo(grupo: GrupoPago) {
  return prisma.$transaction(async (tx) => {
    const ahora = new Date();
    const corte = sabadoPago(ahora);
    if (grupo.fecha.getTime() !== corte.getTime()) throw new GrupoModificado();
    // Bloquear y actualizar únicamente las entregas que siguen pendientes.
    // Si cambió el grupo revisado, lanzar revierte toda la operación.
    const filas = await tx.comprobante.updateManyAndReturn({
      where: {
        ...pendientesHasta(corte),
        clienteId: grupo.clienteId,
      },
      data: { metodoPago: "TRANSFERENCIA", pagadoEn: ahora },
      select: { id: true, montoTotal: true },
    });
    const ids = new Set(grupo.ids);
    const total = filas.reduce((suma, fila) => suma + fila.montoTotal, 0);
    if (!filas.length || filas.length !== ids.size ||
        filas.some((fila) => !ids.has(fila.id)) || total !== grupo.total) {
      throw new GrupoModificado();
    }
  });
}
