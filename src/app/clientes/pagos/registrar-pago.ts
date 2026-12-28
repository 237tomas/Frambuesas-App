"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { GrupoModificado, pagarGrupo, type GrupoPago } from "@/lib/pagar-grupo";

const solicitud = z.object({
  clienteId: z.string().min(1),
  fecha: z.date(),
  ids: z.array(z.string().min(1)).min(1),
  total: z.number().int().positive(),
});

export async function registrarPago(grupo: GrupoPago) {
  await requireAdmin();
  const datos = solicitud.safeParse(grupo);
  if (!datos.success) return "Revisa los comprobantes del grupo.";
  try {
    await pagarGrupo(datos.data);
  } catch (error) {
    if (error instanceof GrupoModificado) {
      return "Cambió la semana o el saldo pendiente. Vuelve a la semana actual y revisa el monto antes de confirmar.";
    }
    return "No pudimos confirmar el registro. Actualiza la página y revisa el estado antes de reintentar.";
  }
  for (const ruta of ["/", "/compras", "/clientes/pagos", "/comprobantes", `/clientes/${datos.data.clienteId}/comprobantes`]) {
    revalidatePath(ruta);
  }
  return null;
}
