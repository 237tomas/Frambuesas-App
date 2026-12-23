BEGIN;
ALTER TABLE "PrecioVenta" ADD COLUMN "precioVigente" INTEGER CHECK ("precioVigente" > 0);

-- Iniciar la vigencia hoy sin recalcular días históricos pendientes.
WITH calendario AS (
  SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Santiago')::date AS hoy
)
INSERT INTO "PrecioVenta" ("fecha", "producto", "precioKilo", "precioVigente")
SELECT DISTINCT ON ("producto") hoy, "producto", "precioKilo", "precioKilo"
FROM "PrecioVenta", calendario
WHERE "fecha" <= hoy
ORDER BY "producto", "fecha" DESC
ON CONFLICT ("fecha", "producto") DO UPDATE SET "precioVigente" = EXCLUDED."precioVigente";
COMMIT;
