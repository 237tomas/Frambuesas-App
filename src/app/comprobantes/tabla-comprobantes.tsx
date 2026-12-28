import { EnlaceEditar } from "@/app/comprobantes/enlace-editar";
import { kilosPorFruta } from "@/lib/productos";
import { EstadoPago } from "@/app/estado-pago";
import { formatFechaChile } from "@/lib/timezone";
import { FotoComprobante } from "@/app/comprobantes/foto-comprobante";
import { AccionComprobante } from "./accion-comprobante";
import { formatCLP } from "@/lib/comprobante-ui";
import type { getComprobantePage } from "@/lib/comprobante-page";

type Comprobante = Awaited<ReturnType<typeof getComprobantePage>>["comprobantes"][number];

type Props = {
  comprobantes: (Comprobante & { cliente?: { nombre: string; rut: string } })[];
  papelera?: boolean;
  hasStorageConfig: boolean;
};

export function TablaComprobantes({ comprobantes, papelera = false, hasStorageConfig }: Props) {
  return (
    <table className="records min-w-full divide-y divide-zinc-200">
      <thead className="bg-zinc-50">
        <tr>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Cliente
          </th>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Kilogramos
          </th>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Bandejas
          </th>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Total
          </th>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Emisión
          </th>
          {papelera && (
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Eliminación
            </th>
          )}
          <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Acciones
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-100 bg-white">
        {comprobantes.map((item) => {
          const cliente = item.cliente;
          const pesos = kilosPorFruta([item]);
          return (
            <tr key={item.id}>
              <td data-label="Cliente" className="px-4 py-3 text-sm text-zinc-800">
                {cliente
                  ? `${cliente.nombre} (${cliente.rut})`
                  : "Cliente no disponible"}
              </td>
              <td data-label="Kilogramos" className="px-4 py-3 text-sm font-medium tabular-nums text-zinc-900">
                <span className="whitespace-pre-line">{pesos}</span>
              </td>
              <td data-label="Bandejas" className="px-4 py-3 text-sm tabular-nums text-zinc-700">
                {item.bandejas.toLocaleString("es-CL")}
              </td>
              <td data-label="Total" className="px-4 py-3 text-sm text-zinc-700">{formatCLP(item.montoTotal)}<EstadoPago item={item} /></td>
              <td data-label="Emisión" className="px-4 py-3 text-sm text-zinc-700">
                {formatFechaChile(item.createdAt)}
              </td>
              {item.anuladoEn && (
                <td data-label="Eliminación" className="px-4 py-3 text-sm text-zinc-700">
                  {formatFechaChile(item.anuladoEn)}
                </td>
              )}
              <td data-label="Acciones" className="px-4 py-3 text-right">
                <div className="flex justify-end gap-2">
                  {!papelera && (hasStorageConfig ? (
                    <FotoComprobante id={item.id} folio={item.folio} cliente={cliente?.nombre ?? "Cliente no disponible"} />
                  ) : <span className="text-xs text-zinc-500">No disponible</span>)}
                  {!papelera && <EnlaceEditar id={item.id} />}
                  <AccionComprobante
                    cliente={cliente?.nombre ?? "Cliente no disponible"}
                    id={item.id}
                    revision={item.revision}
                    anuladoEn={item.anuladoEn}
                    folio={item.folio}
                    pesos={pesos}
                    montoTotal={item.montoTotal}
                    pagadoEn={item.pagadoEn}
                    fechaProgramada={item.fechaProgramada}
                  />
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
