import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

/** Minúsculas, sin tildes ni puntuación, espacios simples. Sirve para detectar duplicados. */
export function normalizarNombre(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Hoy en formato YYYY-MM-DD en la zona horaria de España.
 * Se mantiene con Intl: date-fns trabaja en la zona del servidor y no maneja zonas horarias.
 */
export function hoy(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Días naturales entre dos fechas YYYY-MM-DD (hasta, por defecto, hoy). */
export function diasEntre(desde: string, hasta: string = hoy()): number {
  return differenceInCalendarDays(parseISO(hasta), parseISO(desde));
}

/** YYYY-MM-DD → dd/mm/aaaa */
export function fmtFecha(f: string | null | undefined): string {
  if (!f) return "";
  return format(parseISO(f), "dd/MM/yyyy");
}

export function esFechaValida(f: unknown): f is string {
  if (typeof f !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return false;
  return isValid(parseISO(f));
}

/** Orden natural de códigos: A2 antes que A10, E2-3 después de E2. */
export function compararCodigo(a: string, b: string): number {
  return a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });
}

export type Semaforo = "ok" | "warning" | "ko";

export function semaforo(dias: number, diasWarning: number, diasKo: number): Semaforo {
  if (dias >= diasKo) return "ko";
  if (dias >= diasWarning) return "warning";
  return "ok";
}
