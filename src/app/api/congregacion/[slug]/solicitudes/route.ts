import type { SlugParams } from "@/lib/api";
import { configTerritorios, exigirTerritorios } from "@/lib/complementos";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaSolicitud } from "@/lib/esquemas";
import { obtenerTerritorio } from "@/lib/territorios";
import { asignacionAbierta, excedeMaximo, misTerritoriosActivo, personaDeUsuario } from "@/lib/misTerritorios";
import { ErrorNegocio, bloquearPersonaId, bloquearTerritorio } from "@/lib/errores";
import { registrarEvento } from "@/lib/limite";

/**
 * Un publicador pide recibir un territorio ("solicitar") o devolver uno que tiene asignado ("devolver").
 * - Con listado: la petición lleva el territorio concreto (de una zona permitida).
 * - Sin listado: la petición va sin territorio y un colaborador o administrador lo asigna a mano.
 * Queda pendiente hasta que un colaborador o superior la resuelva.
 */
export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("leer", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const off = await exigirTerritorios(u.congregacionId);
  if (off) return off;
  if (!(await misTerritoriosActivo(u.congregacionId))) return error("Mis territorios no está activado", 403);
  const personaId = await personaDeUsuario(u.id);
  if (!personaId) return error("Tu usuario no tiene un publicador vinculado", 403);
  const b = await validar(req, EsquemaSolicitud);
  if (b instanceof NextResponse) return b;

  const sol = (await configTerritorios(u.congregacionId)).solicitudes;
  if (b.tipo === "devolver" && b.territorioId == null) return error("Indica el territorio que devuelves");
  if (b.tipo === "solicitar") {
    if (!sol.permitir) return error("Las solicitudes de territorios no están permitidas", 403);
    if (sol.listado && b.territorioId == null) return error("Elige un territorio del listado");
    if (!sol.listado && b.territorioId != null) return error("Ahora mismo no puedes elegir un territorio concreto", 403);
  }

  const t = b.territorioId == null ? null : await obtenerTerritorio(u.congregacionId, b.territorioId);
  if (b.territorioId != null && !t) return error("Territorio no encontrado", 404);
  if (t && b.tipo === "solicitar" && !sol.zonaIds.includes(t.zonaId)) {
    return error("Ese territorio no está en una zona que se pueda pedir", 403);
  }

  try {
    const s = await db.transaction(async (tx) => {
      // Bloqueos en el mismo orden que el resto de rutas: primero territorio, luego publicador
      if (t) await bloquearTerritorio(tx, t.id);
      await bloquearPersonaId(tx, personaId);

      const [pendiente] = t
        ? await tx
            .select({ id: schema.solicitudesTerritorio.id })
            .from(schema.solicitudesTerritorio)
            .where(
              and(
                eq(schema.solicitudesTerritorio.territorioId, t.id),
                eq(schema.solicitudesTerritorio.tipo, b.tipo),
                eq(schema.solicitudesTerritorio.estado, "pendiente"),
              ),
            )
        : await tx
            .select({ id: schema.solicitudesTerritorio.id })
            .from(schema.solicitudesTerritorio)
            .where(
              and(
                isNull(schema.solicitudesTerritorio.territorioId),
                eq(schema.solicitudesTerritorio.personaId, personaId),
                eq(schema.solicitudesTerritorio.tipo, b.tipo),
                eq(schema.solicitudesTerritorio.estado, "pendiente"),
              ),
            );
      if (pendiente) {
        throw new ErrorNegocio(t ? "Ya hay una petición pendiente para este territorio" : "Ya tienes una petición pendiente sin territorio");
      }

      if (t) {
        const abierta = await asignacionAbierta(t.id);
        if (b.tipo === "solicitar") {
          if (t.enRevision) throw new ErrorNegocio("El territorio está en revisión y no se puede solicitar");
          if (abierta) throw new ErrorNegocio("El territorio ya está asignado");
        } else if (!abierta || abierta.personaId !== personaId) {
          throw new ErrorNegocio("Este territorio no está asignado a ti");
        }
      }
      if (b.tipo === "solicitar") {
        const tope = await excedeMaximo(tx, u.congregacionId, personaId);
        if (tope) throw new ErrorNegocio(tope);
      }

      const [fila] = await tx
        .insert(schema.solicitudesTerritorio)
        .values({
          congregacionId: u.congregacionId,
          territorioId: t?.id ?? null,
          usuarioId: u.id,
          personaId,
          tipo: b.tipo,
        })
        .returning({ id: schema.solicitudesTerritorio.id });
      return fila;
    });
    registrarEvento("solicitud_creada", { por: u.id, tipo: b.tipo, territorio: t?.id ?? null });
    return NextResponse.json(s, { status: 201 });
  } catch (e) {
    if (e instanceof ErrorNegocio) return error(e.message, e.status);
    throw e;
  }
}
