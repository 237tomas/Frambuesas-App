"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

export async function guardarDatos(clienteId: string, form: FormData) {
  await requireAdmin();
  const texto = form.get("datosTransferencia");
  if (typeof clienteId !== "string" || typeof texto !== "string") return false;
  try {
    await prisma.cliente.update({
      where: { id: clienteId },
      data: { datosTransferencia: texto.trim() || null },
      select: { id: true },
    });
  } catch {
    return false;
  }
  revalidatePath("/clientes/pagos");
  revalidatePath(`/clientes/${clienteId}/editar`);
  return true;
}
