import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { FormCompra } from "./form-compra";
import { prisma } from "@/lib/prisma";
import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";
import { comprobanteLinks } from "@/lib/comprobante-links";
import { getPublicAppUrl, isExternallyReachableAppUrl } from "@/lib/app-url";
import { formatCLP, normalizePhoneForWa } from "@/lib/comprobante-ui";
import { formatFechaChile } from "@/lib/timezone";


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

  if (error === "validacion") {
    return { kind: "error", text: "Selecciona un cliente y revisa los datos ingresados." };
  }

  if (error === "cliente-no-encontrado") {
    return { kind: "error", text: "No encontramos el cliente seleccionado." };
  }

  if (error === "storage") {
    return { kind: "error", text: "No se pudo subir el PDF a Supabase Storage." };
  }

  if (error === "db") {
    return { kind: "error", text: "No se pudo guardar el comprobante. Inténtalo otra vez." };
  }

  return null;
}

export default async function ComprasPage({ searchParams }: ComprasPageProps) {
  await requireAdmin();

  const { ok, error, clienteId } = await searchParams;
  const [peso, precio, clientes, ultimosComprobantes] = await Promise.all([
    prisma.pesoBandeja.findUnique({ where: { id: 1 } }),
    prisma.precioDia.findUnique({ where: { id: 1 } }),
    prisma.cliente.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        rut: true,
        comprobantes: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          select: { precioKilo: true, createdAt: true },
        },
      },
    }),
    prisma.comprobante.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        cliente: {
          select: {
            nombre: true,
            rut: true,
            telefonoWhatsapp: true,
          },
        },
      },
    }),
  ]);
  const selectedCliente = clientes.find((cliente) => cliente.id === clienteId) ?? null;
  const message = getMessage(ok, error);
  const canUseShortLinks = isExternallyReachableAppUrl(getPublicAppUrl());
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
            key={JSON.stringify([clienteId, ultimosComprobantes[0]?.id, precio?.precioKilo])}
            gramosBandeja={peso?.gramos ?? null}
            precioDia={precio?.precioKilo ?? null}
            clienteId={selectedCliente?.id}
            clientes={clientes.map(({ id, nombre, rut, comprobantes }) => ({
              id, nombre, rut, ultima: comprobantes[0],
            }))}
          />
        </section>

        <section className="mt-6 surface p-5 sm:p-7">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-zinc-900">
                Últimos comprobantes
              </h2>
              <p className="mt-1 text-sm text-zinc-600">
                Los 10 PDF más recientes generados en el sistema.
              </p>
            </div>
            <Link
              href="/comprobantes"
              className="inline-flex h-10 items-center rounded-full border border-zinc-300 px-4 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Ver todos
            </Link>
          </div>

          {!hasStorageConfig ? (
            <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Faltan variables de Supabase para generar enlaces de descarga.
            </div>
          ) : null}

          {ultimosComprobantes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-5 py-6 text-center text-sm text-zinc-600">
              Aun no hay comprobantes cargados.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-zinc-200">
              <table className="records min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Folio
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Cliente
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Kilos
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Total
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Fecha
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {ultimosComprobantes.map((item) => {
                    const { viewUrl, downloadUrl, whatsappUrl } = comprobanteLinks(
                      item.id,
                      canUseShortLinks && Boolean(item.shortCode),
                    );
                    const waHref = normalizePhoneForWa(item.cliente.telefonoWhatsapp)
                      ? whatsappUrl
                      : undefined;

                    return (
                      <tr key={item.id}>
                        <td data-label="Folio" className="whitespace-nowrap px-4 py-3 text-sm font-medium text-zinc-900">
                          {item.folio}
                        </td>
                        <td data-label="Cliente" className="whitespace-nowrap px-4 py-3 text-sm text-zinc-700">
                          {item.cliente.nombre} ({item.cliente.rut})
                        </td>
                        <td data-label="Kilos" className="whitespace-nowrap px-4 py-3 text-sm text-zinc-700">
                          {item.kilos}
                        </td>
                        <td data-label="Total" className="whitespace-nowrap px-4 py-3 text-sm text-zinc-700">
                          {formatCLP(item.montoTotal)}
                        </td>
                        <td data-label="Fecha" className="whitespace-nowrap px-4 py-3 text-sm text-zinc-700">
                          {formatFechaChile(item.createdAt)}
                        </td>
                        <td data-label="Acciones" className="whitespace-nowrap px-4 py-3 text-right text-sm">
                          {viewUrl || downloadUrl || waHref ? (
                            <div className="flex justify-end gap-2">
                              {viewUrl ? (
                                <a
                                  href={viewUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-9 items-center rounded-full bg-rose-600 px-4 text-xs font-semibold text-white transition hover:bg-rose-700"
                                >
                                  Ver
                                </a>
                              ) : null}
                              {downloadUrl ? (
                                <a
                                  href={downloadUrl}
                                  download={`comprobante-${item.folio}.pdf`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-9 items-center rounded-full border border-zinc-300 px-4 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
                                >
                                  Descargar
                                </a>
                              ) : null}
                              {waHref ? (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex h-9 items-center rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700"
                                >
                                  WhatsApp
                                </a>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-500">No disponible</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
