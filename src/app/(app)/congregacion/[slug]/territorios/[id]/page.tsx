import Link from "next/link";
import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { territoriosActivo } from "@/lib/complementos";
import { requerirEnCongregacion, puede, idDePagina } from "@/lib/sesion";
import { listarPersonas, listarTerritorios, listarZonas } from "@/lib/territorios";
import { diasEntre, fmtFecha, hoy } from "@/lib/util";
import { EtiquetaEstado, Punto } from "@/components/Semaforo";
import { ApiForm } from "@/components/ApiForm";
import { CorregirAsignacion } from "@/components/CorregirAsignacion";
import { BotonEliminar } from "@/components/BotonEliminar";
import { PlanoTerritorio } from "@/components/PlanoTerritorio";
import { VisorPlano } from "@/components/VisorPlano";
import { CompartirPlano } from "@/components/CompartirPlano";
import { EditarTerritorioModal } from "@/components/EditarTerritorioModal";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MAX_ARCHIVO, TIPOS_ACEPTADOS } from "@/lib/archivos";

type Historial = {
  id: number;
  personaId: number | null;
  persona: string | null;
  personaEliminada: string | null;
  fechaInicio: string;
  fechaFin: string | null;
};

export default async function TerritorioPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!puede(u.rol, "editar")) notFound();
  const id = idDePagina((await params).id);
  const filas = await listarTerritorios(u.congregacionId);
  const fila = filas.find((t) => t.id === id);
  if (!fila) notFound();

  const [t] = await db
    .select()
    .from(schema.territorios)
    .where(and(eq(schema.territorios.id, id), eq(schema.territorios.congregacionId, u.congregacionId)));
  if (!t) notFound();
  const [historial, personas, zonas, [archivo]] = await Promise.all([
    db
      .select({
        id: schema.asignaciones.id,
        personaId: schema.asignaciones.personaId,
        persona: schema.personas.nombre,
        personaEliminada: schema.asignaciones.personaEliminada,
        fechaInicio: schema.asignaciones.fechaInicio,
        fechaFin: schema.asignaciones.fechaFin,
      })
      .from(schema.asignaciones)
      .leftJoin(schema.personas, eq(schema.personas.id, schema.asignaciones.personaId))
      .where(and(eq(schema.asignaciones.territorioId, id), eq(schema.asignaciones.congregacionId, u.congregacionId)))
      .orderBy(desc(schema.asignaciones.fechaInicio)),
    listarPersonas(u.congregacionId),
    listarZonas(u.congregacionId),
    // Solo los datos del archivo, sin los bytes
    db
      .select({
        nombreArchivo: schema.territorioArchivos.nombreArchivo,
        tipo: schema.territorioArchivos.tipo,
        tamano: schema.territorioArchivos.tamano,
        actualizadoEn: schema.territorioArchivos.actualizadoEn,
      })
      .from(schema.territorioArchivos)
      .where(eq(schema.territorioArchivos.territorioId, id)),
  ]);

  const puedeAsignar = puede(u.rol, "asignar");
  const puedeEditar = puede(u.rol, "editar");
  const puedeGestionar = puede(u.rol, "gestionar");
  const hoyStr = hoy();
  const nombresPersonas = personas.map((p) => p.nombre);
  const nombreCompleto = t.nombre ? `${t.codigo} · ${t.nombre}` : t.codigo;

  const columnas: ColumnaDatos<Historial>[] = [
    {
      clave: "persona",
      cabecera: "Publicador",
      principal: true,
      celda: (a) =>
        a.personaId ? (
          <Link href={`${ruta}/personas/${a.personaId}`} className="underline-offset-4 hover:underline">{a.persona}</Link>
        ) : a.personaEliminada ? (
          <span className="text-muted-foreground">{a.personaEliminada}</span>
        ) : (
          <span className="text-muted-foreground">(desconocida)</span>
        ),
    },
    { clave: "inicio", cabecera: "Inicio", celda: (a) => fmtFecha(a.fechaInicio) },
    { clave: "fin", cabecera: "Fin", celda: (a) => (a.fechaFin ? fmtFecha(a.fechaFin) : <i>abierta</i>) },
    { clave: "dias", cabecera: "Días", numerica: true, celda: (a) => diasEntre(a.fechaInicio, a.fechaFin ?? hoyStr) },
  ];

  return (
    <>
      <p className="mb-2"><Link href={`${ruta}/territorios`} className="underline-offset-4 hover:underline">← Territorios</Link></p>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mb-0">{nombreCompleto}</h1>
        <EtiquetaEstado estado={fila.estado} />
        {puedeGestionar && (
          <div className="ml-auto">
            <EditarTerritorioModal
              formulario={{
                url: `${api}/territorios/${id}`,
                method: "PATCH",
                boton: "Guardar",
                mensajeExito: "Datos guardados.",
                campos: [
                  { tipo: "texto", nombre: "codigo", etiqueta: "Código", defecto: t.codigo, requerido: true, maxLength: 20 },
                  { tipo: "texto", nombre: "nombre", etiqueta: "Nombre", defecto: t.nombre ?? "", maxLength: 120 },
                  { tipo: "select", nombre: "zonaId", etiqueta: "Zona", defecto: String(t.zonaId), opciones: zonas.map((z) => ({ valor: String(z.id), texto: z.nombre })) },
                  { tipo: "textarea", nombre: "informacionAdicional", etiqueta: "Información adicional", defecto: t.informacionAdicional ?? "", ancho: "completo" },
                  { tipo: "checkbox", nombre: "enRevision", etiqueta: "En revisión (no se puede asignar)", defecto: t.enRevision, ancho: "completo" },
                ],
              }}
              plano={
                <PlanoTerritorio
                  api={api}
                  territorioId={id}
                  codigo={t.codigo}
                  archivo={archivo ? { nombreArchivo: archivo.nombreArchivo, tipo: archivo.tipo, tamano: archivo.tamano, version: archivo.actualizadoEn.getTime() } : null}
                  puedeEditar={puedeGestionar}
                  tiposAceptados={TIPOS_ACEPTADOS}
                  maxBytes={MAX_ARCHIVO}
                />
              }
            />
          </div>
        )}
      </div>

      <p className="mt-2 text-sm text-muted-foreground">
        Zona <Link href={`${ruta}/territorios/zonas/${t.zonaId}`} className="underline-offset-4 hover:underline">{fila.zona}</Link>
        {fila.estado === "asignado" && (
          <>
            {" "}· asignado a{" "}
            <b className="text-foreground">{fila.personaRefId ? <Link href={`${ruta}/personas/${fila.personaRefId}`} className="underline-offset-4 hover:underline">{fila.personaRef}</Link> : "(sin publicador)"}</b>{" "}
            desde {fmtFecha(fila.fechaRef)} ({fila.dias} días) <Punto s={fila.semaforo} />
          </>
        )}
        {fila.estado !== "asignado" && fila.fechaRef && <> · última vez completado el {fmtFecha(fila.fechaRef)} (hace {fila.dias} días)</>}
      </p>
      {t.informacionAdicional && <p className="mt-3 rounded-md bg-muted p-3 text-sm">{t.informacionAdicional}</p>}
      {t.ultimaCompletadaPrevia && (
        <p className="mt-2 text-sm text-muted-foreground">Última completada según el S-13 antes de las asignaciones registradas: {fmtFecha(t.ultimaCompletadaPrevia)}</p>
      )}

      <section className="mt-4 grid gap-2" aria-label="Plano">
        {archivo && archivo.tipo !== "application/pdf" ? (
          <>
            <VisorPlano src={`${api}/territorios/${id}/archivo?v=${archivo.actualizadoEn.getTime()}`} alt={`Plano del territorio ${t.codigo}`} codigo={t.codigo} />
            <div>
              <CompartirPlano src={`${api}/territorios/${id}/archivo?v=${archivo.actualizadoEn.getTime()}`} codigo={t.codigo} tipo={archivo.tipo} />
            </div>
          </>
        ) : archivo ? (
          <p className="text-sm">Este plano está en PDF (formato anterior). <a href={`${api}/territorios/${id}/archivo?descargar=1&v=${archivo.actualizadoEn.getTime()}`} className="underline">Descargar</a></p>
        ) : (
          <p className="text-muted-foreground">Este territorio todavía no tiene plano.</p>
        )}
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {puedeAsignar && (
          <Card>
            <CardHeader>
              <CardTitle>{fila.estado === "asignado" ? "Devolver" : "Asignar"}</CardTitle>
            </CardHeader>
            <CardContent>
              {fila.estado === "asignado" ? (
                <ApiForm
                  url={`${api}/territorios/${id}/devolver`}
                  boton="Devolver"
                  variante="secundario"
                  disposicion="linea"
                  campos={[{ tipo: "fecha", nombre: "fechaFin", etiqueta: "Fecha de fin", defecto: hoyStr, requerido: true }]}
                />
              ) : fila.estado === "revision" ? (
                <p className="text-sm text-muted-foreground">Está en revisión: no se puede asignar hasta quitar la revisión.</p>
              ) : (
                <ApiForm
                  url={`${api}/territorios/${id}/asignar`}
                  boton="Asignar"
                  variante="secundario"
                  campos={[
                    { tipo: "texto", nombre: "persona", etiqueta: "Publicador (si no existe, se crea)", requerido: true, sugerencias: nombresPersonas, ancho: "completo" },
                    { tipo: "fecha", nombre: "fechaInicio", etiqueta: "Fecha de inicio", defecto: hoyStr, requerido: true },
                  ]}
                />
              )}
            </CardContent>
          </Card>
        )}

      </div>

      <h2 className="mt-8">Historial de asignaciones</h2>
      <TablaDatos<Historial>
        columnas={columnas}
        filas={historial}
        claveFila={(a) => a.id}
        vacia="Sin asignaciones registradas."
        claseFila={(a) => (a.fechaFin ? "text-muted-foreground" : undefined)}
        acciones={
          puedeEditar
            ? (a) => (
                <CorregirAsignacion
                  api={api}
                  asignacionId={a.id}
                  persona={a.persona ?? null}
                  personaEliminada={a.personaEliminada ?? null}
                  fechaInicio={a.fechaInicio}
                  fechaFin={a.fechaFin ?? null}
                  nombresPersonas={nombresPersonas}
                />
              )
            : undefined
        }
      />

      {puedeEditar && (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Añadir asignación al historial</CardTitle>
            </CardHeader>
            <CardContent>
              <ApiForm
                url="/api/asignaciones"
                boton="Añadir"
                resetear
                campos={[
                  { tipo: "oculto", nombre: "territorioId", valor: String(id) },
                  { tipo: "texto", nombre: "persona", etiqueta: "Publicador", requerido: true, sugerencias: nombresPersonas, ancho: "completo" },
                  { tipo: "fecha", nombre: "fechaInicio", etiqueta: "Inicio", requerido: true },
                  { tipo: "fecha", nombre: "fechaFin", etiqueta: "Fin (vacío = abierta)" },
                ]}
              />
            </CardContent>
          </Card>

        </div>
      )}
      {puedeGestionar && (
        <div className="mt-10 border-t pt-6">
          <BotonEliminar url={`${api}/territorios/${id}`} tipo="el territorio" nombre={nombreCompleto} aviso="También se eliminarán su historial de asignaciones y su plano." />
        </div>
      )}
    </>
  );
}
