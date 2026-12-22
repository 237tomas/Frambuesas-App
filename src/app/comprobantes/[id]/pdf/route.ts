import { NextResponse } from "next/server";
import { responderImagen } from "@/lib/respuesta-comprobante";
import { requireAdmin } from "@/lib/admin-auth";
import { getPublicAppUrl, isExternallyReachableAppUrl } from "@/lib/app-url";
import { buildWhatsappMessage, formatCLP, normalizePhoneForWa } from "@/lib/comprobante-ui";
import { prisma } from "@/lib/prisma";
import { getComprobantesBucket, getSupabaseAdminClient, hasSupabaseAdminEnv } from "@/lib/supabase-admin";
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

  if (action === "descargar") return responderImagen(item, true);

  const appUrl = getPublicAppUrl();
  let link: string;
  if (share && item.shortCode && isExternallyReachableAppUrl(appUrl)) {
    link = `${appUrl}/c/${item.shortCode}`;
  } else {
    if (!hasSupabaseAdminEnv()) return new Response("PDF no disponible.", { status: 503 });
    const { data, error } = await getSupabaseAdminClient().storage
      .from(getComprobantesBucket())
      .createSignedUrl(item.storagePath, 3600,
        action === "ver" ? undefined : { download: `comprobante-${item.folio}.pdf` });
    if (error || !data?.signedUrl) {
      return new Response("No se pudo abrir el PDF. Vuelve a intentarlo.", { status: 502 });
    }
    link = data.signedUrl;
  }
  if (!share) return redirectPrivate(link);

  const phone = normalizePhoneForWa(item.cliente.telefonoWhatsapp);
  if (!phone) return new Response("Cliente sin teléfono.", { status: 422 });
  const message = buildWhatsappMessage({
    nombre: item.cliente.nombre,
    folio: item.folio,
    total: formatCLP(item.montoTotal),
    fecha: formatFechaChile(item.createdAt),
    link,
  });
  return redirectPrivate(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
}
