ALTER TABLE "congregacion" ADD COLUMN "configuracion" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "congregacion" AS c SET "configuracion" = jsonb_build_object(
	'version', 1,
	'componentes', jsonb_build_object(
		'territorios', jsonb_build_object(
			'activo', cc."activo",
			'config', cc."config" - 'misTerritorios'
		)
	)
) FROM "complemento_config" AS cc WHERE cc."congregacion_id" = c."id" AND cc."complemento" = 'territorios';--> statement-breakpoint
DROP TABLE "complemento_config";
