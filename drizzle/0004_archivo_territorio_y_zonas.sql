CREATE TABLE "territorio_archivo" (
	"territorio_id" integer PRIMARY KEY NOT NULL,
	"nombre_archivo" text NOT NULL,
	"tipo" text NOT NULL,
	"tamano" integer NOT NULL,
	"datos" "bytea" NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "territorio_archivo" ADD CONSTRAINT "territorio_archivo_territorio_id_territorio_id_fk" FOREIGN KEY ("territorio_id") REFERENCES "public"."territorio"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Zonas: la letra de sus territorios delante del nombre (petición de Dani, 19/12/2026)
UPDATE "zona" AS z SET "nombre" = v.nuevo
FROM (VALUES
	('Imaginalia', 'A Imaginalia'),
	('Cañicas', 'B Cañicas'),
	('Llanos del Águila', 'C Llanos del Águila'),
	('Ntra. Sra. de Cubas', 'D Ntra. Sra. de Cubas'),
	('Estación', 'E Estación'),
	('Industria', 'F Industria'),
	('El Pilar', 'G El Pilar'),
	('Isabel la Católica', 'H Isabel la Católica'),
	('Ayuntamiento', 'I Ayuntamiento'),
	('Centro', 'J Centro'),
	('Negocios Centro', 'K Negocios Centro'),
	('Pueblos', 'P Pueblos')
) AS v(viejo, nuevo)
WHERE z."nombre" = v.viejo
	AND NOT EXISTS (SELECT 1 FROM "zona" o WHERE o."organizacion_id" = z."organizacion_id" AND o."nombre" = v.nuevo);
