import { camposFruta } from "@/lib/productos";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const PAGE_SIZE = 10;

export async function getComprobantePage(filtros: Prisma.ComprobanteWhereInput, page: number, papelera = false) {
  const where = { ...filtros, anuladoEn: papelera ? { not: null } : null };
  const readPage = (number: number) => prisma.comprobante.findMany({
    where,
    orderBy: [papelera ? { anuladoEn: "desc" } : { createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE,
    skip: (number - 1) * PAGE_SIZE,
    select: {
      id: true, revision: true, anuladoEn: true, clienteId: true, createdAt: true, ...camposFruta,
      folio: true, pagadoEn: true, metodoPago: true, fechaProgramada: true,
    },
  });

  // La primera página siempre es válida, incluso si el filtro no devuelve filas.
  const [totalItems, firstPage] = await Promise.all([
    prisma.comprobante.count({ where }),
    page === 1 ? readPage(1) : null,
  ]);
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const comprobantes = firstPage ?? await readPage(safePage);
  return { comprobantes, totalItems, totalPages, safePage };
}
