import { nombreProducto } from "@/lib/productos";
import { EstadoPago } from "@/app/estado-pago";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";
import { getPublicAppUrl, isExternallyReachableAppUrl } from "@/lib/app-url";
import {
  formatCLP,
  normalizePhoneForWa,
  parseDateEnd,
  parseDateStart,
} from "@/lib/comprobante-ui";
import { formatFechaChile } from "@/lib/timezone";
import { getComprobantePage, PAGE_SIZE } from "@/lib/comprobante-page";
import { comprobanteLinks } from "@/lib/comprobante-links";

export const metadata: Metadata = {
  title: "Comprobantes",
  description: "Generacion y consulta de comprobantes en PDF",
};

export const dynamic = "force-dynamic";



type ComprobantesPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    ok?: string;
    error?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
};

function getMessage(
  ok: string | undefined,
  error: string | undefined,
): { kind: "ok" | "error"; text: string } | null {
  if (ok === "creado") {
    return { kind: "ok", text: "Comprobante generado y subido correctamente." };
  }

  if (error === "validacion") {
    return { kind: "error", text: "Revisa los datos del formulario." };
  }

  if (error === "storage") {
    return { kind: "error", text: "No se pudo subir el PDF a Supabase Storage." };
  }

  if (error === "db") {
    return { kind: "error", text: "No se pudo guardar el comprobante. Inténtalo otra vez." };
  }

  return null;
}

export default async function ComprobantesPage({
  params,
  searchParams,
}: ComprobantesPageProps) {
  await requireAdmin();

  const [{ id }, { ok, error, from, to, page }] = await Promise.all([
    params,
    searchParams,
  ]);
  const fromDate = parseDateStart(from);
  const toDate = parseDateEnd(to);
  const currentPage = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

  const whereClause = {
    clienteId: id,
    ...(fromDate || toDate
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
  };

  const [cliente, { comprobantes, totalItems, totalPages, safePage }] = await Promise.all([
    prisma.cliente.findUnique({
      where: { id },
    }),
    getComprobantePage(whereClause, currentPage),
  ]);

  if (!cliente) {
    notFound();
  }

  const makePageHref = (targetPage: number): string => {
    const query = new URLSearchParams();
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    query.set("page", String(targetPage));
    return `/clientes/${cliente.id}/comprobantes?${query.toString()}`;
  };

  const message = getMessage(ok, error);
  const appUrl = getPublicAppUrl();
  const canUseShortLinks = isExternallyReachableAppUrl(appUrl);
  const hasStorageConfig = hasSupabaseAdminEnv();

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Comprobantes</h1>
            <p>Cliente: {cliente.nombre} ({cliente.rut})</p>
          </div>
          <Link
              href={`/clientes/${cliente.id}/editar`}
              className="inline-flex h-10 items-center rounded-full bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700"
            >
              Editar cliente
            </Link>
        </header>

        {message ? (
          <p
            className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${
              message.kind === "ok"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </p>
        ) : null}

        {!hasStorageConfig ? (
          <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
            Faltan variables de Supabase para generar enlaces de descarga y WhatsApp.
            Configura <code>NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> para habilitarlos.
          </div>
        ) : null}

        <section>
          <h2 className="mb-3 text-lg font-semibold text-zinc-900">Historial</h2>
          <form className="mb-4 grid gap-3 surface p-4 sm:grid-cols-4 sm:items-end">
            <input type="hidden" name="page" value="1" />
            <div className="grid gap-2 sm:col-span-1">
              <label htmlFor="from" className="text-sm font-medium text-zinc-800">
                Desde
              </label>
              <input
                id="from"
                name="from"
                type="date"
                defaultValue={from ?? ""}
                className="h-10 rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition focus:border-zinc-500 focus:ring-4 focus:ring-zinc-100"
              />
            </div>
            <div className="grid gap-2 sm:col-span-1">
              <label htmlFor="to" className="text-sm font-medium text-zinc-800">
                Hasta
              </label>
              <input
                id="to"
                name="to"
                type="date"
                defaultValue={to ?? ""}
                className="h-10 rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-900 outline-none transition focus:border-zinc-500 focus:ring-4 focus:ring-zinc-100"
              />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <button
                type="submit"
                className="inline-flex h-10 items-center rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700"
              >
                Filtrar fechas
              </button>
              <Link
                href={`/clientes/${cliente.id}/comprobantes`}
                className="inline-flex h-10 items-center rounded-full border border-zinc-300 px-5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
              >
                Limpiar
              </Link>
            </div>
          </form>

          {comprobantes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-6 py-8 text-center text-sm text-zinc-600">
              Este cliente aun no tiene comprobantes.
            </div>
          ) : (
            <div className="space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-zinc-200">
              <table className="records min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Folio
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
                  {comprobantes.map((item) => {
                    const { viewUrl, downloadUrl, whatsappUrl } = comprobanteLinks(
                      item.id, canUseShortLinks && Boolean(item.shortCode),
                    );
                    const waHref = normalizePhoneForWa(cliente?.telefonoWhatsapp ?? "") ? whatsappUrl : undefined;

                    return (
                      <tr key={item.id}>
                        <td data-label="Folio" className="px-4 py-3 text-sm font-medium text-zinc-900">{item.folio}<small className="block">{nombreProducto[item.producto]}</small></td>
                        <td data-label="Kilos" className="px-4 py-3 text-sm text-zinc-700">{item.kilos}</td>
                        <td data-label="Total" className="px-4 py-3 text-sm text-zinc-700">
                          {formatCLP(item.montoTotal)}<EstadoPago item={item} />
                        </td>
                        <td data-label="Fecha" className="px-4 py-3 text-sm text-zinc-700">
                          {formatFechaChile(item.createdAt)}
                        </td>
                        <td data-label="Acciones" className="px-4 py-3 text-right text-sm">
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
                            ) : (
                              <span className="text-xs text-zinc-500">No disponible</span>
                            )}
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-zinc-600">
                Pagina {safePage} de {totalPages} ({totalItems} comprobantes, {PAGE_SIZE} por pagina)
              </p>
              <div className="flex gap-2">
                {safePage > 1 ? (
                  <Link
                    href={makePageHref(safePage - 1)}
                    className="inline-flex h-10 items-center rounded-full border border-zinc-300 px-4 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50"
                  >
                    Anterior
                  </Link>
                ) : (
                  <span className="inline-flex h-10 items-center rounded-full border border-zinc-200 px-4 text-sm font-medium text-zinc-400">
                    Anterior
                  </span>
                )}

                {safePage < totalPages ? (
                  <Link
                    href={makePageHref(safePage + 1)}
                    className="inline-flex h-10 items-center rounded-full bg-rose-600 px-4 text-sm font-semibold text-white transition hover:bg-rose-700"
                  >
                    Siguiente
                  </Link>
                ) : (
                  <span className="inline-flex h-10 items-center rounded-full border border-zinc-200 px-4 text-sm font-medium text-zinc-400">
                    Siguiente
                  </span>
                )}
              </div>
            </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
