import { ingresoVenta } from "@/lib/ganancias";
import { isoDia, sumarDias } from "@/lib/semana-pagos";
import { diaChile } from "@/lib/estado-pago";
import { EstadoPago } from "@/app/estado-pago";
import { nombreProducto, productos } from "@/lib/productos";
import { AjusteCompra } from "./precio-dia";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Layers,
  ShoppingBag,
  TrendingUp,
  Wallet,
  Weight,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import { formatCLP } from "@/lib/comprobante-ui";
import { hasDatabaseUrl, prisma } from "@/lib/prisma";
import { comprobanteLinks } from "@/lib/comprobante-links";
import { CHILE_TIME_ZONE, getChileDateParts } from "@/lib/timezone";

const kilos = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 3 });
const dateLabel = new Intl.DateTimeFormat("es-CL", {
  timeZone: CHILE_TIME_ZONE,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
const dayLabel = new Intl.DateTimeFormat("es-CL", {
  timeZone: CHILE_TIME_ZONE,
  weekday: "short",
  day: "numeric",
});

async function loadPanel(now: Date) {
  const { year, month, day } = getChileDateParts(now);
  // Mediodía UTC conserva el día chileno incluso cuando cambia el horario.
  const week = Array.from({ length: 7 }, (_, i) => ({
    date: new Date(Date.UTC(year, month - 1, day - 6 + i, 12)),
    count: 0,
    kg: 0,
    bandejas: 0,
    porFruta: Object.fromEntries(
      productos.map((producto) => [producto, { kg: 0, bandejas: 0, costo: 0 }]),
    ),
    total: 0,
  }));
  const [rows, latest] = await Promise.all([
    prisma.comprobante.findMany({
      where: {
        anuladoEn: null,
        createdAt: {
          gte: new Date(Date.UTC(year, month - 1, day - 6)),
          lte: now,
        },
      },
      select: {
        createdAt: true, producto: true, kilos: true, bandejas: true, montoTotal: true,
      },
    }),
    prisma.comprobante.findMany({
      where: { anuladoEn: null },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        createdAt: true,
        producto: true, kilos: true,
        montoTotal: true,
        folio: true, pagadoEn: true, metodoPago: true, fechaProgramada: true,
        cliente: { select: { nombre: true } },
      },
    }),
  ]);
  for (const row of rows) {
    const local = getChileDateParts(row.createdAt);
    const localNoon = Date.UTC(local.year, local.month - 1, local.day, 12);
    const bucket = week.find(({ date }) => date.getTime() === localNoon);
    if (!bucket) continue;
    bucket.count++;
    bucket.kg += row.kilos;
    bucket.bandejas += row.bandejas;
    bucket.total += row.montoTotal;
    const fruta = bucket.porFruta[row.producto];
    fruta.costo += row.montoTotal;
    fruta.kg += row.kilos;
    fruta.bandejas += row.bandejas;
  }
  return { week, latest };
}

function resultadoFruta(ganancia: number | null) {
  if (ganancia === null) return "Ganancia pendiente";
  if (ganancia < 0) return "Pérdida " + formatCLP(-ganancia);
  return "Ganancia " + formatCLP(ganancia);
}

function Trend({ values }: { values: number[] }) {
  const low = Math.min(...values, 0);
  const range = Math.max(Math.max(...values, 0) - low, 1);
  const points = values
    .map((value, i) => [i * 16, 34 - (30 * (value - low)) / range].join(","))
    .join(" ");
  return (
    <svg width="96" height="38" aria-hidden="true" viewBox="0 0 96 38">
      <polygon
        points={`0,38 ${points} 96,38`}
        fill="currentColor"
        opacity=".08"
      />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function Home() {
  await requireAdmin();
  const now = new Date();
  if (!hasDatabaseUrl())
    return (
      <main>
        <h1>Resumen del día</h1>
        <p>Configura DATABASE_URL para consultar las compras.</p>
      </main>
    );
  const fecha = diaChile(now);
  const [{ week, latest }, bandeja, precios, ventas] = await Promise.all([
    loadPanel(now),
    prisma.pesoBandeja.findUnique({ where: { id: 1 } }),
    prisma.precioDia.findMany(),
    prisma.precioVenta.findMany({
      where: { fecha: { gte: sumarDias(fecha, -6), lte: fecha } },
    }),
  ]);
  const today = week[6];

  const semana = week.map((dia) => {
    const preciosDia = ventas.filter((venta) => isoDia(venta.fecha) === isoDia(dia.date));
    const ganancias = productos.map((producto) => {
      const { kg, costo } = dia.porFruta[producto];
      const precio = preciosDia.find((venta) => venta.producto === producto)?.precioKilo ?? null;
      const ingreso = ingresoVenta(kg, precio);
      const ganancia = ingreso === null ? null : ingreso - costo;
      return { producto, kg, precio, ganancia };
    });
    const faltantes = ganancias.filter((f) => f.kg > 0 && f.precio === null);
    const total = faltantes.length ? null : ganancias.reduce((suma, f) => suma + (f.ganancia ?? 0), 0);
    return { ganancias, faltantes, total };
  });
  const { ganancias, faltantes, total } = semana[6];
  const gananciaHoy = total === null ? "Pendiente" : formatCLP(total);
  const tendencia = semana.map((dia) => dia.total);

  const metrics = [
    { label: "Compras", value: today.count, key: "count", Icon: ShoppingBag },
    {
      label: "Kilos comprados",
      value: kilos.format(today.kg) + " kg",
      key: "kg",
      Icon: Weight,
    },
    {
      label: "Bandejas",
      value: today.bandejas.toLocaleString("es-CL"),
      key: "bandejas",
      Icon: Layers,
    },
    {
      label: "Egresos",
      value: formatCLP(today.total),
      key: "total",
      Icon: Wallet,
    },
    {
      label: "Ganancia bruta",
      value: gananciaHoy,
      key: "ganancia",
      Icon: TrendingUp,
    },
  ] as const;
  return (
    <main>
      <header className="page-heading">
        <h1>Resumen del día</h1>
        <div className="today">
          <CalendarDays size={17} />
          {now.toLocaleDateString("es-CL", {
            timeZone: CHILE_TIME_ZONE,
            dateStyle: "full",
          })}
        </div>
      </header>
      <section id="precio-dia" className="mb-4">
        <h2 className="mb-3 text-lg font-bold">Precios de compra</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {productos.map((producto) => {
            const precio = precios.find((p) => p.producto === producto);
            return (
              <AjusteCompra key={producto} tipo="precio" producto={producto}
                valor={precio?.precioKilo ?? null}
                fecha={precio ? dateLabel.format(precio.updatedAt) : undefined} />
            );
          })}
        </div>
      </section>
      <div className="mb-5">
        <AjusteCompra tipo="gramos" valor={bandeja?.gramos ?? null} />
      </div>
      <section className="metrics" aria-label="Totales de hoy">
        {metrics.map(({ label, value, key, Icon }) => (
          <article key={key} className="surface">
            <h2>
              <i>
                <Icon size={19} />
              </i>
              {label}
            </h2>
            <div>
              <strong>{value}</strong>
              {key === "ganancia" ? (
                tendencia.every((n) => n !== null) && <Trend values={tendencia} />
              ) : (
                <Trend values={week.map((d) => d[key])} />
              )}
            </div>
          </article>
        ))}
      </section>
      <section className="mt-6" aria-labelledby="ganancias">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ganancias" className="text-lg font-bold">Ganancia bruta estimada de hoy</h2>
          <strong aria-live="polite" className="text-xl tabular-nums">
            {gananciaHoy}
          </strong>
        </header>
        <p className="mt-1 mb-3 text-sm text-zinc-600">
          Fija el precio de venta por kg de cada fruta. La estimación supone que vendes todos los kilos netos de hoy y descuenta el costo de compra.
        </p>
        {faltantes.length > 0 && (
          <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-amber-900">
            Precio de venta pendiente para {faltantes.map((f) => nombreProducto[f.producto]).join(", ")}.
          </p>
        )}
        <div className="grid gap-3 lg:grid-cols-2">
          {ganancias.map(({ producto, kg, precio, ganancia }) => (
            <AjusteCompra key={producto} tipo="venta" producto={producto}
              dia={fecha.toISOString()} valor={precio}
              resumen={kg === 0 ? "Sin compras hoy" : kilos.format(kg) + " kg · " + resultadoFruta(ganancia)} />
          ))}
        </div>
      </section>
      <section className="surface recent">
        <header>
          <h2>Últimos comprobantes</h2>
          <Link href="/comprobantes">
            Ver todos <ArrowRight size={16} />
          </Link>
        </header>
        {latest.length === 0 ? (
          <p className="p-6 text-sm text-zinc-600">
            Aún no hay comprobantes.{" "}
            <Link href="/compras">Registrar primera compra</Link>
          </p>
        ) : (
          <table className="records">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Fecha</th>
                <th>Kilos</th>
                <th>Total</th>
                <th>PDF</th>
              </tr>
            </thead>
            <tbody>
              {latest.map((item) => {
                const url = comprobanteLinks(item.id).viewUrl;
                const name = item.cliente.nombre;
                return (
                  <tr key={item.id}>
                    <td data-label="Cliente">
                      <div className="person">
                        <span aria-hidden="true">
                          {name
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((s) => s[0])
                            .join("")
                            .toUpperCase()}
                        </span>
                        <div>{name}<EstadoPago item={item} /></div>
                      </div>
                    </td>
                    <td data-label="Fecha">
                      {dateLabel.format(item.createdAt)}
                    </td>
                    <td data-label="Kilos">{nombreProducto[item.producto]} · {kilos.format(item.kilos)} kg</td>
                    <td data-label="Total">
                      <b>{formatCLP(item.montoTotal)}</b>
                    </td>
                    <td data-label="PDF">
                      {url ? (
                        <a
                          aria-label={`Ver PDF de ${name}, folio ${item.folio}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          href={url}
                        >
                          <FileText size={17} />
                          Ver
                        </a>
                      ) : (
                        <span className="text-xs">PDF no disponible</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      <GraficoSemanal titulo="Todas las frutas" dias={week} />
      <div className="grid gap-x-5 lg:grid-cols-2">
        {productos.map((producto) => (
          <GraficoSemanal
            key={producto}
            titulo={nombreProducto[producto]}
            dias={week.map((dia) => ({ date: dia.date, ...dia.porFruta[producto] }))}
          />
        ))}
      </div>
    </main>
  );
}

type DiaCompra = { date: Date; kg: number; bandejas: number };

function GraficoSemanal({ titulo, dias }: { titulo: string; dias: DiaCompra[] }) {
  const peak = Math.max(...dias.map((dia) => dia.kg)) || 1;
  const hoy = dias[dias.length - 1];
  const totalBandejas = dias.reduce((total, dia) => total + dia.bandejas, 0);
  const totalKilos = dias.reduce((total, dia) => total + dia.kg, 0);
  return (
    <section className="surface weekly min-w-0" aria-label={titulo}>
      <header>
        <h2>{titulo} · kg</h2>
        <span>Últimos 7 días</span>
      </header>
      <dl className="grid grid-cols-2 gap-2 px-4 text-sm tabular-nums sm:px-6">
        <div>
          <dt className="text-zinc-500">Hoy</dt>
          <dd className="font-semibold">{kilos.format(hoy.kg)} kg · {bandejasTexto(hoy.bandejas)}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">Total 7 días</dt>
          <dd className="font-semibold">{kilos.format(totalKilos)} kg · {bandejasTexto(totalBandejas)}</dd>
        </div>
      </dl>
      <div className="weekly-scroll">
        <ol aria-label="Kilos comprados por día">
          {dias.map(({ date, kg, bandejas }, i) => (
            <li key={date.toISOString()}>
              <div style={{ height: `${(kg / peak) * 100}%` }}>
                <span>{kilos.format(kg)}</span>
              </div>
              <small>
                {i === dias.length - 1 ? "Hoy" : dayLabel.format(date)}
                <strong className="mt-1 flex items-center justify-center gap-1" aria-label={bandejasTexto(bandejas)}>
                  <Layers size={12} aria-hidden="true" />
                  {bandejas.toLocaleString("es-CL")}
                </strong>
              </small>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function bandejasTexto(cantidad: number) {
  return cantidad.toLocaleString("es-CL") + (cantidad === 1 ? " bandeja" : " bandejas");
}
