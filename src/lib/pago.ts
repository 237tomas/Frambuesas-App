export function leerKilos(valor: string): number {
  const texto = valor.trim();
  if (!/^(?:\d+|\d*[.,]\d{1,3})$/.test(texto)) return NaN;
  return Number(texto.replace(",", "."));
}

export type Pesaje = { kilos: number; bandejas: number };

export function sumarPesajes(pesajes: Pesaje[], gramosBandeja: number) {
  let gramosBrutos = 0;
  let bandejas = 0;
  for (const [indice, fila] of pesajes.entries()) {
    const gramos = Math.round(fila.kilos * 1000);
    const numero = indice + 1;
    if (!Number.isSafeInteger(gramos) || gramos <= 0 || gramos / 1000 !== fila.kilos)
      return { error: `Pesaje ${numero} · Ingresa kilos positivos con hasta 3 decimales.` };
    if (!Number.isInteger(fila.bandejas) || fila.bandejas < 0)
      return { error: `Pesaje ${numero} · Ingresa una cantidad entera de bandejas desde cero.` };
    if (gramos <= fila.bandejas * gramosBandeja)
      return { error: `Pesaje ${numero} · El peso bruto debe superar el de las bandejas.` };
    gramosBrutos += gramos;
    bandejas += fila.bandejas;
  }
  if (!pesajes.length || !Number.isSafeInteger(gramosBrutos) || bandejas > 2147483647)
    return { error: "Revisa los totales de los pesajes." };
  return { kilos: gramosBrutos / 1000, bandejas };
}

export function calcularPeso(bruto: number, bandejas: number, gramos: number) {
  const gramosBrutos = Math.round(bruto * 1000);
  const tara = bandejas * gramos;
  const gramosNetos = gramosBrutos - tara;
  if (
    !Number.isSafeInteger(gramosBrutos) ||
    gramosBrutos / 1000 !== bruto ||
    !Number.isInteger(bandejas) ||
    bandejas < 0 ||
    bandejas > 2147483647 ||
    !Number.isInteger(gramos) ||
    (bandejas > 0 ? gramos <= 0 : gramos !== 0) ||
    gramosNetos <= 0
  )
    return null;
  // Una décima de kilo son 100 g. Cortar después de descontar la tara.
  const neto = Math.trunc(gramosNetos / 100) * 100;
  return { neto, tara };
}

export function calcularPago(
  bruto: number,
  bandejas: number,
  gramos: number,
  precio: number,
) {
  const peso = calcularPeso(bruto, bandejas, gramos);
  if (!peso) return null;
  const { neto, tara } = peso;
  const producto = neto * precio;
  const montoTotal = Math.round(producto / 1000);
  if (
    !Number.isInteger(precio) ||
    precio <= 0 ||
    !Number.isSafeInteger(producto) ||
    montoTotal < 1 ||
    montoTotal > 2147483647
  )
    return null;
  return { kilos: neto / 1000, tara: tara / 1000, montoTotal };
}

export function kg(value: number) {
  return value.toLocaleString("es-CL", { maximumFractionDigits: 3 }) + " kg";
}

export function kgPagables(value: number) {
  return value.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " kg";
}
