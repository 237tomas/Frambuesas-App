import { prisma } from "./prisma";

export async function ventasPeriodo(inicio: Date, finExclusivo: Date) {
  const [anteriores, periodo] = await Promise.all([
    prisma.precioVenta.findMany({
      where: { fecha: { lt: inicio }, precioVigente: { not: null } },
      orderBy: { fecha: "desc" },
      distinct: ["producto"],
    }),
    prisma.precioVenta.findMany({
      where: { fecha: { gte: inicio, lt: finExclusivo } },
    }),
  ]);
  return [...anteriores, ...periodo];
}
