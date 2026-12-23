import { Producto } from "@/generated/prisma/enums";

export const productos = Object.values(Producto);
export const nombreProducto: Record<Producto, string> = {
  FRAMBUESA: "Frambuesa",
  MORA: "Mora",
  ARANDANO: "Arándano",
  FRUTILLA: "Frutilla",
};

export type LineaFruta = {
  producto: Producto;
  kilos: number;
  bandejas: number;
  precioKilo: number;
  montoTotal: number;
};

export const camposFruta = {
  producto: true, kilos: true, bandejas: true, precioKilo: true, montoTotal: true,
  detalles: true,
} as const;

type Compra = Omit<LineaFruta, "producto" | "precioKilo"> & {
  producto: Producto | null;
  precioKilo: number | null;
  detalles: LineaFruta[];
};

export function porFruta(compra: Compra): LineaFruta[] {
  if (compra.producto === null || compra.precioKilo === null) return compra.detalles;
  const { producto, precioKilo, kilos, bandejas, montoTotal } = compra;
  return [{ producto, precioKilo, kilos, bandejas, montoTotal }];
}

export function frutasCompra(compra: Compra) {
  return porFruta(compra).map(f => nombreProducto[f.producto]).join(" + ");
}
