/** Imagen del plano de un territorio (PNG, JPG o WebP), guardada en la base de datos. */

/** Límite por archivo. Vercel no acepta peticiones de más de 4,5 MB. */
export const MAX_ARCHIVO = 4 * 1024 * 1024;

export const TIPOS_ACEPTADOS = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";

/**
 * Tipo real de la imagen según sus primeros bytes (no nos fiamos de la extensión
 * ni del tipo que diga el navegador). null si no es PNG, JPEG ni WebP.
 */
export function detectarTipo(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  // WebP: "RIFF" + tamaño + "WEBP"
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  return null;
}

/** Nombre de archivo sin rutas ni caracteres de control, como mucho 150 caracteres. */
export function limpiarNombreArchivo(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? "";
  // eslint-disable-next-line no-control-regex
  const limpio = base.replace(/[\u0000-\u001f\u007f"]/g, "").trim().slice(0, 150);
  return limpio || "plano";
}

/** Cabecera Content-Disposition segura con nombre UTF-8. */
export function contentDisposition(tipo: "inline" | "attachment", nombre: string): string {
  const ascii = nombre.replace(/[^\x20-\x7e]/g, "_").replace(/[\\;]/g, "_");
  return `${tipo}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombre)}`;
}
