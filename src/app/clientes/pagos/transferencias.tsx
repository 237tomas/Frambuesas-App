import { CircleCheck, Wallet } from "lucide-react";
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
      <div className="grid items-start gap-5 md:grid-cols-2">
        {pendientes.map(([clienteId, filas]) => {
          const { nombre, rut } = filas[0].cliente;
          const monto = filas.reduce((s, f) => s + f.montoTotal, 0);
          const kilos = filas.reduce((s, f) => s + f.kilos, 0);
          const anteriores = [...(grupos.transferencias.get(clienteId) ?? []), ...(grupos.inmediatos.get(clienteId) ?? [])];
          const pagado = anteriores.reduce((s, f) => s + f.montoTotal, 0);
          return (
            <article key={clienteId} className="surface min-w-0 p-4 sm:p-6">
              <h2 className="break-words text-xl font-bold">{nombre}</h2>
              <p className="mt-1 text-sm text-zinc-600">{rut} · {filas.length === 1 ? "1 entrega" : filas.length + " entregas"} · {kg(kilos)}</p>
              <div className="my-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-zinc-600">Saldo a transferir</p>
                  <strong className="text-3xl tracking-tight text-rose-700">{formatCLP(monto)}</strong>
                </div>
                <details className="text-sm text-zinc-600 open:w-full">
                  <summary className="cursor-pointer font-semibold">Ver entregas</summary>
                  {filas.map(f => (
                    <p key={f.id} className="mt-2 break-words">{f.folio} · {formatFechaChile(f.createdAt)} · {kg(f.kilos)} × {formatCLP(f.precioKilo)}/kg · {formatCLP(f.montoTotal)}</p>
                  ))}
                </details>
              </div>
              {pagado > 0 && <p className="mb-4 text-sm text-amber-900">Ya recibió {formatCLP(pagado)} por otras entregas de esta semana.</p>}
              <Cuenta clienteId={clienteId} datos={datos.get(clienteId) ?? null} monto={monto} />
              <div className="mt-4 grid">
                <ConfirmarPago cliente={{ nombre, rut }} pagado={pagado} folios={filas.map(f => f.folio)}
                  grupo={{ clienteId, fecha: sabado, total: monto, ids: filas.map(f => f.id) }} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
