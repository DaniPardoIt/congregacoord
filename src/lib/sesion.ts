import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, schema } from "@/db";
import type { Rol } from "@/db/schema";
import { leerSimulacion } from "@/lib/simulacion";

/**
 * leer: consultar. asignar/editar: asignar, devolver y corregir el historial.
 * gestionar: crear, modificar y eliminar territorios, personas y zonas (administradores).
 * admin: configuración y usuarios de la congregación.
 * congregaciones: crear, editar y borrar congregaciones (solo superadministrador).
 */
export type Accion = "leer" | "asignar" | "editar" | "gestionar" | "admin" | "congregaciones";

const PERMISOS: Record<Rol, Accion[]> = {
  lector: ["leer"],
  editor: ["leer", "asignar", "editar"],
  admin: ["leer", "asignar", "editar", "gestionar", "admin"],
  // Superadministrador: usuario del sistema, sin congregación. Actúa como administrador en la que elija.
  superadmin: ["leer", "asignar", "editar", "gestionar", "admin", "congregaciones"],
};

export const NOMBRE_ROL: Record<Rol, string> = {
  lector: "Publicador",
  editor: "Colaborador",
  admin: "Administrador",
  superadmin: "Superadministrador",
};

export function puede(rol: Rol, accion: Accion) {
  return PERMISOS[rol]?.includes(accion) ?? false;
}

/** Quién entra. */
export type Sesion = {
  id: number;
  /** Rol real en la base de datos. */
  rolReal: Rol;
  /** Rol con el que se comprueban los permisos (puede ser el simulado en desarrollo). */
  rol: Rol;
  /** Congregación propia. Nula solo para el superadministrador. */
  congregacionPropiaId: number | null;
  simulandoPersona: boolean;
  personaSimulada: number | null;
  nombre: string;
  email: string;
  debeCambiarPassword: boolean;
};

/** Sesión con la congregación en la que se trabaja (de la URL). */
export type Usuario = Sesion & {
  congregacionId: number;
  congregacionSlug: string;
};

async function leerSesion(): Promise<Sesion | null> {
  const s = await auth();
  if (!s?.user?.rol) return null;
  const rolReal = s.user.rol;
  const propia = s.user.congregacionId ?? null;
  // Quien no es superadministrador debe tener congregación; si no, la sesión no vale
  if (rolReal !== "superadmin" && propia === null) return null;
  let rol = rolReal;
  let simulandoPersona = false;
  let personaSimulada: number | null = null;
  // Único punto de la simulación (solo desarrollo, solo superadministrador real)
  if (rolReal === "superadmin") {
    const sim = await leerSimulacion();
    if (sim?.rol) rol = sim.rol;
    if (sim && sim.persona !== undefined) {
      simulandoPersona = true;
      personaSimulada = sim.persona;
    }
  }
  return {
    id: Number(s.user.id),
    rolReal,
    rol,
    congregacionPropiaId: rolReal === "superadmin" ? null : propia,
    simulandoPersona,
    personaSimulada,
    nombre: s.user.name ?? "",
    email: s.user.email ?? "",
    debeCambiarPassword: Boolean(s.user.debeCambiarPassword),
  };
}

/**
 * Para páginas: sin sesión o con la contraseña inicial pendiente, responde 404 (sin redirigir).
 * La landing (/) y la página de cambio de contraseña llevan al usuario a donde debe ir.
 */
export async function requerirSesion(opts: { permitirPasswordPendiente?: boolean } = {}): Promise<Sesion> {
  const s = await leerSesion();
  if (!s) notFound();
  if (s.debeCambiarPassword && !opts.permitirPasswordPendiente) notFound();
  return s;
}

export async function congregacionPorSlug(slug: string) {
  const [c] = await db
    .select({ id: schema.congregaciones.id, slug: schema.congregaciones.slug, nombre: schema.congregaciones.nombre, configuracion: schema.congregaciones.configuracion })
    .from(schema.congregaciones)
    .where(eq(schema.congregaciones.slug, slug));
  return c ?? null;
}

/**
 * ÚNICO punto de acceso a una congregación. Un usuario de congregación solo entra en la suya;
 * el superadministrador entra en cualquiera. Si no le corresponde, se responde como si no existiera.
 */
async function congregacionDeSesion(s: Sesion, slug: string) {
  const c = await congregacionPorSlug(slug);
  if (!c) return null;
  if (s.rolReal !== "superadmin" && s.congregacionPropiaId !== c.id) return null;
  // Deshabilitada: solo el superadministrador entra
  const deshabilitada = (c.configuracion as { deshabilitada?: unknown } | null)?.deshabilitada === true;
  if (s.rolReal !== "superadmin" && deshabilitada) return null;
  return c;
}

/** Páginas de congregación (/congregacion/[slug]/...). 404 si el slug no es suyo o no existe. */
export async function requerirEnCongregacion(slug: string, opts: { permitirPasswordPendiente?: boolean } = {}): Promise<Usuario> {
  const s = await requerirSesion(opts);
  const c = await congregacionDeSesion(s, slug);
  if (!c) notFound();
  return { ...s, congregacionId: c.id, congregacionSlug: c.slug };
}

/** Páginas de sistema (/sistema/...): solo superadministrador real. */
export async function requerirSuperadmin(): Promise<Sesion> {
  const s = await requerirSesion();
  // Según el rol efectivo (con la simulación activa): quien no es superadmin no ve la sección
  if (s.rol !== "superadmin") notFound();
  return s;
}

/** Rutas API de congregación: 404 sin sesión, sin cuenta admitida o fuera de su congregación; 403 sin permiso. */
export async function usuarioApiCongregacion(accion: Accion, slug: string): Promise<Usuario | NextResponse> {
  const s = await leerSesion();
  if (!s) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (s.debeCambiarPassword)
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const c = await congregacionDeSesion(s, slug);
  if (!c) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (!puede(s.rol, accion)) return NextResponse.json({ error: "No tienes permiso" }, { status: 403 });
  return { ...s, congregacionId: c.id, congregacionSlug: c.slug };
}

/** Rutas API de sistema: solo superadministrador real. */
export async function usuarioApiSistema(): Promise<Sesion | NextResponse> {
  const s = await leerSesion();
  if (!s) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  // Mismo criterio que las páginas: fuera de superadmin, la sección no existe
  if (s.rol !== "superadmin") return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  return s;
}

export function error(mensaje: string, status = 400) {
  return NextResponse.json({ error: mensaje }, { status });
}

/** Id numérico de una ruta de página; 404 si no es un entero válido. */
export function idDePagina(valor: string): number {
  const n = Number(valor);
  if (!Number.isInteger(n) || n <= 0 || n > 2_147_483_647) notFound();
  return n;
}

/** Rutas de cuenta propia (contraseña): cualquier usuario con sesión, sin congregación concreta. */
export async function usuarioApiSesion(): Promise<Sesion | NextResponse> {
  const s = await leerSesion();
  if (!s) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  return s;
}
