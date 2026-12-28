BEGIN;
ALTER TABLE "Comprobante" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "pesajes" JSONB;

CREATE TABLE "EdicionComprobante" (
  "comprobanteId" TEXT NOT NULL REFERENCES "Comprobante"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "revision" INTEGER NOT NULL,
  "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "anterior" JSONB NOT NULL,
  "cambios" TEXT[] NOT NULL,
  PRIMARY KEY ("comprobanteId", "revision")
);
ALTER TABLE "EdicionComprobante" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EdicionComprobante" FROM anon, authenticated;
COMMIT;
