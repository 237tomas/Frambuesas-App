"use client";

import { useState } from "react";
import { nombreProducto } from "@/lib/productos";
import type { Lote } from "@/lib/ganancias";
import { guardarVentaCaja } from "../precio-actions";
import { formatCLP } from "@/lib/comprobante-ui";

export function Editor({
  lotes,
  editar,
  detalle = false,
}: {
  lotes: Lote[];
  editar?: string;
  detalle?: boolean;
}) {
  const [seleccion, setSeleccion] = useState(
    lotes.find((l) => l.producto === editar)?.producto,
  );
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);
  const pendiente = lotes.find((l) => l.precio === null);
  const actual = lotes.find((l) => l.producto === seleccion);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {detalle ? (
          <span className="text-sm text-zinc-600">
            {lotes
              .map(
                (l) =>
                  nombreProducto[l.producto] +
                  " · " +
                  (l.precio ? formatCLP(l.precio) + "/kg" : "Pendiente"),
              )
              .join("  /  ")}
          </span>
        ) : (
          <h2 className="text-lg font-bold">Ganancia por fruta</h2>
        )}
        <button
          type="button"
          disabled={guardando}
          aria-expanded={!!actual}
          className="rounded-xl border border-zinc-200 px-4 py-2 font-semibold text-rose-700"
          onClick={() => {
            setMensaje("");
            setSeleccion(actual ? undefined : (pendiente ?? lotes[0]).producto);
          }}
        >
          {actual
            ? "Cerrar"
            : detalle && pendiente
              ? "Fijar precio"
              : "Editar precios"}
        </button>
      </div>
      {actual && (
        <form
          className="mt-4 flex flex-wrap items-end gap-3 rounded-xl bg-zinc-50 p-3"
          action={async (form) => {
            setGuardando(true);
            try {
              const error = await guardarVentaCaja(form);
              setMensaje(error ?? "Precio actualizado.");
              if (!error) setSeleccion(undefined);
            } catch {
              setMensaje(
                "No se pudo confirmar el cambio. Revisa el precio antes de reintentar.",
              );
            } finally {
              setGuardando(false);
            }
          }}
        >
          <input type="hidden" name="dia" value={actual.dia} />
          <input type="hidden" name="anterior" value={actual.precio ?? ""} />
          <label>
            Fruta
            <select
              name="producto"
              className="mt-1 block border border-zinc-300 px-3"
              value={actual.producto}
              onChange={(e) => {
                setSeleccion(
                  lotes.find((l) => l.producto === e.target.value)?.producto,
                );
                setMensaje("");
              }}
            >
              {lotes.map((l) => (
                <option key={l.producto} value={l.producto}>
                  {nombreProducto[l.producto]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Venta por kilo · {actual.dia.split("-").reverse().join("/")}
            <input
              key={actual.producto + actual.precio}
              name="venta"
              type="number"
              inputMode="numeric"
              min={1}
              max={2147483647}
              required
              defaultValue={actual.precio ?? ""}
              placeholder="Pesos por kilo"
              className="mt-1 block w-44 border border-zinc-300 px-3"
            />
          </label>
          <button
            disabled={guardando}
            className="h-11 rounded-xl bg-rose-600 px-5 font-semibold text-white"
          >
            {guardando ? "Guardando…" : "Guardar"}
          </button>
          <span className="w-full text-xs">
            Precio registrado ·{" "}
            {actual.precio ? formatCLP(actual.precio) : "Pendiente"}
          </span>
        </form>
      )}
      {mensaje && (
        <p role="status" className="mt-3 font-medium">
          {mensaje}
        </p>
      )}
    </>
  );
}
