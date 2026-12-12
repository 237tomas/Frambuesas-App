"use client";

import { useState } from "react";
import { Pencil, Tag, Scale } from "lucide-react";
import { formatCLP } from "@/lib/comprobante-ui";
import { guardarPrecio, guardarPeso } from "./precio-actions";

export function AjusteCompra({
  tipo,
  valor,
  fecha,
}: {
  tipo: "precio" | "gramos";
  valor: number | null;
  fecha?: string;
}) {
  const peso = tipo === "gramos";
  const titulo = peso ? "Peso por bandeja" : "Precio del día";
  const Icon = peso ? Scale : Tag;
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <section
      id={peso ? "peso-bandeja" : "precio-dia"}
      className="surface flex flex-wrap items-center gap-4 p-5"
      aria-label={titulo}
    >
      <Icon className="text-rose-600" size={21} />
      <div className="mr-auto">
        <h2 className="font-semibold">{titulo}</h2>
        {fecha && (
          <p className="text-xs text-zinc-500">Actualizado el {fecha}</p>
        )}
      </div>
      <strong className="text-xl">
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
            className="h-11 w-40 border border-zinc-300 px-3"
            aria-label={
              peso
                ? "Peso por bandeja en gramos"
                : "Precio del día en pesos por kilo"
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
          className="flex h-11 items-center gap-2 rounded-xl bg-rose-50 px-4 font-semibold text-rose-700"
        >
          <Pencil size={15} />
          {valor ? "Editar" : peso ? "Fijar peso" : "Fijar precio"}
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
