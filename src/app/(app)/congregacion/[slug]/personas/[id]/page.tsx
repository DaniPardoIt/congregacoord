import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede, idDePagina, NOMBRE_ROL } from "@/lib/sesion";
import { listarPersonas } from "@/lib/territorios";
import { territoriosActivo } from "@/lib/complementos";
import { diasEntre, fmtFecha, hoy } from "@/lib/util";
import { ApiForm } from "@/components/ApiForm";
import { BotonEliminar } from "@/components/BotonEliminar";
import { EdicionHermano } from "@/components/EdicionHermano";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Asignacion = {
  id: number;
  territorioId: number;
  codigo: string;
  zonaId: number;
  zona: string;
  fechaInicio: string;
  fechaFin: string | null;
};

export default async function PersonaPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!puede(u.rol, "editar")) notFound();
  const id = idDePagina((await params).id);
  const [p] = await db
    .select()
    .from(schema.personas)
    .where(and(eq(schema.personas.id, id), eq(schema.personas.congregacionId, u.congregacionId)));
  if (!p) notFound();

  const [asigs, personas, terrOn] = await Promise.all([
    db
      .select({
        id: schema.asignaciones.id,
        territorioId: schema.territorios.id,
        codigo: schema.territorios.codigo,
        zonaId: schema.zonas.id,
        zona: schema.zonas.nombre,
        fechaInicio: schema.asignaciones.fechaInicio,
        fechaFin: schema.asignaciones.fechaFin,
      })
      .from(schema.asignaciones)
      .innerJoin(schema.territorios, eq(schema.territorios.id, schema.asignaciones.territorioId))
      .innerJoin(schema.zonas, eq(schema.zonas.id, schema.territorios.zonaId))
      .where(and(eq(schema.asignaciones.personaId, id), eq(schema.asignaciones.congregacionId, u.congregacionId)))
      // Abiertas primero (fin nulo), y dentro de cada grupo, la más reciente arriba
      .orderBy(sql`${schema.asignaciones.fechaFin} is not null`, desc(schema.asignaciones.fechaInicio)),
    listarPersonas(u.congregacionId),
    territoriosActivo(u.congregacionId),
  ]);
  const [usuarioVinculado] = await db
    .select({ id: schema.usuarios.id, nombre: schema.usuarios.nombre, rol: schema.usuarios.rol })
    .from(schema.usuarios)
    .where(and(eq(schema.usuarios.personaId, id), eq(schema.usuarios.congregacionId, u.congregacionId)));
  const hoyStr = hoy();
  const actuales = asigs.filter((a) => !a.fechaFin);
  const gestionar = puede(u.rol, "gestionar");

  const eliminar = gestionar ? (
    <BotonEliminar
      url={`${api}/personas/${id}`}
      tipo="al publicador"
      nombre={p.nombre}
      variante="boton"
      aviso={
        asigs.length > 0
          ? terrOn
            ? `Tiene ${asigs.length} asignaciones en el historial: se conservarán de forma anónima como Publicador eliminado nº ${p.id}.`
            : `Tiene asignaciones en el historial: se conservarán de forma anónima como Publicador eliminado nº ${p.id}.`
          : undefined
      }
    />
  ) : null;

  const columnasAsig: ColumnaDatos<Asignacion>[] = [
    { clave: "territorio", cabecera: "Territorio", principal: true, celda: (a) => <Link href={`${ruta}/territorios/${a.territorioId}`} className="font-semibold underline-offset-4 hover:underline">{a.codigo}</Link> },
    { clave: "zona", cabecera: "Zona", celda: (a) => <Link href={`${ruta}/territorios/zonas/${a.zonaId}`} className="underline-offset-4 hover:underline">{a.zona}</Link> },
    { clave: "inicio", cabecera: "Inicio", celda: (a) => fmtFecha(a.fechaInicio) },
    { clave: "fin", cabecera: "Fin", celda: (a) => (a.fechaFin ? fmtFecha(a.fechaFin) : <i>abierta</i>) },
    { clave: "dias", cabecera: "Días", numerica: true, celda: (a) => diasEntre(a.fechaInicio, a.fechaFin ?? hoyStr) },
  ];

  // Bloques de la ficha: un complemento añade el suyo aquí, sin tocar la plantilla
  const bloques = [
    {
      clave: "territorios",
      titulo: "Territorios",
      visible: terrOn,
      contenido: (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            {actuales.length} territorios asignados ahora · {asigs.length} asignaciones en total
          </p>
          <TablaDatos<Asignacion>
            columnas={columnasAsig}
            filas={asigs}
            claveFila={(a) => a.id}
            vacia="Sin asignaciones."
            claseFila={(a) => (a.fechaFin ? "text-muted-foreground" : undefined)}
          />
        </div>
      ),
    },
  ].filter((b) => b.visible);

  return (
    <>
      <p className="mb-3"><Link href={`${ruta}/personas`} className="underline-offset-4 hover:underline">← Publicadores</Link></p>

      {gestionar ? (
        <EdicionHermano nombre={p.nombre} eliminar={eliminar}>
          {/* Con usuario vinculado el nombre lo toma del usuario: no se edita aquí */}
          {!usuarioVinculado && (
            <Card>
              <CardHeader>
                <CardTitle>Cambiar nombre</CardTitle>
              </CardHeader>
              <CardContent>
                <ApiForm
                  url={`${api}/personas/${id}`}
                  method="PATCH"
                  boton="Guardar"
                  disposicion="linea"
                  campos={[{ tipo: "texto", nombre: "nombre", etiqueta: "Nombre", defecto: p.nombre, requerido: true, maxLength: 120 }]}
                />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Fusionar con otro publicador</CardTitle>
              <CardDescription>Pasa todas sus asignaciones al publicador elegido y borra esta ficha.</CardDescription>
            </CardHeader>
            <CardContent>
              <ApiForm
                url={`${api}/personas/${id}/fusionar`}
                boton="Fusionar"
                variante="peligro"
                confirmar={`¿Pasar todas las asignaciones de "${p.nombre}" al otro publicador y borrar esta ficha?`}
                disposicion="linea"
                campos={[
                  {
                    tipo: "texto",
                    nombre: "destino",
                    etiqueta: "Es el mismo publicador que",
                    requerido: true,
                    sugerencias: personas.filter((o) => o.id !== id).map((o) => o.nombre),
                  },
                ]}
              />
            </CardContent>
          </Card>
        </EdicionHermano>
      ) : (
        <h1>{p.nombre}</h1>
      )}

      {usuarioVinculado && (
        <p className="mt-3 text-sm text-muted-foreground">
          Usuario vinculado:{" "}
          {puede(u.rol, "admin") ? (
            <Link href={`${ruta}/usuarios/${usuarioVinculado.id}`} className="underline-offset-4 hover:underline">{usuarioVinculado.nombre}</Link>
          ) : (
            usuarioVinculado.nombre
          )}{" "}
          ({NOMBRE_ROL[usuarioVinculado.rol]}). El nombre se toma del usuario.
        </p>
      )}

      {bloques.map((b) => (
        <section key={b.clave} className="mt-8 grid gap-3">
          <h2>{b.titulo}</h2>
          {b.contenido}
        </section>
      ))}
    </>
  );
}
