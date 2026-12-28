import { TablaComprobantes } from "./tabla-comprobantes";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";
import { getComprobantePage, PAGE_SIZE } from "@/lib/comprobante-page";
import { ClienteSearchField } from "./cliente-search-field";

export const metadata: Metadata = {
  title: "Comprobantes Global",
  description: "Consulta global de comprobantes por cliente",
};

export const dynamic = "force-dynamic";

type ComprobantesGlobalPageProps = {
  searchParams: Promise<{
    clienteId?: string;
    page?: string;
    vista?: string;
    editado?: string;
  }>;
};


export default async function ComprobantesGlobalPage({
  searchParams,
}: ComprobantesGlobalPageProps) {
  await requireAdmin();

  const { clienteId, page, vista, editado } = await searchParams;
  const papelera = vista === "papelera";
  const currentPage = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

  const whereClause = clienteId ? { clienteId } : {};

  const [clientes, { comprobantes, totalItems, totalPages, safePage }] = await Promise.all([
    prisma.cliente.findMany({
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true, rut: true },
    }),
    getComprobantePage(whereClause, currentPage, papelera),
  ]);
  const clienteMap = new Map(clientes.map((c) => [c.id, c]));
  const hasStorageConfig = hasSupabaseAdminEnv();


  const makePageHref = (targetPage: number, verPapelera = papelera): string => {
    const params = new URLSearchParams();
    if (verPapelera) params.set("vista", "papelera");
    if (clienteId) params.set("clienteId", clienteId);
    params.set("page", String(targetPage));
    return `/comprobantes?${params.toString()}`;
  };

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Comprobantes</h1>
            <p>Busca por nombre o RUT.</p>
          </div>
          <Link
            href={{ pathname: "/clientes/pagos", query: { q: clienteId ? clienteMap.get(clienteId)?.rut : undefined } }}
            className="font-semibold text-rose-700"
          >
            Pagos a clientes →
          </Link>
        </header>

        {editado === "1" && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-4 text-emerald-900">Comprobante actualizado correctamente.</p>}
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
        <form className="mb-6 grid gap-5 surface p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:p-6">
          {papelera && <input type="hidden" name="vista" value="papelera" />}
          <input type="hidden" name="page" value="1" />
          <div className="grid gap-2 min-w-0">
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
          <div className="flex justify-center gap-3 py-1">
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
            Faltan variables de Supabase para preparar imágenes.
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
              <TablaComprobantes
                comprobantes={comprobantes.map(item => ({ ...item, cliente: clienteMap.get(item.clienteId) }))}
                papelera={papelera}
                hasStorageConfig={hasStorageConfig}
              />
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
