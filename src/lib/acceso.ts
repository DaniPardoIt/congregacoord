import { desarrolloActivo } from "@/lib/desarrollo";

/** Hay claves de Google en el entorno (ver .env.example). */
export const googleActivo = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);

/**
 * El acceso con contraseña solo existe en desarrollo (TERRITORIOS_DESARROLLO=1) y mientras no haya claves de Google.
 * En producción nunca está disponible.
 */
export const passwordActivo = !googleActivo && desarrolloActivo();
