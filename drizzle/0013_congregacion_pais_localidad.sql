-- País y localidad de cada congregación (nullables: las existentes se completan desde Configuración).
ALTER TABLE "congregacion" ADD COLUMN "pais" text;
ALTER TABLE "congregacion" ADD COLUMN "localidad" text;
