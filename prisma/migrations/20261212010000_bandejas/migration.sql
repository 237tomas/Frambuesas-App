CREATE TABLE public."PesoBandeja" (
  "id" INTEGER PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
  "gramos" INTEGER NOT NULL CHECK ("gramos" > 0)
);
ALTER TABLE public."PesoBandeja" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PesoBandeja" FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public."PesoBandeja" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public."PesoBandeja" FROM authenticated;
  END IF;
END $$;

ALTER TABLE public."Comprobante"
  ADD COLUMN "bandejas" INTEGER NOT NULL DEFAULT 0 CHECK ("bandejas" >= 0),
  ADD COLUMN "gramosBandeja" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "tara_valida" CHECK (
    ("bandejas" = 0 AND "gramosBandeja" = 0) OR
    ("bandejas" > 0 AND "gramosBandeja" > 0)
  );
