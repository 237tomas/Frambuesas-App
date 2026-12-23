"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formatRut, rutPattern } from "@/lib/rut";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";

const nuevoClienteSchema = z.object({
  rut: z.string().regex(rutPattern).transform(formatRut),
  nombre: z.string().trim().min(1, "El nombre es obligatorio."),
  telefonoWhatsapp: z
    .string()
    .regex(/^[0-9]{8}$/)
    .transform((digitos) => `+569${digitos}`),
  activo: z.boolean(),
  datosTransferencia: z
    .string()
    .trim()
    .transform((value) => (value.length > 0 ? value : null)),
});

export async function crearCliente(formData: FormData) {
  await requireAdmin();

  const rawData = {
    rut: formData.get("rut"),
    nombre: formData.get("nombre"),
    telefonoWhatsapp: formData.get("telefonoWhatsapp"),
    activo: formData.get("activo") === "on",
    datosTransferencia: formData.get("datosTransferencia") ?? "",
  };

  const parsed = nuevoClienteSchema.safeParse(rawData);

  if (!parsed.success) {
    redirect("/clientes/nuevo?error=validacion");
  }

  try {
    await prisma.cliente.create({
      data: parsed.data,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      redirect("/clientes/nuevo?error=rut-duplicado");
    }

    redirect("/clientes/nuevo?error=guardar");
  }

  revalidatePath("/compras");
  revalidatePath("/comprobantes");
  revalidatePath("/clientes");
  revalidatePath("/clientes/pagos");
  revalidatePath("/clientes/nuevo");
  redirect("/clientes/nuevo?ok=1");
}
