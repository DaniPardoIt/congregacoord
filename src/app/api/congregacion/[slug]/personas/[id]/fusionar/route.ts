import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaFusionar } from "@/lib/esquemas";
import { normalizarNombre } from "@/lib/util";

/**
 * Pasa todas las asignaciones de esta persona a otra (por nombre) y borra esta.
 * Si esta persona tiene usuario vinculado y la otra no, el vínculo pasa a la otra.
 * Si ambas tienen usuario, no se fusionan: hay que desvincular uno antes.
 */
export async function POST(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("gestionar", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const origenId = await leerId(ctx);
  const b = await validar(req, EsquemaFusionar);
  if (b instanceof NextResponse) return b;
  const destinoNombre = b.destino;
  const [origen] = await db
    .select()
    .from(schema.personas)
    .where(and(eq(schema.personas.id, origenId), eq(schema.personas.congregacionId, u.congregacionId)));
  if (!origen) return error("Publicador no encontrado", 404);
  const [destino] = await db
    .select()
    .from(schema.personas)
    .where(
      and(
        eq(schema.personas.congregacionId, u.congregacionId),
        eq(schema.personas.nombreNormalizado, normalizarNombre(destinoNombre)),
      ),
    );
  if (!destino) return error(`No existe el publicador "${destinoNombre}"`);
  if (destino.id === origen.id) return error("Elige otro publicador");
  const [usuarioOrigen] = await db
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.personaId, origen.id));
  const [usuarioDestino] = await db
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.personaId, destino.id));
  if (usuarioOrigen && usuarioDestino)
    return error("Los dos publicadores tienen un usuario vinculado: desvincula uno antes de fusionarlas");
  await db.transaction(async (tx) => {
    // El vínculo se mueve antes de borrar la persona origen (si no, quedaría sin vincular)
    if (usuarioOrigen)
      await tx.update(schema.usuarios).set({ personaId: destino.id }).where(eq(schema.usuarios.id, usuarioOrigen.id));
    await tx
      .update(schema.asignaciones)
      .set({ personaId: destino.id })
      .where(and(eq(schema.asignaciones.personaId, origen.id), eq(schema.asignaciones.congregacionId, u.congregacionId)));
    await tx.delete(schema.personas).where(eq(schema.personas.id, origen.id));
  });
  return NextResponse.json({ ok: true, destinoId: destino.id });
}
