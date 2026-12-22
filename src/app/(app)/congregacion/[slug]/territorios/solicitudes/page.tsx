import { notFound } from "next/navigation";
import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { territoriosActivo } from "@/lib/complementos";
import { listarTerritorios, listarZonas } from "@/lib/territorios";
import { configTerritorios } from "@/lib/complementos";
import { requerirEnCongregacion, puede } from "@/lib/sesion";
import { compararCodigo, fmtFecha } from "@/lib/util";
import { AccionFila } from "@/components/AccionFila";
import { AsignarSolicitudDialog, type TerritorioLibre } from "@/components/AsignarSolicitudDialog";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";

const TIPO = { solicitar: "Solicitar", devolver: "Devolver" } as const;
const ESTADO = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada" } as const;

type Solicitud = {
  id: number;
  tipo: string;
  estado: string;
  creadoEn: Date;
  resueltoEn: Date | null;
  /** null: la petición no lleva territorio y hay que asignarlo a mano */
  codigo: string | null;
  nombre: string | null;
  zona: string | null;
  persona: string;
};

export default async function SolicitudesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!puede(u.rol, "editar")) notFound();
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!puede(u.rol, "asignar")) notFound();

  const filas: Solicitud[] = await db
    .select({
      id: schema.solicitudesTerritorio.id,
      tipo: schema.solicitudesTerritorio.tipo,
      estado: schema.solicitudesTerritorio.estado,
      creadoEn: schema.solicitudesTerritorio.creadoEn,
      resueltoEn: schema.solicitudesTerritorio.resueltoEn,
      codigo: schema.territorios.codigo,
      nombre: schema.territorios.nombre,
      zona: schema.zonas.nombre,
      persona: schema.personas.nombre,
    })
    .from(schema.solicitudesTerritorio)
    .leftJoin(schema.territorios, eq(schema.territorios.id, schema.solicitudesTerritorio.territorioId))
    .leftJoin(schema.zonas, eq(schema.zonas.id, schema.territorios.zonaId))
    .innerJoin(schema.personas, eq(schema.personas.id, schema.solicitudesTerritorio.personaId))
    .where(eq(schema.solicitudesTerritorio.congregacionId, u.congregacionId))
    .orderBy(desc(schema.solicitudesTerritorio.creadoEn))
    .limit(200);

  const pendientes = filas.filter((f) => f.estado === "pendiente");
  const resueltas = filas.filter((f) => f.estado !== "pendiente").slice(0, 30);

  // Territorios libres para asignar desde el modal: primero los que más tiempo llevan sin asignar
  // (nunca completados primero, luego fecha de referencia más antigua, luego código).
  const [cfg, zonasCongregacion] = await Promise.all([configTerritorios(u.congregacionId), listarZonas(u.congregacionId)]);
  const libres: TerritorioLibre[] = (await listarTerritorios(u.congregacionId))
    .filter((t) => t.estado === "disponible" || t.estado === "nunca")
    .map((t) => ({
      id: t.id,
      codigo: t.codigo,
      nombre: t.nombre,
      zonaId: t.zonaId,
      zona: t.zona,
      estado: (t.estado === "nunca" ? "nunca" : "disponible") as TerritorioLibre["estado"],
      fechaRef: t.fechaRef,
      dias: t.dias,
    }))
    .sort((a, b) => {
      const an = a.estado === "nunca";
      const bn = b.estado === "nunca";
      if (an !== bn) return an ? -1 : 1;
      if (!an) {
        const c = (a.fechaRef ?? "").localeCompare(b.fechaRef ?? "");
        if (c !== 0) return c;
      }
      return compararCodigo(a.codigo, b.codigo);
    });

  const colPendientes: ColumnaDatos<Solicitud>[] = [
    { clave: "fecha", cabecera: "Fecha", celda: (f) => fmtFecha(f.creadoEn.toISOString().slice(0, 10)) },
    { clave: "persona", cabecera: "Publicador", principal: true, celda: (f) => f.persona },
    { clave: "peticion", cabecera: "Petición", celda: (f) => TIPO[f.tipo as keyof typeof TIPO] ?? f.tipo },
    {
      clave: "territorio",
      cabecera: "Territorio",
      celda: (f) =>
        f.codigo ? (
          <><b>{f.codigo}</b>{f.nombre ? ` · ${f.nombre}` : ""} <span className="text-muted-foreground">({f.zona})</span></>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground">Sin territorio</span>
            <AsignarSolicitudDialog
              url={`${api}/solicitudes/${f.id}`}
              persona={f.persona}
              territorios={libres}
              zonas={zonasCongregacion.map((z) => ({ id: z.id, nombre: z.nombre }))}
              zonasDefecto={cfg.filtroDefecto.zonaIds}
            />
          </div>
        ),
    },
  ];
  const colResueltas: ColumnaDatos<Solicitud>[] = [
    { clave: "resuelta", cabecera: "Resuelta", celda: (f) => (f.resueltoEn ? fmtFecha(f.resueltoEn.toISOString().slice(0, 10)) : "") },
    { clave: "persona", cabecera: "Publicador", principal: true, celda: (f) => f.persona },
    { clave: "peticion", cabecera: "Petición", celda: (f) => TIPO[f.tipo as keyof typeof TIPO] ?? f.tipo },
    { clave: "territorio", cabecera: "Territorio", celda: (f) => f.codigo ?? "Sin territorio" },
    { clave: "estado", cabecera: "Estado", celda: (f) => ESTADO[f.estado as keyof typeof ESTADO] ?? f.estado },
  ];

  return (
    <>
      <h1>Solicitudes de territorios</h1>
      <p className="mt-1 text-sm text-muted-foreground">Peticiones de los publicadores desde Mis territorios. Al aprobarlas se cambia la asignación.</p>

      <section className="mt-6 grid gap-3">
        <h2>Pendientes</h2>
        <TablaDatos<Solicitud>
          columnas={colPendientes}
          filas={pendientes}
          claveFila={(f) => f.id}
          vacia="No hay peticiones pendientes."
          acciones={(f) =>
            f.codigo ? (
              <div className="flex flex-wrap gap-2">
                <AccionFila
                  url={`${api}/solicitudes/${f.id}`}
                  metodo="PATCH"
                  boton="Aprobar"
                  cuerpo={{ accion: "aprobar" }}
                  confirmar={`¿Aprobar la petición de ${f.persona} para ${f.codigo}? Se le asignará desde hoy.`}
                  mensajeExito="Aprobada."
                />
                <AccionFila
                  url={`${api}/solicitudes/${f.id}`}
                  metodo="PATCH"
                  boton="Rechazar"
                  variante="secundario"
                  cuerpo={{ accion: "rechazar" }}
                  confirmar={`¿Rechazar la petición de ${f.persona}?`}
                  mensajeExito="Rechazada."
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <AccionFila
                  url={`${api}/solicitudes/${f.id}`}
                  metodo="PATCH"
                  boton="Rechazar"
                  variante="secundario"
                  cuerpo={{ accion: "rechazar" }}
                  confirmar={`¿Rechazar la petición de ${f.persona}?`}
                  mensajeExito="Rechazada."
                />
              </div>
            )
          }
        />
      </section>

      <section className="mt-8 grid gap-3">
        <h2>Resueltas recientemente</h2>
        <TablaDatos<Solicitud> columnas={colResueltas} filas={resueltas} claveFila={(f) => f.id} vacia="Todavía no hay peticiones resueltas." />
      </section>
    </>
  );
}
