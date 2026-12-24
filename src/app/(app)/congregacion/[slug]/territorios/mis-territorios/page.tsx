import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { and, desc, eq, inArray } from "drizzle-orm";
import { Check } from "lucide-react";
import { MiniaturaPlano } from "@/components/MiniaturaPlano";
import { db, schema } from "@/db";
import { requerirEnCongregacion } from "@/lib/sesion";
import { configTerritorios, territoriosActivo } from "@/lib/complementos";
import { listarTerritorios } from "@/lib/territorios";
import { misTerritoriosActivo, personaVinculada } from "@/lib/misTerritorios";
import { compararCodigo, fmtFecha } from "@/lib/util";
import { AccionFila } from "@/components/AccionFila";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import type { FilaTerritorio } from "@/lib/territorios";

const TIPO = { solicitar: "Solicitar", devolver: "Devolver" } as const;
const ESTADO = { pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada" } as const;

type Peticion = {
  id: number;
  tipo: string;
  estado: string;
  creadoEn: Date;
  codigo: string | null;
};

export default async function MisTerritoriosPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!(await misTerritoriosActivo(u.congregacionId))) {
    return (
      <>
        <h1>Mis territorios</h1>
        <p className="text-muted-foreground">Esta sección todavía no está disponible.</p>
      </>
    );
  }
  const personaId = await personaVinculada(u);
  if (!personaId) {
    return (
      <>
        <h1>Mis territorios</h1>
        <p className="text-muted-foreground">Tu usuario no tiene un publicador vinculado. Pide a un administrador que lo vincule.</p>
      </>
    );
  }

  const filas = await listarTerritorios(u.congregacionId);
  const mios = filas.filter((f) => f.estado === "asignado" && f.personaRefId === personaId);
  // Plano (solo los datos de la miniatura, sin los bytes) de los territorios asignados
  const archivos = mios.length
    ? await db
        .select({
          territorioId: schema.territorioArchivos.territorioId,
          nombreArchivo: schema.territorioArchivos.nombreArchivo,
          tipo: schema.territorioArchivos.tipo,
          version: schema.territorioArchivos.actualizadoEn,
        })
        .from(schema.territorioArchivos)
        .where(inArray(schema.territorioArchivos.territorioId, mios.map((f) => f.id)))
    : [];
  const planoPorTerritorio = new Map(archivos.map((a) => [a.territorioId, a]));
  const cfg = await configTerritorios(u.congregacionId);
  const sol = cfg.solicitudes;
  const max = cfg.maxPorPublicador;
  // Territorios con una petición de asignación pendiente: no se ofrecen como libres
  const conPeticionPendiente = new Set(
    (
      await db
        .select({ territorioId: schema.solicitudesTerritorio.territorioId })
        .from(schema.solicitudesTerritorio)
        .where(
          and(
            eq(schema.solicitudesTerritorio.congregacionId, u.congregacionId),
            eq(schema.solicitudesTerritorio.tipo, "solicitar"),
            eq(schema.solicitudesTerritorio.estado, "pendiente"),
          ),
        )
    )
      .map((r) => r.territorioId)
      .filter((id): id is number => id !== null),
  );
  // Listado solo si está permitido y con las zonas marcadas. Los más antiguos primero (nunca completado, el primero).
  const libres = sol.permitir && sol.listado
    ? filas
        .filter((f) => (f.estado === "disponible" || f.estado === "nunca") && sol.zonaIds.includes(f.zonaId) && !conPeticionPendiente.has(f.id))
        .sort((a, b) => (a.fechaRef ?? "").localeCompare(b.fechaRef ?? "") || compararCodigo(a.codigo, b.codigo))
        .slice(0, sol.limiteListado)
    : [];
  const peticiones: Peticion[] = await db
    .select({
      id: schema.solicitudesTerritorio.id,
      tipo: schema.solicitudesTerritorio.tipo,
      estado: schema.solicitudesTerritorio.estado,
      creadoEn: schema.solicitudesTerritorio.creadoEn,
      codigo: schema.territorios.codigo,
    })
    .from(schema.solicitudesTerritorio)
    .leftJoin(schema.territorios, eq(schema.territorios.id, schema.solicitudesTerritorio.territorioId))
    .where(eq(schema.solicitudesTerritorio.personaId, personaId))
    .orderBy(desc(schema.solicitudesTerritorio.creadoEn))
    .limit(30);

  const colMios: ColumnaDatos<FilaTerritorio>[] = [
    {
      clave: "plano",
      cabecera: "Plano",
      celda: (f) => {
        const a = planoPorTerritorio.get(f.id);
        return a ? <MiniaturaPlano url={`${api}/territorios/${f.id}/archivo?v=${a.version.getTime()}`} tipo={a.tipo} nombre={a.nombreArchivo} codigo={f.codigo} /> : null;
      },
    },
    {
      clave: "codigo",
      cabecera: "Código",
      principal: true,
      celda: (f) => <span className="font-semibold">{f.codigo}</span>,
    },
    { clave: "nombre", cabecera: "Nombre", celda: (f) => f.nombre ?? "" },
    { clave: "zona", cabecera: "Zona", celda: (f) => f.zona },
    { clave: "desde", cabecera: "Desde", celda: (f) => fmtFecha(f.fechaRef) },
    { clave: "dias", cabecera: "Días", numerica: true, celda: (f) => f.dias ?? "" },
    { clave: "info", cabecera: "Información", celda: (f) => f.informacionAdicional ?? "" },
  ];
  const colLibres: ColumnaDatos<FilaTerritorio>[] = [
    { clave: "codigo", cabecera: "Código", principal: true, celda: (f) => <span className="font-semibold">{f.codigo}</span> },
    { clave: "nombre", cabecera: "Nombre", celda: (f) => f.nombre ?? "" },
    { clave: "zona", cabecera: "Zona", celda: (f) => f.zona },
    { clave: "ultima", cabecera: "Última vez completado", celda: (f) => fmtFecha(f.fechaRef) },
  ];
  const colPeticiones: ColumnaDatos<Peticion>[] = [
    { clave: "fecha", cabecera: "Fecha", principal: true, celda: (p) => fmtFecha(p.creadoEn.toISOString().slice(0, 10)) },
    { clave: "tipo", cabecera: "Petición", celda: (p) => TIPO[p.tipo as keyof typeof TIPO] ?? p.tipo },
    { clave: "territorio", cabecera: "Territorio", celda: (p) => p.codigo ?? "Sin territorio (lo asignará un colaborador)" },
    { clave: "estado", cabecera: "Estado", celda: (p) => ESTADO[p.estado as keyof typeof ESTADO] ?? p.estado },
  ];

  return (
    <>
      <h1>Mis territorios</h1>

      {max !== null && mios.length >= max && (
        <p className="mt-2 text-sm text-muted-foreground">
          Has llegado al máximo de {max} territorios. Devuelve uno para pedir otro.
        </p>
      )}

      <section className="mt-6 grid gap-3">
        <h2>Asignados a mí</h2>
        <TablaDatos<FilaTerritorio>
          columnas={colMios}
          filas={mios}
          claveFila={(f) => f.id}
          vacia="No tienes territorios asignados."
          acciones={(f) => (
            <AccionFila
                url={`${api}/territorios/${f.id}/devolver`}
                boton="Completado"
                icono={<Check className="size-4" aria-hidden />}
                variante="secundario"
                cuerpo={{}}
                confirmar={`¿Confirmas que ya has predicado ${f.codigo} y que está completado? El territorio se devolverá ahora.`}
                mensajeExito="Territorio devuelto."
              />
          )}
        />
      </section>

      {sol.permitir && !sol.listado && (
        <section className="mt-8 grid gap-3">
          <h2>Pedir un territorio</h2>
          <p className="text-sm text-muted-foreground">Un colaborador o un administrador te asignará un territorio.</p>
          <div>
            <AccionFila url={`${api}/solicitudes`} boton="Pedir territorio" cuerpo={{ tipo: "solicitar" }} mensajeExito="Petición enviada." />
          </div>
        </section>
      )}

      {sol.permitir && sol.listado && (
      <section className="mt-8 grid gap-3">
        <h2>Territorios libres</h2>
        <p className="text-sm text-muted-foreground">Puedes pedir cualquiera de estos. {sol.asignacionAutomatica ? "Se te asignará al instante." : "Un colaborador o un administrador tendrá que aprobar la petición."}</p>
        <TablaDatos<FilaTerritorio>
          columnas={colLibres}
          filas={libres}
          claveFila={(f) => f.id}
          vacia="No hay territorios libres ahora."
          acciones={(f) => (
            <AccionFila url={`${api}/solicitudes`} boton="Solicitar" cuerpo={{ tipo: "solicitar", territorioId: String(f.id) }} mensajeExito="Petición enviada." />
          )}
        />
      </section>

      )}

      <section className="mt-8 grid gap-3">
        <h2>Mis peticiones</h2>
        <TablaDatos<Peticion> columnas={colPeticiones} filas={peticiones} claveFila={(p) => p.id} vacia="Todavía no has enviado peticiones." />
      </section>

    </>
  );
}
