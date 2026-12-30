import Link from "next/link";
import { camposFruta, porFruta } from "@/lib/productos";
import { ventasPeriodo } from "@/lib/ventas";
import { ComprasSemanales } from "./compras-semanales";
import { diaChile } from "@/lib/estado-pago";
import { isoDia } from "@/lib/semana-pagos";
import { agruparCompras, diasPeriodo, fechaCaja } from "@/lib/ganancias";
import { PanelGanancias } from "./panel";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { formatCLP } from "@/lib/comprobante-ui";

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
    month = fecha.getUTCMonth() + 1;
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
        ...camposFruta,
      },
    }),
    ventasPeriodo(new Date(inicio), new Date(fin)),
  ]);
  const lotes = agruparCompras(comprobantes.flatMap(compra =>
    porFruta(compra).map(linea => ({ ...linea, createdAt: compra.createdAt }))
  ), ventas);
  const conteo = new Map<string, number>();
  for (const compra of comprobantes) {
    const dia = isoDia(diaChile(compra.createdAt));
    conteo.set(dia, (conteo.get(dia) ?? 0) + 1);
  }
  const dailyRows = diasPeriodo(fecha, "mes", hoy).map((dia) => {
    const frutas = lotes.filter((lote) => lote.dia === dia);
    return {
      dia,
      lotes: frutas,
      count: conteo.get(dia) ?? 0,
      kilos: frutas.reduce((sum, lote) => sum + lote.kg, 0),
      total: frutas.reduce((sum, lote) => sum + lote.costo, 0),
    };
  });
  const monthlyTotal = dailyRows.reduce((total, row) => total + row.total, 0);
  const totalPurchases = dailyRows.reduce((total, row) => total + row.count, 0);

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Flujo de caja</h1>
          </div>
          <Link
            href="/flujo-caja/ventas"
            className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800"
          >
            VENTA
          </Link>
        </header>
        <PanelGanancias
          fecha={isoDia(fecha)}
          hoy={isoDia(hoy)}
          vista={vista}
          dias={dias}
          lotes={lotes.filter((lote) => dias.includes(lote.dia))}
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

        <ComprasSemanales
          key={isoDia(fecha)}
          fecha={isoDia(fecha)}
          filas={dailyRows}
        />
      </main>
    </div>
  );
}
