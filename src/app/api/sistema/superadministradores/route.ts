import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { error, usuarioApiSistema } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { obligatorio } from "@/lib/esquemas";

/** Superadministradores: usuarios del sistema, sin congregación. Solo los gestiona otro superadministrador. */
const EsquemaSuperadmin = z
  .object({
    email: z.email("Correo no válido").max(200),
    nombre: obligatorio(120, "Nombre", "Indica el nombre"),
  })
  .strict();

export async function GET() {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const filas = await db
    .select({ id: schema.usuarios.id, nombre: schema.usuarios.nombre, email: schema.usuarios.email, activo: schema.usuarios.activo })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.rol, "superadmin"))
    .orderBy(asc(schema.usuarios.nombre));
  return NextResponse.json(filas);
}

export async function POST(req: Request) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const b = await validar(req, EsquemaSuperadmin);
  if (b instanceof NextResponse) return b;
  const correo = b.email.trim().toLowerCase();
  try {
    const [creado] = await db
      .insert(schema.usuarios)
      .values({ congregacionId: null, email: correo, nombre: b.nombre, rol: "superadmin", activo: true })
      .returning({ id: schema.usuarios.id, nombre: schema.usuarios.nombre, email: schema.usuarios.email });
    return NextResponse.json(creado, { status: 201 });
  } catch (e) {
    if (typeof e === "object" && e && (e as { code?: string }).code === "23505")
      return error("Ese correo ya tiene una cuenta en la aplicación", 409);
    throw e;
  }
}
