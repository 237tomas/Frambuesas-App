import { randomBytes } from "node:crypto";

export function nuevoCodigoComprobante() {
  return randomBytes(16).toString("base64url");
}

export function imagenComprobanteUrl(id: string) {
  return `/comprobantes/${encodeURIComponent(id)}/imagen`;
}
