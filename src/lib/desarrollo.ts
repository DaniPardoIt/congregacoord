/**
 * Funciones de DESARROLLO: simulador "Ver como", /api/dev/* y login con contraseña.
 * Solo se activan si NODE_ENV no es "production" Y TERRITORIOS_DESARROLLO=1 está definida.
 * En Vercel (y en cualquier despliegue) NO debe definirse: así, aunque alguien cambie NODE_ENV, no se abre nada.
 */
export function desarrolloActivo(): boolean {
  return process.env.NODE_ENV !== "production" && process.env.TERRITORIOS_DESARROLLO === "1";
}
