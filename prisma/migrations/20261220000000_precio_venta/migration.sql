BEGIN;
CREATE TABLE "PrecioVenta" (
  "fecha" DATE NOT NULL,
  "producto" "Producto" NOT NULL,
  "precioKilo" INTEGER NOT NULL CHECK ("precioKilo" > 0),
  PRIMARY KEY ("fecha", "producto")
);
ALTER TABLE "PrecioVenta" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "PrecioVenta" FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON "PrecioVenta" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON "PrecioVenta" FROM authenticated;
  END IF;
END $$;
COMMIT;
