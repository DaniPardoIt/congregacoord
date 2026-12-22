import type { SlugParams } from "@/lib/api";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaPersona } from "@/lib/esquemas";
import { listarPersonas } from "@/lib/territorios";
import { normalizarNombre } from "@/lib/util";
import { ErrorNegocio, bloquearPublicador } from "@/lib/errores";

export async function GET(_req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("editar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  return NextResponse.json(await listarPersonas(u.congregacionId));
}

export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const b = await validar(req, EsquemaPersona);
  if (b instanceof NextResponse) return b;
  const { nombre } = b;
  const norm = normalizarNombre(nombre);
  try {
    // Bloqueo por nombre normalizado: dos altas simultáneas del mismo publicador no crean duplicados
    const p = await db.transaction(async (tx) => {
      await bloquearPublicador(tx, u.congregacionId, norm);
      const [dup] = await tx
        .select()
        .from(schema.personas)
        .where(and(eq(schema.personas.congregacionId, u.congregacionId), eq(schema.personas.nombreNormalizado, norm)));
      if (dup) throw new ErrorNegocio(`Ya existe "${dup.nombre}"`);
      const [fila] = await tx
        .insert(schema.personas)
        .values({ congregacionId: u.congregacionId, nombre, nombreNormalizado: norm })
        .returning();
      return fila;
    });
    return NextResponse.json(p, { status: 201 });
  } catch (e) {
    if (e instanceof ErrorNegocio) return error(e.message, e.status);
    throw e;
  }
}
