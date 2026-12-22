import { prisma } from "@/lib/prisma";
import { responderImagen } from "@/lib/respuesta-comprobante";

export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const item = await prisma.comprobante.findUnique({
    where: { shortCode: code, anuladoEn: null },
    select: { storagePath: true, folio: true },
  });
  if (!item) {
    return new Response("Este comprobante no está disponible.", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return responderImagen(item);
}
