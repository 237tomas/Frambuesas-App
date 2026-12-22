import { PDFiumLibrary } from "@hyzyla/pdfium/inline";
import sharp from "sharp";

const ancho = 1080;
let motor: Promise<PDFiumLibrary> | undefined;

export async function generarImagenComprobante(pdf: Uint8Array, formato: "png" | "jpg") {
  motor ??= PDFiumLibrary.init({ disableBase64Warning: true }).catch((error) => {
    motor = undefined;
    throw error;
  });
  const documento = await (await motor).loadDocument(pdf);
  try {
    // Los originales históricos pueden tener más de una página.
    const partes: Uint8Array[] = [];
    let alto = 0;
    for (const pagina of documento.pages()) {
      try {
        const { originalWidth, originalHeight } = pagina.getOriginalSize();
        const height = Math.round(ancho * originalHeight / originalWidth);
        alto += height;
        if (!Number.isFinite(alto) || height < 1 || alto > 16000) {
          throw new Error("Dimensiones de comprobante fuera de rango");
        }
        const imagen = await pagina.render({ width: ancho, height, transparent: false });
        partes.push(imagen.data);
      } finally {
        pagina.close();
      }
    }
    const imagen = sharp(partes.length === 1 ? partes[0] : Buffer.concat(partes), {
      raw: { width: ancho, height: alto, channels: 4 },
    }).flatten({ background: "white" });
    if (formato === "png") {
      return imagen.png({ palette: true, colours: 128, compressionLevel: 9, dither: 0 }).toBuffer();
    }
    const jpg = await imagen.jpeg({ quality: 82 }).toBuffer();
    return jpg.length <= 200_000 ? jpg : imagen.jpeg({ quality: 74, mozjpeg: true }).toBuffer();
  } finally {
    documento.destroy();
  }
}
