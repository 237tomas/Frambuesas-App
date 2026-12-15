import { datosPago } from "./estado-pago";
import type { MetodoPago, Producto } from "@/generated/prisma/enums";
import { calcularPago, type Pesaje } from "./pago";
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
  producto: Producto;
  sabado?: string;
  opcionPago: MetodoPago | "SABADO";
  clienteId: string;
  kilos: number;
  precioKilo: number;
  pesajes: Pesaje[];
  bandejas?: number;
  gramosBandeja?: number;
  modoPrecio: "dia" | "personalizado";
  observaciones: string | null;
};

function buildFolio(date: Date): string {
  const { year, month, day, hour, minute, second } = getChileDateParts(date);
  const pad = (value: number) => String(value).padStart(2, "0");
  const rnd = randomInt(1000, 10000);

  return `CP-${year}${pad(month)}${pad(day)}-${pad(hour)}${pad(minute)}${pad(second)}-${rnd}`;
}

function buildShortCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += alphabet[randomInt(alphabet.length)];
  }
  return result;
}

async function createUniqueShortCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = buildShortCode(8);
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

  const diario = input.modoPrecio === "dia";
  const bandejas = input.bandejas ?? 0;
  const gramosBandeja = bandejas ? (input.gramosBandeja ?? 0) : 0;
  const [cliente, vigente, peso] = await Promise.all([
    prisma.cliente.findUnique({ where: { id: input.clienteId } }),
    diario ? prisma.precioDia.findUnique({ where: { producto: input.producto } }) : null,
    bandejas ? prisma.pesoBandeja.findUnique({ where: { id: 1 } }) : null,
  ]);
  if (!cliente) {
    return { ok: false as const, reason: "cliente-no-encontrado" as const };
  }

  if (diario && vigente?.precioKilo !== input.precioKilo) {
    return {
      ok: false as const,
      cliente,
      reason: "precio" as const,
      precio: vigente?.precioKilo ?? null,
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
  const pago = calcularPago(
    input.kilos,
    bandejas,
    gramosBandeja,
    input.precioKilo,
  );
  if (!pago)
    return { ok: false as const, cliente, reason: "validacion" as const };
  const now = new Date();
  const registroPago = datosPago(input.opcionPago, now);
  if (input.sabado !== undefined && registroPago.fechaProgramada &&
      registroPago.fechaProgramada.toISOString() !== input.sabado) {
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
    bruto: input.kilos,
    pesajes: input.pesajes,
    tara: pago.tara,
    fechaIso: now.toISOString(),
    clienteNombre: cliente.nombre,
    clienteRut: cliente.rut,
    kilos,
    bandejas,
    gramosBandeja,
    producto: input.producto,
    precioKilo: input.precioKilo,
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
    clienteId: cliente.id,
    folio,
    shortCode,
    kilos,
    bandejas,
    gramosBandeja,
    producto: input.producto,
    precioKilo: input.precioKilo,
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
      diario || bandejas > 0
        ? await prisma.$transaction(async (tx) => {
            if (diario) {
              const [row] = await tx.$queryRaw<
                { precioKilo: number }[]
              >`SELECT "precioKilo" FROM "PrecioDia" WHERE producto = ${input.producto}::"Producto" FOR SHARE`;
              if (row?.precioKilo !== input.precioKilo) {
                return {
                  ok: false as const,
                  reason: "precio" as const,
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
