import { Producto } from "@/generated/prisma/enums";

export const productos = Object.values(Producto);
export const nombreProducto: Record<Producto, string> = {
  FRAMBUESA: "Frambuesa",
  MORA: "Mora",
  ARANDANO: "Arándano",
  FRUTILLA: "Frutilla",
};
