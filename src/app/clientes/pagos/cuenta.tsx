"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Pencil } from "lucide-react";
import { DatosTransferencia } from "../datos-transferencia";
import { guardarDatos } from "./guardar-datos";

const control = "flex min-h-11 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 text-sm font-semibold hover:bg-zinc-50 disabled:opacity-50";

function Copiar({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [estado, cambiar] = useState<"listo" | "copiado" | "error">("listo");
  useEffect(() => {
    if (estado !== "copiado") return;
    const timer = setTimeout(() => cambiar("listo"), 2000);
    return () => clearTimeout(timer);
  }, [estado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      cambiar("copiado");
    } catch {
      cambiar("error");
    }
  }

  return (
    <div className="min-w-0 flex-1 basis-32">
      <button type="button" className={control + " w-full"} onClick={copiar} aria-live="polite">
        {estado === "copiado" ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> {etiqueta}</>}
      </button>
      {estado === "error" && (
        <label className="mt-2 block text-xs text-amber-900">
          Copia manualmente el texto
          <textarea readOnly value={texto} onFocus={e => e.currentTarget.select()}
            className="mt-1 w-full rounded-lg border p-2" />
        </label>
      )}
    </div>
  );
}

export function Cuenta({ clienteId, datos, monto }: {
  clienteId: string;
  datos: string | null;
  monto: number;
}) {
  const [editando, editar] = useState(false);
  const [guardando, guardar] = useState(false);
  const [error, mostrarError] = useState(false);

  async function enviar(form: FormData) {
    guardar(true);
    try {
      const ok = await guardarDatos(clienteId, form);
      mostrarError(!ok);
      if (ok) editar(false);
    } catch {
      mostrarError(true);
    } finally {
      guardar(false);
    }
  }

  if (editando) return (
    <form onSubmit={e => {
      e.preventDefault();
      void enviar(new FormData(e.currentTarget));
    }}>
      <fieldset disabled={guardando} className="grid min-w-0 gap-3">
        <DatosTransferencia valor={datos} />
        {error && <p role="alert" className="text-sm text-red-700">No se pudieron guardar los datos. Inténtalo de nuevo.</p>}
        <div className="flex flex-wrap gap-2">
          <button className={control}>{guardando ? "Guardando…" : "Guardar datos"}</button>
          <button type="button" onClick={() => editar(false)} className="px-3 text-sm">Cancelar</button>
        </div>
      </fieldset>
    </form>
  );

  return (
    <>
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-4 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm font-semibold">
          <h3 className="py-3">Datos de transferencia</h3>
          <button onClick={() => { mostrarError(false); editar(true); }}
            className="flex min-h-11 items-center gap-1 text-rose-700">
            <Pencil size={14} />{datos ? "Editar datos" : "Agregar datos"}
          </button>
        </div>
        {datos ? <p className="whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">{datos}</p>
          : <p className="text-sm text-amber-900">Faltan los datos bancarios de este cliente.</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {datos && <Copiar texto={datos} etiqueta="Copiar datos" />}
        <Copiar key={monto} texto={String(monto)} etiqueta="Copiar monto" />
      </div>
    </>
  );
}
