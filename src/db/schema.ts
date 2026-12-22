import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const tiempos = {
  creadoEn: timestamp("creado_en", { withTimezone: true }).defaultNow().notNull(),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

export const congregaciones = pgTable("congregacion", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  /** País y localidad (se muestran en el título de la congregación). Nullables en las existentes. */
  pais: text("pais"),
  localidad: text("localidad"),
  /** Identificador legible de la URL (/congregacion/[slug]). Único; ver src/lib/slug.ts. */
  slug: text("slug").notNull().unique(),
  /**
   * Configuración de la congregación: { version, componentes: { territorios: { activo, config } } }.
   * La valida y completa src/lib/complementos.ts.
   */
  configuracion: jsonb("configuracion").notNull().default({}),
  ...tiempos,
});

export const rolEnum = pgEnum("rol", ["superadmin", "admin", "editor", "lector"]);

export const usuarios = pgTable(
  "usuario",
  {
  id: serial("id").primaryKey(),
  /** Nula solo para el superadministrador (CHECK usuario_superadmin_sin_congregacion). */
  congregacionId: integer("congregacion_id")
    .references(() => congregaciones.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  nombre: text("nombre").notNull(),
  /** Persona de la congregación que corresponde a este usuario (opcional; como mucho una por usuario). */
  personaId: integer("persona_id").references(() => personas.id, { onDelete: "set null" }),
  /** Identificador estable de la cuenta de Google; se fija en el primer acceso. */
  googleSub: text("google_sub").unique(),
  /** Solo para el acceso con contraseña en desarrollo; null si el usuario entra con Google. */
  passwordHash: text("password_hash"),
  rol: rolEnum("rol").notNull().default("lector"),
  activo: boolean("activo").notNull().default(true),
  /** Obliga a cambiar la contraseña en el próximo acceso (contraseña inicial o puesta por un admin). */
  debeCambiarPassword: boolean("debe_cambiar_password").notNull().default(true),
  /** Se incrementa al cambiar la contraseña o el rol: invalida las sesiones abiertas. */
  versionSesion: integer("version_sesion").notNull().default(0),
  /** Bloqueo temporal tras varios intentos de login fallidos. */
  intentosFallidos: integer("intentos_fallidos").notNull().default(0),
  bloqueadoHasta: timestamp("bloqueado_hasta", { withTimezone: true }),
  ...tiempos,
  },
  // Una persona como mucho para un usuario
  (t) => [
    uniqueIndex("usuario_persona_uq").on(t.personaId),
    check("usuario_superadmin_sin_congregacion", sql`(${t.rol} = 'superadmin') = (${t.congregacionId} IS NULL)`),
  ],
);

export const zonas = pgTable(
  "zona",
  {
    id: serial("id").primaryKey(),
    congregacionId: integer("congregacion_id")
      .notNull()
      .references(() => congregaciones.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    ...tiempos,
  },
  (t) => [uniqueIndex("zona_congregacion_nombre_uq").on(t.congregacionId, t.nombre)],
);

export const personas = pgTable(
  "persona",
  {
    id: serial("id").primaryKey(),
    congregacionId: integer("congregacion_id")
      .notNull()
      .references(() => congregaciones.id, { onDelete: "cascade" }),
    nombre: text("nombre").notNull(),
    nombreNormalizado: text("nombre_normalizado").notNull(),
    ...tiempos,
  },
  (t) => [index("persona_congregacion_norm_idx").on(t.congregacionId, t.nombreNormalizado)],
);

export const territorios = pgTable(
  "territorio",
  {
    id: serial("id").primaryKey(),
    congregacionId: integer("congregacion_id")
      .notNull()
      .references(() => congregaciones.id, { onDelete: "cascade" }),
    zonaId: integer("zona_id")
      .notNull()
      .references(() => zonas.id),
    codigo: text("codigo").notNull(),
    nombre: text("nombre"),
    informacionAdicional: text("informacion_adicional"),
    enRevision: boolean("en_revision").notNull().default(false),
    ultimaCompletadaPrevia: date("ultima_completada_previa", { mode: "string" }),
    ...tiempos,
  },
  (t) => [uniqueIndex("territorio_congregacion_codigo_uq").on(t.congregacionId, t.codigo)],
);

/** Columna bytea de PostgreSQL como Buffer de Node. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

/**
 * Archivo (PDF o imagen) del plano de un territorio. Uno por territorio.
 * Va en su propia tabla para que los listados de territorios no carguen los bytes.
 */
export const territorioArchivos = pgTable("territorio_archivo", {
  territorioId: integer("territorio_id")
    .primaryKey()
    .references(() => territorios.id, { onDelete: "cascade" }),
  nombreArchivo: text("nombre_archivo").notNull(),
  tipo: text("tipo").notNull(),
  tamano: integer("tamano").notNull(),
  datos: bytea("datos").notNull(),
  ...tiempos,
});

export const asignaciones = pgTable(
  "asignacion",
  {
    id: serial("id").primaryKey(),
    congregacionId: integer("congregacion_id")
      .notNull()
      .references(() => congregaciones.id, { onDelete: "cascade" }),
    territorioId: integer("territorio_id")
      .notNull()
      .references(() => territorios.id, { onDelete: "cascade" }),
    personaId: integer("persona_id").references(() => personas.id, { onDelete: "set null" }),
    /** Nombre de la persona si fue eliminada: el historial conserva a quién se asignó. */
    personaEliminada: text("persona_eliminada"),
    fechaInicio: date("fecha_inicio", { mode: "string" }).notNull(),
    fechaFin: date("fecha_fin", { mode: "string" }),
    ...tiempos,
  },
  (t) => [
    check("asignacion_fechas_ck", sql`${t.fechaFin} IS NULL OR ${t.fechaFin} >= ${t.fechaInicio}`),
    // Como mucho una asignación abierta por territorio
    uniqueIndex("asignacion_abierta_uq").on(t.territorioId).where(sql`${t.fechaFin} IS NULL`),
    index("asignacion_territorio_idx").on(t.territorioId, t.fechaInicio),
    index("asignacion_persona_idx").on(t.personaId),
  ],
);

/**
 * Petición de un publicador (desde Mis territorios) para recibir un territorio libre o devolver uno suyo.
 * La aprueba un colaborador o superior, y solo entonces cambia la asignación.
 */
export const solicitudesTerritorio = pgTable(
  "solicitud_territorio",
  {
    id: serial("id").primaryKey(),
    congregacionId: integer("congregacion_id")
      .notNull()
      .references(() => congregaciones.id, { onDelete: "cascade" }),
    territorioId: integer("territorio_id")
      .references(() => territorios.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    personaId: integer("persona_id")
      .notNull()
      .references(() => personas.id, { onDelete: "cascade" }),
    /** "solicitar" o "devolver" */
    tipo: text("tipo").notNull(),
    /** "pendiente", "aprobada" o "rechazada" */
    estado: text("estado").notNull().default("pendiente"),
    resueltoPor: integer("resuelto_por").references(() => usuarios.id, { onDelete: "set null" }),
    resueltoEn: timestamp("resuelto_en", { withTimezone: true }),
    ...tiempos,
  },
  (t) => [index("solicitud_territorio_idx").on(t.territorioId, t.estado)],
);

export type Rol = (typeof rolEnum.enumValues)[number];
