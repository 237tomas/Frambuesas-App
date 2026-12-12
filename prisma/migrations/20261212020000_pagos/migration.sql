CREATE TYPE "ModalidadPago" AS ENUM ('INMEDIATO', 'SABADO');
CREATE TYPE "MetodoPago" AS ENUM ('EFECTIVO', 'TRANSFERENCIA');

ALTER TABLE "Comprobante"
  ADD COLUMN "modalidadPago" "ModalidadPago",
  ADD COLUMN "metodoPago" "MetodoPago",
  ADD COLUMN "fechaProgramada" DATE,
  ADD COLUMN "pagadoEn" TIMESTAMP(3),
  ADD CONSTRAINT "Comprobante_pago_valido" CHECK (
    ("metodoPago" IS NULL) = ("pagadoEn" IS NULL) AND
    CASE "modalidadPago"
      WHEN 'INMEDIATO' THEN "pagadoEn" IS NOT NULL AND "fechaProgramada" IS NULL
      WHEN 'SABADO' THEN ("metodoPago" IS NULL OR "metodoPago" = 'TRANSFERENCIA')
        AND "fechaProgramada" IS NOT NULL AND EXTRACT(DOW FROM "fechaProgramada") = 6
      ELSE "pagadoEn" IS NULL AND "fechaProgramada" IS NULL
    END
  );

CREATE INDEX "Comprobante_pagadoEn_fechaProgramada_clienteId_idx"
  ON "Comprobante" ("pagadoEn", "fechaProgramada", "clienteId");
