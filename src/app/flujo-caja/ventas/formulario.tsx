"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, X } from "lucide-react";
import { formatCLP } from "@/lib/comprobante-ui";
import { kg } from "@/lib/pago";
import { productos, nombreProducto } from "@/lib/productos";
import {
  type FilaVenta,
  leerFila,
  subtotal,
  totales,
} from "@/lib/voucher-venta";
import { guardarVenta } from "./actions";

const ruta = "/flujo-caja/ventas";
const campo =
  "mt-1 h-11 w-full min-w-0 rounded-xl border border-zinc-300 px-3 text-base font-normal";
const boton =
  "rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white hover:bg-emerald-800 disabled:opacity-60";

type Props = {
  diaInicial: string;
  hoy: string;
  revision: number | null;
  inicial?: FilaVenta[];
  precios: Record<string, string>;
  ocupadas: string[];
};

export function FormularioVenta({
  diaInicial,
  hoy,
  revision,
  inicial,
  precios,
  ocupadas,
}: Props) {
  const nueva = (producto: FilaVenta["producto"]): FilaVenta => ({
    producto,
    bandejas: "",
    kilos: "",
    precioKilo: precios[producto],
  });
  const [filas, setFilas] = useState(() => inicial ?? [nueva(productos[0])]);
  const [dia, setDia] = useState(diaInicial);
  const [editar, setEditar] = useState(!inicial);
  const [aviso, setAviso] = useState<{ error: string; conflicto?: boolean }>();
  const [pendiente, iniciar] = useTransition();
  const existe = ocupadas.includes(dia);
  const siguiente = productos.find((p) => !filas.some((f) => f.producto === p));
  const lineas = filas.map(leerFila);
  const total = totales(lineas.filter((l) => l !== null));
  function cambiar(i: number, datos: Partial<FilaVenta>) {
    setFilas(filas.map((f, j) => (j === i ? { ...f, ...datos } : f)));
    setAviso(undefined);
  }
  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={ruta + "?dia=" + diaInicial}
        className="mb-3 inline-flex items-center gap-2 text-sm font-semibold"
      >
        <ArrowLeft size={16} /> Ventas
      </Link>
      <header className="page-heading">
        <h1>
          {!inicial
            ? "Nueva venta"
            : editar
              ? "Editar venta"
              : "Detalle de venta"}
        </h1>
        {!editar && (
          <button className={boton} onClick={() => setEditar(true)}>
            Editar venta
          </button>
        )}
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!editar || pendiente || existe) return;
          iniciar(async () =>
            setAviso(await guardarVenta({ dia, revision, filas })),
          );
        }}
      >
        <fieldset
          disabled={pendiente}
          className="grid min-w-0 gap-4 text-sm font-semibold"
        >
          <label className="grid min-w-0">
            Fecha
            <input
              type="date"
              required
              className={campo}
              max={hoy}
              readOnly={!!inicial}
              value={dia}
              onChange={(e) => {
                setDia(e.target.value);
                setAviso(undefined);
              }}
            />
          </label>
          {existe ? (
            <div className="surface grid gap-3 p-5">
              Ya hay una venta para esta fecha.
              <Link className="underline" href={ruta + "?voucher=" + dia}>
                Ver venta registrada
              </Link>
            </div>
          ) : (
            <>
              {filas.map((fila, i) => {
                const linea = lineas[i];
                return (
                  <section
                    key={i}
                    className="surface grid min-w-0 grid-cols-2 gap-3 p-4 sm:p-5"
                  >
                    <div className="col-span-2 flex items-end gap-2">
                      <label className="min-w-0 flex-1">
                        Fruta
                        <select
                          className={campo}
                          disabled={!editar}
                          value={fila.producto}
                          onChange={(e) => {
                            const producto = e.target
                              .value as FilaVenta["producto"];
                            cambiar(i, {
                              producto,
                              precioKilo: precios[producto],
                            });
                          }}
                        >
                          {productos.map((p) => (
                            <option
                              key={p}
                              disabled={filas.some(
                                (f, j) => i !== j && f.producto === p,
                              )}
                              value={p}
                            >
                              {nombreProducto[p]}
                            </option>
                          ))}
                        </select>
                      </label>
                      {editar && filas.length > 1 && (
                        <button
                          type="button"
                          className="p-3"
                          aria-label={"Quitar " + nombreProducto[fila.producto]}
                          onClick={() =>
                            setFilas(filas.filter((_, j) => i !== j))
                          }
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                    <label>
                      Bandejas
                      <input
                        className={campo}
                        autoComplete="off"
                        required
                        readOnly={!editar}
                        inputMode="numeric"
                        pattern="[0-9]+"
                        placeholder="0"
                        value={fila.bandejas}
                        onChange={(e) =>
                          cambiar(i, { bandejas: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Kilos netos
                      <input
                        className={campo}
                        autoComplete="off"
                        required
                        readOnly={!editar}
                        inputMode="decimal"
                        placeholder="0,000"
                        value={fila.kilos}
                        onChange={(e) => cambiar(i, { kilos: e.target.value })}
                      />
                    </label>
                    <label>
                      Precio por kilo ($)
                      <input
                        className={campo}
                        autoComplete="off"
                        required
                        readOnly={!editar}
                        inputMode="numeric"
                        pattern="[0-9]+"
                        placeholder="0"
                        value={fila.precioKilo}
                        onChange={(e) =>
                          cambiar(i, { precioKilo: e.target.value })
                        }
                      />
                    </label>
                    <div className="self-end pb-2 text-right">
                      Subtotal
                      <p className="mt-2 text-lg font-bold">
                        {linea ? formatCLP(subtotal(linea)) : "—"}
                      </p>
                    </div>
                  </section>
                );
              })}
              {editar && siguiente && (
                <button
                  className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-600 py-3"
                  type="button"
                  onClick={() => setFilas([...filas, nueva(siguiente)])}
                >
                  <Plus size={16} /> Agregar fruta
                </button>
              )}
              <section className="grid gap-2 rounded-2xl bg-emerald-500/10 p-5 tabular-nums">
                <p className="flex justify-between">
                  Bandejas <span>{total.bandejas}</span>
                </p>
                <p className="flex justify-between">
                  Kilos netos <span>{kg(total.kilos)}</span>
                </p>
                <p className="flex flex-wrap justify-between gap-2 border-t border-emerald-600/30 pt-3 text-lg font-bold">
                  Total venta <span>{formatCLP(total.monto)}</span>
                </p>
                {lineas.includes(null) && (
                  <p className="font-normal">
                    El resumen incluye solo las filas completas y válidas.
                  </p>
                )}
              </section>
              {aviso && (
                <p role="alert" className="text-red-600">
                  {aviso.error}{" "}
                  {aviso.conflicto && (
                    <a className="underline" href={ruta + "?voucher=" + dia}>
                      Ver venta actual
                    </a>
                  )}
                </p>
              )}
              {editar && (
                <div className="flex items-center justify-end gap-4">
                  <button
                    type="button"
                    disabled={pendiente}
                    onClick={() => {
                      if (inicial) {
                        setFilas(inicial);
                        setEditar(false);
                        setAviso(undefined);
                      } else location.assign(ruta);
                    }}
                  >
                    Cancelar
                  </button>
                  <button className={boton} disabled={pendiente}>
                    {pendiente
                      ? "Guardando…"
                      : inicial
                        ? "Guardar cambios"
                        : "Guardar venta"}
                  </button>
                </div>
              )}
            </>
          )}
        </fieldset>
      </form>
    </div>
  );
}
