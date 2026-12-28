import { nombreProducto, kilosPorFruta, porFruta } from "@/lib/productos";
import Link from "next/link";
import { Banknote, CalendarClock, CheckCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import { fechaPago, medios } from "@/lib/estado-pago";
import { formatCLP } from "@/lib/comprobante-ui";
import { formatFechaChile } from "@/lib/timezone";
import { isoDia, sumarDias } from "@/lib/semana-pagos";
import { kg } from "@/lib/pago";
import { Transferencias } from "./transferencias";
import { pagosSemana } from "./datos";

export const metadata = { title: "Pagos a clientes" };

const inmediatos = { clave: "inmediatos", titulo: "Pagos inmediatos", icono: Banknote, color: "bg-sky-50 text-sky-800" } as const;
const secciones = [
  { clave: "pendientes", titulo: "Pendientes para el sábado", icono: CalendarClock, color: "bg-amber-50 text-amber-900" },
  { clave: "transferencias", titulo: "Transferencias semanales realizadas", icono: CheckCheck, color: "bg-emerald-50 text-emerald-800" },
  inmediatos,
] as const;

function total(filas: { montoTotal: number }[] = []) {
  return filas.reduce((s, f) => s + f.montoTotal, 0);
}

function clientes(n: number) {
  return n === 1 ? "1 cliente" : n + " clientes";
}

export default async function PagosPage({ searchParams }: {
  searchParams: Promise<{ fecha?: string; q?: string; vista?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const panel = params.vista === "transferencias";
  const datos = await pagosSemana(params.fecha, q);
  const { grupos, sabado, domingo, actual, saldoAnterior, trasladado } = datos;
  function enlace(fecha: string, transferir = panel, filtro = q) {
    const query = new URLSearchParams();
    if (transferir) query.set("vista", "transferencias");
    if (fecha) query.set("fecha", fecha);
    if (filtro) query.set("q", filtro);
    return "/clientes/pagos?" + query.toString();
  }
  const fechaVista = actual ? "" : isoDia(sabado);
  const semana = (dias: number) => enlace(isoDia(sumarDias(sabado, dias)));
  const pestana = "border-b-2 px-2 py-3 text-center text-sm font-semibold sm:px-5 aria-[current=page]:border-rose-600 aria-[current=page]:text-rose-700 border-transparent text-zinc-600";
  const seccionesSemana = secciones.map(s => ({
    ...s,
    lista: grupos[s.clave],
  }));
  const destinos = {
    pendientes: enlace(fechaVista, true) + "#pendientes",
    transferencias: "#realizadas",
    inmediatos: "#inmediatos",
  };
  const flecha = "rounded-xl border border-zinc-200 p-2 hover:bg-rose-50 text-rose-700";
  return (
    <main>
      <header className="page-heading">
        <div>
          <h1>Pagos a clientes</h1>
          <p>Revisa las entregas de la semana y registra las transferencias realizadas.</p>
        </div>
        <Link href={enlace("", panel, "")} className="font-semibold text-rose-700">Semana actual</Link>
      </header>

      <nav aria-label="Vistas de pagos" className="mb-5 flex border-b border-zinc-200">
        <Link href={enlace(fechaVista, false)} aria-current={!panel ? "page" : undefined} className={pestana}>Resumen semanal</Link>
        <Link href={enlace(fechaVista, true)} aria-current={panel ? "page" : undefined} className={pestana}>Realizar transferencias</Link>
      </nav>

      <section className="surface mb-5 flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <Link href={semana(-7)} className={flecha} aria-label="Semana anterior"><ChevronLeft /></Link>
          <h2 className="text-center text-sm font-semibold sm:text-base">{fechaPago(domingo)} – {fechaPago(sabado)}</h2>
          <Link href={semana(7)} className={flecha} aria-label="Semana siguiente"><ChevronRight /></Link>
        </div>
        <form key={isoDia(sabado) + q} className="flex min-w-0 flex-1 flex-wrap gap-2">
          {panel && <input type="hidden" name="vista" value="transferencias" />}
          <input aria-label="Fecha de la semana" type="date" name="fecha" defaultValue={isoDia(sabado)}
            className="grow rounded-xl border border-zinc-200 px-3 text-sm" />
          <input aria-label="Nombre o RUT" type="search" name="q" defaultValue={q} placeholder="Nombre o RUT"
            className="flex-1 basis-36 rounded-xl border border-zinc-200 px-3 text-sm" />
          <button className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white">Buscar</button>
        </form>
      </section>
      {q && <p className="mb-4 break-words">Resultados de “{q}” · <Link href={enlace(fechaVista, panel, "")} className="text-rose-700 underline">Ver todos</Link></p>}

      {saldoAnterior > 0 && (
        <p className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          El total pendiente incluye <strong>{formatCLP(saldoAnterior)}</strong> de semanas anteriores.
        </p>
      )}
      {trasladado > 0 && (
        <p className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          Se trasladaron {formatCLP(trasladado)} pendientes a la semana actual.{" "}
          <Link className="font-semibold underline" href={enlace("", true)}>
            Ver saldo acumulado
          </Link>
        </p>
      )}

      {panel ? <Transferencias key={isoDia(sabado)} semana={datos} /> : (
        <>
          <div className={`mb-5 grid gap-3 ${actual ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            {seccionesSemana.filter(s => actual || s.clave !== "pendientes").map(({ clave, titulo, lista, icono: Icono, color }) => (
              <a key={clave} href={destinos[clave]} className="surface flex items-center justify-between gap-2 p-4 sm:block">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Icono size={32} className={`shrink-0 rounded-lg p-1.5 ${color}`} />{titulo}
                </div>
                <div className="shrink-0 text-right sm:mt-3 sm:text-left">
                  <strong className="block text-xl tracking-tight sm:text-2xl">{formatCLP(total([...lista.values()].flat()))}</strong>
                  <span className="text-sm text-zinc-500">{clientes(lista.size)}</span>
                </div>
              </a>
            ))}
          </div>

          <section id="realizadas" className="surface mb-5 scroll-mt-24 p-4 sm:p-6">
            <h2 className="text-lg font-semibold">Transferencias semanales realizadas</h2>
            {!grupos.transferencias.size && <p className="mt-3 text-sm text-zinc-500">Sin registros para esta selección.</p>}
            {[...grupos.transferencias].map(([clienteId, filas]) => (
              <details key={clienteId} className="mt-4 border-t border-zinc-100 pt-4">
                <summary className="cursor-pointer break-words">
                  <strong>{filas[0].cliente.nombre}</strong> · {filas[0].cliente.rut} · {formatCLP(total(filas))}
                </summary>
                {filas.map(f => (
                  <div key={f.id} className="mt-2 rounded-xl bg-zinc-50 p-3 text-sm">
                    <strong>{f.folio} · {formatCLP(f.montoTotal)}</strong>
                    <p>Entrega · {formatFechaChile(f.createdAt)}</p>
                    {f.fechaProgramada && <p>Sábado original · {fechaPago(f.fechaProgramada)}</p>}
                    {f.pagadoEn && <p>Pago · {formatFechaChile(f.pagadoEn)}</p>}
                  </div>
                ))}
              </details>
            ))}
          </section>

          <section id={inmediatos.clave} className="surface mb-5 scroll-mt-24 p-4 sm:p-6">
            <h2 className="text-lg font-semibold">{inmediatos.titulo}</h2>
            {!grupos.inmediatos.size && <p className="mt-3 text-sm text-zinc-500">Sin registros para esta selección.</p>}
            {[...grupos.inmediatos].map(([clienteId, filas]) => {
              const { cliente } = filas[0];
              const suma = total(filas);
              return (
                <article key={clienteId} className="mt-4 flex flex-wrap items-start gap-4 border-t border-zinc-100 pt-4">
                  <div className="min-w-0 flex-1 basis-60 break-words">
                    <strong>{cliente.nombre}</strong> · {cliente.rut}
                    <details className="mt-1 text-sm text-zinc-600">
                      <summary className="cursor-pointer">{filas.length === 1 ? "1 entrega" : filas.length + " entregas"} · Ver detalle<span className="block whitespace-pre-line">{kilosPorFruta(filas)}</span></summary>
                      <p className="mt-3">Teléfono · {cliente.telefonoWhatsapp}</p>
                      {filas.map(f => (
                        <div key={f.id} className="mt-2 rounded-xl bg-zinc-50 p-3">
                          <p><strong>{f.folio}</strong> · {formatFechaChile(f.createdAt)}</p>
                          {porFruta(f).map(linea => (
                            <p key={linea.producto}>{nombreProducto[linea.producto]} · {kg(linea.kilos)} × {formatCLP(linea.precioKilo)}/kg · <strong>{formatCLP(linea.montoTotal)}</strong></p>
                          ))}
                          {f.pagadoEn && f.metodoPago && <p>{medios[f.metodoPago]} · {formatFechaChile(f.pagadoEn)}</p>}
                        </div>
                      ))}
                    </details>
                    {[...new Set(filas.map(f => f.metodoPago && f.pagadoEn && `${medios[f.metodoPago]} · ${formatFechaChile(f.pagadoEn)}`))].map(pago => (
                      <p key={pago} className="mt-2 text-sm text-zinc-600">{pago}</p>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <strong className="text-lg">{formatCLP(suma)}</strong>
                    <span className={`rounded-lg px-3 py-1 text-sm font-semibold ${inmediatos.color}`}>Pagado</span>
                  </div>
                </article>
              );
            })}
          </section>
          {grupos.antiguos.size > 0 && (
            <details className="surface p-4 text-sm text-zinc-600">
              <summary className="cursor-pointer font-semibold">Sin información de pago · Excluidos de los totales</summary>
              {[...grupos.antiguos.values()].flat().map(f => (
                <p key={f.id} className="mt-3 break-words">{f.cliente.nombre} · {f.cliente.rut} · {f.folio} · {formatFechaChile(f.createdAt)} · {formatCLP(f.montoTotal)}<span className="block whitespace-pre-line">{kilosPorFruta([f])}</span></p>
              ))}
            </details>
          )}
        </>
      )}
    </main>
  );
}
