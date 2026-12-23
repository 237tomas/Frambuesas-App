BEGIN;
-- Las compras de una fruta conservan el formato original y su historial.
ALTER TABLE "Comprobante"
  ALTER COLUMN "producto" DROP NOT NULL,
  ALTER COLUMN "precioKilo" DROP NOT NULL,
  ADD CONSTRAINT "precio_producto_juntos" CHECK (("producto" IS NULL) = ("precioKilo" IS NULL));

CREATE TABLE "DetalleFruta" (
  "comprobanteId" TEXT NOT NULL REFERENCES "Comprobante"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "producto" "Producto" NOT NULL,
  "kilos" DOUBLE PRECISION NOT NULL CHECK ("kilos" > 0),
  "bandejas" INTEGER NOT NULL CHECK ("bandejas" >= 0),
  "precioKilo" INTEGER NOT NULL CHECK ("precioKilo" > 0),
  "montoTotal" INTEGER NOT NULL CHECK ("montoTotal" > 0),
  PRIMARY KEY ("comprobanteId", "producto")
);
ALTER TABLE "DetalleFruta" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "DetalleFruta" FROM anon, authenticated;
COMMIT;
