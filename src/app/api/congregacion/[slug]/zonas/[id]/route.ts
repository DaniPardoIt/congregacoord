import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaZona } from "@/lib/esquemas";

async function cargar(congregacionId: number, id: number) {
  const [z] = await db
    .select()
    .from(schema.zonas)
    .where(and(eq(schema.zonas.id, id), eq(schema.zonas.congregacionId, congregacionId)));
  return z ?? null;
}

export async function PATCH(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const z = await cargar(u.congregacionId, await leerId(ctx));
  if (!z) return error("Zona no encontrada", 404);
  const b = await validar(req, EsquemaZona);
  if (b instanceof NextResponse) return b;
  const { nombre } = b;
  const [dup] = await db
    .select()
    .from(schema.zonas)
    .where(
      and(eq(schema.zonas.congregacionId, u.congregacionId), eq(schema.zonas.nombre, nombre), ne(schema.zonas.id, z.id)),
    );
  if (dup) return error("Ya existe esa zona");
  const [r] = await db.update(schema.zonas).set({ nombre }).where(eq(schema.zonas.id, z.id)).returning();
  return NextResponse.json(r);
}

export async function DELETE(_req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const z = await cargar(u.congregacionId, await leerId(ctx));
  if (!z) return error("Zona no encontrada", 404);
  const [t] = await db
    .select({ id: schema.territorios.id })
    .from(schema.territorios)
    .where(and(eq(schema.territorios.zonaId, z.id), eq(schema.territorios.congregacionId, u.congregacionId)))
    .limit(1);
  if (t) return error("La zona tiene territorios: muévelos antes de borrarla");
  await db.delete(schema.zonas).where(eq(schema.zonas.id, z.id));
  return NextResponse.json({ ok: true });
}
