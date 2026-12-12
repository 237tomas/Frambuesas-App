import { hasSupabaseAdminEnv } from "@/lib/supabase-admin";

export function comprobanteLinks(id: string, canShareShortLink = false) {
  const pdf = `/comprobantes/${encodeURIComponent(id)}/pdf`;
  const available = hasSupabaseAdminEnv();
  return {
    viewUrl: available ? pdf : undefined,
    downloadUrl: available ? `${pdf}?accion=descargar` : undefined,
    whatsappUrl: available || canShareShortLink ? `${pdf}?accion=whatsapp` : undefined,
  };
}
