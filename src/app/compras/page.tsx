import { nombreProducto } from "@/lib/productos";
import { sabadoPago } from "@/lib/estado-pago";
import { EstadoPago } from "@/app/estado-pago";
import type { Metadata } from "next";
import { ArrowRight, Download, FileText, MessageCircle } from "lucide-react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { FormCompra } from "./form-compra";
import { prisma } from "@/lib/prisma";
import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";
import { comprobanteLinks } from "@/lib/comprobante-links";
import { getPublicAppUrl, isExternallyReachableAppUrl } from "@/lib/app-url";
import { formatCLP, normalizePhoneForWa } from "@/lib/comprobante-ui";
import { CHILE_TIME_ZONE } from "@/lib/timezone";

const kilos = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 3 });
const dateLabel = new Intl.DateTimeFormat("es-CL", {
  timeZone: CHILE_TIME_ZONE,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export const metadata: Metadata = {
  title: "Compras",
  description: "Registro de nuevas compras y generacion de comprobantes",
};

export const dynamic = "force-dynamic";

type ComprasPageProps = {
  searchParams: Promise<{ ok?: string; error?: string; clienteId?: string }>;
};

function getMessage(
  ok: string | undefined,
  error: string | undefined,
): { kind: "ok" | "error"; text: string } | null {
  if (ok === "creado") {
    return { kind: "ok", text: "Compra registrada y comprobante subido correctamente." };
  }

  if (error === "fecha") return { kind: "error", text: "Cambió el sábado de pago. Revisa la nueva fecha y vuelve a registrar la compra." };

  if (error === "validacion") {
    return { kind: "error", text: "Selecciona un cliente y revisa los datos ingresados." };
  }

  if (error === "cliente-no-encontrado") {
    return { kind: "error", text: "No encontramos el cliente seleccionado." };
  }

  if (error === "storage") {
    return { kind: "error", text: "No se pudo subir el PDF a Supabase Storage." };
  }

  if (error === "db") {
    return { kind: "error", text: "No se pudo guardar el comprobante. Inténtalo otra vez." };
  }

  return null;
}

export default async function ComprasPage({ searchParams }: ComprasPageProps) {
  await requireAdmin();

  const { ok, error, clienteId } = await searchParams;
  const [peso, precios, clientes, ultimosComprobantes] = await Promise.all([
    prisma.pesoBandeja.findUnique({ where: { id: 1 } }),
    prisma.precioDia.findMany({ select: { producto: true, precioKilo: true } }),
    prisma.cliente.findMany({
      where: { activo: true },
      orderBy: { nombre: "asc" },
      select: {
        id: true,
        nombre: true,
        rut: true,
        comprobantes: {
          where: { anuladoEn: null },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          select: { producto: true, precioKilo: true, createdAt: true },
        },
      },
    }),
    prisma.comprobante.findMany({
      where: { anuladoEn: null },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        cliente: {
          select: {
            nombre: true,
            telefonoWhatsapp: true,
          },
        },
      },
    }),
  ]);
  const selectedCliente = clientes.find((cliente) => cliente.id === clienteId) ?? null;
  const message = getMessage(ok, error);
  const canUseShortLinks = isExternallyReachableAppUrl(getPublicAppUrl());
  const hasStorageConfig = hasSupabaseAdminEnv();

  return (
    <div>
      <main>
        <header className="page-heading">
          <div>
            <h1>Nueva compra</h1>
          </div>
        </header>

        {message ? (
          <p
            className={`mb-5 rounded-xl px-4 py-3 text-sm font-medium ${
              message.kind === "ok"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </p>
        ) : null}

        <section className="surface p-3 sm:p-5">
          <FormCompra
            sabado={sabadoPago(new Date())}
            key={JSON.stringify([clienteId, ultimosComprobantes[0]?.id])}
            gramosBandeja={peso?.gramos ?? null}
            preciosDia={Object.fromEntries(precios.map((p) => [p.producto, p.precioKilo]))}
            clienteId={selectedCliente?.id}
            clientes={clientes.map(({ id, nombre, rut, comprobantes }) => ({
              id, nombre, rut, ultima: comprobantes[0],
            }))}
          />
        </section>

        <section className="surface recent purchase-recent">
          <header>
            <h2>Últimos comprobantes</h2>
            <Link href="/comprobantes">
              Ver todos <ArrowRight size={16} />
            </Link>
          </header>

          {!hasStorageConfig ? (
            <div className="mx-4 mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Faltan variables de Supabase para generar enlaces de descarga.
            </div>
          ) : null}

          {ultimosComprobantes.length === 0 ? (
            <p className="p-6 text-sm text-zinc-600">Aún no hay comprobantes cargados.</p>
          ) : (
            <table className="records">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Fecha</th>
                  <th>Kilos</th>
                  <th>Total</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {ultimosComprobantes.map((item) => {
                  const { viewUrl, downloadUrl, whatsappUrl } = comprobanteLinks(
                    item.id,
                    canUseShortLinks && Boolean(item.shortCode),
                  );
                  const waHref = normalizePhoneForWa(item.cliente.telefonoWhatsapp)
                    ? whatsappUrl
                    : undefined;
                  const name = item.cliente.nombre;
                  const initials = name.trim().split(/\s+/).slice(0, 2)
                    .map((word) => word[0]).join("").toUpperCase();
                  const description = `comprobante de ${name}, folio ${item.folio}`;

                  return (
                    <tr key={item.id}>
                      <td data-label="Cliente">
                        <div className="person">
                          <span aria-hidden="true">{initials}</span>
                          <div>{name}<EstadoPago item={item} /></div>
                        </div>
                      </td>
                      <td data-label="Fecha">{dateLabel.format(item.createdAt)}</td>
                      <td data-label="Kilos">{nombreProducto[item.producto]} · {kilos.format(item.kilos)} kg</td>
                      <td data-label="Total"><b>{formatCLP(item.montoTotal)}</b></td>
                      <td data-label="Acciones">
                        {viewUrl || downloadUrl || waHref ? (
                          <div className="receipt-actions">
                            {viewUrl && (
                              <a href={viewUrl} target="_blank" rel="noopener noreferrer"
                                aria-label={`Ver ${description}`} className="receipt-view">
                                <FileText size={15} /> Ver
                              </a>
                            )}
                            {downloadUrl && (
                              <a href={downloadUrl} target="_blank" rel="noopener noreferrer"
                                download={`comprobante-${item.folio}.pdf`}
                                aria-label={`Descargar ${description}`}>
                                <Download size={15} /> Descargar
                              </a>
                            )}
                            {waHref && (
                              <a href={waHref} target="_blank" rel="noopener noreferrer"
                                aria-label={`Compartir por WhatsApp ${description}`} className="receipt-share">
                                <MessageCircle size={15} /> WhatsApp
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">No disponible</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </div>
  );
}
