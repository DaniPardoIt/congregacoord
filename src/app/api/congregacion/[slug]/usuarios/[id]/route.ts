import { NextResponse } from "next/server";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiCongregacion } from "@/lib/sesion";
import { leerId, validar, type Params } from "@/lib/api";
import { EsquemaEditarUsuario } from "@/lib/esquemas";
import { registrarEvento } from "@/lib/limite";
import { ErrorVinculo, nombrarPersona } from "@/lib/vinculos";

async function cargar(congregacionId: number, id: number) {
  const [obj] = await db
    .select()
    .from(schema.usuarios)
    .where(and(eq(schema.usuarios.id, id), eq(schema.usuarios.congregacionId, congregacionId)));
  return obj ?? null;
}

/** Hay otro administrador activo en la congregación (además de `excluirId`). */
async function hayOtroAdministrador(congregacionId: number, excluirId: number) {
  const [otro] = await db
    .select({ id: schema.usuarios.id })
    .from(schema.usuarios)
    .where(
      and(
        eq(schema.usuarios.congregacionId, congregacionId),
        ne(schema.usuarios.id, excluirId),
        eq(schema.usuarios.activo, true),
        or(eq(schema.usuarios.rol, "admin"), eq(schema.usuarios.rol, "superadmin")),
      ),
    )
    .limit(1);
  return !!otro;
}

/** Edita nombre, persona vinculada, rol o activo de un usuario de la congregación (el email no se modifica). */
export async function PATCH(req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("admin", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const obj = await cargar(u.congregacionId, await leerId(ctx));
  if (!obj) return error("Usuario no encontrado", 404);
  const b = await validar(req, EsquemaEditarUsuario);
  if (b instanceof NextResponse) return b;

  const esSuper = obj.rol === "superadmin";
  const esSelf = obj.id === u.id;
  const tocaRolOActivo = b.rol !== undefined || b.activo !== undefined;
  const tocaDatos = b.nombre !== undefined || b.personaId !== undefined || b.personaNueva !== undefined;

  // El superadministrador no se cambia desde la app (salvo sus propios datos)
  if (esSuper && tocaRolOActivo) return error("El superadministrador no se puede cambiar desde la app", 403);
  if (esSuper && tocaDatos && !esSelf) return error("El superadministrador no se puede cambiar desde la app", 403);
  // Solo el superadministrador gestiona administradores
  if ((obj.rol === "admin" || esSuper || b.rol === "admin") && u.rol !== "superadmin")
    return error("Solo el superadministrador puede gestionar administradores", 403);

  const cambios: Partial<typeof schema.usuarios.$inferInsert> = {};
  // Cambios que obligan a cerrar las sesiones abiertas de este usuario
  let invalidar = false;

  if (b.nombre !== undefined) cambios.nombre = b.nombre;

  if (b.rol !== undefined) {
    if (esSelf && b.rol !== "admin") return error("No puedes quitarte a ti mismo el rol de administrador");
    if (obj.rol !== b.rol) {
      if (obj.rol === "admin" && b.rol !== "admin" && obj.activo && !(await hayOtroAdministrador(u.congregacionId, obj.id)))
        return error("Debe quedar al menos un administrador activo");
      cambios.rol = b.rol;
      invalidar = true;
    }
  }

  if (b.activo !== undefined && b.activo !== obj.activo) {
    if (esSelf && !b.activo) return error("No puedes desactivarte a ti mismo");
    if (!b.activo && (obj.rol === "admin" || obj.rol === "superadmin") && !(await hayOtroAdministrador(u.congregacionId, obj.id)))
      return error("Debe quedar al menos un administrador activo");
    cambios.activo = b.activo;
    invalidar = true;
  }

  // Persona nueva (texto del selector): se crea con el nombre del usuario, en la misma transacción
  const crearPersona = !!b.personaNueva;
  if (!crearPersona && b.personaId !== undefined && b.personaId !== obj.personaId) {
    if (b.personaId !== null) {
      const [persona] = await db
        .select({ id: schema.personas.id })
        .from(schema.personas)
        .where(and(eq(schema.personas.id, b.personaId), eq(schema.personas.congregacionId, u.congregacionId)));
      if (!persona) return error("Publicador no válido");
      const [otro] = await db
        .select({ id: schema.usuarios.id })
        .from(schema.usuarios)
        .where(and(eq(schema.usuarios.personaId, b.personaId), ne(schema.usuarios.id, obj.id)));
      if (otro) return error("Ese publicador ya tiene otro usuario vinculado");
    }
    cambios.personaId = b.personaId;
  }

  if (Object.keys(cambios).length === 0 && !crearPersona) return error("Nada que cambiar");
  // Si la persona vinculada existe, su nombre sigue al del usuario
  const nombreFinal = cambios.nombre ?? obj.nombre;
  const tocaNombrePersona = b.nombre !== undefined || b.personaId !== undefined || crearPersona;
  try {
    await db.transaction(async (tx) => {
      if (crearPersona) cambios.personaId = await nombrarPersona(tx, u.congregacionId, nombreFinal, null);
      const personaFinal = cambios.personaId !== undefined ? cambios.personaId : obj.personaId;
      if (!crearPersona && tocaNombrePersona && personaFinal !== null)
        await nombrarPersona(tx, u.congregacionId, nombreFinal, personaFinal);
      await tx
        .update(schema.usuarios)
        .set(invalidar ? { ...cambios, versionSesion: sql`${schema.usuarios.versionSesion} + 1` } : cambios)
        .where(eq(schema.usuarios.id, obj.id));
    });
  } catch (e) {
    if (e instanceof ErrorVinculo) return error(e.message);
    throw e;
  }
  registrarEvento("usuario_modificado", {
    por: u.id,
    id: obj.id,
    campos: Object.keys(cambios),
  });
  return NextResponse.json({ ok: true });
}

/** Elimina al usuario. Sus sesiones abiertas dejan de valer en la siguiente petición. */
export async function DELETE(_req: Request, ctx: Params) {
  const u = await usuarioApiCongregacion("admin", (await ctx.params).slug);
  if (u instanceof NextResponse) return u;
  const obj = await cargar(u.congregacionId, await leerId(ctx));
  if (!obj) return error("Usuario no encontrado", 404);
  if (obj.rol === "superadmin") return error("El superadministrador no se puede eliminar desde la app", 403);
  if (obj.id === u.id) return error("No puedes eliminarte a ti mismo");
  if (obj.rol === "admin" && u.rol !== "superadmin") return error("Solo el superadministrador puede gestionar administradores", 403);
  if (obj.rol === "admin" && obj.activo && !(await hayOtroAdministrador(u.congregacionId, obj.id)))
    return error("Debe quedar al menos un administrador activo");
  await db.delete(schema.usuarios).where(eq(schema.usuarios.id, obj.id));
  registrarEvento("usuario_eliminado", { por: u.id, id: obj.id });
  return NextResponse.json({ ok: true });
}
