/**
 * Slugs de congregación (identificador legible en la URL: /congregacion/los-llanos/...).
 * Único punto de normalización: lo usan la creación, el cambio de nombre y la migración.
 */

/** Rutas de primer nivel que no pueden ser slug de una congregación. */
export const SLUGS_RESERVADOS = ["sistema", "congregacion", "api", "login", "cambiar-password"] as const;

const FORMATO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Convierte cualquier texto en slug: sin acentos, minúsculas, solo letras, números y guiones. */
export function normalizarSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Slug de una congregación: país, localidad y nombre (p. ej. espana-madrid-los-llanos). */
export function slugDeCongregacion(pais: string, localidad: string, nombre: string): string {
  return normalizarSlug([pais, localidad, nombre].join(" "));
}

/** Devuelve un mensaje de error si el slug no es válido, o null si lo es. */
export function errorSlug(slug: string): string | null {
  if (!slug) return "El identificador no puede estar vacío";
  if (slug.length > 80) return "El identificador es demasiado largo";
  if (!FORMATO.test(slug)) return "Solo minúsculas, números y guiones, sin guiones al principio ni al final";
  if ((SLUGS_RESERVADOS as readonly string[]).includes(slug)) return "Ese identificador está reservado";
  return null;
}
