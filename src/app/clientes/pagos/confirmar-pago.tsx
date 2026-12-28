"use client";

import { Check } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { registrarPago } from "./registrar-pago";
import { formatCLP } from "@/lib/comprobante-ui";
import { fechaPago } from "@/lib/estado-pago";
import type { GrupoPago } from "@/lib/pagar-grupo";

const boton = "min-h-11 rounded-xl bg-rose-600 px-4 font-semibold text-white hover:bg-rose-700 disabled:opacity-50";

export function ConfirmarPago({ cliente, grupo, folios, saldoAnterior, pagado, conCheck = false }: {
  conCheck?: boolean;
  folios: string[];
  saldoAnterior: number;
  pagado: number;
  cliente: { nombre: string; rut: string };
  grupo: GrupoPago;
}) {
  const etiqueta = conCheck ? `Marcar transferencia realizada a ${cliente.nombre} por ${formatCLP(grupo.total)}` : undefined;
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, iniciar] = useTransition();

  function confirmar() {
    if (guardando) return;
    iniciar(async () => {
      const mensaje = await registrarPago(grupo);
      if (mensaje) setError(mensaje);
      else dialog.current?.close();
    });
  }

  return (
    <>
      <button type="button" aria-label={etiqueta} title={etiqueta} className={conCheck
        ? "grid size-11 place-items-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:outline-emerald-700"
        : boton} onClick={() => {
        setError(null);
        dialog.current?.showModal();
      }}>
        {conCheck ? <Check aria-hidden="true" size={22} strokeWidth={2.5} /> : "Registrar transferencia realizada"}
      </button>
      <dialog ref={dialog} aria-label="Registrar pago semanal" onCancel={e => {
        if (guardando) e.preventDefault();
      }} className="fixed max-h-[90dvh] overflow-auto break-words inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-zinc-900 backdrop:bg-zinc-950/45">
        <fieldset disabled={guardando} className="grid min-w-0 gap-4">
          <h2 className="text-lg font-semibold">Transferencia · Semana al {fechaPago(grupo.fecha)}</h2>
          <div>
            <p>{cliente.nombre} · {cliente.rut}</p>
            <p className="text-xl font-bold">{formatCLP(grupo.total)}</p>
            {saldoAnterior > 0 && (
              <p className="my-2 text-sm text-amber-900">
                Saldo anterior · {formatCLP(saldoAnterior)}<br />
                Esta semana · {formatCLP(grupo.total - saldoAnterior)}
              </p>
            )}
            <p className="text-sm">Comprobantes ({folios.length}) · {folios.join(", ")}</p>
          </div>
          {pagado > 0 && <p className="text-amber-900">Este cliente ya recibió {formatCLP(pagado)} esta semana por otras entregas. El monto a confirmar solo incluye el saldo pendiente.</p>}
          <p>Medio de pago · Transferencia bancaria</p>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <button className={boton} disabled={!!error} onClick={confirmar}>
            {guardando ? "Registrando…" : "Confirmo que ya transferí " + formatCLP(grupo.total)}
          </button>
          <button className="min-h-10" onClick={() => dialog.current?.close()}>Cancelar</button>
        </fieldset>
      </dialog>
    </>
  );
}
