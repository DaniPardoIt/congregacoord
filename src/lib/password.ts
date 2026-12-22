import bcrypt from "bcryptjs";

/** Coste de bcrypt (2^12 rondas, ~250 ms). Súbelo si el servidor es rápido. */
export const COSTE_BCRYPT = 12;

export const PASSWORD_MIN = 12;
/** bcrypt solo usa los primeros 72 bytes: más allá se ignorarían en silencio. */
export const PASSWORD_MAX_BYTES = 72;

/** Contraseñas muy comunes o propias de esta aplicación que no se aceptan nunca. */
const PROHIBIDAS = new Set(
  [
    "cambiame123",
    "cambiame1234",
    "territorios",
    "territorios123",
    "territorios2024",
    "territorios2025",
    "territorios2026",
    "123456789012",
    "1234567890123",
    "contraseña123",
    "contrasena123",
    "password1234",
    "password12345",
    "qwertyuiop12",
    "administrador",
    "administrador1",
    "admin12345678",
    "abcdefghijkl",
    "aaaaaaaaaaaa",
    "000000000000",
    "111111111111",
    "iloveyou1234",
    "holahola1234",
  ].map((p) => p.toLowerCase()),
);

/**
 * Política de contraseñas (inspirada en NIST SP 800-63B): longitud mínima,
 * sin reglas de composición forzadas, pero sin contraseñas comunes, triviales
 * o que contengan el email o el nombre.
 * Devuelve el mensaje de error o null si es válida.
 */
export function validarPassword(pw: string, ctx: { email?: string; nombre?: string } = {}): string | null {
  if (typeof pw !== "string") return "Contraseña no válida";
  if (pw.length < PASSWORD_MIN) return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres`;
  if (Buffer.byteLength(pw, "utf8") > PASSWORD_MAX_BYTES)
    return `La contraseña es demasiado larga (máximo ${PASSWORD_MAX_BYTES} bytes)`;
  const baja = pw.toLowerCase();
  if (PROHIBIDAS.has(baja)) return "Esa contraseña es demasiado común";
  if (new Set(baja).size < 5) return "La contraseña tiene muy pocos caracteres distintos";
  const local = ctx.email?.split("@")[0]?.toLowerCase();
  if (local && local.length >= 3 && baja.includes(local)) return "La contraseña no puede contener tu email";
  for (const parte of (ctx.nombre ?? "").toLowerCase().split(/\s+/)) {
    if (parte.length >= 4 && baja.includes(parte)) return "La contraseña no puede contener tu nombre";
  }
  return null;
}

export function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, COSTE_BCRYPT);
}

/** Hash de relleno para comparar aunque el usuario no exista (evita enumerar emails por tiempo). */
const HASH_FICTICIO = bcrypt.hashSync("contraseña-ficticia-que-nunca-coincide", COSTE_BCRYPT);

export async function compararPassword(pw: string, hash: string | null | undefined): Promise<boolean> {
  if (Buffer.byteLength(pw, "utf8") > PASSWORD_MAX_BYTES) {
    await bcrypt.compare("x", hash ?? HASH_FICTICIO);
    return false;
  }
  const ok = await bcrypt.compare(pw, hash ?? HASH_FICTICIO);
  return ok && !!hash; // sin hash propio nunca es válida
}
