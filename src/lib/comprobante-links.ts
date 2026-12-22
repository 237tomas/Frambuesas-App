export function imagenComprobanteUrl(id: string) {
  return `/comprobantes/${encodeURIComponent(id)}/imagen`;
}
