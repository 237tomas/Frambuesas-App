BEGIN;
-- CreateTable
CREATE TABLE "VentaDiaria" (
    "fecha" DATE NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VentaDiaria_pkey" PRIMARY KEY ("fecha")
);

-- CreateTable
CREATE TABLE "FrutaVenta" (
    "fecha" DATE NOT NULL,
    "producto" "Producto" NOT NULL,
    "orden" INTEGER NOT NULL,
    "bandejas" INTEGER NOT NULL,
    "gramosNetos" INTEGER NOT NULL,
    "precioKilo" INTEGER NOT NULL,

    CONSTRAINT "FrutaVenta_pkey" PRIMARY KEY ("fecha","producto")
);

-- CreateIndex
CREATE INDEX "FrutaVenta_producto_fecha_idx" ON "FrutaVenta"("producto", "fecha");

-- AddForeignKey
ALTER TABLE "FrutaVenta" ADD CONSTRAINT "FrutaVenta_fecha_fkey" FOREIGN KEY ("fecha") REFERENCES "VentaDiaria"("fecha") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "VentaDiaria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FrutaVenta" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "VentaDiaria", "FrutaVenta" FROM anon, authenticated;
COMMIT;
