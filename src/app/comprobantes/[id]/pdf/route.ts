import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { responderImagen } from "@/lib/respuesta-comprobante";
import { getPublicAppUrl, isExternallyReachableAppUrl } from "@/lib/app-url";
import { buildWhatsappMessage, formatCLP, normalizePhoneForWa } from "@/lib/comprobante-ui";
import { prisma } from "@/lib/prisma";
import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";
import { nuevoCodigoComprobante } from "@/lib/comprobante-links";
import { formatFechaChile } from "@/lib/timezone";

function redirectPrivate(url: string) {
  return NextResponse.redirect(url, {
    status: 307,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const action = new URL(request.url).searchParams.get("accion") ?? "ver";
  if (!["ver", "descargar", "whatsapp"].includes(action)) {
    return new Response("Acción no válida.", { status: 400 });
  }

  const share = action === "whatsapp";
  const item = await prisma.comprobante.findUnique({
    where: { id, anuladoEn: null },
    select: {
      storagePath: true, folio: true, shortCode: true, montoTotal: true, createdAt: true,
      cliente: share && { select: { nombre: true, telefonoWhatsapp: true } },
    },
  });
  if (!item) return new Response("Comprobante no encontrado.", { status: 404 });

  if (!hasSupabaseAdminEnv()) return new Response("Comprobante no disponible.", { status: 503 });

  if (!share) return responderImagen(item, action === "descargar");

  const phone = normalizePhoneForWa(item.cliente.telefonoWhatsapp);
  if (!phone) return new Response("Revisa el teléfono WhatsApp del cliente.", { status: 422 });
  const appUrl = getPublicAppUrl();
  if (!isExternallyReachableAppUrl(appUrl)) {
    return new Response("Configura la dirección pública de la aplicación.", { status: 503 });
  }

  let code = item.shortCode;
  if (!code) {
    // Dos aperturas simultáneas deben compartir el mismo enlace histórico.
    await prisma.comprobante.updateMany({
      where: { id, shortCode: null, anuladoEn: null },
      data: { shortCode: nuevoCodigoComprobante() },
    });
    const actualizado = await prisma.comprobante.findUnique({
      where: { id, anuladoEn: null },
      select: { shortCode: true },
    });
    if (!actualizado?.shortCode) return new Response("Comprobante no disponible.", { status: 404 });
    code = actualizado.shortCode;
  }

  const message = buildWhatsappMessage({
    nombre: item.cliente.nombre,
    folio: item.folio,
    total: formatCLP(item.montoTotal),
    fecha: formatFechaChile(item.createdAt),
    link: `${appUrl}/c/${encodeURIComponent(code)}`,
  });
  return redirectPrivate(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
}
