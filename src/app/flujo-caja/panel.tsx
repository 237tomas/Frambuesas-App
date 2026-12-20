import Link from "next/link";
import { formatCLP } from "@/lib/comprobante-ui";
import { nombreProducto, productos } from "@/lib/productos";
import { resumen, type Lote } from "@/lib/ganancias";
import { Editor } from "./editor";

const colores = {
  FRAMBUESA: "#e13969",
  MORA: "#8760c5",
  ARANDANO: "#4485db",
  FRUTILLA: "#ed8849",
};
const porcentaje = new Intl.NumberFormat("es-CL", {
  style: "percent",
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
});
const tasa = (n: number | null) => (n === null ? "—" : porcentaje.format(n));
const corta = (dia: string) =>
  new Date(dia).toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const pesos = (n: number | null) => (n === null ? "Pendiente" : formatCLP(n));
const vistas = { dia: "Día", semana: "Semana", mes: "Mes" };

function Evolucion({ dias, lotes }: { dias: string[]; lotes: Lote[] }) {
  const barras = dias.map((dia) => {
    const filas = lotes.filter((l) => l.dia === dia);
    const { ganancia, pendientes } = resumen(filas);
    const texto = filas.length
      ? pesos(ganancia) + (pendientes && ganancia !== null ? " parcial" : "")
      : "Sin compras";
    return { dia, ganancia, pendientes, texto };
  });
  const valores = barras.flatMap((b) =>
    b.ganancia === null ? [] : [b.ganancia],
  );
  const max = Math.max(0, ...valores),
    min = Math.min(0, ...valores),
    rango = max - min || 1;
  return (
    <section className="surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-base">Ganancia diaria</h2>
        <span className="text-xs text-zinc-600">
          {min < 0 && "Mín. " + formatCLP(Math.min(...valores)) + " · "}Máx.{" "}
          {formatCLP(Math.max(...valores))}
        </span>
      </div>
      <div className="overflow-x-auto">
        <div className="relative mt-3 flex">
          <div className="absolute inset-x-0 top-0 h-36 border-y border-zinc-200">
            <div
              className="absolute w-full border-t border-zinc-300"
              style={{ bottom: (100 * -min) / rango + "%" }}
            />
          </div>
          {barras.map(({ dia, ganancia, pendientes, texto }, index) => {
            const v = ganancia ?? 0,
              label = corta(dia) + " · " + texto;
            return (
              <Link
                prefetch={false}
                href={"?dia=" + dia}
                key={dia}
                aria-label={label}
                title={label}
                className="relative min-w-0 flex-1 text-center hover:bg-rose-50"
              >
                <div className="relative mx-auto h-36 w-4/5">
                  <div
                    className={`absolute w-full rounded-sm ${v < 0 ? "bg-red-700" : "bg-rose-600"} ${pendientes ? "opacity-40" : ""}`}
                    style={{
                      height: (Math.abs(v) * 100) / rango + "%",
                      bottom: ((Math.min(0, v) - min) * 100) / rango + "%",
                    }}
                  />
                  {ganancia === null && pendientes > 0 && (
                    <span className="absolute inset-x-0 bottom-1">…</span>
                  )}
                </div>
                <span
                  className={`pt-2 text-xs ${dias.length > 10 && index % 4 !== 0 ? "hidden lg:block" : "block"}`}
                >
                  {Number(dia.slice(-2))}
                </span>
                {dias.length <= 7 && (
                  <span className="hidden text-xs break-words lg:block">
                    {texto}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

type Props = {
  fecha: string;
  hoy: string;
  vista: keyof typeof vistas;
  dias: string[];
  lotes: Lote[];
  editar?: string;
};
export function PanelGanancias({
  fecha,
  hoy,
  vista,
  dias,
  lotes,
  editar,
}: Props) {
  const total = resumen(lotes);
  const frutas = productos
    .map((producto) => {
      const filas = lotes.filter((l) => l.producto === producto);
      return { producto, ...resumen(filas), precio: filas[0]?.precio };
    })
    .filter((f) => f.kg > 0);
  const mayor = Math.max(1, ...frutas.map((f) => Math.abs(f.ganancia ?? 0)));
  const parcial = total.pendientes > 0;
  const mensual = vista === "mes";
  return (
    <div className="space-y-4 tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Período de ganancias" className="flex gap-1">
          {Object.entries(vistas).map(([k, v]) => (
            <Link
              key={k}
              prefetch={false}
              href={`?dia=${fecha}&vista=${k}`}
              aria-current={vista === k ? "page" : undefined}
              className={`rounded-xl px-4 py-3 font-semibold ${vista === k ? "bg-rose-600 text-white" : "surface"}`}
            >
              {v}
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap items-center gap-2" key={vista + fecha}>
          <input type="hidden" name="vista" value={vista} />
          {vista === "semana" && (
            <b>
              {corta(dias[0])} – {corta(dias[dias.length - 1])}
            </b>
          )}
          <input
            aria-label={
              mensual ? "Mes" : vista === "dia" ? "Día" : "Fecha de la semana"
            }
            className="border border-zinc-200 px-3"
            required
            type={mensual ? "month" : "date"}
            name={mensual ? "month" : "dia"}
            defaultValue={mensual ? fecha.slice(0, 7) : fecha}
            max={mensual ? hoy.slice(0, 7) : hoy}
          />
          <button className="surface px-4 py-3 font-semibold">Ver</button>
        </form>
      </div>
      {!lotes.length ? (
        <p className="surface p-6 text-center">Sin compras en este período.</p>
      ) : (
        <>
          {parcial && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <b>
                {total.ganancia === null
                  ? "Ganancia pendiente"
                  : "Resultado parcial"}
              </b>{" "}
              · Faltan precios de venta
              <div className="mt-2 flex flex-wrap gap-2">
                {lotes
                  .filter((l) => l.precio === null)
                  .map((l) => (
                    <Link
                      prefetch={false}
                      key={l.dia + l.producto}
                      href={`?dia=${l.dia}&editar=${l.producto}`}
                      className="surface px-3 py-2 font-medium"
                    >
                      Completar {nombreProducto[l.producto]} · {corta(l.dia)} →
                    </Link>
                  ))}
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div
              className={`col-span-2 rounded-2xl border p-4 sm:col-span-1 ${(total.ganancia ?? 0) < 0 ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}
            >
              Ganancia bruta
              <strong className="block break-words text-2xl tracking-tight lg:text-3xl">
                {pesos(total.ganancia)}
              </strong>
            </div>
            {[
              ["Rentabilidad", tasa(total.rentabilidad)],
              ["Margen de venta", tasa(total.margen)],
            ].map(([label, value]) => (
              <div key={label} className="surface p-4">
                {label}
                <strong className="block break-words text-2xl tracking-tight lg:text-3xl">
                  {value}
                </strong>
              </div>
            ))}
          </div>
          {total.ganancia !== null && (
            <div className="flex flex-wrap justify-between gap-2 px-1 text-sm text-zinc-600">
              <span>
                Compra{parcial ? " con precio de venta" : ""}　
                <b>{formatCLP(total.costo)}</b>
              </span>
              <span>
                Venta　<b>{formatCLP(total.venta)}</b>
              </span>
            </div>
          )}
          {vista !== "dia" && total.ganancia !== null && (
            <Evolucion dias={dias} lotes={lotes} />
          )}
          <section className="surface p-4 sm:p-5">
            {vista === "dia" ? (
              <Editor key={fecha + editar} lotes={lotes} editar={editar} />
            ) : (
              <h2 className="text-lg font-bold">Ganancia por fruta</h2>
            )}
            {frutas.map((f) => (
              <div className="mt-5" key={f.producto}>
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div>
                    <b>{nombreProducto[f.producto]}</b>{" "}
                    <span className="text-xs text-zinc-600">
                      ·{" "}
                      {f.kg.toLocaleString("es-CL", {
                        maximumFractionDigits: 3,
                      })}{" "}
                      kg{" "}
                      {vista === "dia" && f.precio
                        ? "· " + formatCLP(f.precio) + "/kg"
                        : ""}
                    </span>
                  </div>
                  <strong className="text-base">
                    {pesos(f.ganancia)}
                    {f.pendientes && f.ganancia !== null ? " · parcial" : ""}
                  </strong>
                </div>
                <div className="my-2 h-2.5 rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      background:
                        (f.ganancia ?? 0) < 0 ? "#b91c1c" : colores[f.producto],
                      width: (100 * Math.abs(f.ganancia ?? 0)) / mayor + "%",
                    }}
                  />
                </div>
                {f.ganancia !== null && (
                  <div className="flex flex-wrap justify-between gap-1 text-xs text-zinc-600">
                    <span>Rentabilidad {tasa(f.rentabilidad)}</span>
                    <span>Margen {tasa(f.margen)}</span>
                  </div>
                )}
              </div>
            ))}
          </section>
          <p className="text-xs text-zinc-600">
            Se consideran vendidos todos los kilos netos del día. La ganancia
            bruta descuenta el costo de compra, incluso si se paga el sábado.
          </p>
        </>
      )}
    </div>
  );
}
