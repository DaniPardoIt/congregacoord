import type { SlugParams } from "@/lib/api";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaNuevoUsuario } from "@/lib/esquemas";
import { registrarEvento } from "@/lib/limite";
import { ErrorVinculo, nombrarPersona } from "@/lib/vinculos";
import { esClaveForanea, esDuplicado } from "@/lib/errores";

/**
 * Da de alta un email en la congregación del administrador: esa cuenta de Google podrá entrar.
 * Opcionalmente vincula una persona existente, o crea una persona nueva con el texto indicado
 * (en la misma transacción). Nunca crea una persona que ya existe con ese nombre.
 */
export async function POST(req: Request, ctx: SlugParams) {
  const u = await usuarioApiCongregacion("admin", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const b = await validar(req, EsquemaNuevoUsuario);
  if (b instanceof NextResponse) return b;
  const { email, nombre, rol } = b;
  if (rol === "admin" && u.rol !== "superadmin")
    return error("Solo el superadministrador puede añadir administradores", 403);
  if (b.personaId && b.personaNueva) return error("Elige un publicador existente o escribe uno nuevo, no ambas cosas");
  const [dup] = await db.select({ id: schema.usuarios.id }).from(schema.usuarios).where(eq(schema.usuarios.email, email));
  if (dup) return error("No se puede usar ese email");

  if (b.personaId) {
    const [persona] = await db
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(and(eq(schema.personas.id, b.personaId), eq(schema.personas.congregacionId, u.congregacionId)));
    if (!persona) return error("Publicador no válido");
    const [otro] = await db.select({ id: schema.usuarios.id }).from(schema.usuarios).where(eq(schema.usuarios.personaId, persona.id));
    if (otro) return error("Ese publicador ya tiene otro usuario vinculado");
  }

  // Con persona nueva o vinculada, el nombre de la persona es el del usuario (misma transacción)
  let n: { id: number };
  try {
    n = await db.transaction(async (tx) => {
      let personaId: number | null = b.personaId ?? null;
      if (b.personaNueva) personaId = await nombrarPersona(tx, u.congregacionId, nombre, null);
      else if (personaId !== null) await nombrarPersona(tx, u.congregacionId, nombre, personaId);
      const [usuario] = await tx
        .insert(schema.usuarios)
        .values({ congregacionId: u.congregacionId, email, nombre, rol, personaId })
        .returning({ id: schema.usuarios.id });
      return usuario;
    });
  } catch (e) {
    if (e instanceof ErrorVinculo) return error(e.message);
    // La transacción se revierte entera (también la persona nueva). Restricciones: email único y un usuario por publicador
    if (esDuplicado(e)) return error("Ya existe un usuario con ese email, o ese publicador ya tiene usuario", 409);
    if (esClaveForanea(e)) return error("Publicador no válido");
    throw e;
  }
  registrarEvento("usuario_creado", { por: u.id, id: n.id, rol });
  return NextResponse.json(n, { status: 201 });
}
