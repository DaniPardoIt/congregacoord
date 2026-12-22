import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { compararCodigo, diasEntre, semaforo, type Semaforo } from "./util";
import { configTerritorios } from "./complementos";

import { NOMBRE_ESTADO, type Estado } from "./estados";
export { NOMBRE_ESTADO, type Estado };

export type FilaTerritorio = {
  id: number;
  codigo: string;
  nombre: string | null;
  zonaId: number;
  zona: string;
  estado: Estado;
  fechaRef: string | null;
  personaRef: string | null;
  personaRefId: number | null;
  dias: number | null;
  semaforo: Semaforo | null;
  informacionAdicional: string | null;
};

export async function cargarCongregacion(congregacionId: number) {
  const [org] = await db
    .select()
    .from(schema.congregaciones)
    .where(eq(schema.congregaciones.id, congregacionId))
    .limit(1);
  if (!org) throw new Error("Congregación no encontrada");
  return org;
}

/** Calcula estado, fecha y persona de referencia y semáforo de cada territorio de la congregación. */
export async function listarTerritorios(congregacionId: number): Promise<FilaTerritorio[]> {
  const cfg = await configTerritorios(congregacionId);
  const ts = await db
    .select({
      id: schema.territorios.id,
      codigo: schema.territorios.codigo,
      nombre: schema.territorios.nombre,
      zonaId: schema.territorios.zonaId,
      zona: schema.zonas.nombre,
      enRevision: schema.territorios.enRevision,
      ultimaCompletadaPrevia: schema.territorios.ultimaCompletadaPrevia,
      informacionAdicional: schema.territorios.informacionAdicional,
    })
    .from(schema.territorios)
    .innerJoin(schema.zonas, eq(schema.zonas.id, schema.territorios.zonaId))
    .where(eq(schema.territorios.congregacionId, congregacionId));

  const asigs = await db
    .select({
      territorioId: schema.asignaciones.territorioId,
      personaId: schema.asignaciones.personaId,
      persona: schema.personas.nombre,
      personaEliminada: schema.asignaciones.personaEliminada,
      fechaInicio: schema.asignaciones.fechaInicio,
      fechaFin: schema.asignaciones.fechaFin,
    })
    .from(schema.asignaciones)
    .leftJoin(schema.personas, eq(schema.personas.id, schema.asignaciones.personaId))
    .where(eq(schema.asignaciones.congregacionId, congregacionId))
    .orderBy(asc(schema.asignaciones.fechaInicio));

  // Última asignación de cada territorio (por fecha de inicio)
  const ultima = new Map<number, (typeof asigs)[number]>();
  for (const a of asigs) ultima.set(a.territorioId, a);

  return ts
    .map((t): FilaTerritorio => {
      const u = ultima.get(t.id);
      let estado: Estado;
      let fechaRef: string | null = null;
      if (u && !u.fechaFin) {
        estado = "asignado";
        fechaRef = u.fechaInicio;
      } else if (t.enRevision) {
        estado = "revision";
        fechaRef = u ? (u.fechaFin ?? u.fechaInicio) : t.ultimaCompletadaPrevia;
      } else if (u || t.ultimaCompletadaPrevia) {
        estado = "disponible";
        fechaRef = u?.fechaFin ?? t.ultimaCompletadaPrevia;
      } else {
        estado = "nunca";
      }
      const dias = fechaRef ? diasEntre(fechaRef) : null;
      return {
        id: t.id,
        codigo: t.codigo,
        nombre: t.nombre,
        zonaId: t.zonaId,
        zona: t.zona,
        estado,
        fechaRef,
        personaRef: u?.persona ?? u?.personaEliminada ?? null,
        personaRefId: u?.personaId ?? null,
        dias,
        semaforo: estado === "asignado" && dias !== null ? semaforo(dias, cfg.semaforo.diasAviso, cfg.semaforo.diasCaducado) : null,
        informacionAdicional: t.informacionAdicional,
      };
    })
    .sort((a, b) => a.zona.localeCompare(b.zona, "es") || compararCodigo(a.codigo, b.codigo));
}

export async function listarZonas(congregacionId: number) {
  return db
    .select()
    .from(schema.zonas)
    .where(eq(schema.zonas.congregacionId, congregacionId))
    .orderBy(asc(schema.zonas.nombre));
}

export async function listarPersonas(congregacionId: number) {
  return db
    .select({ id: schema.personas.id, nombre: schema.personas.nombre })
    .from(schema.personas)
    .where(eq(schema.personas.congregacionId, congregacionId))
    .orderBy(asc(schema.personas.nombre));
}

export async function obtenerTerritorio(congregacionId: number, id: number) {
  const [t] = await db
    .select()
    .from(schema.territorios)
    .where(and(eq(schema.territorios.congregacionId, congregacionId), eq(schema.territorios.id, id)))
    .limit(1);
  return t ?? null;
}
