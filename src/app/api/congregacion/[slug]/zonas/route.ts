import type { SlugParams } from "@/lib/api";
import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaZona } from "@/lib/esquemas";
import { listarZonas } from "@/lib/territorios";
import { esDuplicado } from "@/lib/errores";

export async function GET(_req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("editar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  return NextResponse.json(await listarZonas(u.congregacionId));
}

export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const b = await validar(req, EsquemaZona);
  if (b instanceof NextResponse) return b;
  const { nombre } = b;
  const [dup] = await db
    .select()
    .from(schema.zonas)
    .where(and(eq(schema.zonas.congregacionId, u.congregacionId), eq(schema.zonas.nombre, nombre)));
  if (dup) return error("Ya existe esa zona");
  try {
    // La restricción zona_congregacion_nombre_uq protege de dos altas simultáneas
    const [z] = await db.insert(schema.zonas).values({ congregacionId: u.congregacionId, nombre }).returning();
    return NextResponse.json(z, { status: 201 });
  } catch (e) {
    if (esDuplicado(e)) return error("Ya existe esa zona");
    throw e;
  }
}
