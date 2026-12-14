"use server";

import { Producto } from "@/generated/prisma/enums";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { leerKilos } from "@/lib/pago";
import { requireAdmin } from "@/lib/admin-auth";
import { crearComprobanteParaCliente } from "@/lib/comprobante-service";

const crearCompraSchema = z.object({
  producto: z.enum(Producto),
  sabado: z.string(),
  opcionPago: z.enum(["SABADO", "EFECTIVO", "TRANSFERENCIA"]),
  clienteId: z.string().trim().min(1),
  kilos: z.string().transform(leerKilos).pipe(z.number().positive()),
  precioKilo: z.coerce.number().int().positive().max(2147483647),
  bandejas: z.coerce.number().int().min(0).max(2147483647),
  gramosBandeja: z.coerce.number().int().min(0).max(2147483647),
  modoPrecio: z.enum(["dia", "personalizado"]),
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
    producto: formData.get("producto"),
    sabado: formData.get("sabado"),
    opcionPago: formData.get("opcionPago"),
    clienteId: rawClienteId,
    kilos: formData.get("kilos"),
    bandejas: formData.get("bandejas"),
    gramosBandeja: formData.get("gramosBandeja"),
    modoPrecio: formData.get("modoPrecio"),
    precioKilo: formData.get("precioKilo"),
    observaciones: formData.get("observaciones") ?? "",
  });

  if (!parsed.success) {
    redirect(
      buildRedirectUrl({
        clienteId: rawClienteId,
        error: "validacion",
      }),
    );
  }

  const result = await crearComprobanteParaCliente(parsed.data);

  if (!result.ok && result.reason === "bandeja") return { gramos: result.gramos };
  if (!result.ok && result.reason === "precio") {
    return { precio: result.precio };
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
