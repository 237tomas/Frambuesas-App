import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { porFruta } from "@/lib/productos";
import { datosIniciales } from "@/lib/edicion-comprobante";
import { formatFechaChile } from "@/lib/timezone";
import { diaChile } from "@/lib/estado-pago";
import { isoDia } from "@/lib/semana-pagos";
import { FormEdicion } from "./form-edicion";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const c = await prisma.comprobante.findUnique({
    where: { id, anuladoEn: null },
    include: { detalles: true, ediciones: {
      select: { revision: true, cambios: true, fecha: true }, orderBy: { revision: "desc" },
    } },
  });
  if (!c) notFound();
  const clientes = await prisma.cliente.findMany({
    orderBy: { nombre: "asc" }, select: { id: true, nombre: true, rut: true },
  });
  return (
    <main className="mx-auto max-w-3xl">
      <header className="page-heading">
        <div><h1>Editar comprobante</h1><p>{c.folio}</p></div>
      </header>
      <FormEdicion key={id + ":" + c.revision + ":" + c.pagadoEn?.getTime()} id={id} revision={c.revision} pagoAnterior={c.pagadoEn?.toISOString() ?? null}
        originales={porFruta(c)} total={c.montoTotal} inicial={datosIniciales(c)} clientes={clientes} hoy={isoDia(diaChile(new Date()))} />
      {!!c.ediciones.length && (
        <details className="surface mt-5 p-5 text-sm">
          <summary className="cursor-pointer font-semibold">Historial de ediciones ({c.ediciones.length})</summary>
          {c.ediciones.map(e => <section key={e.revision} className="mt-4 border-t border-zinc-200 pt-3">
            <strong>{formatFechaChile(e.fecha)}</strong>
            {e.cambios.map(cambio => <p className="mt-1 wrap-anywhere" key={cambio}>{cambio}</p>)}
          </section>)}
        </details>
      )}
    </main>
  );
}
