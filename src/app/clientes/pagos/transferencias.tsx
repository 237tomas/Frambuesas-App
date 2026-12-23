import { kilosPorFruta, nombreProducto, porFruta } from "@/lib/productos";
import { ChevronDown, CircleCheck, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatCLP } from "@/lib/comprobante-ui";
import { formatFechaChile } from "@/lib/timezone";
import { kg } from "@/lib/pago";
import { ConfirmarPago } from "./confirmar-pago";
import { Cuenta } from "./cuenta";
import type { pagosSemana } from "./datos";

type Semana = Awaited<ReturnType<typeof pagosSemana>>;

export async function Transferencias({ semana }: { semana: Semana }) {
  const { grupos, sabado, totalSemana, cantidadPendientes, pagosSemanales } = semana;
  const pendientes = [...grupos.pendientes];
  const cuentas = await prisma.cliente.findMany({
    where: { id: { in: [...grupos.pendientes.keys()] } },
    select: { id: true, datosTransferencia: true },
  });
  const datos = new Map(cuentas.map(c => [c.id, c.datosTransferencia]));
  const completa = !cantidadPendientes && pagosSemanales > 0;

  return (
    <section id="pendientes" className="scroll-mt-24">
      <div className="surface mb-5 flex flex-wrap items-center gap-4 p-5">
        <Wallet className="rounded-xl bg-rose-50 p-3 text-rose-700" size={48} />
        <div className="flex-1">
          <h2 className="text-sm text-zinc-600">Total pendiente de la semana</h2>
          <strong className="text-3xl tracking-tight">{formatCLP(totalSemana)}</strong>
        </div>
        <span className="text-sm font-semibold">{cantidadPendientes === 1 ? "1 cliente pendiente" : cantidadPendientes + " clientes pendientes"}</span>
      </div>
      {completa && (
        <p role="status" className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-5 font-semibold text-emerald-800">
          <CircleCheck className="shrink-0" /> Todos los pagos de la semana realizados
        </p>
      )}
      {!completa && !pendientes.length && (
        <p className="surface p-5">{cantidadPendientes ? "Ningún cliente pendiente coincide con la búsqueda." : "Sin transferencias programadas para esta semana."}</p>
      )}
      <div className="surface transfer-list divide-y divide-zinc-100 empty:hidden">
        {pendientes.map(([clienteId, filas]) => {
          const { nombre, rut } = filas[0].cliente;
          const monto = filas.reduce((s, f) => s + f.montoTotal, 0);
          const anteriores = [...(grupos.transferencias.get(clienteId) ?? []), ...(grupos.inmediatos.get(clienteId) ?? [])];
          const pagado = anteriores.reduce((s, f) => s + f.montoTotal, 0);
          const iniciales = nombre.trim().split(/\s+/).slice(0, 2).map(s => s[0]).join("").toUpperCase();
          return (
            <div key={clienteId} className="relative">
              <details name="transferencias-pendientes" className="group/cliente">
                <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-2xl py-3 pl-3 pr-16 text-sm hover:bg-rose-50/50 focus-visible:outline-rose-600 sm:gap-4 sm:pl-5 sm:pr-20 sm:text-base [&::-webkit-details-marker]:hidden">
                  <span className="person min-w-0 flex-1">
                    <span aria-hidden="true">{iniciales}</span>
                    <bdi className="min-w-0">
                      {nombre}
                      <small className="block text-xs font-normal leading-4 text-zinc-600">RUT {rut}</small>
                    </bdi>
                  </span>
                  <strong className="shrink-0 tabular-nums">
                    <span className="sr-only">Saldo a transferir </span>{formatCLP(monto)}
                  </strong>
                  <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-zinc-500 group-open/cliente:rotate-180" />
                </summary>
                <div className="px-3 pb-4 sm:px-5 sm:pb-5">
                  <Cuenta clienteId={clienteId} datos={datos.get(clienteId) ?? null} monto={monto} />
                  <details className="my-3 text-sm text-zinc-600">
                    <summary className="cursor-pointer py-2">
                      {filas.length === 1 ? "1 entrega" : filas.length + " entregas"} · Ver detalle<span className="block whitespace-pre-line">{kilosPorFruta(filas)}</span>
                    </summary>
                    {filas.map(f => (
                      <p key={f.id} className="mt-2 break-words">{f.folio} · {formatFechaChile(f.createdAt)} · {porFruta(f).map(linea => (
                        <span key={linea.producto} className="block">{nombreProducto[linea.producto]} · {kg(linea.kilos)} × {formatCLP(linea.precioKilo)}/kg · {formatCLP(linea.montoTotal)}</span>
                      ))}</p>
                    ))}
                  </details>
                  {pagado > 0 && <p className="mb-4 text-sm text-amber-900">Ya recibió {formatCLP(pagado)} por otras entregas de esta semana.</p>}
                </div>
              </details>
              <div className="absolute right-2 top-2 sm:top-2.5 sm:right-4">
                <ConfirmarPago conCheck cliente={{ nombre, rut }} pagado={pagado} folios={filas.map(f => f.folio)}
                  grupo={{ clienteId, fecha: sabado, total: monto, ids: filas.map(f => f.id) }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
