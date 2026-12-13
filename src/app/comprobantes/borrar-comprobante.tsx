"use client";

import { Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { formatCLP } from "@/lib/comprobante-ui";
import { anularComprobante } from "./actions";

type Props = {
  cliente: string;
  id: string;
  folio: string;
  kilos: number;
  montoTotal: number;
  pagadoEn: Date | null;
  fechaProgramada: Date | null;
};

export function BorrarComprobante({
  cliente, id, folio, kilos, montoTotal, pagadoEn, fechaProgramada,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function confirmar() {
    if (guardando) return;
    iniciar(async () => {
      try {
        const mensaje = await anularComprobante(id, pagadoEn);
        if (mensaje) setError(mensaje);
        else dialog.current?.close();
      } catch {
        setError("No se pudo confirmar el resultado. Actualiza la lista.");
      }
    });
  }

  return (
    <>
      <button type="button" aria-label={`Borrar comprobante ${folio}`}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-300 px-3 text-xs font-semibold text-red-700 hover:bg-red-50"
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}>
        <Trash2 size={15} aria-hidden="true" /> Borrar
      </button>
      <dialog ref={dialog} aria-label="Eliminar comprobante"
        onCancel={event => { if (guardando) event.preventDefault(); }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl bg-white p-5 text-left text-sm whitespace-normal text-zinc-900 shadow-xl backdrop:bg-zinc-950/45">
        <fieldset disabled={guardando} className="grid min-w-0 gap-4">
          <h2 className="text-lg font-semibold">¿Eliminar este comprobante?</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-zinc-50 p-4 wrap-anywhere [&_dt]:text-zinc-600 [&_dd]:text-right [&_dd]:font-semibold">
            <dt>Cliente</dt><dd>{cliente}</dd>
            <dt>Folio</dt><dd>{folio}</dd>
            <dt>Kilos</dt><dd>{kilos.toLocaleString("es-CL")} kg</dd>
            <dt>Total</dt><dd>{formatCLP(montoTotal)}</dd>
            <dt>Estado</dt><dd>{pagadoEn ? "Pagado" : fechaProgramada ? "Pendiente" : "Sin información de pago"}</dd>
          </dl>
          <p>Este comprobante se descontará de los totales y del flujo de caja.</p>
          {pagadoEn && (
            <p className="rounded-xl bg-amber-50 p-3 text-amber-950">
              Este comprobante ya está pagado. Eliminarlo solo ajustará los registros de la app. No se revertirá el pago realizado.
            </p>
          )}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="min-h-11 rounded-xl border border-zinc-300 px-4 font-semibold" onClick={() => dialog.current?.close()}>
              Cancelar
            </button>
            <button type="button" disabled={!!error} onClick={confirmar}
              className="min-h-11 rounded-xl bg-red-700 px-4 font-semibold text-white hover:bg-red-800 disabled:opacity-50">
              {guardando ? "Eliminando…" : "Eliminar comprobante"}
            </button>
          </div>
        </fieldset>
      </dialog>
    </>
  );
}
