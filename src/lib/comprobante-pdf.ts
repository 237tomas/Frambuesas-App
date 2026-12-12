import { CHILE_TIME_ZONE } from "./timezone";
import { kg } from "./pago";
import { formatCLP } from "./comprobante-ui";
import { type datosPago, fechaPago, medios } from "./estado-pago";
import PDFDocument from "pdfkit";

type ComprobantePdfInput = {
  registroPago: ReturnType<typeof datosPago>;
  folio: string;
  fechaIso: string;
  clienteNombre: string;
  clienteRut: string;
  kilos: number;
  bruto: number;
  tara: number;
  bandejas: number;
  gramosBandeja: number;
  precioKilo: number;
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
    .text("Frambuesas", margen + 35, 25, { continued: true })
    .fillColor(rojo).text("App");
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
    const altoNombre = doc.font(negrita).fontSize(16).heightOfString(input.clienteNombre, texto);
    doc.font(normal).fontSize(14);
    const altoNotas = notas ? 38 + doc.heightOfString(notas, texto) : 0;
    const altoContacto = contacto ? 30 + doc.heightOfString(contacto, texto) : 0;
    const alto = 500 + altoNombre + altoNotas + altoContacto;
    doc.addPage({
      size: [ancho, Math.min(alto, 1200)],
      margins: { top: margen, left: margen, right: margen, bottom: 16 },
    });

    dibujarMarca(doc);
    doc.font(negrita).fontSize(15).fillColor(tinta)
      .text("Comprobante de entrega de frambuesas", margen, 61);
    doc.font(normal).fontSize(12).fillColor(gris)
      .text("Folio " + input.folio, margen, 85)
      .text(fecha, margen, 102);

    const centro = { width: contenido, align: "center" as const };
    doc.roundedRect(margen, 130, contenido, 108, 14).fill("#FFF0F4");
    doc.font(negrita).fontSize(13).fillColor(rojo)
      .text(input.registroPago.pagadoEn ? "Total pagado" : "Total a pagar", margen, 144, centro)
      .fontSize(34).text(formatCLP(input.montoTotal), margen, 165, centro);
    doc.font(normal).fontSize(14).fillColor(tinta)
      .text(kg(input.kilos) + " × " + formatCLP(input.precioKilo) + "/kg", margen, 211, centro);

    doc.font(negrita).fontSize(12).fillColor(rojo).text("PRODUCTOR", margen, 259);
    doc.fontSize(16).fillColor(tinta).text(input.clienteNombre, margen, 279, texto);
    doc.font(normal).fontSize(13).fillColor(gris).text("RUT " + input.clienteRut);
    const inicio = doc.y + 22;
    doc.font(negrita).fontSize(12).fillColor(rojo).text("PESAJE", margen, inicio);

    function fila(y: number, etiqueta: string, valor: string, destacar = false) {
      doc.font(destacar ? negrita : normal).fontSize(14).fillColor(destacar ? tinta : gris)
        .text(etiqueta, margen, y);
      doc.font(negrita).fillColor(tinta).text(valor, margen, y, { width: contenido, align: "right" });
    }

    fila(inicio + 24, "Peso bruto", kg(input.bruto));
    fila(inicio + 50, "Bandejas entregadas", input.bandejas
      ? input.bandejas + " × " + input.gramosBandeja + " g"
      : "0 bandejas");
    fila(inicio + 76, "Descuento por bandejas", kg(input.tara));
    doc.moveTo(margen, inicio + 100).lineTo(ancho - margen, inicio + 100).stroke("#DDDDE4");
    fila(inicio + 113, "Peso neto", kg(input.kilos), true);

    const pago = input.registroPago;
    const estado = pago.modalidadPago === "INMEDIATO"
      ? "Pago inmediato · " + medios[pago.metodoPago]
      : "Transferencia bancaria pendiente al emitir\nSábado " + fechaPago(pago.fechaProgramada);
    doc.font(negrita).fontSize(13).fillColor(rojo).text(estado, margen, doc.y + 18, texto);

    if (notas) {
      doc.font(negrita).fontSize(12).fillColor(rojo).text("OBSERVACIONES", margen, doc.y + 20);
      doc.font(normal).fontSize(14).fillColor(tinta).text(notas, margen, doc.y + 6, texto);
    }
    if (contacto) {
      doc.font(normal).fontSize(14).fillColor(gris);
      if (doc.y + 20 + altoContacto > doc.page.height) doc.addPage();
      doc.text(contacto, margen, doc.y + 20, { ...texto, align: "center" });
    }
    doc.end();
  });
}
