"use client";

import type { Producto } from "@/generated/prisma/enums";
import { nombreProducto } from "@/lib/productos";
import { useState } from "react";
import { Pencil, Tag, Scale } from "lucide-react";
import { formatCLP } from "@/lib/comprobante-ui";
import { guardarPrecio, guardarPeso } from "./precio-actions";

export function AjusteCompra({
  tipo,
  valor,
  fecha,
  producto,
}: { valor: number | null; fecha?: string } & (
  | { tipo: "precio"; producto: Producto }
  | { tipo: "gramos"; producto?: never }
)) {
  const peso = tipo === "gramos";
  const titulo = producto ? nombreProducto[producto] : "Peso por bandeja";
  const Icon = peso ? Scale : Tag;
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <section
      id={peso ? "peso-bandeja" : "precio-" + producto}
      className="surface flex scroll-mt-20 flex-wrap items-center gap-2 px-3 py-2 sm:gap-3 sm:p-4"
      aria-label={titulo}
    >
      <Icon className="hidden text-rose-600 sm:block" size={21} />
      <div className="mr-auto">
        <h2 className="font-semibold">{titulo}</h2>
        {fecha && (
          <p className="text-xs text-zinc-500"><span className="sr-only">Actualizado el </span>{fecha}</p>
        )}
      </div>
      <strong className="text-base sm:text-lg">
        {valor
          ? peso
            ? valor + " g"
            : formatCLP(valor) + " / kg"
          : "Sin fijar"}
      </strong>
      {editing ? (
        <form
          className="flex w-full flex-wrap items-center gap-2"
          action={async (form) => {
            setSaving(true);
            try {
              setError(await (peso ? guardarPeso(form) : guardarPrecio(form)));
              setEditing(false);
            } finally {
              setSaving(false);
            }
          }}
        >
          {producto && <input type="hidden" name="producto" value={producto} />}
          <input type="hidden" name="anterior" value={valor ?? ""} />
          <input
            name={tipo}
            type="number"
            inputMode="numeric"
            min="1"
            max="2147483647"
            step="1"
            required
            autoFocus
            className="h-11 min-w-24 flex-1 border border-zinc-300 px-3"
            aria-label={
              peso
                ? "Peso por bandeja en gramos"
                : "Precio de " + titulo + " en pesos por kilo"
            }
            defaultValue={valor ?? ""}
            placeholder={peso ? "Gramos" : "Pesos por kilo"}
          />
          <button
            disabled={saving}
            className="h-11 rounded-xl bg-rose-600 px-4 font-semibold text-white"
          >
            {saving ? "Guardando…" : "Guardar"}
          </button>
          <button
            type="button"
            disabled={saving}
            className="h-11 px-3"
            onClick={() => setEditing(false)}
          >
            Cancelar
          </button>
        </form>
      ) : (
        <button
          onClick={() => {
            setError(null);
            setEditing(true);
          }}
          aria-label={(valor ? "Editar " : "Fijar ") + titulo}
          className="flex h-11 items-center gap-1 rounded-xl bg-rose-50 px-3 font-semibold text-rose-700"
        >
          <Pencil size={15} />
          {valor ? "Editar" : "Fijar"}
        </button>
      )}
      {error && (
        <p role="alert" className="w-full text-rose-700">
          {error}
        </p>
      )}
    </section>
  );
}
