import { puede, type Usuario } from "@/lib/sesion";

export type OpcionMenu = {
  /** Identificador estable: sirve para elegir el icono en la página de congregación. */
  clave: string;
  href: string;
  texto: string;
};

export type MenuCongregacion = {
  /** Menú Territorios: listado, historial, zonas, solicitudes y mis territorios. */
  territorios: OpcionMenu[];
  /** Enlaces directos: publicadores, usuarios, configuración y sistema (superadministrador). */
  congregacion: OpcionMenu[];
};

/**
 * Opciones del menú de congregación según el rol y los complementos activos.
 * Lo usan la cabecera (layout) y la página de entrada, para que siempre coincidan.
 */
export function menuCongregacion(
  u: Pick<Usuario, "rol" | "congregacionSlug">,
  territoriosActivo: boolean,
  misTerritorios: boolean,
): MenuCongregacion {
  const base = `/congregacion/${u.congregacionSlug}`;

  const territorios: OpcionMenu[] = [];
  if (territoriosActivo) {
    if (puede(u.rol, "editar")) {
      territorios.push({ clave: "listado", href: `${base}/territorios`, texto: "Listado" });
      territorios.push({ clave: "historial", href: `${base}/territorios/historial`, texto: "Historial" });
      territorios.push({ clave: "zonas", href: `${base}/territorios/zonas`, texto: "Zonas" });
    }
    // Solicitudes: quien puede asignar, tenga o no publicador vinculado
    if (puede(u.rol, "asignar")) territorios.push({ clave: "solicitudes", href: `${base}/territorios/solicitudes`, texto: "Solicitudes" });
    if (misTerritorios) territorios.push({ clave: "mis-territorios", href: `${base}/territorios/mis-territorios`, texto: "Mis territorios" });
  }

  const congregacion: OpcionMenu[] = [];
  if (puede(u.rol, "editar")) congregacion.push({ clave: "publicadores", href: `${base}/personas`, texto: "Publicadores" });
  if (puede(u.rol, "admin")) {
    congregacion.push({ clave: "usuarios", href: `${base}/usuarios`, texto: "Usuarios" });
    congregacion.push({ clave: "configuracion", href: `${base}/configuracion`, texto: "Configuración" });
  }
  if (u.rol === "superadmin") congregacion.push({ clave: "sistema", href: "/sistema/congregaciones", texto: "Sistema" });

  return { territorios, congregacion };
}
