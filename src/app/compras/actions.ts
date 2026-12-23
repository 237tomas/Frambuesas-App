"use server";

import { Producto } from "@/generated/prisma/enums";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { leerKilos, type Tarifas } from "@/lib/pago";
import { requireAdmin } from "@/lib/admin-auth";
import { crearComprobanteParaCliente } from "@/lib/comprobante-service";

const crearCompraSchema = z.object({
  producto: z.array(z.enum(Producto)).min(1),
  sabado: z.string(),
  opcionPago: z.enum(["SABADO", "EFECTIVO", "TRANSFERENCIA"]),
  clienteId: z.string().trim().min(1),
  kilos: z.array(z.string().transform(leerKilos)).min(1),

  bandejas: z.array(z.string().transform(Number)),
  gramosBandeja: z.coerce.number().int().min(0).max(2147483647),

  observaciones: z
    .string()
    .trim()
    .transform((value) => (value.length > 0 ? value : null)),
});

function buildRedirectUrl(params: {
  clienteId?: string;
  ok?: string;
  error?: string;
}): string {
  const searchParams = new URLSearchParams();

  if (params.clienteId) searchParams.set("clienteId", params.clienteId);
  if (params.ok) searchParams.set("ok", params.ok);
  if (params.error) searchParams.set("error", params.error);

  const queryString = searchParams.toString();
  return queryString ? `/compras?${queryString}` : "/compras";
}

export async function crearCompra(formData: FormData) {
  await requireAdmin();

  const rawClienteId = String(formData.get("clienteId") ?? "");
  const parsed = crearCompraSchema.safeParse({
    producto: formData.getAll("producto"),
    sabado: formData.get("sabado"),
    opcionPago: formData.get("opcionPago"),
    clienteId: rawClienteId,
    kilos: formData.getAll("kilos"),
    bandejas: formData.getAll("bandejas"),
    gramosBandeja: formData.get("gramosBandeja"),

    observaciones: formData.get("observaciones") ?? "",
  });

  if (
    !parsed.success ||
    parsed.data.producto.length !== parsed.data.kilos.length ||
    parsed.data.kilos.length !== parsed.data.bandejas.length
  ) {
    redirect(
      buildRedirectUrl({
        clienteId: rawClienteId,
        error: "validacion",
      }),
    );
  }

  const { kilos, bandejas, producto, ...compra } = parsed.data;
  const pesajes = kilos.map((peso, i) => ({
    producto: producto[i],
    kilos: peso,
    bandejas: bandejas[i],
  }));
  const tarifas: Tarifas = {};
  for (const fruta of new Set(producto)) {
    const tarifa = z
      .object({
        precioKilo: z.coerce.number().int().positive().max(2147483647),
        modoPrecio: z.enum(["dia", "personalizado"]),
      })
      .safeParse({
        precioKilo: formData.get("precioKilo-" + fruta),
        modoPrecio: formData.get("modoPrecio-" + fruta),
      });
    if (!tarifa.success)
      redirect(
        buildRedirectUrl({ clienteId: rawClienteId, error: "validacion" }),
      );
    tarifas[fruta] = tarifa.data;
  }
  const result = await crearComprobanteParaCliente({
    ...compra,
    tarifas,
    pesajes,
  });

  if (!result.ok && result.reason === "bandeja")
    return { gramos: result.gramos };
  if (!result.ok && result.reason === "precio") {
    return { producto: result.producto, precio: result.precio };
  }
  if (!result.ok) {
    redirect(
      buildRedirectUrl({
        clienteId: rawClienteId,
        error: result.reason,
      }),
    );
  }

  revalidatePath("/compras");
  revalidatePath("/comprobantes");
  revalidatePath("/clientes/pagos");
  revalidatePath("/");
  revalidatePath("/flujo-caja");
  revalidatePath("/clientes");
  revalidatePath(`/clientes/${result.cliente.id}/comprobantes`);
  return {
    destino: buildRedirectUrl({ clienteId: result.cliente.id, ok: "creado" }),
  };
}
