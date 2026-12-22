import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaEditarTerritorio } from "@/lib/esquemas";
import { obtenerTerritorio } from "@/lib/territorios";

export async function PATCH(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);
  const b = await validar(req, EsquemaEditarTerritorio);
  if (b instanceof NextResponse) return b;
  const cambios: Partial<typeof schema.territorios.$inferInsert> = {};

  if (b.codigo !== undefined) {
    const codigo = b.codigo;
    const [dup] = await db
      .select({ id: schema.territorios.id })
      .from(schema.territorios)
      .where(
        and(
          eq(schema.territorios.congregacionId, u.congregacionId),
          eq(schema.territorios.codigo, codigo),
          ne(schema.territorios.id, id),
        ),
      );
    if (dup) return error(`Ya existe el territorio ${codigo}`);
    cambios.codigo = codigo;
  }
  if (b.nombre !== undefined) cambios.nombre = b.nombre;
  if (b.informacionAdicional !== undefined) cambios.informacionAdicional = b.informacionAdicional;
  if (b.zonaId !== undefined) {
    const zonaId = b.zonaId;
    const [z] = await db
      .select()
      .from(schema.zonas)
      .where(and(eq(schema.zonas.id, zonaId), eq(schema.zonas.congregacionId, u.congregacionId)));
    if (!z) return error("Zona no válida");
    cambios.zonaId = zonaId;
  }
  if (b.enRevision !== undefined) {
    const enRevision = b.enRevision;
    if (enRevision) {
      const [abierta] = await db
        .select({ id: schema.asignaciones.id })
        .from(schema.asignaciones)
        .where(and(eq(schema.asignaciones.territorioId, id), isNull(schema.asignaciones.fechaFin)));
      if (abierta) return error("Está asignado: devuélvelo antes de ponerlo en revisión");
    }
    cambios.enRevision = enRevision;
  }
  if (Object.keys(cambios).length === 0) return error("Nada que cambiar");
  const [r] = await db.update(schema.territorios).set(cambios).where(eq(schema.territorios.id, id)).returning();
  return NextResponse.json(r);
}

export async function DELETE(_req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);
  await db.delete(schema.territorios).where(eq(schema.territorios.id, id));
  return NextResponse.json({ ok: true });
}
