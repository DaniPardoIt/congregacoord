import { exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaResolverSolicitud } from "@/lib/esquemas";
import { obtenerTerritorio } from "@/lib/territorios";
import { asignacionAbierta, excedeMaximo } from "@/lib/misTerritorios";
import { validarAsignacion } from "@/lib/asignaciones";
import { ErrorNegocio, bloquearPersonaId, bloquearTerritorio, esClaveForanea, esDuplicado } from "@/lib/errores";
import { hoy } from "@/lib/util";
import { registrarEvento } from "@/lib/limite";

/**
 * Resuelve una petición de un publicador.
 * - aprobar: con territorio, cambia la asignación. Sin territorio, no: hay que asignarlo a mano.
 * - asignar: solo para peticiones sin territorio. Asigna el territorio elegido al publicador de la petición y la aprueba en la misma transacción.
 * - atender: solo para peticiones sin territorio, una vez asignado a mano; la marca como aprobada.
 * - rechazar: cualquier petición.
 */
export async function PATCH(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("asignar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  const id = await leerId(ctx);
  const [s] = await db
    .select()
    .from(schema.solicitudesTerritorio)
    .where(and(eq(schema.solicitudesTerritorio.id, id), eq(schema.solicitudesTerritorio.congregacionId, u.congregacionId)));
  if (!s) return error("Petición no encontrada", 404);
  if (s.estado !== "pendiente") return error("Esta petición ya está resuelta", 409);
  const b = await validar(req, EsquemaResolverSolicitud);
  if (b instanceof NextResponse) return b;

  const asignar = b.accion === "asignar";
  if (asignar) {
    if (s.tipo !== "solicitar") return error("Solo se pueden asignar peticiones de territorio");
    if (s.territorioId !== null) return error("Esta petición ya tiene territorio: apruébala");
  }

  const ahora = new Date();
  const rechazar = b.accion === "rechazar";
  const atender = b.accion === "atender";
  try {
    await db.transaction(async (tx) => {
      // "asignar" usa el territorio elegido; el resto, el de la petición (si no hay, se bloquea el publicador)
      const territorioDestino: number | null = asignar ? b.territorioId : s.territorioId;
      if (territorioDestino !== null) await bloquearTerritorio(tx, territorioDestino);
      else await bloquearPersonaId(tx, s.personaId);
      // Cambio de estado condicional: solo si la petición sigue pendiente.
      // Si otro colaborador la resolvió antes, esta actualización no afecta a ninguna fila y se revierte todo.
      const [resuelta] = await tx
        .update(schema.solicitudesTerritorio)
        .set({ estado: rechazar ? "rechazada" : "aprobada", resueltoPor: u.id, resueltoEn: ahora })
        .where(and(eq(schema.solicitudesTerritorio.id, s.id), eq(schema.solicitudesTerritorio.estado, "pendiente")))
        .returning({ id: schema.solicitudesTerritorio.id });
      if (!resuelta) throw new ErrorNegocio("Esta petición ya está resuelta", 409);
      if (rechazar) return;

      if (territorioDestino === null) {
        if (!atender) throw new ErrorNegocio("Esta petición no tiene territorio: asígnalo a mano y márcala como atendida");
        return;
      }
      if (atender) throw new ErrorNegocio("Esta petición tiene territorio: apruébala para asignarlo");

      const t = await obtenerTerritorio(u.congregacionId, territorioDestino);
      if (!t) throw new ErrorNegocio("Territorio no encontrado", 404);
      const abierta = await asignacionAbierta(t.id);
      const fecha = hoy();

      if (s.tipo === "solicitar") {
        if (t.enRevision) throw new ErrorNegocio("El territorio está en revisión: no se puede asignar");
        if (abierta) throw new ErrorNegocio("El territorio ya está asignado");
        await bloquearPersonaId(tx, s.personaId);
        const tope = await excedeMaximo(tx, u.congregacionId, s.personaId);
        if (tope) throw new ErrorNegocio(tope);
        const msg = await validarAsignacion(t.id, fecha, null);
        if (msg) throw new ErrorNegocio(msg);
        await tx.insert(schema.asignaciones).values({
          congregacionId: u.congregacionId,
          territorioId: t.id,
          personaId: s.personaId,
          fechaInicio: fecha,
        });
      } else {
        if (!abierta || abierta.personaId !== s.personaId) {
          throw new ErrorNegocio("El territorio ya no está asignado a ese publicador");
        }
        if (abierta.fechaInicio > fecha) {
          throw new ErrorNegocio("La asignación empieza en el futuro: no se puede devolver hoy");
        }
        const [cerrada] = await tx
          .update(schema.asignaciones)
          .set({ fechaFin: fecha })
          .where(and(eq(schema.asignaciones.id, abierta.id), isNull(schema.asignaciones.fechaFin)))
          .returning({ id: schema.asignaciones.id });
        if (!cerrada) throw new ErrorNegocio("El territorio ya no está asignado a ese publicador");
      }
    });
  } catch (e) {
    if (e instanceof ErrorNegocio) return error(e.message, e.status);
    if (esDuplicado(e) || esClaveForanea(e)) {
      return error("No se pudo aprobar: el territorio ha cambiado. Revísalo y vuelve a intentarlo.", 409);
    }
    throw e;
  }
  registrarEvento(rechazar ? "solicitud_rechazada" : "solicitud_resuelta", { por: u.id, id: s.id, tipo: s.tipo, accion: b.accion });
  return NextResponse.json({ ok: true });
}
