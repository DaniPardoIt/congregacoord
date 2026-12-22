import { count, eq, asc } from "drizzle-orm";
import { db, schema } from "@/db";
import { normalizarConfiguracion } from "@/lib/complementos";

/** Lista de congregaciones con sus recuentos. Solo la usa el superadministrador (ver sesion.ts). */
export async function listarCongregaciones() {
  const filas = await db.select({ id: schema.congregaciones.id, nombre: schema.congregaciones.nombre, slug: schema.congregaciones.slug }).from(schema.congregaciones).orderBy(asc(schema.congregaciones.nombre));
  return Promise.all(filas.map(async (c) => ({ ...c, ...(await recuentos(c.id)) })));
}

/** Cuántos datos tiene una congregación (para la pantalla de borrado). */
export async function recuentos(congregacionId: number) {
  const [[t], [p], [u], [z]] = await Promise.all([
    db.select({ n: count() }).from(schema.territorios).where(eq(schema.territorios.congregacionId, congregacionId)),
    db.select({ n: count() }).from(schema.personas).where(eq(schema.personas.congregacionId, congregacionId)),
    db.select({ n: count() }).from(schema.usuarios).where(eq(schema.usuarios.congregacionId, congregacionId)),
    db.select({ n: count() }).from(schema.zonas).where(eq(schema.zonas.congregacionId, congregacionId)),
  ]);
  return { territorios: t.n, publicadores: p.n, usuarios: u.n, zonas: z.n };
}

/** Configuración inicial de una congregación nueva: los complementos con sus valores por defecto. */
export function configuracionInicial() {
  return normalizarConfiguracion({});
}
