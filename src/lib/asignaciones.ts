import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { esFechaValida, normalizarNombre } from "./util";
import { bloquearPublicador } from "@/lib/errores";

/**
 * Comprueba que una asignación [inicio, fin) no se solape con otras del mismo territorio
 * y que solo haya una abierta. Devuelve un mensaje de error o null.
 */
export async function validarAsignacion(
  territorioId: number,
  inicio: string,
  fin: string | null,
  excluirId?: number,
): Promise<string | null> {
  if (!esFechaValida(inicio)) return "Fecha de inicio no válida";
  if (fin !== null && !esFechaValida(fin)) return "Fecha de fin no válida";
  if (fin !== null && fin < inicio) return "La fecha de fin no puede ser anterior a la de inicio";

  const otras = await db
    .select()
    .from(schema.asignaciones)
    .where(
      excluirId
        ? and(eq(schema.asignaciones.territorioId, territorioId), ne(schema.asignaciones.id, excluirId))
        : eq(schema.asignaciones.territorioId, territorioId),
    );
  for (const o of otras) {
    if (fin === null && o.fechaFin === null) return "El territorio ya tiene una asignación abierta";
    // Rangos semiabiertos [inicio, fin): una puede empezar el mismo día que acaba la anterior
    const finA = fin ?? "9999-12-31";
    const finB = o.fechaFin ?? "9999-12-31";
    const vacioA = fin !== null && fin === inicio;
    const vacioB = o.fechaFin !== null && o.fechaFin === o.fechaInicio;
    if (vacioA || vacioB) {
      // Asignaciones de un solo día: solo chocan si caen dentro de otra
      const dia = vacioA ? inicio : o.fechaInicio;
      const [ini, f] = vacioA ? [o.fechaInicio, finB] : [inicio, finA];
      if (dia > ini && dia < f) return "Se solapa con otra asignación del territorio";
      continue;
    }
    if (inicio < finB && o.fechaInicio < finA) return "Se solapa con otra asignación del territorio";
  }
  return null;
}

/** Busca una persona por nombre (exacto o normalizado); si no existe y se permite, la crea. */
export async function resolverPersona(
  congregacionId: number,
  nombre: string,
  crear: boolean,
): Promise<{ id: number } | { error: string }> {
  const limpio = nombre.trim().replace(/\s+/g, " ");
  if (!limpio) return { error: "Indica el publicador" };
  const norm = normalizarNombre(limpio);
  const [p] = await db
    .select({ id: schema.personas.id })
    .from(schema.personas)
    .where(and(eq(schema.personas.congregacionId, congregacionId), eq(schema.personas.nombreNormalizado, norm)))
    .limit(1);
  if (p) return p;
  if (!crear) return { error: `No existe el publicador "${limpio}"` };
  // Bloqueo por nombre normalizado: dos creaciones simultáneas del mismo publicador no crean duplicados.
  // Tras el bloqueo se vuelve a comprobar, porque la otra operación pudo crearlo mientras tanto.
  return db.transaction(async (tx) => {
    await bloquearPublicador(tx, congregacionId, norm);
    const [ya] = await tx
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(and(eq(schema.personas.congregacionId, congregacionId), eq(schema.personas.nombreNormalizado, norm)))
      .limit(1);
    if (ya) return ya;
    const [nueva] = await tx
      .insert(schema.personas)
      .values({ congregacionId, nombre: limpio, nombreNormalizado: norm })
      .returning({ id: schema.personas.id });
    return nueva;
  });
}
