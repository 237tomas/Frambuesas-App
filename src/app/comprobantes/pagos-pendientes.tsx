import { prisma } from "@/lib/prisma";
import { diaChile, fechaPago } from "@/lib/estado-pago";
import { formatCLP } from "@/lib/comprobante-ui";
import { formatFechaChile } from "@/lib/timezone";
import { kg } from "@/lib/pago";
import { ConfirmarPago } from "./confirmar-pago";

export async function PagosPendientes({ clienteId }: { clienteId?: string }) {
  const pendientes = await prisma.comprobante.findMany({
    where: { clienteId: clienteId || undefined, modalidadPago: "SABADO", pagadoEn: null },
    select: {
      id: true, folio: true, clienteId: true, fechaProgramada: true, createdAt: true,
      montoTotal: true, kilos: true, cliente: { select: { nombre: true, rut: true } },
    },
    orderBy: [{ fechaProgramada: "asc" }, { cliente: { nombre: "asc" } }, { createdAt: "asc" }],
  });
  const semanas = new Map<number, Map<string, typeof pendientes>>();
  for (const fila of pendientes) {
    if (!fila.fechaProgramada) continue;
    const fecha = fila.fechaProgramada.getTime();
    const grupos = semanas.get(fecha) ?? new Map<string, typeof pendientes>();
    const grupo = grupos.get(fila.clienteId) ?? [];
    grupo.push(fila);
    grupos.set(fila.clienteId, grupo);
    semanas.set(fecha, grupos);
  }
  const hoy = diaChile(new Date()).getTime();
  return (
    <details className="surface mb-5 p-4 sm:p-6">
      <summary className="cursor-pointer font-semibold">
        Pagos pendientes {clienteId ? "del cliente" : ""} · {formatCLP(pendientes.reduce((s, f) => s + f.montoTotal, 0))}
      </summary>
      <p className="mt-2 text-sm text-zinc-600">Incluye todos los sábados, sin filtro de fecha de compra.</p>
      {!pendientes.length && <p className="mt-3">No hay pagos pendientes.</p>}
      {Array.from(semanas, ([dia, grupos]) => {
        const fecha = new Date(dia);
        const filas = Array.from(grupos.values());
        const total = filas.flat().reduce((s, f) => s + f.montoTotal, 0);
        return (
          <section key={dia} className="mt-5">
            <h2 className="flex flex-wrap justify-between gap-2 rounded-xl bg-rose-50 p-3 font-semibold text-rose-900">
              <span>Sábado {fechaPago(fecha)}{dia < hoy && " · Vencido"}</span>
              {formatCLP(total)}
            </h2>
            {filas.map((grupo) => {
              const { cliente, clienteId } = grupo[0];
              const suma = grupo.reduce((s, f) => s + f.montoTotal, 0);
              const kilos = grupo.reduce((s, f) => s + f.kilos, 0);
              return (
                <div key={clienteId} className="flex flex-wrap items-center gap-3 border-b border-zinc-100 py-4">
                  <div className="min-w-0 flex-1 basis-52">
                    <strong>{cliente.nombre}</strong> · {cliente.rut}
                    <details className="mt-1 text-sm text-zinc-600">
                      <summary className="cursor-pointer">{grupo.length === 1 ? "1 entrega" : grupo.length + " entregas"} · {kg(kilos)}</summary>
                      {grupo.map((f) => (
                        <p key={f.id} className="mt-2 break-words">
                          {formatFechaChile(f.createdAt)} · {f.folio} · {kg(f.kilos)} · {formatCLP(f.montoTotal)}
                        </p>
                      ))}
                    </details>
                  </div>
                  <strong>{formatCLP(suma)}</strong>
                  <ConfirmarPago cliente={cliente} grupo={{ clienteId, fecha, total: suma, ids: grupo.map(f => f.id) }} />
                </div>
              );
            })}
          </section>
        );
      })}
    </details>
  );
}
