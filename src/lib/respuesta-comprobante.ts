import { generarImagenComprobante } from "@/lib/comprobante-imagen";
import { getComprobantesBucket, getSupabaseAdminClient, hasSupabaseAdminEnv } from "@/lib/supabase-admin";

export async function responderImagen(item: { storagePath: string; folio: string }, descargar = false) {
  if (!hasSupabaseAdminEnv()) return new Response("Imagen no disponible.", { status: 503 });

  try {
    const { data, error } = await getSupabaseAdminClient().storage
      .from(getComprobantesBucket()).download(item.storagePath);
    if (error) throw error;
    const formato = descargar ? "png" : "jpg";
    const imagen = await generarImagenComprobante(new Uint8Array(await data.arrayBuffer()), formato);
    const nombre = `comprobante-${encodeURIComponent(item.folio)}.${formato}`;
    return new Response(new Uint8Array(imagen), {
      headers: {
        "Content-Type": descargar ? "image/png" : "image/jpeg",
        "Content-Disposition": (descargar ? "attachment" : "inline") + '; filename="' + nombre + '"',
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    console.error("Error al preparar imagen de comprobante", error instanceof Error ? error.name : "Storage");
    return new Response("No se pudo preparar la imagen. Vuelve a intentarlo.", { status: 502 });
  }
}
