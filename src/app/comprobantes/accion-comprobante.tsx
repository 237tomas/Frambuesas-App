"use client";

import { Eye, EyeOff, RotateCcw, Trash2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { formatCLP } from "@/lib/comprobante-ui";
import { anularComprobante, restaurarComprobante } from "./actions";

type Props = {
  anuladoEn: Date | null;
  cliente: string;
  id: string;
  folio: string;
  producto: string;
  kilos: number;
  montoTotal: number;
  pagadoEn: Date | null;
  fechaProgramada: Date | null;
};

export function AccionComprobante({
  anuladoEn, cliente, id, folio, producto, kilos, montoTotal, pagadoEn, fechaProgramada,
}: Props) {
  const accion = anuladoEn ? "Restaurar" : "Borrar";
  const Icono = anuladoEn ? RotateCcw : Trash2;
  const [visible, setVisible] = useState(false);
  const clave = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function confirmar() {
    if (guardando) return;
    const password = clave.current?.value ?? "";
    if (clave.current) clave.current.value = "";
    setVisible(false);
    setError(null);
    iniciar(async () => {
      try {
        const mensaje = anuladoEn
          ? await restaurarComprobante(id, anuladoEn)
          : await anularComprobante(id, pagadoEn, password);
        if (mensaje) setError(mensaje);
        else dialog.current?.close();
      } catch {
        setError("No se pudo confirmar el resultado. Actualiza la lista.");
      }
    });
  }

  return (
    <>
      <button type="button" aria-label={`${accion} comprobante ${folio}`}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${anuladoEn
          ? "border-emerald-300 text-emerald-800 hover:bg-emerald-50"
          : "border-red-300 text-red-700 hover:bg-red-50"}`}
        onClick={() => {
          setError(null);
          dialog.current?.showModal();
        }}>
        <Icono size={15} aria-hidden="true" /> {accion}
      </button>
      <dialog ref={dialog} aria-label={`${accion} comprobante`}
        onClose={() => {
          if (clave.current) clave.current.value = "";
          setVisible(false);
        }}
        onCancel={event => { if (guardando) event.preventDefault(); }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl bg-white p-5 text-left text-sm whitespace-normal text-zinc-900 shadow-xl backdrop:bg-zinc-950/45">
        <form onSubmit={event => {
          event.preventDefault();
          confirmar();
        }}>
          <fieldset disabled={guardando} className="grid min-w-0 gap-4">
            <h2 className="text-lg font-semibold">¿{accion} este comprobante?</h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-zinc-50 p-4 wrap-anywhere [&_dt]:text-zinc-600 [&_dd]:text-right [&_dd]:font-semibold">
              <dt>Cliente</dt><dd>{cliente}</dd>
              <dt>Folio</dt><dd>{folio}</dd>
              <dt>Producto</dt><dd>{producto}</dd>
              <dt>Kilos</dt><dd>{kilos.toLocaleString("es-CL")} kg</dd>
              <dt>Total</dt><dd>{formatCLP(montoTotal)}</dd>
              <dt>Estado</dt><dd>{pagadoEn ? "Pagado" : fechaProgramada ? "Pendiente" : "Sin información de pago"}</dd>
            </dl>
            <p>{anuladoEn
              ? "El comprobante volverá a los totales y al flujo de caja con su estado de pago original."
              : "El comprobante pasará a la papelera y se descontará de los totales y del flujo de caja."}</p>
            {!anuladoEn && pagadoEn && (
              <p className="rounded-xl bg-amber-50 p-3 text-amber-950">
                Este comprobante ya está pagado. Eliminarlo solo ajustará los registros de la app. No se revertirá el pago realizado.
              </p>
            )}
            {!anuladoEn && (
              <div>
                <label htmlFor={`clave-${id}`} className="font-medium">Contraseña de administrador</label>
                <div className="relative mt-1">
                  <input id={`clave-${id}`} ref={clave} required autoComplete="current-password"
                    type={visible ? "text" : "password"}
                    className="h-12 w-full rounded-xl border border-zinc-300 pl-3 pr-12 text-base" />
                  <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center"
                    aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
                    onClick={() => setVisible(!visible)}>
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="min-h-11 rounded-xl border border-zinc-300 px-4 font-semibold" onClick={() => dialog.current?.close()}>
                Cancelar
              </button>
              <button type="submit"
                className={`min-h-11 rounded-xl px-4 font-semibold text-white disabled:opacity-50 ${anuladoEn
                  ? "bg-emerald-700 hover:bg-emerald-800"
                  : "bg-red-700 hover:bg-red-800"}`}>
                {guardando ? "Guardando…" : `${accion} comprobante`}
              </button>
            </div>
          </fieldset>
        </form>
      </dialog>
    </>
  );
}
