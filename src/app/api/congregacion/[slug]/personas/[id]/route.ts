import { NextResponse } from "next/server";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaPersona } from "@/lib/esquemas";
import { normalizarNombre } from "@/lib/util";

async function cargar(congregacionId: number, id: number) {
  const [p] = await db
    .select()
    .from(schema.personas)
    .where(and(eq(schema.personas.id, id), eq(schema.personas.congregacionId, congregacionId)));
  return p ?? null;
}

export async function PATCH(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const p = await cargar(u.congregacionId, await leerId(ctx));
  if (!p) return error("Publicador no encontrado", 404);
  // Con usuario vinculado, el nombre lo toma del usuario: se cambia en Usuarios
  const [vinculado] = await db
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.personaId, p.id));
  if (vinculado) return error("El nombre lo toma del usuario vinculado: cámbialo en Usuarios", 409);
  const b = await validar(req, EsquemaPersona);
  if (b instanceof NextResponse) return b;
  const { nombre } = b;
  const norm = normalizarNombre(nombre);
  const [dup] = await db
    .select()
    .from(schema.personas)
    .where(
      and(
        eq(schema.personas.congregacionId, u.congregacionId),
        eq(schema.personas.nombreNormalizado, norm),
        ne(schema.personas.id, p.id),
      ),
    );
  if (dup) return error(`Ya existe "${dup.nombre}". Si es el mismo publicador, usa "Fusionar".`);
  const [r] = await db
    .update(schema.personas)
    .set({ nombre, nombreNormalizado: norm })
    .where(eq(schema.personas.id, p.id))
    .returning();
  return NextResponse.json(r);
}

/**
 * Elimina la persona. Sus asignaciones se conservan en el historial de forma anónima:
 * persona_eliminada guarda "Publicador eliminado nº {id}" (el id no se reutiliza), nunca el nombre.
 */
export async function DELETE(_req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const p = await cargar(u.congregacionId, await leerId(ctx));
  if (!p) return error("Publicador no encontrado", 404);
  const borrado = await db.transaction(async (tx) => {
    // Bloquea la fila del publicador: una asignación nueva a la vez espera o falla, y no puede quedar sin etiqueta
    const [fila] = await tx.select({ id: schema.personas.id }).from(schema.personas).where(eq(schema.personas.id, p.id)).for("update");
    if (!fila) return false;
    await tx
      .update(schema.asignaciones)
      .set({ personaEliminada: `Publicador eliminado nº ${p.id}` })
      .where(eq(schema.asignaciones.personaId, p.id));
    await tx.delete(schema.personas).where(eq(schema.personas.id, p.id));
    return true;
  });
  if (!borrado) return error("Publicador no encontrado", 404);
  return NextResponse.json({ ok: true });
}
