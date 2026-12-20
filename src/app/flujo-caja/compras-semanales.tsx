"use client";

import Link from "next/link";
import { useState } from "react";
import { formatCLP } from "@/lib/comprobante-ui";
import type { Lote } from "@/lib/ganancias";
import { Editor } from "./editor";

type Fila = {
  dia: string;
  count: number;
  kilos: number;
  total: number;
  lotes: Lote[];
};

const kilos = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 3 });
const nombreDia = new Intl.DateTimeFormat("es-CL", {
  weekday: "long",
  day: "numeric",
  timeZone: "UTC",
});
const numero = (dia: string) => Number(dia.slice(-2));

export function ComprasSemanales({
  filas,
  fecha,
}: {
  filas: Fila[];
  fecha: string;
}) {
  const semanas: Fila[][] = [];
  for (const fila of filas) {
    if (!semanas.length || new Date(fila.dia).getUTCDay() === 0)
      semanas.push([]);
    semanas[semanas.length - 1].push(fila);
  }
  const [indice, seleccionar] = useState(() =>
    semanas.findIndex((semana) => semana.some((fila) => fila.dia === fecha)),
  );
  const semana = semanas[indice];
  const compras = semana.reduce((sum, f) => sum + f.count, 0);
  return (
    <section className="surface mt-6 overflow-hidden tabular-nums">
      <div className="p-4 sm:p-5">
        <h2 className="text-lg font-bold tracking-tight">Compras y precios de venta por semana</h2>
        <nav aria-label="Semanas del mes" className="mt-3 flex flex-wrap gap-1 sm:gap-2">
          {semanas.map((grupo, i) => (
            <button
              key={grupo[0].dia}
              type="button"
              aria-pressed={i === indice}
              onClick={() => seleccionar(i)}
              className={`rounded-xl px-2 py-2.5 text-xs font-semibold sm:px-3 sm:text-sm ${i === indice ? "bg-rose-600 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-rose-50"}`}
            >
              {numero(grupo[0].dia)}
              {grupo.length > 1 && " al " + numero(grupo[grupo.length - 1].dia)}
            </button>
          ))}
        </nav>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-zinc-200 bg-zinc-50 px-4 py-3 text-sm sm:px-5">
        <span>
          {compras} {compras === 1 ? "compra" : "compras"} ·{" "}
          {kilos.format(semana.reduce((sum, f) => sum + f.kilos, 0))} kg
        </span>
        <strong>
          Egresos {formatCLP(semana.reduce((sum, f) => sum + f.total, 0))}
        </strong>
      </div>
      <ul className="divide-y divide-zinc-100">
        {semana.map(({ dia, count, kilos: peso, total, lotes }) => (
          <li key={dia} className="px-4 py-3 text-sm sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {count ? (
                <>
                  <Link
                    prefetch={false}
                    href={`?dia=${dia}`}
                    className="font-semibold capitalize text-rose-700 hover:underline"
                  >
                    {nombreDia.format(new Date(dia))}
                  </Link>
                  <span className="text-zinc-600">
                    {count} {count === 1 ? "compra" : "compras"} ·{" "}
                    {kilos.format(peso)} kg
                  </span>
                  <strong>{formatCLP(total)}</strong>
                </>
              ) : (
                <>
                  <span className="capitalize text-zinc-500">
                    {nombreDia.format(new Date(dia))}
                  </span>
                  <span className="text-zinc-500">Sin compras</span>
                </>
              )}
            </div>
            {count > 0 && (
              <div className="mt-2">
                <Editor lotes={lotes} detalle />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
