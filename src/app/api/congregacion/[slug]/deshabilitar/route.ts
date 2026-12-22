import type { SlugParams } from "@/lib/api";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { congregacionPorSlug, error, usuarioApiSistema } from "@/lib/sesion";

/**
 * Deshabilitar o volver a habilitar una congregación (solo superadministrador).
 * Mientras está deshabilitada, solo entra el superadministrador. Deshabilitar exige escribir "deshabilitar <slug>".
 */
export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const slug = (await ctx.params).slug;
  const c = await congregacionPorSlug(slug);
  if (!c) return error("Congregación no encontrada", 404);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const habilitar = b.accion === "habilitar";
  if (!habilitar && b.confirmacion !== `deshabilitar ${slug}`) return error(`Escribe exactamente: deshabilitar ${slug}`);

  const [fila] = await db
    .select({ configuracion: schema.congregaciones.configuracion })
    .from(schema.congregaciones)
    .where(eq(schema.congregaciones.id, c.id));
  const conf: Record<string, unknown> = { ...((fila?.configuracion ?? {}) as Record<string, unknown>) };
  if (habilitar) delete conf.deshabilitada;
  else conf.deshabilitada = true;
  await db.update(schema.congregaciones).set({ configuracion: conf }).where(eq(schema.congregaciones.id, c.id));
  return NextResponse.json({ ok: true, deshabilitada: !habilitar });
}
