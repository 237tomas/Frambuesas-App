"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Producto } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { diaChile } from "@/lib/estado-pago";
import { fechaCaja } from "@/lib/ganancias";
import { leerFila } from "@/lib/voucher-venta";

const datos = z.object({
  dia: z.string(),
  revision: z.int().nonnegative().nullable(),
  filas: z
    .array(
      z.object({
        producto: z.enum(Producto),
        bandejas: z.string(),
        kilos: z.string(),
        precioKilo: z.string(),
      }),
    )
    .min(1)
    .max(Object.keys(Producto).length),
});

export async function guardarVenta(entrada: z.input<typeof datos>) {
  await requireAdmin();
  const resultado = datos.safeParse(entrada);
  if (!resultado.success) return { error: "Revisa los datos de la venta." };
  const { dia, revision, filas } = resultado.data;
  const fecha = fechaCaja(dia, diaChile(new Date()));
  if (!fecha) return { error: "Ingresa una fecha válida hasta hoy." };
  if (new Set(filas.map((f) => f.producto)).size !== filas.length)
    return { error: "Agrupa los datos de cada fruta en una sola fila." };
  const frutas = [];
  for (const [orden, fila] of filas.entries()) {
    const linea = leerFila(fila);
    if (!linea)
      return {
        error:
          "Revisa las bandejas, los kilos netos y el precio de la fruta " +
          (orden + 1) +
          ".",
      };
    frutas.push({ ...linea, orden });
  }
  try {
    if (revision === null) {
      await prisma.ventaDiaria.create({
        data: { fecha, frutas: { create: frutas } },
      });
    } else {
      await prisma.ventaDiaria.update({
        where: { fecha, revision },
        data: {
          revision: { increment: 1 },
          frutas: { deleteMany: {}, create: frutas },
        },
      });
    }
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : null;
    if (code === "P2002" || code === "P2025")
      return {
        error:
          "La venta ya existe o fue modificada. Vuelve a abrirla para ver la última versión.",
        conflicto: true,
      };
    console.error("Error al guardar el voucher", code);
    return { error: "No se pudo guardar la venta. Vuelve a intentarlo." };
  }
  revalidatePath("/flujo-caja/ventas");
  redirect("/flujo-caja/ventas?dia=" + dia);
}
