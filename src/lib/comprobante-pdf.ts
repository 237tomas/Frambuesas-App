import { isDemo } from "./demo";
import type { LineaFruta } from "./productos";
import { nombreProducto } from "./productos";
import { CHILE_TIME_ZONE } from "./timezone";
import { kg, kgPagables, type PesajeProducto } from "./pago";
import { formatCLP } from "./comprobante-ui";
import { fechaPago, medios } from "./estado-pago";
import PDFDocument from "pdfkit";

type ComprobantePdfInput = {
  registroPago: Pick<import("@/generated/prisma/client").Comprobante, "modalidadPago" | "metodoPago" | "pagadoEn" | "fechaProgramada">;
  lineas: LineaFruta[];
  folio: string;
  fechaIso: string;
  clienteNombre: string;
  clienteRut: string;
  bruto: number | null;
  pesajes: PesajeProducto[];
  bandejas: number;
  gramosBandeja: number;
  montoTotal: number;
  observaciones: string | null;
};

const ancho = 360;
const margen = 22;
const contenido = ancho - 2 * margen;
const tinta = "#202234";
const gris = "#55596B";
const rojo = "#CB1748";
const normal = "Helvetica";
const negrita = "Helvetica-Bold";

function dibujarMarca(doc: PDFKit.PDFDocument) {
  doc.save().translate(margen, 16).scale(0.82);
  doc.path("M18 11Q7 12 6 2Q16 1 18 11M18 11Q19 0 31 1Q29 11 18 11").fill("#258662");
  doc.lineWidth(1.3);
  for (const [x, y, radio] of [
    [9, 16, 6.4], [27, 16, 6.4], [18, 15, 6.4],
    [12, 25, 6.7], [24, 25, 6.7], [18, 33, 6],
  ]) {
    doc.circle(x, y, radio).fillAndStroke("#DC164E", "white");
  }
  doc.restore();
  doc.font(negrita).fontSize(18).fillColor(tinta)
    .text("Tuttifrut", margen + 35, 25, { continued: true })
    .fillColor(rojo).text(isDemo ? "App (DEMO)" : "App");
}

export function generarComprobantePdfBuffer(
  input: ComprobantePdfInput,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const fecha = new Date(input.fechaIso).toLocaleString("es-CL", {
      timeZone: CHILE_TIME_ZONE,
      dateStyle: "long",
      timeStyle: "short",
      hour12: false,
    });
    const negocio = process.env.COMPROBANTE_NEGOCIO?.trim();
    const telefono = process.env.COMPROBANTE_TELEFONO?.trim();
    const contacto = negocio && telefono ? [negocio, telefono].join("\n") : "";
    const notas = input.observaciones?.trim();
    const texto = { width: contenido, lineGap: 2 };
    const pago = input.registroPago;
    const estado = pago.pagadoEn && pago.metodoPago
      ? (pago.modalidadPago === "INMEDIATO" ? "Pago inmediato" : "Pagado") + " · " + medios[pago.metodoPago]
      : pago.fechaProgramada
        ? "Transferencia bancaria pendiente al emitir\nSábado " + fechaPago(pago.fechaProgramada)
        : "Sin información de pago";
    const rut = "RUT " + input.clienteRut;
    const altoTexto = (valor: string, fuente: string, tamano: number, opciones = texto) =>
      doc.font(fuente).fontSize(tamano).heightOfString(valor, opciones);

    const margenInferior = 16;
    const mixta = input.lineas.length > 1;
    const pesoPagable = input.bruto === null ? kg : kgPagables;
    const desglose = input.lineas.map(l =>
      `${nombreProducto[l.producto]} · ${pesoPagable(l.kilos)} × ${formatCLP(l.precioKilo)}/kg = ${formatCLP(l.montoTotal)}`
    ).join("\n");
    const extra = mixta ? altoTexto(desglose, normal, 12) - 16 : 0;
    const inicio = 279 + extra + altoTexto(input.clienteNombre, negrita, 16)
      + altoTexto(rut, normal, 13, { width: contenido, lineGap: 0 }) + 22;
    const detalle = input.pesajes.length > 1
      ? input.pesajes.map(({ kilos, bandejas, producto }, i) =>
          `Pesaje ${i + 1}${mixta ? " · " + nombreProducto[producto] : ""} · ${kg(kilos)} brutos · ${bandejas} ${bandejas === 1 ? "bandeja" : "bandejas"}`
        ).join("\n")
      : "";
    const yDetalle = inicio + 22;
    const resumen = detalle ? yDetalle + altoTexto(detalle, normal, 12) - 10 : inicio;
    const yBandejas = resumen + (mixta ? 24 : 50);
    const ySeparador = yBandejas + 24;
    const yNeto = ySeparador + 13;
    const yEstado = yNeto + (input.lineas.length - 1) * 22 + altoTexto("Peso neto", negrita, 14, { width: contenido, lineGap: 0 }) + 18;
    let fin = yEstado + altoTexto(estado, negrita, 13);
    const yTituloNotas = fin + 20;
    const yNotas = yTituloNotas + altoTexto("OBSERVACIONES", negrita, 12, { width: contenido, lineGap: 0 }) + 6;
    if (notas) fin = yNotas + altoTexto(notas, normal, 14);
    const yContacto = fin + 20;
    if (contacto) fin = yContacto + altoTexto(contacto, normal, 14);

    doc.addPage({
      size: [ancho, Math.ceil(fin + margenInferior)],
      margins: { top: margen, left: margen, right: margen, bottom: margenInferior },
    });

    dibujarMarca(doc);
    doc.font(negrita).fontSize(15).fillColor(tinta)
      .text("Comprobante de entrega · " + (mixta ? "Varias frutas" : nombreProducto[input.lineas[0].producto]), margen, 61);
    doc.font(normal).fontSize(12).fillColor(gris)
      .text("Folio " + input.folio, margen, 85)
      .text(fecha, margen, 102);

    const centro = { width: contenido, align: "center" as const };
    doc.roundedRect(margen, 130, contenido, 108 + extra, 14).fill("#FFF0F4");
    doc.font(negrita).fontSize(13).fillColor(rojo)
      .text(pago.pagadoEn ? "Total pagado" : pago.fechaProgramada ? "Total a pagar" : "Total", margen, 144, centro)
      .fontSize(34).text(formatCLP(input.montoTotal), margen, 165, centro);
    const primera = input.lineas[0];
    doc.font(normal).fontSize(mixta ? 12 : 14).fillColor(tinta)
      .text(mixta ? desglose : pesoPagable(primera.kilos) + " × " + formatCLP(primera.precioKilo) + "/kg",
        margen, 211, { ...centro, lineGap: 2 });
    doc.font(negrita).fontSize(12).fillColor(rojo).text("PRODUCTOR", margen, 259 + extra);
    doc.fontSize(16).fillColor(tinta).text(input.clienteNombre, margen, 279 + extra, texto);
    doc.font(normal).fontSize(13).fillColor(gris).text(rut, margen);
    doc.font(negrita).fontSize(12).fillColor(rojo).text("PESAJE", margen, inicio);

    function fila(y: number, etiqueta: string, valor: string, destacar = false) {
      doc.font(destacar ? negrita : normal).fontSize(14).fillColor(destacar ? tinta : gris)
        .text(etiqueta, margen, y);
      doc.font(negrita).fillColor(tinta).text(valor, margen, y, { width: contenido, align: "right" });
    }

    if (detalle) doc.font(normal).fontSize(12).fillColor(gris).text(detalle, margen, yDetalle, texto);
    if (!mixta && input.bruto !== null) fila(resumen + 24, "Peso bruto", kg(input.bruto));
    fila(yBandejas, "Bandejas entregadas", String(input.bandejas));
    doc.moveTo(margen, ySeparador).lineTo(ancho - margen, ySeparador).stroke("#DDDDE4");
    input.lineas.forEach((linea, i) => {
      const etiqueta = mixta ? "Peso neto · " + nombreProducto[linea.producto] : "Peso neto";
      fila(yNeto + i * 22, etiqueta, pesoPagable(linea.kilos), true);
    });

    doc.font(negrita).fontSize(13).fillColor(rojo).text(estado, margen, yEstado, texto);

    if (notas) {
      doc.font(negrita).fontSize(12).fillColor(rojo).text("OBSERVACIONES", margen, yTituloNotas);
      doc.font(normal).fontSize(14).fillColor(tinta).text(notas, margen, yNotas, texto);
    }
    if (contacto) {
      doc.font(normal).fontSize(14).fillColor(gris)
        .text(contacto, margen, yContacto, { ...texto, align: "center" });
    }
    doc.end();
  });
}
