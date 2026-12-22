import { cookies } from "next/headers";
import type { Rol } from "@/db/schema";
import { desarrolloActivo } from "@/lib/desarrollo";

/**
 * Simulador de rol y de publicador. SOLO en desarrollo: fuera de producción, y solo si el
 * superadministrador real lo activa (la comprobación del rol real la hace src/lib/sesion.ts).
 * No toca la base de datos ni el usuario real: es una cookie.
 */
export const COOKIE_SIMULACION = "territorios_simulacion";
export const ROLES_SIMULABLES: Rol[] = ["lector", "editor", "admin", "superadmin"];

export type Simulacion = {
  /** Rol que se simula, o undefined si se mantiene el real. */
  rol?: Rol;
  /** Publicador que se simula estar vinculado: número, o null para ninguno. Undefined = no se simula. */
  persona?: number | null;
};

export function simulacionPermitida(): boolean {
  return desarrolloActivo();
}

/** Valor de la cookie tal como se guarda (JSON codificado). */
export function valorCookie(s: Simulacion): string {
  return encodeURIComponent(JSON.stringify(s));
}

/** Lee y valida la simulación guardada. Null en producción o si no hay cookie válida. */
export async function leerSimulacion(): Promise<Simulacion | null> {
  if (!simulacionPermitida()) return null;
  const raw = (await cookies()).get(COOKIE_SIMULACION)?.value;
  if (!raw) return null;
  try {
    const datos = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>;
    const s: Simulacion = {};
    if (typeof datos.rol === "string" && (ROLES_SIMULABLES as string[]).includes(datos.rol)) s.rol = datos.rol as Rol;
    if (datos.persona === null) s.persona = null;
    else if (Number.isInteger(datos.persona) && (datos.persona as number) > 0) s.persona = datos.persona as number;
    return s.rol || s.persona !== undefined ? s : null;
  } catch {
    return null;
  }
}
