import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaEditarAsignacion } from "@/lib/esquemas";
import { resolverPersona, validarAsignacion } from "@/lib/asignaciones";

async function cargar(congregacionId: number, id: number) {
  const [a] = await db
    .select()
    .from(schema.asignaciones)
    .where(and(eq(schema.asignaciones.id, id), eq(schema.asignaciones.congregacionId, congregacionId)));
  return a ?? null;
}

/** Corrige persona o fechas de una asignación. */
export async function PATCH(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("editar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const a = await cargar(u.congregacionId, await leerId(ctx));
  if (!a) return error("Asignación no encontrada", 404);
  const b = await validar(req, EsquemaEditarAsignacion);
  if (b instanceof NextResponse) return b;
  const fechaInicio = b.fechaInicio ?? a.fechaInicio;
  const fechaFin = b.fechaFin !== undefined ? b.fechaFin : a.fechaFin;
  let personaId = a.personaId;
  let personaEliminada = a.personaEliminada;
  if (b.persona !== undefined) {
    const p = await resolverPersona(u.congregacionId, b.persona, true);
    if ("error" in p) return error(p.error);
    personaId = p.id;
    personaEliminada = null;
  }
  const msg = await validarAsignacion(a.territorioId, fechaInicio, fechaFin, a.id);
  if (msg) return error(msg);
  const [r] = await db
    .update(schema.asignaciones)
    .set({ fechaInicio, fechaFin, personaId, personaEliminada })
    .where(eq(schema.asignaciones.id, a.id))
    .returning();
  return NextResponse.json(r);
}

export async function DELETE(_req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("editar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const a = await cargar(u.congregacionId, await leerId(ctx));
  if (!a) return error("Asignación no encontrada", 404);
  await db.delete(schema.asignaciones).where(eq(schema.asignaciones.id, a.id));
  return NextResponse.json({ ok: true });
}
