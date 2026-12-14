"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { Producto } from "@/generated/prisma/enums";
import { z } from "zod";

export async function guardarPrecio(form: FormData) {
  await requireAdmin();
  const fruta = z.enum(Producto).safeParse(form.get("producto"));
  if (!fruta.success) return "Selecciona un producto válido.";
  const producto = fruta.data;
  const parsed = z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .safeParse(form.get("precio"));
  if (!parsed.success) return "Ingresa un precio entero mayor que cero.";
  const anterior = Number(form.get("anterior"));
  try {
    const result = anterior
      ? await prisma.precioDia.updateMany({
          where: { producto, precioKilo: anterior },
          data: { precioKilo: parsed.data },
        })
      : await prisma.precioDia.createMany({
          data: [{ producto, precioKilo: parsed.data }],
          skipDuplicates: true,
        });
    if (!result.count) {
      revalidatePath("/");
      return "El precio cambió en otro dispositivo. Revisa el valor vigente antes de editarlo.";
    }
  } catch {
    return "No se pudo guardar el precio. Inténtalo otra vez.";
  }
  revalidatePath("/");
  revalidatePath("/compras");
  return null;
}

export async function guardarPeso(form: FormData) {
  await requireAdmin();
  const gramos = z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .safeParse(form.get("gramos"));
  if (!gramos.success)
    return "Ingresa el peso en gramos enteros, mayor que cero.";
  const anterior = Number(form.get("anterior"));
  const data = { gramos: gramos.data };
  try {
    const result = anterior
      ? await prisma.pesoBandeja.updateMany({
          where: { id: 1, gramos: anterior },
          data,
        })
      : await prisma.pesoBandeja.createMany({
          data: [{ id: 1, ...data }],
          skipDuplicates: true,
        });
    if (!result.count) {
      revalidatePath("/");
      return "El peso cambió en otro dispositivo. Revisa el valor vigente.";
    }
  } catch {
    return "No se pudo guardar el peso. Inténtalo otra vez.";
  }
  revalidatePath("/");
  revalidatePath("/compras");
  return null;
}
