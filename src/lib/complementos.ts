import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { error } from "@/lib/sesion";
import { errorSlug, slugDeCongregacion } from "@/lib/slug";

/**
 * Configuración de cada congregación, guardada como un documento JSON en congregacion.configuracion:
 *   { version: 1, componentes: { territorios: { activo, config } } }
 * El nombre de la congregación no va aquí: es la columna congregacion.nombre.
 */
export const VERSION_CONFIGURACION = 1;

export const ESTADOS_FILTRO = ["asignado", "disponible", "revision", "nunca"] as const;
export const ORDENES_FILTRO = ["zona", "codigo", "nombre", "estado", "fecha", "persona", "dias"] as const;

/**
 * Filtro por defecto del listado. Sin `.strict()`: al leer, las claves que ya no existen
 * (p. ej. la antigua `vista`) se ignoran sin invalidar el resto.
 */
export const FiltroDefectoSchema = z.object({
  estado: z.union([z.literal(""), z.enum(ESTADOS_FILTRO)]),
  zonaIds: z.array(z.number().int().positive()).max(500),
  orden: z.enum(ORDENES_FILTRO),
  dir: z.enum(["asc", "desc"]),
});

export const SemaforoSchema = z
  .object({
    diasAviso: z.number().int().min(1).max(3650),
    diasCaducado: z.number().int().min(1).max(3650),
  })
  .strict()
  .refine((s) => s.diasCaducado > s.diasAviso, {
    message: "El día de caducado debe ser mayor que el de aviso",
    path: ["diasCaducado"],
  });

/** Solicitud de territorios por parte de los publicadores (ajustes de Territorios). */
export const SolicitudesSchema = z
  .object({
    permitir: z.boolean(),
    listado: z.boolean(),
    zonaIds: z.array(z.number().int().positive()).max(500),
    limiteListado: z.number().int().min(1).max(500),
    /** Solo con el listado activo: pedir un territorio concreto lo asigna al instante, sin aprobación. */
    asignacionAutomatica: z.boolean(),
  })
  .strict();

/** Configuración del complemento Territorios para escritura: zod estricto. */
export const ConfigTerritoriosSchema = z
  .object({
    semaforo: SemaforoSchema,
    filtroDefecto: FiltroDefectoSchema,
    /** Máximo de territorios asignados a la vez por publicador. null = sin límite. */
    maxPorPublicador: z.number().int().min(1).max(999).nullable(),
    solicitudes: SolicitudesSchema,
  })
  .strict();

export type ConfigTerritorios = z.infer<typeof ConfigTerritoriosSchema>;
export type FiltroDefecto = z.infer<typeof FiltroDefectoSchema>;

/** Valores por defecto de Territorios: se usan para lo que falte en la configuración guardada. */
export const CONFIG_TERRITORIOS_DEFECTO: ConfigTerritorios = {
  semaforo: { diasAviso: 90, diasCaducado: 120 },
  filtroDefecto: { estado: "", zonaIds: [], orden: "zona", dir: "asc" },
  maxPorPublicador: null,
  solicitudes: { permitir: false, listado: false, zonaIds: [], limiteListado: 20, asignacionAutomatica: false },
};

function objeto(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

/** Lectura tolerante: completa lo que falte o no sea válido con los valores por defecto. */
function completarTerritorios(raw: unknown): ConfigTerritorios {
  const r = objeto(raw);
  const sem = objeto(r.semaforo);
  const d = CONFIG_TERRITORIOS_DEFECTO;
  const filtroOk = FiltroDefectoSchema.safeParse({ ...d.filtroDefecto, ...objeto(r.filtroDefecto) });
  const aviso = Number.isInteger(sem.diasAviso) ? (sem.diasAviso as number) : d.semaforo.diasAviso;
  const caducado = Number.isInteger(sem.diasCaducado) ? (sem.diasCaducado as number) : d.semaforo.diasCaducado;
  const max = r.maxPorPublicador;
  const solOk = SolicitudesSchema.safeParse({ ...d.solicitudes, ...objeto(r.solicitudes) });
  return {
    semaforo: caducado > aviso ? { diasAviso: aviso, diasCaducado: caducado } : d.semaforo,
    filtroDefecto: filtroOk.success ? filtroOk.data : d.filtroDefecto,
    maxPorPublicador:
      max === null ? null : Number.isInteger(max) && (max as number) >= 1 && (max as number) <= 999 ? (max as number) : d.maxPorPublicador,
    solicitudes: solOk.success ? solOk.data : d.solicitudes,
  };
}

/**
 * Registro de complementos: nombre, esquema de escritura y lectura tolerante.
 * Para añadir uno nuevo: una entrada aquí, un bloque en Configuración y su campo en el documento.
 */
export const COMPLEMENTOS = {
  territorios: { nombre: "Territorios", esquema: ConfigTerritoriosSchema, completar: completarTerritorios },
} as const;

export type Complemento = keyof typeof COMPLEMENTOS;

export type EstadoComplemento = { activo: boolean; config: ConfigTerritorios };

export type Configuracion = {
  version: number;
  componentes: { territorios: EstadoComplemento };
};

/** Documento de configuración completo y válido, aunque lo guardado esté incompleto o sea antiguo. */
export function normalizarConfiguracion(raw: unknown): Configuracion {
  const comp = objeto(objeto(raw).componentes);
  const t = objeto(comp.territorios);
  return {
    version: VERSION_CONFIGURACION,
    componentes: {
      territorios: { activo: t.activo === true, config: COMPLEMENTOS.territorios.completar(t.config) },
    },
  };
}

export type LecturaConfiguracion = {
  nombre: string;
  pais: string | null;
  localidad: string | null;
  configuracion: Configuracion;
  /** Marca de la última modificación: se devuelve al guardar para detectar cambios de otro administrador. */
  version: string;
};

/** Nombre, configuración normalizada y la marca de versión de la congregación. */
export async function leerConfiguracion(congregacionId: number): Promise<LecturaConfiguracion> {
  const [fila] = await db
    .select({
      nombre: schema.congregaciones.nombre,
      pais: schema.congregaciones.pais,
      localidad: schema.congregaciones.localidad,
      configuracion: schema.congregaciones.configuracion,
      version: sql<string>`${schema.congregaciones.actualizadoEn}::text`,
    })
    .from(schema.congregaciones)
    .where(eq(schema.congregaciones.id, congregacionId))
    .limit(1);
  if (!fila) throw new Error("Congregación no encontrada");
  return {
    nombre: fila.nombre,
    pais: fila.pais,
    localidad: fila.localidad,
    configuracion: normalizarConfiguracion(fila.configuracion),
    version: fila.version,
  };
}

/** Estado y configuración de un complemento. */
export async function leerComplemento(congregacionId: number, complemento: Complemento): Promise<EstadoComplemento> {
  return (await leerConfiguracion(congregacionId)).configuracion.componentes[complemento];
}

/** El complemento Territorios está activo en la congregación. */
export async function territoriosActivo(congregacionId: number): Promise<boolean> {
  return (await leerComplemento(congregacionId, "territorios")).activo;
}

/** Configuración del complemento Territorios (con valores por defecto donde falte algo). */
export async function configTerritorios(congregacionId: number): Promise<ConfigTerritorios> {
  return (await leerComplemento(congregacionId, "territorios")).config;
}

/** Máximo de territorios abiertos por publicador (null = sin límite). */
export async function maxPorPublicador(congregacionId: number): Promise<number | null> {
  return (await configTerritorios(congregacionId)).maxPorPublicador;
}

/** Mis territorios se activa junto con el complemento Territorios (sin casilla propia). */
export async function misTerritoriosActivo(congregacionId: number): Promise<boolean> {
  return territoriosActivo(congregacionId);
}

export const MENSAJE_CONFLICTO =
  "Otro administrador ha guardado cambios mientras editabas. Recarga la página para ver la configuración actual.";

export class ConflictoConfiguracion extends Error {}

export type CambiosConfiguracion = {
  nombre: string;
  pais: string;
  localidad: string;
  territorios: { activo: boolean; config?: ConfigTerritorios };
  /** Marca de versión que devolvió la lectura. */
  version: string;
};

/**
 * Guarda nombre y configuración en una sola transacción. Si la congregación cambió desde la lectura
 * (marca de versión distinta), no guarda nada y lanza ConflictoConfiguracion.
 * Las claves de componentes que esta versión no conoce se conservan.
 */
export async function guardarConfiguracion(congregacionId: number, c: CambiosConfiguracion): Promise<string> {
  let slugNuevo = "";
  await db.transaction(async (tx) => {
    const [actual] = await tx
      .select({
        configuracion: schema.congregaciones.configuracion,
        slug: schema.congregaciones.slug,
        version: sql<string>`${schema.congregaciones.actualizadoEn}::text`,
      })
      .from(schema.congregaciones)
      .where(eq(schema.congregaciones.id, congregacionId))
      .for("update");
    if (!actual) throw new Error("Congregación no encontrada");
    if (actual.version !== c.version) throw new ConflictoConfiguracion(MENSAJE_CONFLICTO);

    // El identificador de la URL sigue a país, localidad y nombre; si ya lo usa otra, no se guarda nada
    const slug = slugDeCongregacion(c.pais, c.localidad, c.nombre);
    const motivo = errorSlug(slug);
    if (motivo) throw new ConflictoConfiguracion(`La dirección de la congregación no es válida: ${motivo.toLowerCase()}`);
    if (slug !== actual.slug) {
      const [ocupado] = await tx
        .select({ id: schema.congregaciones.id })
        .from(schema.congregaciones)
        .where(and(eq(schema.congregaciones.slug, slug), ne(schema.congregaciones.id, congregacionId)))
        .limit(1);
      if (ocupado) throw new ConflictoConfiguracion("Ya existe otra congregación con ese país, localidad y nombre");
    }
    slugNuevo = slug;

    const anterior = normalizarConfiguracion(actual.configuracion);
    const componentesDesconocidos = objeto(objeto(actual.configuracion).componentes);
    // Claves de nivel superior que no son version ni componentes (p. ej. "deshabilitada") se conservan
    const extras = { ...objeto(actual.configuracion) };
    delete extras.version;
    delete extras.componentes;
    await tx
      .update(schema.congregaciones)
      .set({
        nombre: c.nombre,
        pais: c.pais,
        localidad: c.localidad,
        slug,
        configuracion: {
          ...extras,
          version: VERSION_CONFIGURACION,
          componentes: {
            ...componentesDesconocidos,
            territorios: {
              activo: c.territorios.activo,
              config: c.territorios.config ?? anterior.componentes.territorios.config,
            },
          },
        },
        actualizadoEn: new Date(),
      })
      .where(eq(schema.congregaciones.id, congregacionId));
  });
  return slugNuevo;
}

/** Para rutas API de Territorios: 403 si el complemento está desactivado; null si puede seguir. */
export async function exigirTerritorios(congregacionId: number) {
  if (await territoriosActivo(congregacionId)) return null;
  return error("El complemento Territorios está desactivado", 403);
}
