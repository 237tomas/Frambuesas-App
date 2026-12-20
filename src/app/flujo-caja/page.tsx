import Link from "next/link";
import { diaChile } from "@/lib/estado-pago";
import { isoDia } from "@/lib/semana-pagos";
import { agruparCompras, diasPeriodo, fechaCaja } from "@/lib/ganancias";
import { PanelGanancias } from "./panel";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { formatCLP } from "@/lib/comprobante-ui";
import { CHILE_TIME_ZONE, getChileDateParts } from "@/lib/timezone";

export const metadata: Metadata = {
  title: "Flujo de caja",
  description: "Ganancias por fruta y egresos por compras",
};

export const dynamic = "force-dynamic";

type FlujoCajaPageProps = {
  searchParams: Promise<{
    month?: string;
    dia?: string;
    vista?: string;
    editar?: string;
  }>;
};

function formatKilos(value: number): string {
  return `${new Intl.NumberFormat("es-CL", {
    maximumFractionDigits: 3,
  }).format(value)} kg`;
}

function formatDayLabel(year: number, month: number, day: number): string {
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: CHILE_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export default async function FlujoCajaPage({
  searchParams,
}: FlujoCajaPageProps) {
  await requireAdmin();

  const params = await searchParams;
  const hoy = diaChile(new Date());
  const mesPedido =
    typeof params.month === "string"
      ? fechaCaja(params.month + "-01", hoy)
      : null;
  const fecha =
    fechaCaja(params.dia, hoy) ??
    (mesPedido && isoDia(mesPedido).slice(0, 7) !== isoDia(hoy).slice(0, 7)
      ? mesPedido
      : hoy);
  const vista =
    params.vista === "semana" || params.vista === "mes"
      ? params.vista
      : mesPedido && !params.dia
        ? "mes"
        : "dia";
  const dias = diasPeriodo(fecha, vista, hoy);
  const year = fecha.getUTCFullYear(),
    month = fecha.getUTCMonth() + 1,
    monthValue = isoDia(fecha).slice(0, 7);
  // El detalle mensual y la semana seleccionada pueden cruzar el límite de mes.
  const inicio = Math.min(Date.UTC(year, month - 1, 1), Date.parse(dias[0]));
  const fin = Math.max(
    Date.UTC(year, month, 1),
    Date.parse(dias[dias.length - 1]) + 86400000,
  );
  const [comprobantes, ventas] = await Promise.all([
    prisma.comprobante.findMany({
      where: {
        anuladoEn: null,
        createdAt: { gte: new Date(inicio), lt: new Date(fin + 86400000) },
      },
      select: {
        createdAt: true,
        producto: true,
        kilos: true,
        montoTotal: true,
      },
    }),
    prisma.precioVenta.findMany({
      where: {
        fecha: { gte: new Date(dias[0]), lte: new Date(dias[dias.length - 1]) },
      },
    }),
  ]);
  const lotes = agruparCompras(comprobantes, ventas).filter((lote) =>
    dias.includes(lote.dia),
  );

  const totalsByDay = new Map<
    number,
    { count: number; kilos: number; total: number }
  >();
  for (const comprobante of comprobantes) {
    const date = getChileDateParts(comprobante.createdAt);
    if (date.year !== year || date.month !== month) continue;

    const current = totalsByDay.get(date.day) ?? {
      count: 0,
      kilos: 0,
      total: 0,
    };
    current.count += 1;
    current.kilos += comprobante.kilos;
    current.total += comprobante.montoTotal;
    totalsByDay.set(date.day, current);
  }

  const dailyRows = Array.from(
    { length: getDaysInMonth(year, month) },
    (_, index) => {
      const day = index + 1;
      const totals = totalsByDay.get(day) ?? { count: 0, kilos: 0, total: 0 };

      return {
        day,
        label: formatDayLabel(year, month, day),
        ...totals,
      };
    },
  );
  const monthlyTotal = dailyRows.reduce((total, row) => total + row.total, 0);
  const totalPurchases = dailyRows.reduce((total, row) => total + row.count, 0);

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Flujo de caja</h1>
          </div>
        </header>
        <PanelGanancias
          fecha={isoDia(fecha)}
          hoy={isoDia(hoy)}
          vista={vista}
          dias={dias}
          lotes={lotes}
          editar={params.editar}
        />
        <h2 className="mt-8 mb-4 text-lg font-bold">
          Compras de{" "}
          {fecha.toLocaleDateString("es-CL", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </h2>
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
            <p className="text-sm font-semibold text-rose-800">
              Egresos por compras
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-rose-950">
              {formatCLP(monthlyTotal)}
            </p>
          </div>
          <div className="surface p-5">
            <p className="text-sm font-semibold text-zinc-700">
              Compras registradas
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-zinc-900">
              {totalPurchases}
            </p>
          </div>
        </section>

        {totalPurchases === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-5 py-6 text-center text-sm text-zinc-600">
            No hay compras registradas para este mes.
          </div>
        ) : null}

        <section className="mt-6 overflow-hidden rounded-2xl border border-zinc-200">
          <div className="border-b border-zinc-200 bg-white px-5 py-4">
            <h2 className="text-lg font-bold tracking-tight text-zinc-900">
              Detalle diario
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Montos agrupados según la fecha de Chile.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="daily min-w-full divide-y divide-zinc-200">
              <thead className="bg-zinc-50">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Día
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Compras
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Kilos
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Egresos
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white">
                {dailyRows.map((row) => (
                  <tr key={row.day}>
                    <td className="px-5 py-3 text-sm font-medium capitalize text-zinc-800">
                      {row.count ? (
                        <Link
                          prefetch={false}
                          className="text-rose-700 underline"
                          href={`?dia=${monthValue}-${String(row.day).padStart(2, "0")}`}
                        >
                          {row.label}
                        </Link>
                      ) : (
                        <>
                          <span className="hidden sm:inline">{row.label}</span>
                          <span className="sm:hidden">{row.day}</span>
                        </>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right text-sm text-zinc-600">
                      {row.count}
                    </td>
                    <td className="px-5 py-3 text-right text-sm text-zinc-600">
                      {formatKilos(row.kilos)}
                    </td>
                    <td className="px-5 py-3 text-right text-sm font-semibold text-zinc-900">
                      {formatCLP(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
