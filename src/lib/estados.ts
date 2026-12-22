// Sin base de datos: se puede importar desde componentes cliente.
export type Estado = "asignado" | "disponible" | "revision" | "nunca";

export const NOMBRE_ESTADO: Record<Estado, string> = {
  asignado: "Asignado",
  disponible: "Disponible",
  revision: "En revisión",
  nunca: "Nunca asignado",
};
