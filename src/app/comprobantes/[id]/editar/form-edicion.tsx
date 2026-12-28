"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ClienteSearchField } from "../../cliente-search-field";
import { calcularEdicion, cambiosEdicion, pagos, type Edicion } from "@/lib/edicion-comprobante";
import { nombreProducto, productos, type LineaFruta } from "@/lib/productos";
import { formatCLP } from "@/lib/comprobante-ui";
import { kg } from "@/lib/pago";
import { fechaPago, sabadoPago } from "@/lib/estado-pago";
import { editarComprobante } from "./actions";

type Props = {
  id: string; revision: number; pagoAnterior: string | null; total: number;
  originales: LineaFruta[]; inicial: Edicion; clientes: { id: string; nombre: string; rut: string }[]; hoy: string;
};

const control = "mt-1 w-full border border-zinc-300 px-3 py-2 text-base font-normal";
const primario = "rounded-full bg-rose-700 px-5 py-3 font-semibold text-white disabled:opacity-50";
const tarjeta = "surface space-y-4 p-4 sm:p-6";
const secundario = "rounded-full border border-zinc-300 px-4 py-3 font-semibold";

export function FormEdicion({ id, revision, pagoAnterior, total, originales, inicial, clientes, hoy }: Props) {
  const router = useRouter();
  const [d, setDatos] = useState(inicial);
  const [error, setError] = useState("");
  const [guardando, iniciar] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const clave = useRef<HTMLInputElement>(null);
  const actualizar = (valor: Partial<Edicion>) => setDatos({ ...d, ...valor });
  const fila = (i: number, valor: Partial<Edicion["filas"][number]>) =>
    actualizar({ filas: d.filas.map((f, j) => i === j ? { ...f, ...valor } : f) });
  const frutas = [...new Set(d.filas.map(f => f.producto))];
  const disponible = productos.find(p => !frutas.includes(p));
  const calculo = calcularEdicion(d, originales);
  const diferencia = calculo ? calculo.montoTotal - total : 0;
  const cambios = cambiosEdicion(inicial, d);
  const cliente = (id: string) => {
    const c = clientes.find(c => c.id === id);
    return c ? c.nombre + " (" + c.rut + ")" : "";
  };
  if (d.clienteId !== inicial.clienteId) cambios.unshift("Cliente · " + cliente(inicial.clienteId) + " → " + cliente(d.clienteId));
  const sabado = d.fecha && (d.pago === "SABADO" || d.pago === "PAGADO")
    ? fechaPago(sabadoPago(new Date(d.fecha + "T12:00:00Z"))) : null;

  function confirmar() {
    if (!clave.current || guardando) return;
    const password = clave.current.value;
    clave.current.value = "";
    setError("");
    iniciar(async () => {
      try {
        const mensaje = await editarComprobante(id, revision, pagoAnterior, d, password);
        if (mensaje) {
          setError(mensaje);
          clave.current?.focus();
          return;
        }
        router.replace("/comprobantes?editado=1&clienteId=" + encodeURIComponent(d.clienteId));
      } catch {
        setError("No se pudo confirmar el resultado. Revisa la lista antes de volver a intentarlo.");
      }
    });
  }

  return (
    <div className="text-sm">
      <form className="space-y-4" onSubmit={e => {
        e.preventDefault();
        if (!calculo || !d.clienteId || !cambios.length) return;
        setError("");
        dialog.current?.showModal();
        dialog.current?.querySelector("h2")?.focus();
      }}>
        <section className={tarjeta}>
          <div>
            <label className="mb-1 block font-semibold" htmlFor="cliente-edicion">Cliente</label>
            <ClienteSearchField compact inputId="cliente-edicion" clientes={clientes} selectedClienteId={inicial.clienteId}
              onSelectCliente={clienteId => actualizar({ clienteId })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-[2fr_3fr]">
            <label className="min-w-0 font-semibold">Fecha de compra
              <input className={control} type="date" required max={hoy} value={d.fecha} onChange={e => actualizar({ fecha: e.target.value })} />
            </label>
            <label className="min-w-0 font-semibold">Modalidad y estado de pago
              <select className={control} value={d.pago} onChange={e => actualizar({ pago: e.target.value as Edicion["pago"] })}>
                {Object.entries(pagos).map(([k, texto]) => (k !== "HISTORICO" || inicial.pago === k) &&
                  <option key={k} value={k}>{texto}</option>)}
              </select>
            </label>
          </div>
          {sabado && <p>Sábado correspondiente · {sabado}</p>}
        </section>
        <section className={tarjeta}>
          <h2 className="text-lg font-semibold">Pesajes</h2>
          {inicial.netos && <div className="rounded-xl bg-amber-50 p-3 text-amber-950">
            {d.netos ? "Este comprobante solo conserva los kilos netos por fruta. La tara ya está descontada. Para recalcularla, ingresa los pesos brutos."
              : "Completa los pesos brutos originales. Se descontará el peso de las bandejas."}
            <button type="button" className="mt-2 block font-semibold underline"
              onClick={() => actualizar({ netos: !d.netos, filas: d.netos ? d.filas.map(f => ({ ...f, kilos: "" })) : inicial.filas })}>
              {d.netos ? "Ingresar pesos brutos" : "Recuperar kilos netos originales"}
            </button>
          </div>}
          <label className="block max-w-xs font-semibold">Peso por bandeja (g)
            <input className={control} inputMode="numeric" value={d.gramos} onChange={e => actualizar({ gramos: e.target.value })} />
          </label>
          {d.filas.map((f, i) => (
            <fieldset key={i} className="min-w-0 rounded-xl border border-zinc-200 p-3">
              <legend className="px-1 font-semibold">Pesaje {i + 1}</legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <label className="col-span-2 sm:col-span-1">Fruta
                  <select className={control} value={f.producto} onChange={e => fila(i, { producto: e.target.value as typeof f.producto })}>
                    {productos.map(p => <option key={p} value={p} disabled={d.netos && p !== f.producto && frutas.includes(p)}>{nombreProducto[p]}</option>)}
                  </select>
                </label>
                <label>Kilos {d.netos ? "netos" : "brutos"}
                  <input required className={control} inputMode="decimal" value={f.kilos} onChange={e => fila(i, { kilos: e.target.value })} />
                </label>
                <label>Bandejas
                  <input required className={control} inputMode="numeric" value={f.bandejas} onChange={e => fila(i, { bandejas: e.target.value })} />
                </label>
              </div>
              {d.filas.length > 1 && <button type="button" className="mt-3 font-semibold text-rose-700"
                onClick={() => actualizar({ filas: d.filas.filter((_, j) => j !== i) })}>Quitar pesaje</button>}
            </fieldset>
          ))}
          {(!d.netos || disponible) && <button type="button" className={secundario} onClick={() =>
            actualizar({ filas: [...d.filas, { producto: d.netos ? disponible! : d.filas.at(-1)!.producto, kilos: "", bandejas: "0" }] })}>
            + Agregar {d.netos ? "fruta" : "pesaje"}
          </button>}
          <div className="grid gap-4 sm:grid-cols-2">
            {frutas.map(p => {
              const l = calculo?.lineas.find(l => l.producto === p);
              return <label key={p} className="font-semibold">{nombreProducto[p]} · $/kg
                <input className={control} inputMode="numeric" required value={d.precios[p] ?? ""}
                  onChange={e => actualizar({ precios: { ...d.precios, [p]: e.target.value } })} />
                {l && <span className="mt-1 block text-emerald-800">{kg(l.kilos)} netos · {formatCLP(l.montoTotal)}</span>}
              </label>;
            })}
          </div>
          <label className="block font-semibold">Observaciones
            <textarea className={control} rows={3} value={d.observaciones} onChange={e => actualizar({ observaciones: e.target.value })} />
          </label>
        </section>
        <section className={tarjeta}>
          {calculo ? <div aria-live="polite">
            <p className="text-lg font-semibold">Total actualizado · {formatCLP(calculo.montoTotal)}</p>
            <p>Anterior {formatCLP(total)} · Diferencia {diferencia > 0 && "+"}{formatCLP(diferencia)}</p>
          </div> : <p role="alert">Revisa kilos, bandejas, tara y precios. {d.netos && "Usa un decimal para los kilos netos."}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Link className={secundario} href="/comprobantes">Cancelar</Link>
            <button className={primario} disabled={!calculo || !d.clienteId || !cambios.length || guardando}>Guardar cambios</button>
          </div>
        </section>
      </form>
      <dialog ref={dialog} aria-labelledby="titulo-confirmar" onCancel={e => { if (guardando) e.preventDefault(); }}
        onClose={() => { if (clave.current) clave.current.value = ""; }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-2xl bg-white p-5 text-zinc-900 backdrop:bg-zinc-950/45">
        <form className="space-y-4" onSubmit={e => { e.preventDefault(); confirmar(); }}>
          <h2 id="titulo-confirmar" tabIndex={-1} className="text-xl font-bold outline-none">Confirmar edición</h2>
          <ul className="space-y-2 wrap-anywhere">{cambios.map(c => <li key={c}>{c}</li>)}</ul>
          {sabado && <p>Sábado correspondiente · {sabado}</p>}
          <div className="rounded-xl bg-zinc-100 p-3 font-semibold">
            <p>Anterior {formatCLP(total)} → Nuevo {formatCLP(calculo?.montoTotal ?? 0)}</p>
            <p>Diferencia {diferencia > 0 && "+"}{formatCLP(diferencia)}</p>
          </div>
          {d.fecha !== inicial.fecha && (d.pago === "EFECTIVO" || d.pago === "TRANSFERENCIA") &&
            <p>El pago inmediato quedará registrado el día de la compra corregida.</p>}
          {pagoAnterior && diferencia !== 0 && <p className="rounded-xl bg-amber-100 p-3 font-semibold text-amber-950">
            Este comprobante ya estaba pagado. El monto cambia en {formatCLP(Math.abs(diferencia))}. Revisa la diferencia con el cliente. No se moverá dinero.
          </p>}
          {pagoAnterior && d.pago === "SABADO" && <p className="font-bold text-rose-800">El monto completo volverá a aparecer en pagos pendientes.</p>}
          {d.clienteId !== inicial.clienteId && <p>El enlace anterior dejará de funcionar. Comparte el nuevo enlace con el cliente correcto.</p>}
          <label className="block font-semibold">Contraseña de administrador
            <input className={control} ref={clave} type="password" autoComplete="current-password" required disabled={guardando} />
          </label>
          {error && <p role="alert" className="text-rose-800">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button className={secundario} disabled={guardando} type="button" onClick={() => dialog.current?.close()}>Volver</button>
            <button className={primario} disabled={guardando}>{guardando ? "Guardando…" : "Confirmar edición"}</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
