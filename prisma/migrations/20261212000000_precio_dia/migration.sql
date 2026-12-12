CREATE TABLE public."PrecioDia" (
  "id" INTEGER PRIMARY KEY DEFAULT 1 CHECK ("id" = 1),
  "precioKilo" INTEGER NOT NULL CHECK ("precioKilo" > 0),
  "updatedAt" TIMESTAMP(3) NOT NULL
);

ALTER TABLE public."PrecioDia" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PrecioDia" FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public."PrecioDia" FROM anon;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public."PrecioDia" FROM authenticated;
  END IF;
END $$;
