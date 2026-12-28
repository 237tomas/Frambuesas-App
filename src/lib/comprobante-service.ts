import { nuevoCodigoComprobante } from "./comprobante-links";
import { datosPago } from "./estado-pago";
import type { MetodoPago } from "@/generated/prisma/enums";
import { cotizarCompra, type PesajeProducto, type Tarifas } from "./pago";
import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { generarComprobantePdfBuffer } from "@/lib/comprobante-pdf";
import {
  getComprobantesBucket,
  getSupabaseAdminClient,
} from "@/lib/supabase-admin";
import { getChileDateParts } from "@/lib/timezone";

type CrearComprobanteInput = {
  sabado: string;
  opcionPago: MetodoPago | "SABADO";
  clienteId: string;
  tarifas: Tarifas;
  pesajes: PesajeProducto[];
  gramosBandeja: number;
  observaciones: string | null;
};

function buildFolio(date: Date): string {
  const { year, month, day, hour, minute, second } = getChileDateParts(date);
  const pad = (value: number) => String(value).padStart(2, "0");
  const rnd = randomInt(1000, 10000);

  return `CP-${year}${pad(month)}${pad(day)}-${pad(hour)}${pad(minute)}${pad(second)}-${rnd}`;
}

async function createUniqueShortCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = nuevoCodigoComprobante();
    const existing = await prisma.comprobante.findUnique({
      where: { shortCode: code },
      select: { id: true },
    });

    if (!existing) {
      return code;
    }
  }

  throw new Error("No se pudo generar shortCode unico.");
}

export async function crearComprobanteParaCliente(
  input: CrearComprobanteInput,
) {
  await requireAdmin();

  const { grupos, totales, pago } = cotizarCompra(
    input.pesajes,
    input.gramosBandeja,
    input.tarifas,
  );
  if (!pago || totales.kilos === undefined) {
    return { ok: false as const, reason: "validacion" as const };
  }
  const bandejas = totales.bandejas;
  const gramosBandeja = bandejas ? input.gramosBandeja : 0;
  const diarios = grupos.filter((g) => g.modoPrecio === "dia");
  const [cliente, vigentes, peso] = await Promise.all([
    prisma.cliente.findUnique({ where: { id: input.clienteId } }),
    diarios.length ? prisma.precioDia.findMany() : [],
    bandejas ? prisma.pesoBandeja.findUnique({ where: { id: 1 } }) : null,
  ]);
  if (!cliente) {
    return { ok: false as const, reason: "cliente-no-encontrado" as const };
  }

  for (const { producto, precioKilo } of diarios) {
    const precio =
      vigentes.find((v) => v.producto === producto)?.precioKilo ?? null;
    if (precio !== precioKilo)
      return {
        ok: false as const,
        reason: "precio" as const,
        producto,
        precio,
      };
  }

  if (bandejas && peso?.gramos !== gramosBandeja) {
    return {
      ok: false as const,
      cliente,
      reason: "bandeja" as const,
      gramos: peso?.gramos ?? null,
    };
  }
  const lineas = grupos.map((g) => ({
    producto: g.producto,
    precioKilo: g.precioKilo,
    bandejas: g.bandejas,
    kilos: g.pago!.kilos,
    montoTotal: g.pago!.montoTotal,
  }));
  const unica = lineas.length === 1 ? lineas[0] : null;
  const now = new Date();
  const registroPago = datosPago(input.opcionPago, now);
  if (
    input.sabado !== undefined &&
    registroPago.fechaProgramada &&
    registroPago.fechaProgramada.toISOString() !== input.sabado
  ) {
    return { ok: false as const, cliente, reason: "fecha" as const };
  }
  const folio = buildFolio(now);
  const { kilos, montoTotal } = pago;
  const nombreArchivo = `${folio}.pdf`;
  const storagePath = `clientes/${cliente.id}/${nombreArchivo}`;
  const shortCode = await createUniqueShortCode();

  const pdfBuffer = await generarComprobantePdfBuffer({
    folio,
    registroPago,
    bruto: totales.kilos,
    pesajes: input.pesajes,
    lineas,
    fechaIso: now.toISOString(),
    clienteNombre: cliente.nombre,
    clienteRut: cliente.rut,
    bandejas,
    gramosBandeja,

    montoTotal,
    observaciones: input.observaciones,
  });

  const bucket = getComprobantesBucket();
  const supabaseAdmin = getSupabaseAdminClient();

  const { error: uploadError } = await supabaseAdmin.storage
    .from(bucket)
    .upload(storagePath, pdfBuffer, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (uploadError) {
    return { ok: false as const, reason: "storage" as const, cliente };
  }

  const data = {
    ...registroPago,
    createdAt: now,
    pesajes: input.pesajes,
    clienteId: cliente.id,
    folio,
    shortCode,
    kilos,
    bandejas,
    gramosBandeja,
    producto: unica?.producto ?? null,
    precioKilo: unica?.precioKilo ?? null,
    detalles: unica ? undefined : { create: lineas },
    montoTotal,
    observaciones: input.observaciones,
    nombreArchivo,
    storagePath,
  };
  const discardPdf = () =>
    supabaseAdmin.storage
      .from(bucket)
      .remove([storagePath])
      .catch(() => undefined);
  try {
    // El precio puede cambiar durante la subida. Bloquear solo al guardar en Postgres.
    const result =
      diarios.length || bandejas > 0
        ? await prisma.$transaction(async (tx) => {
            for (const { producto, precioKilo } of diarios) {
              const [row] = await tx.$queryRaw<
                { precioKilo: number }[]
              >`SELECT "precioKilo" FROM "PrecioDia" WHERE producto = ${producto}::"Producto" FOR SHARE`;
              if (row?.precioKilo !== precioKilo) {
                return {
                  ok: false as const,
                  reason: "precio" as const,
                  producto,
                  precio: row?.precioKilo ?? null,
                };
              }
            }
            if (bandejas) {
              const [peso] = await tx.$queryRaw<
                { gramos: number }[]
              >`SELECT gramos FROM "PesoBandeja" WHERE id=1 FOR SHARE`;
              if (peso?.gramos !== gramosBandeja) {
                return {
                  ok: false as const,
                  reason: "bandeja" as const,
                  gramos: peso?.gramos ?? null,
                };
              }
            }
            return {
              ok: true as const,
              comprobante: await tx.comprobante.create({ data }),
            };
          })
        : {
            ok: true as const,
            comprobante: await prisma.comprobante.create({ data }),
          };
    if (!result.ok) await discardPdf();
    return { ...result, cliente };
  } catch {
    await discardPdf();
    return { ok: false as const, reason: "db" as const, cliente };
  }
}
