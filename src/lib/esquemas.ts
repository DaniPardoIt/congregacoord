import { z } from "zod";
import { esFechaValida } from "./util";

/** Esquemas de validación de todas las entradas de la API (zod). */

const texto = (max: number, nombre: string) =>
  z
    .string({ error: `${nombre}: se esperaba texto` })
    .trim()
    .max(max, `${nombre}: máximo ${max} caracteres`);

export const obligatorio = (max: number, nombre: string, msgVacio: string) => texto(max, nombre).min(1, msgVacio);

/** Texto opcional: "" o null → null. */
const opcional = (max: number, nombre: string) =>
  z
    .union([texto(max, nombre), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null));

/** Entero positivo que puede llegar como número o como texto de un formulario. */
const id = (msg: string) =>
  z.coerce.number({ error: msg }).int(msg).positive(msg).max(2_147_483_647, msg);

const fecha = (msg: string) => z.string({ error: msg }).trim().refine(esFechaValida, msg);
const fechaOpcional = (msg: string) =>
  z
    .union([z.string().trim(), z.null()])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null))
    .refine((v) => v == null || esFechaValida(v), msg);

const booleano = z
  .union([z.boolean(), z.enum(["true", "false", "on", "1", "0", ""])])
  .transform((v) => v === true || v === "true" || v === "on" || v === "1");

const ROL = z.enum(["lector", "editor", "admin"], { error: "Rol no válido" });

const NOMBRE_PERSONA = obligatorio(120, "Publicador", "Indica el publicador");
const NOMBRE = obligatorio(120, "Nombre", "Indica el nombre");
const CODIGO = obligatorio(20, "Código", "Indica el código")
  .regex(/^[\p{L}\p{N}\-_. /]+$/u, "El código solo puede tener letras, números, espacios y - _ . /")
  .transform((v) => v.toUpperCase());

export const EsquemaZona = z.object({ nombre: obligatorio(80, "Nombre", "Indica el nombre") });

export const EsquemaPersona = z.object({
  nombre: NOMBRE.transform((v) => v.replace(/\s+/g, " ")),
});

export const EsquemaFusionar = z.object({ destino: NOMBRE_PERSONA });

export const EsquemaNuevoTerritorio = z.object({
  codigo: CODIGO,
  zonaId: id("Elige una zona"),
  nombre: opcional(120, "Nombre"),
  informacionAdicional: opcional(2000, "Información adicional"),
});

export const EsquemaEditarTerritorio = z
  .object({
    codigo: CODIGO.optional(),
    zonaId: id("Zona no válida").optional(),
    nombre: opcional(120, "Nombre"),
    informacionAdicional: opcional(2000, "Información adicional"),
    enRevision: booleano.optional(),
  })
  .strict();

export const EsquemaAsignar = z.object({
  persona: NOMBRE_PERSONA,
  fechaInicio: fechaOpcional("Fecha de inicio no válida"),
});

export const EsquemaDevolver = z.object({ fechaFin: fechaOpcional("Fecha de fin no válida") });

export const EsquemaNuevaAsignacion = z.object({
  territorioId: id("Territorio no válido"),
  persona: NOMBRE_PERSONA,
  fechaInicio: fecha("Fecha de inicio no válida"),
  fechaFin: fechaOpcional("Fecha de fin no válida"),
});

export const EsquemaEditarAsignacion = z
  .object({
    // "" (p. ej. persona eliminada, sin nombre en el formulario) = no cambiar la persona
    persona: z.union([NOMBRE_PERSONA, z.literal("").transform(() => undefined)]).optional(),
    fechaInicio: fecha("Fecha de inicio no válida").optional(),
    fechaFin: fechaOpcional("Fecha de fin no válida"),
  })
  .strict();

export const EsquemaCongregacion = z.object({
  nombre: obligatorio(120, "Nombre", "Indica el nombre"),
  pais: obligatorio(80, "País", "Indica el país"),
  localidad: obligatorio(80, "Localidad", "Indica la localidad"),
  /** Identificador de la URL. Si no se indica, se genera del nombre. */
  slug: z.string().max(80).optional(),
  /** Correo de Google del primer administrador (opcional). */
  primerAdminEmail: z.email("Correo no válido").max(200).optional().or(z.literal("")),
}).strict();

/** Renombrar: el slug solo cambia si se indica en el cuerpo. */
export const EsquemaRenombrarCongregacion = z.object({
  nombre: obligatorio(120, "Nombre", "Indica el nombre"),
  slug: z.string().max(80).optional(),
}).strict();

export const EsquemaSolicitud = z.object({
  tipo: z.enum(["solicitar", "devolver"], { error: "Tipo de petición no válido" }),
  /** Sin territorio: solicitud sin listado (la asigna un colaborador a mano). */
  territorioId: z.union([id("Territorio no válido"), z.null()]).optional().transform((v) => v ?? null),
});

export const EsquemaResolverSolicitud = z
  .object({
    accion: z.enum(["aprobar", "rechazar", "atender", "asignar"], { error: "Acción no válida" }),
    /** Solo con accion "asignar": el territorio libre que se asigna al publicador de la petición. */
    territorioId: z.union([id("Territorio no válido"), z.null(), z.undefined()]).optional().transform((v) => v ?? null),
  })
  .refine((v) => v.accion !== "asignar" || v.territorioId !== null, {
    message: "Elige un territorio",
    path: ["territorioId"],
  });

const EMAIL = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Email no válido"));

/** Persona vinculada: número de persona, "" o null para ninguna. */
const PERSONA_VINCULADA = z
  .union([z.coerce.number().int().positive(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === "" || v === null ? null : v));

/** Persona nueva a crear y vincular al guardar: texto, o "" / null para ninguna. */
const PERSONA_NUEVA = z
  .union([z.string().trim().max(120, "Publicador: máximo 120 caracteres"), z.null()])
  .optional()
  .transform((v) => (v ? v : undefined));

export const EsquemaNuevoUsuario = z.object({
  email: EMAIL,
  nombre: NOMBRE,
  rol: ROL,
  personaId: PERSONA_VINCULADA,
  personaNueva: PERSONA_NUEVA,
});

export const EsquemaEditarUsuario = z
  .object({
    nombre: NOMBRE.optional(),
    rol: ROL.optional(),
    activo: booleano.optional(),
    personaId: PERSONA_VINCULADA,
    personaNueva: PERSONA_NUEVA,
  })
  .strict();

export const EsquemaCambiarPassword = z.object({
  actual: z.string().max(200),
  nueva: z.string().max(200),
  repetir: z.string().max(200),
});


/** Borrado de congregación: hay que escribir el nombre exacto para confirmar. */
export const EsquemaConfirmarBorrado = z.object({ confirmacion: z.string() }).strict();
