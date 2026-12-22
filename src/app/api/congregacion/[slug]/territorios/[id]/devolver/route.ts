import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, puede, usuarioApiCongregacion } from "@/lib/sesion";
import { personaDeUsuario } from "@/lib/misTerritorios";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaDevolver } from "@/lib/esquemas";
import { obtenerTerritorio } from "@/lib/territorios";
import { validarAsignacion } from "@/lib/asignaciones";
import { ErrorNegocio, bloquearTerritorio } from "@/lib/errores";
import { hoy } from "@/lib/util";

/**
 * Cierra la asignación abierta con la fecha de fin indicada (hoy por defecto).
 * Un colaborador o administrador puede cerrar cualquiera; un publicador solo la suya (devolución autónoma).
 */
export async function POST(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("leer", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const t = await obtenerTerritorio(u.congregacionId, id);
  if (!t) return error("Territorio no encontrado", 404);
  const b = await validar(req, EsquemaDevolver);
  if (b instanceof NextResponse) return b;
  const fechaFin = b.fechaFin || hoy();
  const gestiona = puede(u.rol, "asignar");
  const persona = gestiona ? null : await personaDeUsuario(u.id);
  if (!gestiona && persona === null) return error("No tienes asignado este territorio", 403);
  try {
    const a = await db.transaction(async (tx) => {
      // Bloqueo por territorio: la lectura y el cierre ocurren después de que otra operación confirme
      await bloquearTerritorio(tx, id);
      const [abierta] = await db
        .select()
        .from(schema.asignaciones)
        .where(
          and(
            eq(schema.asignaciones.territorioId, id),
            eq(schema.asignaciones.congregacionId, u.congregacionId),
            isNull(schema.asignaciones.fechaFin),
          ),
        );
      if (!abierta) throw new ErrorNegocio("El territorio no está asignado");
      if (persona !== null && abierta.personaId !== persona) throw new ErrorNegocio("No tienes asignado este territorio", 403);
      const msg = await validarAsignacion(id, abierta.fechaInicio, fechaFin, abierta.id);
      if (msg) throw new ErrorNegocio(msg);
      // Solo cierra si sigue abierta: si otra devolución llegó antes, no se sobrescribe la fecha
      const [fila] = await tx
        .update(schema.asignaciones)
        .set({ fechaFin })
        .where(and(eq(schema.asignaciones.id, abierta.id), isNull(schema.asignaciones.fechaFin)))
        .returning();
      if (!fila) throw new ErrorNegocio("El territorio ya no está asignado. Recarga la página.", 409);
      return fila;
    });
    return NextResponse.json(a);
  } catch (e) {
    if (e instanceof ErrorNegocio) return error(e.message, e.status);
    throw e;
  }
}
