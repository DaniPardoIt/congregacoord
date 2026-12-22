import { and, count, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Tx } from "./errores";
import { maxPorPublicador } from "./complementos";

/** Persona vinculada al usuario, o null. */
export async function personaDeUsuario(usuarioId: number): Promise<number | null> {
  const [u] = await db
    .select({ personaId: schema.usuarios.personaId })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.id, usuarioId));
  return u?.personaId ?? null;
}

/** Persona vinculada con la simulación de desarrollo aplicada (si está activa). */
export async function personaVinculada(u: { id: number; simulandoPersona: boolean; personaSimulada: number | null }): Promise<number | null> {
  if (u.simulandoPersona) return u.personaSimulada;
  return personaDeUsuario(u.id);
}

/** Mis territorios activo: complemento Territorios activo y su casilla marcada (ver complementos.ts). */
export { misTerritoriosActivo } from "./complementos";

/** Asignación abierta del territorio (la que está en curso), o null. */
export async function asignacionAbierta(territorioId: number) {
  const [a] = await db
    .select()
    .from(schema.asignaciones)
    .where(and(eq(schema.asignaciones.territorioId, territorioId), isNull(schema.asignaciones.fechaFin)));
  return a ?? null;
}

/** Número de territorios con asignación abierta de un publicador en la congregación. */
export async function abiertasDePersona(tx: Tx, congregacionId: number, personaId: number): Promise<number> {
  const [r] = await tx
    .select({ n: count() })
    .from(schema.asignaciones)
    .where(
      and(
        eq(schema.asignaciones.congregacionId, congregacionId),
        eq(schema.asignaciones.personaId, personaId),
        isNull(schema.asignaciones.fechaFin),
      ),
    );
  return Number(r?.n ?? 0);
}

/**
 * Mensaje de error si el publicador ya tiene el máximo de territorios abiertos, o null.
 * Llamar dentro de una transacción con bloquearPersonaId ya tomado.
 */
export async function excedeMaximo(tx: Tx, congregacionId: number, personaId: number): Promise<string | null> {
  const max = await maxPorPublicador(congregacionId);
  if (max === null) return null;
  const n = await abiertasDePersona(tx, congregacionId, personaId);
  if (n < max) return null;
  return `Este publicador ya tiene ${n} territorio${n === 1 ? "" : "s"} asignado${n === 1 ? "" : "s"} y el máximo es ${max}. Tiene que devolver o cerrar alguno antes.`;
}
