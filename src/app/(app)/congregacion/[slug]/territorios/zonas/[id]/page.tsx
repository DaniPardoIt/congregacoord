import Link from "next/link";
import { TerritoriosNoDisponible } from "@/components/TerritoriosNoDisponible";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede, idDePagina } from "@/lib/sesion";
import { territoriosActivo } from "@/lib/complementos";
import { listarTerritorios, type FilaTerritorio } from "@/lib/territorios";
import { EtiquetaEstado, Punto } from "@/components/Semaforo";
import { ApiForm } from "@/components/ApiForm";
import { BotonEliminar } from "@/components/BotonEliminar";
import { Resumen } from "@/components/Resumen";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtFecha } from "@/lib/util";

export default async function ZonaPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!(await territoriosActivo(u.congregacionId))) return <TerritoriosNoDisponible />;
  if (!puede(u.rol, "editar")) notFound();
  const id = idDePagina((await params).id);
  const [zona] = await db
    .select()
    .from(schema.zonas)
    .where(and(eq(schema.zonas.id, id), eq(schema.zonas.congregacionId, u.congregacionId)));
  if (!zona) notFound();

  const ts = (await listarTerritorios(u.congregacionId)).filter((t) => t.zonaId === id);
  const asig = ts.filter((t) => t.estado === "asignado");
  const gestionar = puede(u.rol, "gestionar");

  const columnas: ColumnaDatos<FilaTerritorio>[] = [
    { clave: "codigo", cabecera: "Código", principal: true, celda: (t) => <Link href={`${ruta}/territorios/${t.id}`} className="font-semibold underline-offset-4 hover:underline">{t.codigo}</Link> },
    { clave: "nombre", cabecera: "Nombre", celda: (t) => t.nombre ?? "" },
    { clave: "estado", cabecera: "Estado", celda: (t) => <EtiquetaEstado estado={t.estado} /> },
    { clave: "fecha", cabecera: "Fecha ref.", celda: (t) => fmtFecha(t.fechaRef) },
    { clave: "dias", cabecera: "Días", numerica: true, celda: (t) => <><Punto s={t.semaforo} />{t.dias ?? ""}</> },
    {
      clave: "persona",
      cabecera: "Publicador",
      celda: (t) => (t.personaRefId ? <Link href={`${ruta}/personas/${t.personaRefId}`} className="underline-offset-4 hover:underline">{t.personaRef}</Link> : (t.personaRef ?? "")),
    },
  ];

  return (
    <>
      <p className="mb-2"><Link href={`${ruta}/territorios/zonas`} className="underline-offset-4 hover:underline">← Zonas</Link></p>
      <h1>{zona.nombre}</h1>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Resumen valor={ts.length} texto="territorios" />
        <Resumen valor={asig.length} texto="asignados" />
        <Resumen valor={<><Punto s="warning" />{asig.filter((t) => t.semaforo === "warning").length}</>} texto="aviso" />
        <Resumen valor={<><Punto s="ko" />{asig.filter((t) => t.semaforo === "ko").length}</>} texto="Caducado" />
        <Resumen valor={ts.filter((t) => t.estado === "disponible" || t.estado === "nunca").length} texto="disponibles" />
      </div>

      {gestionar && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Cambiar nombre</CardTitle>
            </CardHeader>
            <CardContent>
              <ApiForm
                url={`${api}/zonas/${id}`}
                method="PATCH"
                boton="Guardar nombre"
                mensajeExito="Nombre guardado."
                disposicion="linea"
                campos={[{ tipo: "texto", nombre: "nombre", etiqueta: "Nombre de la zona", defecto: zona.nombre, requerido: true, maxLength: 120 }]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Eliminar zona</CardTitle>
              <CardDescription>
                {ts.length > 0 ? `Tiene ${ts.length} territorios: muévelos a otra zona desde su ficha antes de poder eliminarla.` : "La zona no tiene territorios."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BotonEliminar url={`${api}/zonas/${id}`} tipo="la zona" nombre={zona.nombre} />
            </CardContent>
          </Card>
        </div>
      )}

      <section className="mt-8 grid gap-3">
        <h2>Territorios de la zona</h2>
        <TablaDatos<FilaTerritorio>
          columnas={columnas}
          filas={ts}
          claveFila={(t) => t.id}
          vacia="Esta zona no tiene territorios."
          claseFila={(t) => (t.semaforo === "ko" ? "bg-ko-soft" : t.semaforo === "warning" ? "bg-warning-soft" : undefined)}
        />
      </section>
    </>
  );
}
