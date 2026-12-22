import type { SlugParams } from "@/lib/api";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { congregacionPorSlug, error, usuarioApiSistema } from "@/lib/sesion";

/**
 * Borrado permanente de una congregación con todos sus datos (solo superadministrador).
 * Exige escribir exactamente "borrar permanentemente <slug>".
 */
export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const slug = (await ctx.params).slug;
  const c = await congregacionPorSlug(slug);
  if (!c) return error("Congregación no encontrada", 404);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (b.confirmacion !== `borrar permanentemente ${slug}`) return error(`Escribe exactamente: borrar permanentemente ${slug}`);
  await db.delete(schema.congregaciones).where(eq(schema.congregaciones.id, c.id));
  return NextResponse.json({ ok: true });
}
