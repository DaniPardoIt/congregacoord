import type { SlugParams } from "@/lib/api";
import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaNuevoTerritorio } from "@/lib/esquemas";
import { listarTerritorios } from "@/lib/territorios";
import { esDuplicado } from "@/lib/errores";

export async function GET(_req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("editar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  return NextResponse.json(await listarTerritorios(u.congregacionId));
}

export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const b = await validar(req, EsquemaNuevoTerritorio);
  if (b instanceof NextResponse) return b;
  const { codigo, zonaId } = b;
  const [zona] = await db
    .select()
    .from(schema.zonas)
    .where(and(eq(schema.zonas.id, zonaId), eq(schema.zonas.congregacionId, u.congregacionId)));
  if (!zona) return error("Elige una zona");
  const [existe] = await db
    .select({ id: schema.territorios.id })
    .from(schema.territorios)
    .where(and(eq(schema.territorios.congregacionId, u.congregacionId), eq(schema.territorios.codigo, codigo)));
  if (existe) return error(`Ya existe el territorio ${codigo}`);
  try {
    // La restricción territorio_congregacion_codigo_uq protege de dos altas simultáneas
    const [t] = await db
      .insert(schema.territorios)
      .values({
        congregacionId: u.congregacionId,
        zonaId,
        codigo,
        nombre: b.nombre ?? null,
        informacionAdicional: b.informacionAdicional ?? null,
      })
      .returning();
    return NextResponse.json(t, { status: 201 });
  } catch (e) {
    if (esDuplicado(e)) return error(`Ya existe el territorio ${codigo}`);
    throw e;
  }
}
