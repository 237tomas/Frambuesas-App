import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { diaChile } from "@/lib/estado-pago";
import { diasPeriodo, fechaCaja } from "@/lib/ganancias";
import { isoDia } from "@/lib/semana-pagos";
import { formatCLP } from "@/lib/comprobante-ui";
import { kg } from "@/lib/pago";
import { productos } from "@/lib/productos";
import { semanasDelMes, totales } from "@/lib/voucher-venta";
import { FormularioVenta } from "./formulario";

export const metadata = { title: "Ventas de fruta" };
const ruta = "/flujo-caja/ventas";
const nombreDia = new Intl.DateTimeFormat("es-CL", {
  weekday: "short",
  day: "numeric",
  timeZone: "UTC",
});

export default async function Ventas({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string; voucher?: string; nueva?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const hoy = diaChile(new Date());
  const voucher = fechaCaja(params.voucher, hoy);
  const fecha = voucher ?? fechaCaja(params.dia, hoy) ?? hoy;
  const dia = isoDia(fecha);
  if (voucher || params.nueva === "1") {
    const venta = voucher
      ? await prisma.ventaDiaria.findUnique({
          where: { fecha: voucher },
          include: { frutas: { orderBy: { orden: "asc" } } },
        })
      : null;
    const [precios, ocupadas] = await Promise.all([
      Promise.all(
        productos.map(async (producto) => {
          const ultima = await prisma.frutaVenta.findFirst({
            where: { producto },
            orderBy: { fecha: "desc" },
            select: { precioKilo: true },
          });
          return [producto, ultima?.precioKilo.toString() ?? ""] as const;
        }),
      ),
      venta ? [] : prisma.ventaDiaria.findMany({ select: { fecha: true } }),
    ]);
    return (
      <main>
        <FormularioVenta
          key={dia + "-" + venta?.revision}
          diaInicial={dia}
          hoy={isoDia(hoy)}
          ocupadas={ocupadas.map((v) => isoDia(v.fecha))}
          precios={Object.fromEntries(precios)}
          revision={venta?.revision ?? null}
          inicial={venta?.frutas.map((f) => ({
            producto: f.producto,
            bandejas: String(f.bandejas),
            kilos: String(f.gramosNetos / 1000).replace(".", ","),
            precioKilo: String(f.precioKilo),
          }))}
        />
      </main>
    );
  }
  const dias = diasPeriodo(fecha, "mes", hoy);
  const semanas = semanasDelMes(dias);
  const semana = semanas.find((s) => s.includes(dia))!;
  const ventas = await prisma.ventaDiaria.findMany({
    where: {
      fecha: { gte: new Date(dias[0]), lte: new Date(dias[dias.length - 1]) },
    },
    include: { frutas: true },
    orderBy: { fecha: "desc" },
  });
  const visibles = ventas.filter((v) => semana.includes(isoDia(v.fecha)));
  const mes = totales(ventas.flatMap((v) => v.frutas));
  const parcial = totales(visibles.flatMap((v) => v.frutas));
  const cambiarMes = (offset: number) =>
    new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + offset, 1));
  const enlace = (d: string) => ruta + "?dia=" + d;
  const siguiente = cambiarMes(1);
  const numero = (d: string) => Number(d.slice(-2));
  return (
    <main>
      <Link
        href="/flujo-caja"
        className="mb-3 inline-flex items-center gap-2 text-sm font-semibold"
      >
        <ArrowLeft size={16} /> Caja
      </Link>
      <header className="page-heading">
        <h1>Ventas</h1>
        <Link
          href={ruta + "?nueva=1"}
          className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800"
        >
          <Plus size={17} /> Nueva venta
        </Link>
      </header>
      <section className="surface overflow-hidden tabular-nums">
        <div className="flex items-center justify-between border-b border-[var(--line)] p-3">
          <Link
            className="p-2"
            aria-label="Mes anterior"
            href={enlace(isoDia(cambiarMes(-1)))}
          >
            <ChevronLeft />
          </Link>
          <h2 className="font-bold first-letter:uppercase">
            {fecha.toLocaleDateString("es-CL", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </h2>
          {siguiente <= hoy ? (
            <Link
              className="p-2"
              aria-label="Mes siguiente"
              href={enlace(isoDia(siguiente))}
            >
              <ChevronRight />
            </Link>
          ) : (
            <ChevronRight className="mx-2 opacity-25" />
          )}
        </div>
        <div className="p-5">
          <p className="text-sm font-medium">Total mensual · {kg(mes.kilos)}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-emerald-700 [html[data-theme=dark]_&]:text-emerald-400">
            {formatCLP(mes.monto)}
          </p>
          <nav
            aria-label="Semanas del mes"
            className="mt-5 flex flex-wrap gap-2"
          >
            {semanas.map((s) => (
              <Link
                key={s[0]}
                href={enlace(s[0])}
                aria-current={semana === s ? "true" : undefined}
                className={
                  "rounded-xl px-3 py-2.5 text-xs font-semibold " +
                  (semana === s
                    ? "bg-emerald-700 text-white"
                    : "bg-zinc-100 text-zinc-700 hover:bg-emerald-50")
                }
              >
                {numero(s[0])}
                {s.length > 1 && " al " + numero(s[s.length - 1])}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-y border-[var(--line)] bg-emerald-500/10 px-5 py-4 text-sm font-bold">
          <span>Semana · {kg(parcial.kilos)}</span>
          <span>{formatCLP(parcial.monto)}</span>
        </div>
        {visibles.length === 0 && (
          <p className="p-6 text-center text-sm">
            No hay ventas registradas esta semana.
          </p>
        )}
        {visibles.map((v) => {
          const t = totales(v.frutas);
          return (
            <Link
              key={isoDia(v.fecha)}
              href={ruta + "?voucher=" + isoDia(v.fecha)}
              className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 border-b border-[var(--line)] px-4 py-5 text-sm last:border-0 hover:bg-emerald-500/5"
            >
              <span className="font-semibold capitalize">
                {nombreDia.format(v.fecha)}
              </span>
              <span>{kg(t.kilos)}</span>
              <strong className="text-right">{formatCLP(t.monto)}</strong>
              <ChevronRight size={16} />
            </Link>
          );
        })}
      </section>
    </main>
  );
}
