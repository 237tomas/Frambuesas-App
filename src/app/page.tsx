import { EstadoPago } from "@/app/estado-pago";
import { nombreProducto, productos } from "@/lib/productos";
import { AjusteCompra } from "./precio-dia";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  FileText,
  ShoppingBag,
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
      select: { createdAt: true, kilos: true, montoTotal: true },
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
    bucket.total += row.montoTotal;
  }
  return { week, latest };
}

function Trend({ values }: { values: number[] }) {
  const peak = Math.max(...values, 1);
  const points = values
    .map((value, i) => [i * 16, 34 - (30 * value) / peak].join(","))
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
  const [{ week, latest }, bandeja, precios] = await Promise.all([
    loadPanel(now),
    prisma.pesoBandeja.findUnique({ where: { id: 1 } }),
    prisma.precioDia.findMany(),
  ]);
  const today = week[6];
  const peak = Math.max(...week.map((d) => d.kg)) || 1;
  const metrics = [
    { label: "Compras", value: today.count, key: "count", Icon: ShoppingBag },
    {
      label: "Kilos comprados",
      value: kilos.format(today.kg) + " kg",
      key: "kg",
      Icon: Weight,
    },
    {
      label: "Egresos",
      value: formatCLP(today.total),
      key: "total",
      Icon: Wallet,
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
        <h2 className="mb-3 text-lg font-bold">Precios del día</h2>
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
              <Trend values={week.map((d) => d[key])} />
            </div>
          </article>
        ))}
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
      <section className="surface weekly">
        <header>
          <h2>Kilos comprados</h2>
          <span>Últimos 7 días</span>
        </header>
        <ol>
          {week.map(({ date, kg }, i) => (
            <li key={date.toISOString()}>
              <div style={{ height: `${(kg / peak) * 100}%` }}>
                <span>{kilos.format(kg)}</span>
              </div>
              <small>
                {i === 6 ? "Hoy" : dayLabel.format(date).replace(".", "")}
              </small>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
