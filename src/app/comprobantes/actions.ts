"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { verificarClaveAdmin } from "@/lib/verificar-clave-admin";

function fechaValida(fecha: unknown): fecha is Date {
  return fecha instanceof Date && Number.isFinite(fecha.getTime());
}

export async function anularComprobante(id: string, revision: number, pagadoEn: Date | null, password: string) {
  await requireAdmin();
  if (typeof id !== "string" || !id || !Number.isInteger(revision) || (pagadoEn !== null && !fechaValida(pagadoEn))) {
    return "Datos de comprobante inválidos.";
  }
  const error = await verificarClaveAdmin(password);
  if (error === "bloqueo") return "Demasiados intentos. Vuelve a intentarlo en 15 minutos.";
  if (error === "configuracion") return "Revisa la configuración de acceso del administrador.";
  if (error) return "Contraseña incorrecta. Vuelve a intentarlo.";

  return cambiarEstado(id, pagadoEn, null, revision);
}

export async function restaurarComprobante(id: string, anuladoEn: Date) {
  await requireAdmin();
  if (typeof id !== "string" || !id || !fechaValida(anuladoEn)) {
    return "Datos de comprobante inválidos.";
  }
  return cambiarEstado(id, null, anuladoEn);
}

async function cambiarEstado(id: string, pagadoEn: Date | null, anuladoEn: Date | null, revision?: number) {
  // Verificar el pago al borrar y la fecha exacta de anulación al restaurar.
  let comprobante;
  try {
    [comprobante] = await prisma.comprobante.updateManyAndReturn({
      where: anuladoEn ? { id, anuladoEn } : { id, anuladoEn: null, pagadoEn, revision },
      data: { anuladoEn: anuladoEn ? null : new Date() },
      select: { clienteId: true },
    });
  } catch {
    return "No se pudo actualizar el comprobante. Vuelve a intentarlo.";
  }

  revalidatePath("/comprobantes");
  if (!comprobante) {
    return "El comprobante cambió. Revisa la lista antes de continuar.";
  }
  revalidatePath(`/clientes/${comprobante.clienteId}/comprobantes`);
  revalidatePath("/clientes/pagos");
  revalidatePath("/compras");
  revalidatePath("/flujo-caja");
  revalidatePath("/");
  return null;
}
