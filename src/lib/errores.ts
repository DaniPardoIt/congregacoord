import { sql } from "drizzle-orm";
import type { db } from "@/db";

/** Transacción de Drizzle (la misma forma que usa db.transaction). */
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Código de error de Postgres (p. ej. 23505 unicidad, 23503 clave foránea). Drizzle lo envuelve en `cause`. */
export function codigoPg(e: unknown): string | undefined {
  let x: unknown = e;
  for (let i = 0; i < 4 && x && typeof x === "object"; i++) {
    const code = (x as { code?: unknown }).code;
    if (typeof code === "string") return code;
    x = (x as { cause?: unknown }).cause;
  }
  return undefined;
}

export const esDuplicado = (e: unknown) => codigoPg(e) === "23505";
export const esClaveForanea = (e: unknown) => codigoPg(e) === "23503";

/**
 * Error de negocio lanzado dentro de una transacción: revierte la transacción
 * y la ruta lo convierte en la respuesta de error indicada.
 */
export class ErrorNegocio extends Error {
  constructor(
    mensaje: string,
    readonly status = 400,
  ) {
    super(mensaje);
  }
}

/**
 * Bloqueo transaccional (pg_advisory_xact_lock): dos operaciones sobre el mismo territorio o
 * publicador se ejecutan en serie. Se libera solo al terminar la transacción.
 * No requiere migración ni columnas nuevas.
 */
export async function bloquearClave(tx: Tx, clave: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${clave}))`);
}

export const bloquearTerritorio = (tx: Tx, territorioId: number) => bloquearClave(tx, `territorio:${territorioId}`);

export const bloquearPublicador = (tx: Tx, congregacionId: number, nombreNormalizado: string) =>
  bloquearClave(tx, `publicador:${congregacionId}:${nombreNormalizado}`);

/** Bloqueo por publicador (id): el tope por publicador se comprueba y se cambia en serie. */
export const bloquearPersonaId = (tx: Tx, personaId: number) => bloquearClave(tx, `persona-id:${personaId}`);
