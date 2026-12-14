import { nombreProducto } from "@/lib/productos";
import { EstadoPago } from "@/app/estado-pago";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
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
import { AccionComprobante } from "./accion-comprobante";
import { ClienteSearchField } from "./cliente-search-field";

export const metadata: Metadata = {
  title: "Comprobantes Global",
  description: "Consulta global de comprobantes por cliente y fecha",
};

export const dynamic = "force-dynamic";

type ComprobantesGlobalPageProps = {
  searchParams: Promise<{
    clienteId?: string;
    from?: string;
    to?: string;
    page?: string;
    vista?: string;
  }>;
};


export default async function ComprobantesGlobalPage({
  searchParams,
}: ComprobantesGlobalPageProps) {
  await requireAdmin();

  const { clienteId, from, to, page, vista } = await searchParams;
  const papelera = vista === "papelera";
  const fromDate = parseDateStart(from);
  const toDate = parseDateEnd(to);
  const currentPage = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

  const whereClause = {
    ...(clienteId ? { clienteId } : {}),
    ...(fromDate || toDate
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
  };

  const [clientes, { comprobantes, totalItems, totalPages, safePage }] = await Promise.all([
    prisma.cliente.findMany({
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, rut: true, telefonoWhatsapp: true },
    }),
    getComprobantePage(whereClause, currentPage, papelera),
  ]);
  const clienteMap = new Map(clientes.map((c) => [c.id, c]));
  const appUrl = getPublicAppUrl();
  const canUseShortLinks = isExternallyReachableAppUrl(appUrl);
  const hasStorageConfig = hasSupabaseAdminEnv();


  const makePageHref = (targetPage: number, verPapelera = papelera): string => {
    const params = new URLSearchParams();
    if (verPapelera) params.set("vista", "papelera");
    if (clienteId) params.set("clienteId", clienteId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    params.set("page", String(targetPage));
    return `/comprobantes?${params.toString()}`;
  };

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Comprobantes</h1>
            <p>Filtra por cliente y fecha de emisión.</p>
          </div>
          <Link
            href={{ pathname: "/clientes/pagos", query: { q: clienteId ? clienteMap.get(clienteId)?.rut : undefined } }}
            className="font-semibold text-rose-700"
          >
            Pagos a clientes →
          </Link>
        </header>

        <nav aria-label="Vistas de comprobantes" className="mb-5 flex gap-2 text-sm font-semibold">
          {["Comprobantes", "Papelera"].map((nombre, index) => {
            const esPapelera = index === 1;
            return (
              <Link key={nombre} href={makePageHref(1, esPapelera)}
                aria-current={papelera === esPapelera ? "page" : undefined}
                className="rounded-full border border-zinc-200 px-4 py-3 text-zinc-700 aria-[current=page]:bg-rose-700 aria-[current=page]:text-white">
                {nombre}
              </Link>
            );
          })}
        </nav>
        <form className="mb-6 grid gap-5 surface p-5 sm:grid-cols-4 sm:items-end sm:p-6">
          {papelera && <input type="hidden" name="vista" value="papelera" />}
          <input type="hidden" name="page" value="1" />
          <div className="grid gap-2 sm:col-span-2">
            <label htmlFor="clienteId" className="text-base font-medium text-zinc-800">
              Cliente
            </label>
            <ClienteSearchField
              key={clienteId ?? "todos-los-clientes"}
              inputId="clienteId"
              clientes={clientes.map((cliente) => ({
                id: cliente.id,
                nombre: cliente.nombre,
                rut: cliente.rut,
              }))}
              selectedClienteId={clienteId}
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor="from" className="text-base font-medium text-zinc-800">
              Desde
            </label>
            <input
              id="from"
              name="from"
              type="date"
              defaultValue={from ?? ""}
              className="h-14 rounded-2xl border border-zinc-300 bg-white px-4 text-base text-zinc-900 outline-none transition focus:border-zinc-500 focus:ring-4 focus:ring-zinc-100"
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor="to" className="text-base font-medium text-zinc-800">
              Hasta
            </label>
            <input
              id="to"
              name="to"
              type="date"
              defaultValue={to ?? ""}
              className="h-14 rounded-2xl border border-zinc-300 bg-white px-4 text-base text-zinc-900 outline-none transition focus:border-zinc-500 focus:ring-4 focus:ring-zinc-100"
            />
          </div>
          <div className="sm:col-span-4 flex justify-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex h-12 items-center rounded-full bg-rose-600 px-7 text-base font-semibold text-white transition hover:bg-rose-700"
            >
              Buscar
            </button>
            <Link
              href={papelera ? "/comprobantes?vista=papelera" : "/comprobantes"}
              className="inline-flex h-12 items-center rounded-full border border-zinc-300 px-7 text-base font-medium text-zinc-700 transition hover:bg-zinc-50"
            >
              Limpiar
            </Link>
          </div>
        </form>

        {!papelera && !hasStorageConfig ? (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
            Faltan variables de Supabase para generar enlaces de descarga y WhatsApp.
            Configura <code>NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code> para habilitarlos.
          </div>
        ) : null}

        {comprobantes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-6 py-8 text-center text-sm text-zinc-600">
            No hay comprobantes para el filtro seleccionado.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-zinc-200">
              <table className="records min-w-full divide-y divide-zinc-200">
                <thead className="bg-zinc-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Cliente
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Folio
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Total
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Emisión
                    </th>
                    {papelera && (
                      <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                        Eliminación
                      </th>
                    )}
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {comprobantes.map((item) => {
                    const cliente = clienteMap.get(item.clienteId);
                    const { viewUrl, downloadUrl, whatsappUrl } = papelera ? {} : comprobanteLinks(
                      item.id, canUseShortLinks && Boolean(item.shortCode),
                    );
                    const waHref = normalizePhoneForWa(cliente?.telefonoWhatsapp ?? "") ? whatsappUrl : undefined;

                    return (
                      <tr key={item.id}>
                        <td data-label="Cliente" className="px-4 py-3 text-sm text-zinc-800">
                          {cliente
                            ? `${cliente.nombre} (${cliente.rut})`
                            : "Cliente no disponible"}
                        </td>
                        <td data-label="Folio" className="px-4 py-3 text-sm font-medium text-zinc-900">{item.folio}<small className="block">{nombreProducto[item.producto]}</small>
                          {papelera && <small className="block">{item.kilos.toLocaleString("es-CL")} kg</small>}
                        </td>
                        <td data-label="Total" className="px-4 py-3 text-sm text-zinc-700">{formatCLP(item.montoTotal)}<EstadoPago item={item} /></td>
                        <td data-label="Emisión" className="px-4 py-3 text-sm text-zinc-700">
                          {formatFechaChile(item.createdAt)}
                        </td>
                        {item.anuladoEn && (
                          <td data-label="Eliminación" className="px-4 py-3 text-sm text-zinc-700">
                            {formatFechaChile(item.anuladoEn)}
                          </td>
                        )}
                        <td data-label="Acciones" className="px-4 py-3 text-right">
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
                            {!papelera && !viewUrl && !downloadUrl && !waHref ? (
                              <span className="inline-flex h-9 items-center rounded-full border border-zinc-200 px-4 text-xs font-medium text-zinc-400">
                                Sin enlaces
                              </span>
                            ) : null}
                            <AccionComprobante
                              cliente={cliente?.nombre ?? "Cliente no disponible"}
                              id={item.id}
                              anuladoEn={item.anuladoEn}
                              folio={item.folio}
                              producto={nombreProducto[item.producto]}
                              kilos={item.kilos}
                              montoTotal={item.montoTotal}
                              pagadoEn={item.pagadoEn}
                              fechaProgramada={item.fechaProgramada}
                            />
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
      </main>
    </div>
  );
}
