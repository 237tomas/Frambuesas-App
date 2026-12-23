"use server";

import { revalidatePath } from "next/cache";
import { fechaCaja } from "@/lib/ganancias";
import { diaChile } from "@/lib/estado-pago";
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

export async function guardarVenta(form: FormData) {
  await requireAdmin();
  const fecha = diaChile(new Date());
  if (form.get("dia") !== fecha.toISOString()) {
    revalidatePath("/");
    return "Cambió el día. Revisa la fecha antes de guardar.";
  }
  return escribirVenta(form, fecha, true);
}

export async function guardarVentaCaja(form: FormData) {
  await requireAdmin();
  const hoy = diaChile(new Date());
  const fecha = fechaCaja(form.get("dia"), hoy);
  if (!fecha) return "Elige una fecha válida hasta hoy.";
  return escribirVenta(form, fecha, fecha.getTime() === hoy.getTime());
}

async function escribirVenta(form: FormData, fecha: Date, esHoy: boolean) {
  const producto = z.enum(Producto).safeParse(form.get("producto"));
  const precio = z.coerce.number().int().positive().max(2147483647).safeParse(form.get("venta"));
  if (!producto.success || !precio.success) return "Revisa la fruta y el precio de venta por kilo.";

  const clave = { fecha, producto: producto.data };
  const anterior = Number(form.get("anterior"));
  if (!Number.isInteger(anterior) || anterior < 0 || anterior > 2147483647) return "Revisa el precio anterior.";
  try {
    const guardado = await prisma.$transaction(async (tx) => {
      const registro = await tx.precioVenta.findUnique({
        where: { fecha_producto: clave },
      });
      const vigente = registro ?? await tx.precioVenta.findFirst({
        where: { producto: clave.producto, fecha: { lt: fecha }, precioVigente: { not: null } },
        orderBy: { fecha: "desc" },
      });
      if ((registro?.precioKilo ?? vigente?.precioVigente ?? 0) !== anterior) return false;

      const data = {
        precioKilo: precio.data,
        ...(esHoy ? { precioVigente: precio.data } : {}),
      };
      const resultado = registro
        ? await tx.precioVenta.updateMany({
            where: { ...clave, precioKilo: anterior },
            data,
          })
        : await tx.precioVenta.createMany({
            data: [{ ...clave, ...data }],
            skipDuplicates: true,
          });
      return resultado.count === 1;
    });
    if (!guardado) {
      revalidatePath("/flujo-caja");
      revalidatePath("/");
      return "El precio de venta cambió. Revisa el valor actualizado.";
    }
  } catch {
    return "No se pudo guardar el precio de venta. Inténtalo otra vez.";
  }
  revalidatePath("/");
  revalidatePath("/flujo-caja");
  return null;
}
