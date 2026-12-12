import type { Comprobante } from "@/generated/prisma/client";
import { diaChile, fechaPago, medios } from "@/lib/estado-pago";
import { formatFechaChile } from "@/lib/timezone";

type Registro = Pick<Comprobante, "metodoPago" | "pagadoEn" | "fechaProgramada">;

export function EstadoPago({ item }: { item: Registro }) {
  const { metodoPago, pagadoEn, fechaProgramada } = item;
  let texto = "Sin información de pago";
  let color = "bg-zinc-100 text-zinc-600";
  if (metodoPago && pagadoEn) {
    texto = "Pagado · " + medios[metodoPago];
    color = "bg-emerald-50 text-emerald-800";
  } else if (fechaProgramada) {
    const vencido = fechaProgramada < diaChile(new Date());
    texto = (vencido ? "Vencido · " : "Pendiente · Sáb ") + fechaPago(fechaProgramada);
    color = vencido ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900";
  }
  return (
    <small title={pagadoEn ? formatFechaChile(pagadoEn) : undefined}
      className={`mt-1 block w-fit max-w-full whitespace-normal rounded-lg px-2 py-0.5 text-xs font-medium ${color}`}>
      {texto}
    </small>
  );
}
