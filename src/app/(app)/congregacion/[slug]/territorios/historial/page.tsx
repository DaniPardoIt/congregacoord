import Link from "next/link";
import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { notFound } from "next/navigation";
import { and, desc, eq, gte, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede } from "@/lib/sesion";
import { territoriosActivo } from "@/lib/complementos";
import { esFechaValida, fmtFecha } from "@/lib/util";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type SP = Promise<Record<string, string | undefined>>;

type Fila = {
  id: number;
  territorioId: number;
  codigo: string;
  zonaId: number;
  zona: string;
  personaId: number | null;
  persona: string | null;
  personaEliminada: string | null;
  fechaInicio: string;
  fechaFin: string | null;
};

export default async function HistorialPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SP }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!puede(u.rol, "editar")) notFound();
  const sp = await searchParams;
  // Parámetros de la URL: se descartan los que no son fechas válidas
  const desde = esFechaValida(sp.desde) ? sp.desde : "";
  const hasta = esFechaValida(sp.hasta) ? sp.hasta : "";
  const q = String(sp.q ?? "").trim().slice(0, 100);

  const condiciones = [eq(schema.asignaciones.congregacionId, u.congregacionId)];
  // Asignaciones que tocan el intervalo [desde, hasta]
  if (desde) condiciones.push(or(sql`${schema.asignaciones.fechaFin} IS NULL`, gte(schema.asignaciones.fechaFin, desde))!);
  if (hasta) condiciones.push(lte(schema.asignaciones.fechaInicio, hasta));
  if (q)
    condiciones.push(
      or(
        sql`${schema.territorios.codigo} ILIKE ${"%" + q + "%"}`,
        sql`COALESCE(${schema.personas.nombre}, ${schema.asignaciones.personaEliminada}) ILIKE ${"%" + q + "%"}`,
        sql`${schema.zonas.nombre} ILIKE ${"%" + q + "%"}`,
      )!,
    );

  const filas: Fila[] = await db
    .select({
      id: schema.asignaciones.id,
      territorioId: schema.territorios.id,
      codigo: schema.territorios.codigo,
      zonaId: schema.zonas.id,
      zona: schema.zonas.nombre,
      personaId: schema.asignaciones.personaId,
      persona: schema.personas.nombre,
      personaEliminada: schema.asignaciones.personaEliminada,
      fechaInicio: schema.asignaciones.fechaInicio,
      fechaFin: schema.asignaciones.fechaFin,
    })
    .from(schema.asignaciones)
    .innerJoin(schema.territorios, eq(schema.territorios.id, schema.asignaciones.territorioId))
    .innerJoin(schema.zonas, eq(schema.zonas.id, schema.territorios.zonaId))
    .leftJoin(schema.personas, eq(schema.personas.id, schema.asignaciones.personaId))
    .where(and(...condiciones))
    .orderBy(desc(sql`COALESCE(${schema.asignaciones.fechaFin}, ${schema.asignaciones.fechaInicio})`), desc(schema.asignaciones.id))
    .limit(500);

  const columnas: ColumnaDatos<Fila>[] = [
    { clave: "territorio", cabecera: "Territorio", principal: true, celda: (a) => <Link href={`${ruta}/territorios/${a.territorioId}`} className="font-semibold underline-offset-4 hover:underline">{a.codigo}</Link> },
    { clave: "zona", cabecera: "Zona", celda: (a) => <Link href={`${ruta}/territorios/zonas/${a.zonaId}`} className="underline-offset-4 hover:underline">{a.zona}</Link> },
    {
      clave: "persona",
      cabecera: "Publicador",
      celda: (a) =>
        a.personaId ? (
          <Link href={`${ruta}/personas/${a.personaId}`} className="underline-offset-4 hover:underline">{a.persona}</Link>
        ) : a.personaEliminada ? (
          <span className="text-muted-foreground">{a.personaEliminada}</span>
        ) : (
          ""
        ),
    },
    { clave: "inicio", cabecera: "Inicio", celda: (a) => fmtFecha(a.fechaInicio) },
    { clave: "fin", cabecera: "Fin", celda: (a) => (a.fechaFin ? fmtFecha(a.fechaFin) : <i>abierta</i>) },
  ];

  return (
    <>
      <h1>Historial de asignaciones</h1>

      <form method="get" className="mt-4 grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
        <div className="grid gap-1.5">
          <Label htmlFor="historial-q">Buscar (territorio, publicador o zona)</Label>
          <Input id="historial-q" name="q" defaultValue={q} className="h-11" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="historial-desde">Desde</Label>
          <Input id="historial-desde" type="date" name="desde" defaultValue={desde} className="h-11" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="historial-hasta">Hasta</Label>
          <Input id="historial-hasta" type="date" name="hasta" defaultValue={hasta} className="h-11" />
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" className="h-11">Filtrar</Button>
          <Link href={`${ruta}/territorios/historial`} className="text-sm underline-offset-4 hover:underline">Limpiar</Link>
        </div>
      </form>

      <p className="mt-4 mb-3 text-sm text-muted-foreground">
        {filas.length} asignaciones{filas.length === 500 ? " (se muestran las 500 más recientes)" : ""}
      </p>
      <TablaDatos<Fila> columnas={columnas} filas={filas} claveFila={(a) => a.id} vacia="No hay asignaciones con estos filtros." />
    </>
  );
}
