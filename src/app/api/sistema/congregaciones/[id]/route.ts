import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiSistema } from "@/lib/sesion";
import { leerId, validar, type IdParams } from "@/lib/api";
import { EsquemaRenombrarCongregacion, EsquemaConfirmarBorrado } from "@/lib/esquemas";
import { recuentos } from "@/lib/congregaciones";
import { errorSlug, normalizarSlug } from "@/lib/slug";

async function cargar(id: number) {
  const [c] = await db.select().from(schema.congregaciones).where(eq(schema.congregaciones.id, id));
  return c ?? null;
}

/** Solo el superadministrador real. */
export async function GET(_req: Request, ctx: IdParams) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const c = await cargar(await leerId(ctx));
  if (!c) return error("Congregación no encontrada", 404);
  return NextResponse.json({ id: c.id, nombre: c.nombre, slug: c.slug, ...(await recuentos(c.id)) });
}

/**
 * Renombrar. El slug (identificador de la URL) solo cambia si se envía en el cuerpo;
 * al cambiarlo, se normaliza y debe ser único y no reservado.
 */
export async function PATCH(req: Request, ctx: IdParams) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const c = await cargar(await leerId(ctx));
  if (!c) return error("Congregación no encontrada", 404);
  const b = await validar(req, EsquemaRenombrarCongregacion);
  if (b instanceof NextResponse) return b;

  const cambios: { nombre: string; slug?: string } = { nombre: b.nombre };
  if (b.slug !== undefined) {
    const slug = normalizarSlug(b.slug);
    const motivo = errorSlug(slug);
    if (motivo) return error(motivo);
    if (slug !== c.slug) {
      const [ocupado] = await db
        .select({ id: schema.congregaciones.id })
        .from(schema.congregaciones)
        .where(and(eq(schema.congregaciones.slug, slug), ne(schema.congregaciones.id, c.id)))
        .limit(1);
      if (ocupado) return error("Ya existe otra congregación con ese identificador", 409);
      cambios.slug = slug;
    }
  }

  try {
    const [r] = await db
      .update(schema.congregaciones)
      .set(cambios)
      .where(eq(schema.congregaciones.id, c.id))
      .returning({ id: schema.congregaciones.id, nombre: schema.congregaciones.nombre, slug: schema.congregaciones.slug });
    return NextResponse.json(r);
  } catch (e) {
    if (typeof e === "object" && e && (e as { code?: string }).code === "23505")
      return error("Ya existe otra congregación con ese identificador", 409);
    throw e;
  }
}

/**
 * Borrado: elimina la congregación y, en cascada, todos sus datos. Exige escribir el nombre exacto.
 */
export async function DELETE(req: Request, ctx: IdParams) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const id = await leerId(ctx);
  const c = await cargar(id);
  if (!c) return error("Congregación no encontrada", 404);
  const b = await validar(req, EsquemaConfirmarBorrado);
  if (b instanceof NextResponse) return b;
  if (b.confirmacion.trim() !== c.nombre) return error("El nombre escrito no coincide", 400);
  await db.delete(schema.congregaciones).where(eq(schema.congregaciones.id, c.id));
  return NextResponse.json({ ok: true });
}
