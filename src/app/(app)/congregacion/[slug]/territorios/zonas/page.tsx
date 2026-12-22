import Link from "next/link";
import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede } from "@/lib/sesion";
import { territoriosActivo } from "@/lib/complementos";
import { listarTerritorios, type FilaTerritorio } from "@/lib/territorios";
import { ApiForm } from "@/components/ApiForm";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type FilaZona = { id: number; nombre: string; n: number; territorios: FilaTerritorio[] };

export default async function ZonasPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!puede(u.rol, "editar")) notFound();
  const [zonas, territorios] = await Promise.all([
    db
      .select({ id: schema.zonas.id, nombre: schema.zonas.nombre, n: sql<number>`count(${schema.territorios.id})`.mapWith(Number) })
      .from(schema.zonas)
      .leftJoin(schema.territorios, eq(schema.territorios.zonaId, schema.zonas.id))
      .where(eq(schema.zonas.congregacionId, u.congregacionId))
      .groupBy(schema.zonas.id)
      .orderBy(asc(schema.zonas.nombre)),
    listarTerritorios(u.congregacionId),
  ]);
  const gestionar = puede(u.rol, "gestionar");

  const filas: FilaZona[] = zonas.map((z) => ({ ...z, territorios: territorios.filter((t) => t.zonaId === z.id) }));
  const libres = (ts: FilaTerritorio[]) => ts.filter((t) => t.estado === "disponible" || t.estado === "nunca").length;
  const asignados = (ts: FilaTerritorio[]) => ts.filter((t) => t.estado === "asignado");

  const columnas: ColumnaDatos<FilaZona>[] = [
    { clave: "zona", cabecera: "Zona", principal: true, celda: (z) => <Link href={`${ruta}/territorios/zonas/${z.id}`} className="font-semibold underline-offset-4 hover:underline">{z.nombre}</Link> },
    { clave: "total", cabecera: "Territorios", numerica: true, celda: (z) => z.n },
    { clave: "asignados", cabecera: "Asignados", numerica: true, celda: (z) => asignados(z.territorios).length },
    { clave: "aviso", cabecera: "Aviso / Caducado", numerica: true, celda: (z) => `${asignados(z.territorios).filter((t) => t.semaforo === "warning").length} / ${asignados(z.territorios).filter((t) => t.semaforo === "ko").length}` },
    { clave: "disponibles", cabecera: "Disponibles", numerica: true, celda: (z) => libres(z.territorios) },
  ];

  return (
    <>
      <h1>Zonas</h1>
      {gestionar && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Nueva zona</CardTitle>
          </CardHeader>
          <CardContent>
            <ApiForm url="/api/zonas" boton="Añadir zona" resetear disposicion="linea" campos={[{ tipo: "texto", nombre: "nombre", etiqueta: "Nombre", requerido: true, maxLength: 120 }]} />
          </CardContent>
        </Card>
      )}
      <div className="mt-6">
        <TablaDatos<FilaZona> columnas={columnas} filas={filas} claveFila={(z) => z.id} vacia="No hay zonas." />
      </div>
    </>
  );
}
