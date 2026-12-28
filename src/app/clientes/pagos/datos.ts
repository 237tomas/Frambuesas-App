import { camposFruta } from "@/lib/productos";
import { prisma } from "@/lib/prisma";
import { sabadoPago } from "@/lib/estado-pago";
import { pendientesHasta, semanaPagos } from "@/lib/semana-pagos";

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}|[.\s-]/gu, "").toLowerCase();
}

export async function pagosSemana(fecha: string | undefined, consulta: string) {
  const ahora = new Date();
  const corte = sabadoPago(ahora);
  const { sabado, domingo, intervalo } = semanaPagos(fecha, ahora);
  const actual = sabado.getTime() === corte.getTime();
  const pasada = sabado < corte;
  const filas = await prisma.comprobante.findMany({
    where: { anuladoEn: null, OR: [
      // En el historial solo se consultan los pendientes de origen para el aviso.
      ...(actual ? [pendientesHasta(corte)] : pasada
        ? [{ ...pendientesHasta(corte), fechaProgramada: sabado }] : []),
      { modalidadPago: "SABADO", pagadoEn: intervalo },
      { modalidadPago: "INMEDIATO", pagadoEn: intervalo },
      { modalidadPago: null, createdAt: intervalo },
    ] },
    select: {
      id: true, folio: true, clienteId: true, modalidadPago: true, fechaProgramada: true,
      pagadoEn: true, metodoPago: true, createdAt: true,
      ...camposFruta,
      cliente: { select: { nombre: true, rut: true, telefonoWhatsapp: true } },
    },
    orderBy: [{ cliente: { nombre: "asc" } }, { createdAt: "asc" }],
  });

  const grupos = {
    pendientes: new Map<string, typeof filas>(),
    transferencias: new Map<string, typeof filas>(),
    inmediatos: new Map<string, typeof filas>(),
    antiguos: new Map<string, typeof filas>(),
  };
  let saldoAnterior = 0;
  let trasladado = 0;
  let totalSemana = 0;
  const busqueda = normalizar(consulta);
  for (const fila of filas) {
    const { cliente, clienteId, modalidadPago, pagadoEn } = fila;
    if (!normalizar(cliente.nombre).includes(busqueda) && !normalizar(cliente.rut).includes(busqueda)) continue;
    if (modalidadPago === "SABADO" && !pagadoEn) {
      if (pasada) {
        trasladado += fila.montoTotal;
        continue;
      }
      totalSemana += fila.montoTotal;
      if (fila.fechaProgramada && fila.fechaProgramada < corte) saldoAnterior += fila.montoTotal;
    }
    const grupo = modalidadPago === null ? grupos.antiguos
      : modalidadPago === "INMEDIATO" ? grupos.inmediatos
      : pagadoEn ? grupos.transferencias : grupos.pendientes;
    if (!grupo.has(clienteId)) grupo.set(clienteId, []);
    grupo.get(clienteId)!.push(fila);
  }
  return { grupos, domingo, sabado, actual, totalSemana, saldoAnterior, trasladado };
}
