import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { error, usuarioApiSistema } from "@/lib/sesion";
import { validar } from "@/lib/api";
import { EsquemaCongregacion } from "@/lib/esquemas";
import { configuracionInicial, listarCongregaciones } from "@/lib/congregaciones";
import { errorSlug, normalizarSlug, slugDeCongregacion } from "@/lib/slug";

/** Solo el superadministrador real. */
export async function GET() {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  return NextResponse.json(await listarCongregaciones());
}

/**
 * Crea la congregación y, si se indica, su primer administrador (correo de Google, único en toda la base).
 * Todo en una transacción: si algo falla, no queda nada a medias.
 */
export async function POST(req: Request) {
  const u = await usuarioApiSistema();
  if (u instanceof NextResponse) return u;
  const b = await validar(req, EsquemaCongregacion);
  if (b instanceof NextResponse) return b;

  // Por defecto: país, localidad y nombre. Si se indica un identificador, se usa ese.
  const slug = b.slug?.trim() ? normalizarSlug(b.slug) : slugDeCongregacion(b.pais, b.localidad, b.nombre);
  const motivo = errorSlug(slug);
  if (motivo) return error(motivo);
  const correo = b.primerAdminEmail ? b.primerAdminEmail.trim().toLowerCase() : "";

  try {
    const creada = await db.transaction(async (tx) => {
      const [ocupado] = await tx
        .select({ id: schema.congregaciones.id })
        .from(schema.congregaciones)
        .where(eq(schema.congregaciones.slug, slug))
        .limit(1);
      if (ocupado) return { error: "Ya existe una congregación con ese identificador" } as const;

      if (correo) {
        const [cuenta] = await tx
          .select({ id: schema.usuarios.id })
          .from(schema.usuarios)
          .where(eq(schema.usuarios.email, correo))
          .limit(1);
        if (cuenta) return { error: "Ese correo ya tiene una cuenta en la aplicación" } as const;
      }

      const [c] = await tx
        .insert(schema.congregaciones)
        .values({ nombre: b.nombre, pais: b.pais, localidad: b.localidad, slug, configuracion: configuracionInicial() })
        .returning({ id: schema.congregaciones.id, nombre: schema.congregaciones.nombre, slug: schema.congregaciones.slug });

      if (correo) {
        await tx.insert(schema.usuarios).values({
          congregacionId: c.id,
          email: correo,
          nombre: correo.split("@")[0],
          rol: "admin",
          activo: true,
        });
      }
      return { ok: c } as const;
    });
    if (!("ok" in creada)) return error(creada.error, 409);
    return NextResponse.json(creada.ok, { status: 201 });
  } catch (e) {
    // Carrera entre dos altas con el mismo slug o correo: la base lo rechaza por su restricción única
    if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "23505")
      return error("Ese identificador o correo ya existe", 409);
    throw e;
  }
}
