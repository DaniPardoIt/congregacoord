import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { normalizarNombre } from "@/lib/util";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Error de negocio al vincular: su mensaje se muestra tal cual al administrador. */
export class ErrorVinculo extends Error {}

/**
 * Un publicador con usuario vinculado usa el nombre del usuario: guarda ese nombre en la persona.
 * Con `personaId` null crea la persona nueva. Devuelve el id de la persona.
 * Lanza ErrorVinculo si ya existe otro publicador de la congregación con ese nombre.
 */
export async function nombrarPersona(
  tx: Tx,
  congregacionId: number,
  nombre: string,
  personaId: number | null,
): Promise<number> {
  const norm = normalizarNombre(nombre);
  const condiciones = [eq(schema.personas.congregacionId, congregacionId), eq(schema.personas.nombreNormalizado, norm)];
  if (personaId !== null) condiciones.push(ne(schema.personas.id, personaId));
  const [dup] = await tx.select({ nombre: schema.personas.nombre }).from(schema.personas).where(and(...condiciones));
  if (dup)
    throw new ErrorVinculo(`Ya existe el publicador "${dup.nombre}". Selecciónalo en la lista o fusiona los duplicados.`);

  if (personaId === null) {
    const [p] = await tx
      .insert(schema.personas)
      .values({ congregacionId, nombre, nombreNormalizado: norm })
      .returning({ id: schema.personas.id });
    return p.id;
  }
  await tx.update(schema.personas).set({ nombre, nombreNormalizado: norm }).where(eq(schema.personas.id, personaId));
  return personaId;
}
