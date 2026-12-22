import type { SlugParams } from "@/lib/api";
import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaNuevaAsignacion } from "@/lib/esquemas";
import { obtenerTerritorio } from "@/lib/territorios";
import { resolverPersona, validarAsignacion } from "@/lib/asignaciones";
import { ErrorNegocio, bloquearPersonaId, bloquearTerritorio } from "@/lib/errores";
import { excedeMaximo } from "@/lib/misTerritorios";

/** Añade una asignación al histórico (puede estar cerrada o abierta). */
export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("editar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const b = await validar(req, EsquemaNuevaAsignacion);
  if (b instanceof NextResponse) return b;
  const { territorioId, fechaInicio } = b;
  const fechaFin = b.fechaFin ?? null;
  const t = await obtenerTerritorio(u.congregacionId, territorioId);
  if (!t) return error("Territorio no encontrado", 404);
  const p = await resolverPersona(u.congregacionId, b.persona, true);
  if ("error" in p) return error(p.error);
  try {
    const a = await db.transaction(async (tx) => {
      await bloquearTerritorio(tx, territorioId);
      await bloquearPersonaId(tx, p.id);
      const msg = await validarAsignacion(territorioId, fechaInicio, fechaFin);
      if (msg) throw new ErrorNegocio(msg);
      // Solo las asignaciones abiertas cuentan para el máximo por publicador
      if (fechaFin === null) {
        const tope = await excedeMaximo(tx, u.congregacionId, p.id);
        if (tope) throw new ErrorNegocio(tope);
      }
      const [fila] = await tx
        .insert(schema.asignaciones)
        .values({ congregacionId: u.congregacionId, territorioId, personaId: p.id, fechaInicio, fechaFin })
        .returning();
      return fila;
    });
    return NextResponse.json(a, { status: 201 });
  } catch (e) {
    if (e instanceof ErrorNegocio) return error(e.message, e.status);
    throw e;
  }
}
