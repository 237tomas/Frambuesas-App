import { z } from "zod";
import { Producto } from "@/generated/prisma/enums";
import type { Comprobante, DetalleFruta } from "@/generated/prisma/client";
import { diaChile, sabadoPago } from "./estado-pago";
import { chileDateToUtc, getChileDateParts } from "./timezone";
import { isoDia } from "./semana-pagos";
import { cotizarCompra, leerKilos, type Tarifas } from "./pago";
import { nombreProducto, porFruta, type LineaFruta } from "./productos";

export const pagos = {
  EFECTIVO: "Inmediato · Efectivo",
  TRANSFERENCIA: "Inmediato · Transferencia",
  SABADO: "Sábado · Transferencia pendiente",
  PAGADO: "Sábado · Transferencia pagada",
  HISTORICO: "Sin información de pago",
};
const fila = z.object({ producto: z.enum(Producto), kilos: z.string(), bandejas: z.string() });
export const esquemaEdicion = z.object({
  fecha: z.iso.date(), clienteId: z.string().min(1), pago: z.enum(Object.keys(pagos) as (keyof typeof pagos)[]),
  observaciones: z.string(), gramos: z.string(), netos: z.boolean(),
  filas: z.array(fila).min(1), precios: z.partialRecord(z.enum(Producto), z.string()),
});
export type Edicion = z.infer<typeof esquemaEdicion>;
type Original = Comprobante & { detalles: DetalleFruta[] };

export function datosIniciales(c: Original): Edicion {
  const lineas = porFruta(c);
  const pesajes = z.array(z.object({
    producto: z.enum(Producto), kilos: z.number(), bandejas: z.number(),
  })).min(1).nullable().parse(c.pesajes);
  return {
    fecha: isoDia(diaChile(c.createdAt)), clienteId: c.clienteId,
    pago: c.modalidadPago === "SABADO" ? (c.pagadoEn ? "PAGADO" : "SABADO") : c.metodoPago ?? "HISTORICO",
    observaciones: c.observaciones ?? "", gramos: String(c.gramosBandeja),
    netos: !pesajes,
    filas: (pesajes ?? lineas).map(({ producto, kilos, bandejas }) => ({
      producto, kilos: String(kilos), bandejas: String(bandejas),
    })),
    precios: Object.fromEntries(lineas.map(l => [l.producto, String(l.precioKilo)])),
  };
}

export function fechaCorregida(fecha: string, original: Date, ahora: Date) {
  if (!/^[1-9]\d{3}-/.test(fecha) || !z.iso.date().safeParse(fecha).success || fecha > isoDia(diaChile(ahora))) return null;
  if (fecha === isoDia(diaChile(original))) return original;
  const [year, month, day] = fecha.split("-").map(Number);
  const { hour, minute, second } = getChileDateParts(original);
  let instante = chileDateToUtc(year, month, day, hour, minute, second);
  if (isoDia(diaChile(instante)) !== fecha) instante = chileDateToUtc(year, month, day, 1, minute, second);
  return instante > ahora ? ahora : instante;
}

export function corregirPago(opcion: Edicion["pago"], fecha: Date, pagado: Date | null, ahora: Date) {
  if (opcion === "HISTORICO") return {
    modalidadPago: null, metodoPago: null, pagadoEn: null, fechaProgramada: null,
  };
  if (opcion === "SABADO" || opcion === "PAGADO") return {
    modalidadPago: "SABADO" as const, fechaProgramada: sabadoPago(fecha),
    metodoPago: opcion === "PAGADO" ? "TRANSFERENCIA" as const : null,
    pagadoEn: opcion === "PAGADO" ? pagado ?? ahora : null,
  };
  return { modalidadPago: "INMEDIATO" as const, metodoPago: opcion, pagadoEn: fecha, fechaProgramada: null };
}

const entero = (s = "") => /^\d+$/.test(s) && Number(s) <= 2147483647 ? Number(s) : NaN;

export function calcularEdicion(d: Edicion, originales: LineaFruta[] = []) {
  const filas = d.filas.map(f => ({
    producto: f.producto, kilos: leerKilos(f.kilos), bandejas: entero(f.bandejas),
  }));
  const gramosBandeja = filas.some(f => f.bandejas > 0) ? entero(d.gramos) : 0;
  const tarifas: Tarifas = {};
  for (const f of filas) {
    tarifas[f.producto] = { precioKilo: entero(d.precios[f.producto]), modoPrecio: "personalizado" };
  }
  const bandejas = filas.reduce((s, f) => s + f.bandejas, 0);
  if (!Number.isInteger(bandejas) || bandejas > 2147483647 || (bandejas && !(gramosBandeja > 0))) return null;

  // Los históricos ya tienen la tara descontada. Conservar incluso importes y precisiones anteriores.
  if (d.netos) {
    if (!filas.length || new Set(filas.map(f => f.producto)).size !== filas.length) return null;
    const lineas: LineaFruta[] = [];
    for (const f of filas) {
      const precioKilo = tarifas[f.producto]!.precioKilo;
      if (!(precioKilo > 0) || !(f.kilos > 0)) return null;
      const anterior = originales.find(l => l.producto === f.producto && l.kilos === f.kilos);
      if (!anterior && !Number.isInteger(f.kilos * 10)) return null;
      const montoTotal = anterior?.precioKilo === precioKilo ? anterior.montoTotal
        : Math.round(Math.round(f.kilos * 1000) * precioKilo / 1000);
      if (montoTotal < 1 || montoTotal > 2147483647) return null;
      lineas.push({ ...f, precioKilo, montoTotal });
    }
    const montoTotal = lineas.reduce((s, l) => s + l.montoTotal, 0);
    const kilos = lineas.reduce((s, l) => s + Math.round(l.kilos * 1000), 0) / 1000;
    if (montoTotal > 2147483647) return null;
    return { kilos, montoTotal, lineas, bandejas, gramosBandeja, bruto: null, pesajes: [] };
  }
  const { grupos, totales, pago } = cotizarCompra(filas, gramosBandeja, tarifas);
  if (!pago || totales.kilos === undefined) return null;
  const lineas = grupos.map(g => ({
    producto: g.producto, precioKilo: g.precioKilo, bandejas: g.bandejas,
    kilos: g.pago!.kilos, montoTotal: g.pago!.montoTotal,
  }));
  return { ...pago, lineas, bandejas, gramosBandeja, bruto: totales.kilos, pesajes: filas };
}

export function cambiosEdicion(a: Edicion, b: Edicion) {
  function resumen(d: Edicion) {
    return {
      Fecha: d.fecha, Pago: pagos[d.pago], "Peso por bandeja": d.gramos + " g",
      Pesajes: d.filas.map(f => nombreProducto[f.producto] + " · " + f.kilos + (d.netos ? " kg netos" : " kg brutos") + " · Bandejas " + f.bandejas).join(", "),
      Precios: [...new Set(d.filas.map(f => f.producto))].map(p => nombreProducto[p] + " $" + d.precios[p] + "/kg").join(", "),
      Observaciones: d.observaciones || "Sin observaciones",
    };
  }
  const antes = resumen(a), despues = resumen(b);
  const campos = Object.keys(antes) as (keyof typeof antes)[];
  return campos.filter(k => antes[k] !== despues[k]).map(k => k + " · " + antes[k] + " → " + despues[k]);
}
