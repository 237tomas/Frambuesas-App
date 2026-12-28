"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { verificarClaveAdmin } from "@/lib/verificar-clave-admin";
import { prisma } from "@/lib/prisma";
import { generarComprobantePdfBuffer } from "@/lib/comprobante-pdf";
import { nuevoCodigoComprobante } from "@/lib/comprobante-links";
import { getComprobantesBucket, getSupabaseAdminClient } from "@/lib/supabase-admin";
import {
  esquemaEdicion, calcularEdicion, cambiosEdicion, corregirPago, datosIniciales, fechaCorregida,
  type Edicion,
} from "@/lib/edicion-comprobante";
import { porFruta } from "@/lib/productos";
import { formatCLP } from "@/lib/comprobante-ui";

const conflicto = "El comprobante cambió. Vuelve a abrirlo antes de editar.";

export async function editarComprobante(id: string, revision: number, pagoAnterior: string | null,
  entrada: Edicion, clave: string) {
  await requireAdmin();
  const error = await verificarClaveAdmin(clave);
  if (error === "bloqueo") return "Demasiados intentos. Vuelve a intentarlo en 15 minutos.";
  if (error === "configuracion") return "Revisa la configuración de acceso del administrador.";
  if (error) return "Contraseña incorrecta. Vuelve a intentarlo.";
  const parsed = esquemaEdicion.safeParse(entrada);
  if (!parsed.success || typeof id !== "string" || !Number.isInteger(revision)) return "Datos inválidos.";
  const d = parsed.data;
  const anterior = await prisma.comprobante.findUnique({
    where: { id, anuladoEn: null, revision },
    include: { detalles: true, cliente: { select: { nombre: true, rut: true } } },
  });
  if (!anterior || (anterior.pagadoEn?.toISOString() ?? null) !== pagoAnterior) return conflicto;
  const inicial = datosIniciales(anterior);
  const ahora = new Date();
  const createdAt = fechaCorregida(d.fecha, anterior.createdAt, ahora);
  const calculo = calcularEdicion(d, porFruta(anterior));
  if (!createdAt || !calculo || (d.netos && !inicial.netos) ||
      (d.pago === "HISTORICO" && inicial.pago !== "HISTORICO")) return "Revisa la fecha, el pago y los pesajes.";
  const cliente = await prisma.cliente.findUnique({
    where: { id: d.clienteId }, select: { id: true, nombre: true, rut: true },
  });
  if (!cliente) return "No se encontró el cliente.";
  const cambiaCliente = cliente.id !== anterior.clienteId;
  const cambios = cambiosEdicion(inicial, d);
  if (cambiaCliente) cambios.unshift("Cliente · " + anterior.cliente.nombre + " → " + cliente.nombre);
  if (!cambios.length) return "No hay cambios para guardar.";
  const { kilos, bandejas, gramosBandeja, lineas, pesajes, bruto, montoTotal } = calculo;
  if (anterior.montoTotal !== montoTotal) cambios.push("Total · " + formatCLP(anterior.montoTotal) + " → " + formatCLP(montoTotal));
  const registroPago = corregirPago(d.pago, createdAt, anterior.pagadoEn, ahora);
  const observaciones = d.observaciones.trim() || null;
  const storagePath = `clientes/${cliente.id}/${randomUUID()}.pdf`;
  const bucket = getSupabaseAdminClient().storage.from(getComprobantesBucket());
  const pdf = await generarComprobantePdfBuffer({
    folio: anterior.folio, clienteNombre: cliente.nombre, clienteRut: cliente.rut,
    fechaIso: createdAt.toISOString(), registroPago, lineas, bruto, pesajes, bandejas, gramosBandeja,
    montoTotal, observaciones,
  });
  const subida = await bucket.upload(storagePath, pdf, { contentType: "application/pdf", upsert: false });
  if (subida.error) return "No se pudo guardar el nuevo PDF. El original sigue disponible.";

  const unica = lineas.length === 1 ? lineas[0] : null;
  try {
    const guardado = await prisma.$transaction(async tx => {
      const resultado = await tx.comprobante.updateMany({
        where: { id, revision, anuladoEn: null, pagadoEn: anterior.pagadoEn },
        data: {
          ...registroPago, createdAt, clienteId: cliente.id, observaciones, storagePath,
          shortCode: cambiaCliente ? nuevoCodigoComprobante() : undefined,
          producto: unica?.producto ?? null, precioKilo: unica?.precioKilo ?? null,
          kilos, bandejas, gramosBandeja, montoTotal, pesajes: d.netos ? undefined : pesajes,
          revision: { increment: 1 },
        },
      });
      if (!resultado.count) return false;
      await tx.detalleFruta.deleteMany({ where: { comprobanteId: id } });
      if (!unica) await tx.detalleFruta.createMany({
        data: lineas.map(l => ({ ...l, comprobanteId: id })),
      });
      await tx.edicionComprobante.create({ data: {
        comprobanteId: id, revision: revision + 1, cambios, anterior: JSON.parse(JSON.stringify(anterior)),
      } });
      return true;
    });
    if (!guardado) {
      await bucket.remove([storagePath]).catch(() => undefined);
      return conflicto;
    }
  } catch {
    // Si la conexión se perdió al confirmar, no borrar un PDF que pueda estar en uso.
    const actual = await prisma.comprobante.findUnique({ where: { id }, select: { storagePath: true, revision: true } });
    if (actual?.revision === revision) await bucket.remove([storagePath]).catch(() => undefined);
    if (actual?.storagePath !== storagePath) return "No se pudo confirmar la edición. Actualiza la lista.";
  }
  for (const path of new Set(["/", "/compras", "/comprobantes", "/clientes", "/clientes/pagos", "/flujo-caja",
    `/comprobantes/${id}/editar`, `/clientes/${cliente.id}/comprobantes`, `/clientes/${anterior.clienteId}/comprobantes`])) {
    revalidatePath(path);
  }
  return null;
}
