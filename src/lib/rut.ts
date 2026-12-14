// Se admiten puntos de separación, guion opcional y K en ambos casos.
export const rutPattern = /^(?:[0-9]{1,8}|[0-9]{1,3}\.[0-9]{3}|[0-9]{1,2}\.[0-9]{3}\.[0-9]{3})-?[0-9Kk]$/;

// Formatear al terminar la edición para permitir escribir y borrar el guion.
export function formatRut(value: string): string {
  const limpio = value.toUpperCase().replace(/[.\s]/g, "");
  const partes = /^(\d{1,8})-?([\dK])$/.exec(limpio);
  if (!partes) return limpio;
  return partes[1].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "-" + partes[2];
}
