import { Download, ImageIcon, MessageCircle } from "lucide-react";
import { imagenComprobanteUrl } from "@/lib/comprobante-links";

type Props = { id: string; folio: string; cliente: string };

export function FotoComprobante({ id, folio, cliente }: Props) {
  const url = imagenComprobanteUrl(id);
  const descarga = url + "?accion=descargar";
  const descripcion = `de ${cliente}, folio ${folio}`;

  return (
    <div className="receipt-actions">
      <a href={url} target="_blank" rel="noopener noreferrer" className="receipt-view"
        aria-label={`Ver comprobante ${descripcion}`}><ImageIcon size={15} /> Ver</a>
      <a href={descarga} download={`comprobante-${folio}.png`} aria-label={`Descargar PNG ${descripcion}`}>
        <Download size={15} /> Descargar
      </a>
      <a href={`/comprobantes/${encodeURIComponent(id)}/pdf?accion=whatsapp`}
        target="_blank" rel="noopener noreferrer" className="receipt-share"
        aria-label={`Enviar comprobante ${descripcion} por WhatsApp`}>
        <MessageCircle size={15} /> WhatsApp
      </a>
    </div>
  );
}
