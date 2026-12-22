import { createHash } from "node:crypto";

/**
 * Limitador de intentos en memoria (ventana fija). Sirve para una sola instancia
 * del servidor; si se despliega en varias instancias o en serverless, hay que
 * moverlo a Redis/Upstash o a la base de datos.
 */
type Entrada = { n: number; reinicio: number };

const globalLim = globalThis as unknown as { __limites?: Map<string, Entrada> };
const mapa = (globalLim.__limites ??= new Map());

/** Registra un intento y dice si la clave ha superado `max` en la ventana. */
export function contarIntento(clave: string, max: number, ventanaMs: number): { bloqueado: boolean; reintentarEn: number } {
  const ahora = Date.now();
  let e = mapa.get(clave);
  if (!e || e.reinicio <= ahora) {
    e = { n: 0, reinicio: ahora + ventanaMs };
    mapa.set(clave, e);
  }
  e.n++;
  if (mapa.size > 50_000) limpiar(ahora);
  return { bloqueado: e.n > max, reintentarEn: Math.max(0, e.reinicio - ahora) };
}

/** Devuelve un intento contado de más (p. ej. porque el login resultó correcto). */
export function devolverIntento(clave: string) {
  const e = mapa.get(clave);
  if (e && e.n > 0) e.n--;
}

function limpiar(ahora: number) {
  for (const [k, v] of mapa) if (v.reinicio <= ahora) mapa.delete(k);
}

/**
 * IP del cliente para los límites de intentos.
 * - En Vercel (VERCEL=1), la plataforma escribe X-Forwarded-For con la IP de la conexión y
 *   sobrescribe cualquier valor que envíe el cliente (documentación de Vercel, "Request headers").
 *   Se usa el último valor de la lista.
 * - Fuera de Vercel no hay proxy de confianza, y las cabeceras las puede falsificar cualquiera.
 *   Solo se leen si TERRITORIOS_CONFIANZA_PROXY=1 (un proxy propio que sobrescribe X-Forwarded-For).
 *   Si no, la IP es "desconocida" y todos los intentos comparten un solo límite (seguro, aunque menos preciso).
 * Nota: el contador vive en memoria. En Vercel cada instancia serverless tiene el suyo, así que el límite
 * no es compartido. Compartirlo exige guardar los intentos en la base de datos (tabla nueva, con migración).
 */
export function ipDe(headers: Headers): string {
  const confiable = process.env.VERCEL === "1" || process.env.TERRITORIOS_CONFIANZA_PROXY === "1";
  if (!confiable) return "desconocida";
  const ultima = headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return ultima || "desconocida";
}

/** Huella corta de un email para los registros: nunca se guarda el email completo. */
export function huellaEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 12);
}

/** Registro de eventos de seguridad (salida estándar, en JSON, para que lo recoja el hosting). */
export function registrarEvento(tipo: string, datos: Record<string, unknown> = {}) {
  console.warn(JSON.stringify({ seguridad: tipo, en: new Date().toISOString(), ...datos }));
}
