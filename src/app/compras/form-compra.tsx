"use client";

import { nombreProducto, productos } from "@/lib/productos";
import type { Producto } from "@/generated/prisma/enums";
import { calcularPago, calcularPeso, kg, kgPagables, leerKilos, promedioPorBandeja, sumarPesajes } from "@/lib/pago";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { ClienteSearchField } from "@/app/comprobantes/cliente-search-field";
import { formatCLP } from "@/lib/comprobante-ui";
import { CHILE_TIME_ZONE } from "@/lib/timezone";
import type { MetodoPago } from "@/generated/prisma/enums";
import { fechaPago, medios } from "@/lib/estado-pago";
import { MedioPago, MomentoPago } from "../opciones-pago";
import { crearCompra } from "./actions";

type Cliente = {
  id: string;
  nombre: string;
  rut: string;
  ultima?: { producto: Producto; precioKilo: number; createdAt: Date };
};
const field = "h-11 w-full border border-zinc-300 px-4 text-sm";
const date = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: CHILE_TIME_ZONE,
});

const formatoPromedio = new Intl.NumberFormat("es-CL", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

function PromedioPesaje({ promedio }: { promedio: ReturnType<typeof promedioPorBandeja> }) {
  const estado = promedio?.enRango;
  const color = estado == null ? "text-zinc-700" : estado ? "text-green-700" : "text-red-700";
  return (
    <output className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
      <span className="text-zinc-600">Promedio neto por bandeja</span>
      <strong className={`tabular-nums ${color}`}>
        {promedio ? `${formatoPromedio.format(promedio.kilos)} kg` : "—"}
        {estado != null && <span className="sr-only">{estado ? " en rango" : " fuera de rango"}</span>}
      </strong>
    </output>
  );
}

export function FormCompra({
  sabado,
  clientes,
  clienteId,
  preciosDia,
  gramosBandeja,
}: {
  sabado: Date;
  clientes: Cliente[];
  clienteId?: string;
  gramosBandeja: number | null;
  preciosDia: Partial<Record<Producto, number>>;
}) {
  const [inmediato, setInmediato] = useState(false);
  const [metodo, setMetodo] = useState<MetodoPago | null>(null);
  const opcion = inmediato ? metodo : "SABADO";
  const programado = "Transferencia bancaria programada para el sábado " + fechaPago(sabado);
  const [cliente, setCliente] = useState(clienteId ?? "");
  const [producto, setProducto] = useState<Producto>("FRAMBUESA");
  const [precios, setPrecios] = useState(preciosDia);
  const diario = precios[producto] ?? null;
  const [personalizado, setPersonalizado] = useState(false);
  const [valor, setValor] = useState("");
  const [pesajes, setPesajes] = useState([{ id: 0, kilos: "", bandejas: "" }]);
  const siguienteId = useRef(1);
  const [editando, setEditando] = useState<number | null>(null);
  const [tara, setTara] = useState(gramosBandeja);
  const [pesoCambio, setPesoCambio] = useState(false);
  const precio = personalizado ? Number(valor) : diario;
  const filas = pesajes.map((fila) => ({
    kilos: leerKilos(fila.kilos),
    bandejas: Number(fila.bandejas),
  }));
  const totales = sumarPesajes(filas, tara ?? 0);
  const peso = totales.kilos ?? 0;
  const bandejas = totales.bandejas ?? 0;
  const gramos = bandejas ? (tara ?? 0) : 0;
  const pago = calcularPago(peso, bandejas, gramos, precio ?? 0);
  const pesos = calcularPeso(peso, bandejas, gramos);
  const faltaPeso = bandejas > 0 && !tara;

  function actualizarPesaje(id: number, campo: "kilos" | "bandejas", valor: string) {
    setPesajes((filas) => filas.map((fila) => fila.id === id ? { ...fila, [campo]: valor } : fila));
  }

  const precioValido =
    precio !== null &&
    Number.isInteger(precio) &&
    precio > 0 &&
    precio <= 2147483647;
  const [cambio, setCambio] = useState(false);
  const [registrada, setRegistrada] = useState(false);
  const [pending, startTransition] = useTransition();
  const seleccionado = clientes.find((c) => c.id === cliente);
  const ultima = seleccionado?.ultima;
  const confirmacion = useRef<HTMLDialogElement>(null);

  function confirmarCompra() {
    const dialog = confirmacion.current;
    const form = dialog?.closest("form");
    if (!dialog?.open || !form || pending || !seleccionado || !pago || !opcion) return;
    dialog.close();
    const data = new FormData(form);
    startTransition(async () => {
      const result = await crearCompra(data);
      if (result.destino) {
        setRegistrada(true);
        window.location.replace(result.destino);
        return;
      }
      if (result.gramos !== undefined) {
        setTara(result.gramos);
        setPesoCambio(true);
        return;
      }
      setPrecios({ ...precios, [producto]: result.precio ?? undefined });
      setCambio(true);
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!registrada && !pending && seleccionado && pago && opcion) confirmacion.current?.showModal();
      }}
    >
      <fieldset
        disabled={pending || registrada}
        className="grid min-w-0 items-start gap-3 md:grid-cols-[1.15fr_1fr] md:gap-5"
      >
        <div className="grid gap-3">
          <div className="grid gap-1">
            <label htmlFor="clienteId" className="font-semibold">
              Cliente
            </label>
            <ClienteSearchField
              compact
              inputId="clienteId"
              selectedClienteId={clienteId}
              clientes={clientes}
              onSelectCliente={(id) => {
                setCliente(id);
                setInmediato(false);
                setMetodo(null);
                setValor("");
              }}
            />
            {!clientes.length && <p>No hay clientes activos.</p>}
          </div>
          <div className="grid gap-1">
            <label htmlFor="producto" className="font-semibold">Producto</label>
            <select id="producto" name="producto" className={field} value={producto}
              onChange={(event) => {
                setProducto(event.target.value as Producto);
                setPersonalizado(false);
                setValor("");
                setCambio(false);
              }}>
              {productos.map((fruta) => (
                <option key={fruta} value={fruta}>{nombreProducto[fruta]}</option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-2">
            {pesajes.map((fila, indice) => (
              <fieldset key={fila.id} className="min-w-0 rounded-xl border border-zinc-200 px-3 pb-3">
                <legend className="px-1 text-sm font-semibold">Pesaje {indice + 1}</legend>
                <div className="flex items-end gap-2">
                  <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">
                    Bandejas
                    <input
                      name="bandejas"
                      autoComplete="off"
                      className={field}
                      type="number"
                      min="0"
                      step="1"
                      max="2147483647"
                      onFocus={() => setEditando(fila.id)}
                      onBlur={() => setEditando(null)}
                      autoFocus={fila.id > 0}
                      inputMode="numeric"
                      placeholder="0"
                      value={fila.bandejas}
                      onChange={(event) => actualizarPesaje(fila.id, "bandejas", event.target.value)}
                    />
                  </label>
                  <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">
                    Kilos brutos
                    <input
                      className={field}
                      name="kilos"
                      autoComplete="off"
                      value={fila.kilos}
                      onChange={(event) => actualizarPesaje(fila.id, "kilos", event.target.value)}
                      onFocus={() => setEditando(fila.id)}
                      onBlur={() => setEditando(null)}
                      inputMode="decimal"
                      required
                      placeholder="10,5"
                    />
                  </label>
                  {pesajes.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Quitar pesaje ${indice + 1}`}
                      className="grid size-11 shrink-0 place-items-center rounded-lg text-rose-700 hover:bg-rose-50"
                      onClick={() => setPesajes((filas) => filas.filter((item) => item.id !== fila.id))}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
                <PromedioPesaje promedio={promedioPorBandeja(producto, filas[indice], tara)} />
              </fieldset>
            ))}
            {totales.error && pesajes.some((fila) => fila.kilos || fila.bandejas) && editando === null && (
              <p role="alert" className="text-sm text-rose-800">{totales.error}</p>
            )}
            <input type="hidden" name="gramosBandeja" value={gramos} />
            <button
              type="button"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-rose-300 bg-rose-50 text-sm font-semibold text-rose-800 hover:bg-rose-100"
              onClick={() => {
                const id = siguienteId.current++;
                setPesajes((filas) => [...filas, { id, kilos: "", bandejas: "" }]);
              }}
            >
              <Plus size={18} /> Agregar pesaje
            </button>
          </div>
          <div className="grid gap-1">
            <label className="font-semibold" htmlFor="precioKilo">
              Precio por kilo
            </label>
            <div
              role="group"
              aria-label="Tipo de precio"
              className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1"
            >
              {["Precio del día", "Personalizado"].map((text, i) => (
                <button
                  key={text}
                  type="button"
                  aria-pressed={personalizado === (i === 1)}
                  onClick={() => setPersonalizado(i === 1)}
                  className="min-h-11 rounded-lg px-1 text-sm font-semibold text-zinc-600 aria-pressed:bg-rose-600 aria-pressed:text-white"
                >
                  {text}
                </button>
              ))}
            </div>
            <input
              type="hidden"
              name="modoPrecio"
              value={personalizado ? "personalizado" : "dia"}
            />
            {personalizado ? (
              <>
                <input
                  className={field}
                  key="custom"
                  type="number"
                  id="precioKilo"
                  name="precioKilo"
                  inputMode="numeric"
                  min="1"
                  max="2147483647"
                  step="1"
                  required
                  placeholder="Ingresa el precio en pesos"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                />
                {ultima?.producto === producto && (
                  <p className="text-sm text-zinc-600">
                    Última compra · {date.format(ultima.createdAt)} ·{" "}
                    {formatCLP(ultima.precioKilo)}/kg
                  </p>
                )}
              </>
            ) : (
              <>
                <input type="hidden" name="precioKilo" value={diario ?? ""} />
                <input
                  className={field + " font-semibold"}
                  readOnly
                  id="precioKilo"
                  value={
                    diario ? formatCLP(diario) + " / kg" : "Sin precio del día"
                  }
                />
                {!diario && (
                  <p>
                    <Link
                      href={"/#precio-" + producto}
                      className="font-semibold text-rose-700 underline"
                    >
                      Fijar precio en Inicio
                    </Link>{" "}
                    o usa Personalizado.
                  </p>
                )}
                {cambio && diario && (
                  <p
                    role="alert"
                    className="rounded-lg bg-amber-50 p-3 text-amber-900"
                  >
                    El precio cambió a {formatCLP(diario)}/kg. Confirma el nuevo
                    valor para generar el comprobante.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        <div className="grid gap-2">
          <section
            aria-label="Resumen del pago"
            aria-live="polite"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 sm:p-4"
          >
            <h2 className="mb-2 font-semibold text-rose-950">
              Resumen del pago
            </h2>
            <dl className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 text-sm tabular-nums [&_dd]:text-right">
              <dt>Peso bruto total</dt>
              <dd>{peso > 0 ? kg(peso) : "—"}</dd>
              <dt>Bandejas entregadas</dt>
              <dd>{!totales.error ? bandejas : "—"}</dd>
              <dt>
                Descuento
                {bandejas > 0 && tara
                  ? ` (${bandejas} × ${tara} g)`
                  : ""}
              </dt>
              <dd>
                {totales.error || faltaPeso
                  ? "—"
                  : bandejas
                    ? "−" + kg((bandejas * gramos) / 1000)
                    : kg(0)}
              </dd>
              <dt className="font-semibold">Peso neto a pagar</dt>
              <dd className="font-semibold">
                {pesos ? kgPagables(pesos.neto / 1000) : "—"}
              </dd>
              <dt>Producto</dt><dd>{nombreProducto[producto]}</dd>
              <dt>Precio por kilo</dt>
              <dd>{precioValido ? formatCLP(precio) : "—"}</dd>
            </dl>
            {pesos && pesos.neto > 0 && (
              <p className="mt-2 text-xs text-zinc-600">
                El peso neto se trunca a un decimal después de descontar las bandejas.
              </p>
            )}
            {faltaPeso ? (
              <p className="mt-2 text-sm text-rose-800">
                Falta el peso por bandeja.{" "}
                <Link className="font-semibold underline" href="/#peso-bandeja">
                  Fijar en Inicio
                </Link>
              </p>
            ) : pesos?.neto === 0 ? (
              <p role="alert" className="mt-2 text-sm text-rose-800">
                El peso neto debe ser de al menos 0,1 kg.
              </p>
            ) : pesoCambio && bandejas > 0 ? (
              <p role="alert" className="mt-2 text-sm text-rose-800">
                El peso cambió a {tara} g por bandeja. Revisa el total antes de
                confirmar.
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-rose-200 pt-2 font-semibold text-rose-950">
              Total a pagar
              <output className={pago ? "text-xl font-bold" : "text-sm"}>
                {pago ? formatCLP(pago.montoTotal) : "Pendiente"}
              </output>
            </div>
          </section>
          <fieldset className="grid min-w-0 gap-3">
            <legend className="mb-2 font-semibold">¿Cuándo se realizará el pago?</legend>
            <input type="hidden" name="opcionPago" value={opcion ?? ""} />
            <input type="hidden" name="sabado" value={sabado.toISOString()} />
            <MomentoPago inmediato={inmediato} cambiar={(valor) => {
              if (inmediato !== valor) setMetodo(null);
              setInmediato(valor);
            }} />
            {inmediato ? (
              <MedioPago metodo={metodo} cambiar={setMetodo} />
            ) : (
              <p className="text-sm text-zinc-600">{programado}</p>
            )}
          </fieldset>
          <details>
            <summary className="cursor-pointer py-2 font-medium text-zinc-600">
              Observaciones (opcional)
            </summary>
            <textarea
              aria-label="Observaciones"
              name="observaciones"
              id="observaciones"
              rows={2}
              className="w-full border border-zinc-300 px-3 py-2"
            />
          </details>
          <button
            type="submit"
            disabled={!cliente || !pago || !opcion}
            className="min-h-12 rounded-xl bg-rose-600 px-6 font-semibold text-white hover:bg-rose-700 disabled:bg-zinc-400"
          >
            {pending
              ? "Generando…"
              : cambio && !personalizado && diario
                ? "Confirmar " + formatCLP(diario) + "/kg y generar PDF"
                : pesoCambio && bandejas > 0
                  ? "Confirmar peso y generar PDF"
                  : "Generar y subir PDF"}
          </button>
        </div>
      </fieldset>
      <dialog
        ref={confirmacion}
        aria-labelledby="confirmar-compra"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-5 text-zinc-900 shadow-xl backdrop:bg-zinc-950/45"
      >
        <h2 id="confirmar-compra" className="text-xl font-bold">
          ¿Registrar la compra y subir el PDF?
        </h2>
        <p className="mt-3 break-words font-semibold">{seleccionado?.nombre}</p>
        <p className="text-sm text-zinc-600">{seleccionado?.rut}</p>
        {pago && precio && (
          <div className="my-4 rounded-xl bg-rose-50 p-4 text-rose-950">
            <p>
              {nombreProducto[producto]} · {kgPagables(pago.kilos)} netos × {formatCLP(precio)}/kg
            </p>
            {pesajes.length > 1 && (
              <p className="mt-1 text-sm">{pesajes.length} pesajes · {kg(peso)} brutos · {bandejas} bandejas</p>
            )}
            <p className="mt-2 flex flex-wrap justify-between gap-2 font-bold">
              {inmediato ? "Total pagado" : "Total a pagar"} <span>{formatCLP(pago.montoTotal)}</span>
            </p>
            <p className="mt-2 text-sm">
              {inmediato && metodo ? "Pago inmediato · " + medios[metodo] : programado}
            </p>
          </div>
        )}
        <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
          <button
            type="button"
            onClick={() => confirmacion.current?.close()}
            className="min-h-12 rounded-xl border border-zinc-300 px-5 font-semibold"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmarCompra}
            disabled={pending || registrada}
            className="min-h-12 rounded-xl bg-rose-600 px-4 font-semibold text-white hover:bg-rose-700"
          >
            {inmediato ? "Confirmo que ya pagué y deseo generar el PDF" : "Confirmar y subir PDF"}
          </button>
        </div>
      </dialog>
    </form>
  );
}
