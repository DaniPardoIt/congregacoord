-- Aprobado por Dani (2026-12-21). Permite pedir un territorio sin listado.
ALTER TABLE "solicitud_territorio" ALTER COLUMN "territorio_id" DROP NOT NULL;
