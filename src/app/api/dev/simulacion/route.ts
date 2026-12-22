import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { and, asc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import type { Rol } from "@/db/schema";
import { congregacionPorSlug } from "@/lib/sesion";
import { COOKIE_SIMULACION, leerSimulacion, ROLES_SIMULABLES, simulacionPermitida, valorCookie, type Simulacion } from "@/lib/simulacion";

/** Solo desarrollo: fuera de producción esta ruta responde 404 y no existe. */
function noDisponible() {
  return NextResponse.json({ error: "No disponible" }, { status: 404 });
}

/** Solo el superadministrador real puede usar el simulador. Devuelve su id, o null si no lo es. */
async function superadminReal(): Promise<number | null> {
  const s = await auth();
  if (s?.user?.rol !== "superadmin") return null;
  return Number(s.user.id);
}

/** Congregación en la que se simula el publicador (la de la URL). Sin slug (sistema): ninguna. */
async function congregacionDe(slug: string | null) {
  if (!slug) return null;
  return congregacionPorSlug(slug);
}

export async function GET(req: Request) {
  if (!simulacionPermitida()) return noDisponible();
  const yoId = await superadminReal();
  if (yoId === null) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  // La congregación la elige la propia barra (no solo la URL); sin congregación no hay listas
  const c = await congregacionDe(new URL(req.url).searchParams.get("slug"));
  const [personas, usuarios, sim] = await Promise.all([
    c
      ? db
          .select({ id: schema.personas.id, nombre: schema.personas.nombre })
          .from(schema.personas)
          .where(eq(schema.personas.congregacionId, c.id))
          .orderBy(asc(schema.personas.nombre))
      : Promise.resolve([]),
    c
      ? db
          .select({ id: schema.usuarios.id, nombre: schema.usuarios.nombre, rol: schema.usuarios.rol, personaId: schema.usuarios.personaId })
          .from(schema.usuarios)
          .where(and(eq(schema.usuarios.congregacionId, c.id), eq(schema.usuarios.activo, true), ne(schema.usuarios.id, yoId), ne(schema.usuarios.rol, "superadmin")))
          .orderBy(asc(schema.usuarios.nombre))
      : Promise.resolve([]),
    leerSimulacion(),
  ]);
  return NextResponse.json({ personas, usuarios, simulacion: sim ?? null });
}

const CuerpoSchema = z.object({
  rol: z.enum(ROLES_SIMULABLES as [string, ...string[]]).nullable().optional(),
  persona: z.number().int().positive().nullable().optional(),
  slug: z.string().max(80).nullable().optional(),
});

export async function POST(req: Request) {
  if (!simulacionPermitida()) return noDisponible();
  if ((await superadminReal()) === null) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const cuerpo = CuerpoSchema.safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return NextResponse.json({ error: "Datos no válidos" }, { status: 400 });

  // Un publicador simulado debe pertenecer a la congregación de la URL en la que se simula
  if (cuerpo.data.persona) {
    const c = await congregacionDe(cuerpo.data.slug ?? null);
    if (!c) return NextResponse.json({ error: "Publicador no encontrado" }, { status: 404 });
    const [p] = await db
      .select({ id: schema.personas.id })
      .from(schema.personas)
      .where(and(eq(schema.personas.id, cuerpo.data.persona), eq(schema.personas.congregacionId, c.id)));
    if (!p) return NextResponse.json({ error: "Publicador no encontrado" }, { status: 404 });
  }

  const estado: Simulacion = {};
  if (cuerpo.data.rol) estado.rol = cuerpo.data.rol as Rol;
  if (cuerpo.data.persona !== undefined) estado.persona = cuerpo.data.persona ?? null;
  const jar = await cookies();
  jar.set(COOKIE_SIMULACION, valorCookie(estado), { httpOnly: true, sameSite: "strict", path: "/", maxAge: 60 * 60 * 8 });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  if (!simulacionPermitida()) return noDisponible();
  if ((await superadminReal()) === null) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const jar = await cookies();
  jar.delete(COOKIE_SIMULACION);
  return NextResponse.json({ ok: true });
}
