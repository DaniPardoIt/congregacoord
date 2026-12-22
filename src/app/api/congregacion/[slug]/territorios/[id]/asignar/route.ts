import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaAsignar } from "@/lib/esquemas";
import { obtenerTerritorio } from "@/lib/territorios";
import { resolverPersona, validarAsignacion } from "@/lib/asignaciones";
import { ErrorNegocio, bloquearPersonaId, bloquearTerritorio, esClaveForanea, esDuplicado } from "@/lib/errores";
import { excedeMaximo } from "@/lib/misTerritorios";
import { hoy } from "@/lib/util";

/** Asigna el territorio a una persona (por nombre; si no existe se crea). */
export async function POST(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("asignar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);
  if (t.enRevision) return error("El territorio está en revisión y no se puede asignar");
  const b = await validar(req, EsquemaAsignar);
  if (b instanceof NextResponse) return b;
  const fechaInicio = b.fechaInicio || hoy();
  const p = await resolverPersona(u.congregacionId, b.persona, true);
  if ("error" in p) return error(p.error);
  try {
    // Bloqueo por territorio: dos asignaciones del mismo territorio se ejecutan en serie.
    // La segunda ve la primera ya confirmada y recibe un 409 claro.
    const a = await db.transaction(async (tx) => {
      await bloquearTerritorio(tx, id);
      await bloquearPersonaId(tx, p.id);
      const tope = await excedeMaximo(tx, u.congregacionId, p.id);
      if (tope) throw new ErrorNegocio(tope);
      const msg = await validarAsignacion(id, fechaInicio, null);
      if (msg) throw new ErrorNegocio(msg);
      const [fila] = await tx
        .insert(schema.asignaciones)
        .values({ congregacionId: u.congregacionId, territorioId: id, personaId: p.id, fechaInicio })
        .returning();
      return fila;
    });
    return NextResponse.json(a, { status: 201 });
  } catch (e) {
    if (e instanceof ErrorNegocio) return error(e.message, e.status);
    if (esDuplicado(e)) return error("El territorio acaba de ser asignado. Recarga la página para verlo.", 409);
    if (esClaveForanea(e)) return error("El publicador se acaba de eliminar. Recarga la página e inténtalo de nuevo.", 409);
    throw e;
  }
}
