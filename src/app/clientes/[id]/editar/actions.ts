"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatRut, rutPattern } from "@/lib/rut";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const editarClienteSchema = z.object({
  id: z.string().trim().min(1),
  rut: z.string().regex(rutPattern).transform(formatRut),
  nombre: z.string().trim().min(1),
  telefonoWhatsapp: z.string().trim().min(1),
  activo: z.boolean(),
  datosTransferencia: z
    .string()
    .trim()
    .transform((value) => (value.length > 0 ? value : null)),
});

export async function actualizarCliente(formData: FormData) {
  await requireAdmin();

  const rawData = {
    id: formData.get("id"),
    rut: formData.get("rut"),
    nombre: formData.get("nombre"),
    telefonoWhatsapp: formData.get("telefonoWhatsapp"),
    activo: formData.get("activo") === "on",
    datosTransferencia: formData.get("datosTransferencia"),
  };

  const parsed = editarClienteSchema.safeParse(rawData);

  if (!parsed.success) {
    const id = String(formData.get("id") ?? "");
    redirect(`/clientes/${id}/editar?error=validacion`);
  }

  try {
    await prisma.cliente.update({
      where: { id: parsed.data.id },
      data: {
        rut: parsed.data.rut,
        nombre: parsed.data.nombre,
        telefonoWhatsapp: parsed.data.telefonoWhatsapp,
        activo: parsed.data.activo,
        datosTransferencia: parsed.data.datosTransferencia,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect(`/clientes/${parsed.data.id}/editar?error=rut-duplicado`);
    }

    redirect(`/clientes/${parsed.data.id}/editar?error=guardar`);
  }

  revalidatePath("/compras");
  revalidatePath("/comprobantes");
  revalidatePath("/");
  revalidatePath("/clientes");
  revalidatePath("/clientes/pagos");
  revalidatePath(`/clientes/${parsed.data.id}/editar`);
  redirect(`/clientes/${parsed.data.id}/editar?ok=1`);
}
