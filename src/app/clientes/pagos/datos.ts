import { prisma } from "@/lib/prisma";
import { diaChile } from "@/lib/estado-pago";
import { semanaPagos } from "@/lib/semana-pagos";

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}|[.\s-]/gu, "").toLowerCase();
}

export async function pagosSemana(fecha: string | undefined, consulta: string) {
  const ahora = new Date();
  const hoy = diaChile(ahora);
  const { sabado, domingo, intervalo } = semanaPagos(fecha, ahora);
  const [filas, vencidos] = await prisma.$transaction([
    prisma.comprobante.findMany({
      where: { anuladoEn: null, OR: [
        { modalidadPago: "SABADO", fechaProgramada: sabado },
        { modalidadPago: "INMEDIATO", pagadoEn: intervalo },
        { modalidadPago: null, createdAt: intervalo },
      ] },
      select: {
        id: true, folio: true, clienteId: true, modalidadPago: true,
        pagadoEn: true, metodoPago: true, createdAt: true,
        producto: true, kilos: true, precioKilo: true, montoTotal: true,
        cliente: { select: { nombre: true, rut: true, telefonoWhatsapp: true } },
      },
      orderBy: [{ cliente: { nombre: "asc" } }, { createdAt: "asc" }],
    }),
    prisma.comprobante.groupBy({
      by: ["fechaProgramada", "clienteId"],
      where: { anuladoEn: null, modalidadPago: "SABADO", pagadoEn: null, fechaProgramada: { lt: hoy } },
      _sum: { montoTotal: true },
      orderBy: { fechaProgramada: "asc" },
    }),
  ], { isolationLevel: "RepeatableRead" });

  const atrasos = new Map<string, number>();
  for (const fila of vencidos) {
    const dia = fila.fechaProgramada!.toISOString().slice(0, 10);
    atrasos.set(dia, (atrasos.get(dia) ?? 0) + (fila._sum?.montoTotal ?? 0));
  }

  const grupos = {
    pendientes: new Map<string, typeof filas>(),
    transferencias: new Map<string, typeof filas>(),
    inmediatos: new Map<string, typeof filas>(),
    antiguos: new Map<string, typeof filas>(),
  };
  const pendientesSemana = new Set<string>();
  let totalSemana = 0;
  let pagosSemanales = 0;
  const busqueda = normalizar(consulta);
  for (const fila of filas) {
    const { cliente, clienteId, modalidadPago, pagadoEn } = fila;
    if (modalidadPago === "SABADO") {
      if (pagadoEn) pagosSemanales++;
      else {
        pendientesSemana.add(clienteId);
        totalSemana += fila.montoTotal;
      }
    }
    if (!normalizar(cliente.nombre).includes(busqueda) && !normalizar(cliente.rut).includes(busqueda)) continue;
    const grupo = modalidadPago === null ? grupos.antiguos
      : modalidadPago === "INMEDIATO" ? grupos.inmediatos
      : pagadoEn ? grupos.transferencias : grupos.pendientes;
    if (!grupo.has(clienteId)) grupo.set(clienteId, []);
    grupo.get(clienteId)!.push(fila);
  }
  return {
    totalSemana, cantidadPendientes: pendientesSemana.size, pagosSemanales,
    grupos, domingo, sabado, vencida: sabado < hoy, atrasos,
    clientesVencidos: new Set(vencidos.map(v => v.clienteId)).size,
  };
}
