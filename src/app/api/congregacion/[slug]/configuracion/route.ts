import type { SlugParams } from "@/lib/api";
import { NextResponse } from "next/server";
import { z } from "zod";
import { usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { ConfigTerritoriosSchema, ConflictoConfiguracion, guardarConfiguracion, leerConfiguracion } from "@/lib/complementos";

/**
 * Configuración global (un solo Guardar). La configuración de Territorios solo se envía y valida
 * si el complemento queda activo; si está desactivado, se conserva la guardada.
 * `version` es la marca que devolvió la lectura: si cambió, se rechaza para no pisar a otro administrador.
 */
const EsquemaConfiguracion = z
  .object({
    nombre: z.string({ error: "Nombre: se esperaba texto" }).trim().min(1, "Indica el nombre").max(120, "Nombre: máximo 120 caracteres"),
    pais: z.string({ error: "País: se esperaba texto" }).trim().min(1, "Indica el país").max(80, "País: máximo 80 caracteres"),
    localidad: z.string({ error: "Localidad: se esperaba texto" }).trim().min(1, "Indica la localidad").max(80, "Localidad: máximo 80 caracteres"),
    version: z.string({ error: "Falta la versión de la configuración" }).min(1, "Falta la versión de la configuración").max(64),
    territorios: z
      .object({
        activo: z.boolean(),
        config: ConfigTerritoriosSchema.optional(),
      })
      .strict(),
  })
  .strict()
  .refine((d) => !d.territorios.activo || d.territorios.config !== undefined, {
    message: "Falta la configuración de Territorios",
    path: ["territorios"],
  });

export async function PUT(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("admin", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const b = await validar(req, EsquemaConfiguracion);
  if (b instanceof NextResponse) return b;

  // Nombre, país y localidad: solo los cambia el superadministrador (el resto ve el valor sin poder editarlo)
  if (u.rolReal !== "superadmin") {
    const actual = await leerConfiguracion(u.congregacionId);
    if (b.nombre !== actual.nombre || b.pais !== (actual.pais ?? "") || b.localidad !== (actual.localidad ?? "")) {
      return NextResponse.json({ error: "Solo un administrador del sistema puede modificar el nombre, el país y la localidad" }, { status: 403 });
    }
  }

  let slug = "";
  try {
    slug = await guardarConfiguracion(u.congregacionId, {
      nombre: b.nombre,
      pais: b.pais,
      localidad: b.localidad,
      version: b.version,
      territorios: b.territorios,
    });
  } catch (e) {
    if (e instanceof ConflictoConfiguracion) return NextResponse.json({ error: e.message }, { status: 409 });
    throw e;
  }
  return NextResponse.json({ ok: true, slug });
}
