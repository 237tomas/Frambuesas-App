"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function anularComprobante(id: string, pagadoEn: Date | null) {
  await requireAdmin();
  if (typeof id !== "string" || !id || (pagadoEn !== null &&
      (!(pagadoEn instanceof Date) || !Number.isFinite(pagadoEn.getTime())))) {
    return "Datos de comprobante inválidos.";
  }

  // Si se pagó después de abrir el diálogo, hay que confirmar de nuevo con la advertencia.
  let comprobante;
  try {
    [comprobante] = await prisma.comprobante.updateManyAndReturn({
      where: { id, anuladoEn: null, pagadoEn },
      data: { anuladoEn: new Date() },
      select: { clienteId: true },
    });
  } catch {
    return "No se pudo borrar el comprobante. Vuelve a intentarlo.";
  }

  revalidatePath("/comprobantes");
  if (!comprobante) {
    return "El comprobante cambió o ya fue eliminado. Revisa la lista antes de continuar.";
  }
  revalidatePath(`/clientes/${comprobante.clienteId}/comprobantes`);
  revalidatePath("/clientes/pagos");
  revalidatePath("/compras");
  revalidatePath("/flujo-caja");
  revalidatePath("/");
  return null;
}
