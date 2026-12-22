import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiSesion } from "@/lib/sesion";
import { passwordActivo } from "@/lib/acceso";
import { validar } from "@/lib/api";
import { EsquemaCambiarPassword } from "@/lib/esquemas";
import { compararPassword, hashPassword, validarPassword } from "@/lib/password";
import { contarIntento, registrarEvento } from "@/lib/limite";

/** El usuario cambia su propia contraseña. Cierra todas sus sesiones (tendrá que volver a entrar). */
export async function POST(req: Request) {
  const u = await usuarioApiSesion();
  if (u instanceof NextResponse) return u;
  if (!passwordActivo) return error("La contraseña se gestiona en Google", 404);
  if (contarIntento(`cambio-pw:${u.id}`, 10, 15 * 60_000).bloqueado)
    return error("Demasiados intentos. Espera unos minutos.", 429);
  const b = await validar(req, EsquemaCambiarPassword);
  if (b instanceof NextResponse) return b;
  const [yo] = await db.select().from(schema.usuarios).where(eq(schema.usuarios.id, u.id));
  if (!yo) return error("Usuario no encontrado", 404);
  if (!(await compararPassword(b.actual, yo.passwordHash))) return error("La contraseña actual no es correcta");
  if (b.nueva !== b.repetir) return error("Las contraseñas nuevas no coinciden");
  if (b.nueva === b.actual) return error("La nueva contraseña debe ser distinta de la actual");
  const msg = validarPassword(b.nueva, { email: yo.email, nombre: yo.nombre });
  if (msg) return error(msg);
  await db
    .update(schema.usuarios)
    .set({
      passwordHash: await hashPassword(b.nueva),
      debeCambiarPassword: false,
      versionSesion: sql`${schema.usuarios.versionSesion} + 1`,
    })
    .where(eq(schema.usuarios.id, yo.id));
  registrarEvento("password_cambiada", { id: yo.id });
  return NextResponse.json({ ok: true });
}
