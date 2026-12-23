import { camposFruta, porFruta } from "@/lib/productos";
import { sabadoPago } from "@/lib/estado-pago";
import { TablaComprobantes } from "@/app/comprobantes/tabla-comprobantes";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { FormCompra } from "./form-compra";
import { prisma } from "@/lib/prisma";
import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";
import { PAGE_SIZE } from "@/lib/comprobante-page";

export const metadata: Metadata = {
  title: "Compras",
  description: "Registro de nuevas compras y generacion de comprobantes",
};

export const dynamic = "force-dynamic";

type ComprasPageProps = {
  searchParams: Promise<{ ok?: string; error?: string; clienteId?: string }>;
};

function getMessage(
  ok: string | undefined,
  error: string | undefined,
): { kind: "ok" | "error"; text: string } | null {
  if (ok === "creado") {
    return { kind: "ok", text: "Compra registrada y comprobante subido correctamente." };
  }

  if (error === "fecha") return { kind: "error", text: "Cambió el sábado de pago. Revisa la nueva fecha y vuelve a registrar la compra." };

  if (error === "validacion") {
    return { kind: "error", text: "Selecciona un cliente y revisa los datos ingresados." };
  }

  if (error === "cliente-no-encontrado") {
    return { kind: "error", text: "No encontramos el cliente seleccionado." };
  }

  if (error === "storage") {
    return { kind: "error", text: "No se pudo guardar el comprobante en Supabase Storage." };
  }

  if (error === "db") {
    return { kind: "error", text: "No se pudo guardar el comprobante. Inténtalo otra vez." };
  }

  return null;
}

export default async function ComprasPage({ searchParams }: ComprasPageProps) {
  await requireAdmin();

  const { ok, error, clienteId } = await searchParams;
  const [peso, precios, clientes, ultimosComprobantes] = await Promise.all([
    prisma.pesoBandeja.findUnique({ where: { id: 1 } }),
    prisma.precioDia.findMany({ select: { producto: true, precioKilo: true } }),
    prisma.cliente.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        rut: true,
        comprobantes: {
          where: { anuladoEn: null },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          select: { ...camposFruta, createdAt: true },
        },
      },
    }),
    prisma.comprobante.findMany({
      where: { anuladoEn: null },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: PAGE_SIZE,
      include: {
        detalles: true,
        cliente: {
          select: {
            nombre: true,
            rut: true,
          },
        },
      },
    }),
  ]);
  const selectedCliente = clientes.find((cliente) => cliente.id === clienteId) ?? null;
  const message = getMessage(ok, error);
  const hasStorageConfig = hasSupabaseAdminEnv();

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Nueva compra</h1>
          </div>
        </header>

        {message ? (
          <p
            className={`mb-5 rounded-xl px-4 py-3 text-sm font-medium ${
              message.kind === "ok"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </p>
        ) : null}

        <section className="surface p-3 sm:p-5">
          <FormCompra
            sabado={sabadoPago(new Date())}
            key={clienteId}
            gramosBandeja={peso?.gramos ?? null}
            preciosDia={Object.fromEntries(precios.map((p) => [p.producto, p.precioKilo]))}
            clienteId={selectedCliente?.id}
            clientes={clientes.map(({ id, nombre, rut, comprobantes }) => ({
              id, nombre, rut, ultima: comprobantes[0] && { lineas: porFruta(comprobantes[0]), createdAt: comprobantes[0].createdAt },
            }))}
          />
        </section>

        <section className="surface mt-4 overflow-hidden min-[701px]:mt-[22px]">
          <div className="recent mt-0!">
            <header>
              <h2>Últimos comprobantes</h2>
              <Link href="/comprobantes">
                Ver todos <ArrowRight size={16} />
              </Link>
            </header>
          </div>

          {!hasStorageConfig ? (
            <div className="mx-4 mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Faltan variables de Supabase para preparar imágenes.
            </div>
          ) : null}

          {ultimosComprobantes.length === 0 ? (
            <p className="p-6 text-sm text-zinc-600">Aún no hay comprobantes cargados.</p>
          ) : (
            <div className="overflow-x-auto border-t border-zinc-200">
              <TablaComprobantes comprobantes={ultimosComprobantes} hasStorageConfig={hasStorageConfig} />
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
