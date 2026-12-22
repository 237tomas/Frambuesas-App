import { requireAdmin } from "@/lib/admin-auth";
import { responderImagen } from "@/lib/respuesta-comprobante";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const item = await prisma.comprobante.findUnique({
    where: { id, anuladoEn: null },
    select: { storagePath: true, folio: true },
  });
  if (!item) return new Response("Comprobante no encontrado.", { status: 404 });
  return responderImagen(item, new URL(request.url).searchParams.get("accion") === "descargar");
}
