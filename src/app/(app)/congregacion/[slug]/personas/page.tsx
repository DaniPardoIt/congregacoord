import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede } from "@/lib/sesion";
import { territoriosActivo } from "@/lib/complementos";
import { FormularioEnModal } from "@/components/FormularioEnModal";
import { BotonEliminarFila, EliminarProvider } from "@/components/EliminarProvider";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtFecha } from "@/lib/util";

type Fila = {
  id: number;
  nombre: string;
  actuales: number;
  total: number;
  ultima: string | null;
  usuarioId: number | null;
  usuario: string | null;
};

export default async function PersonasPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ q?: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!puede(u.rol, "editar")) notFound();
  const q = String((await searchParams).q ?? "").trim().toLowerCase().slice(0, 100);
  const filas: Fila[] = await db
    .select({
      id: schema.personas.id,
      nombre: schema.personas.nombre,
      actuales: sql<number>`count(${schema.asignaciones.id}) filter (where ${schema.asignaciones.fechaFin} is null)`.mapWith(Number),
      total: sql<number>`count(${schema.asignaciones.id})`.mapWith(Number),
      ultima: sql<string | null>`max(coalesce(${schema.asignaciones.fechaFin}, ${schema.asignaciones.fechaInicio}))`,
      usuarioId: schema.usuarios.id,
      usuario: schema.usuarios.nombre,
    })
    .from(schema.personas)
    .leftJoin(schema.asignaciones, eq(schema.asignaciones.personaId, schema.personas.id))
    .leftJoin(schema.usuarios, and(eq(schema.usuarios.personaId, schema.personas.id), eq(schema.usuarios.congregacionId, u.congregacionId)))
    .where(eq(schema.personas.congregacionId, u.congregacionId))
    .groupBy(schema.personas.id, schema.usuarios.id, schema.usuarios.nombre)
    .orderBy(asc(schema.personas.nombre));
  const gestionar = puede(u.rol, "gestionar");
  const terrOn = await territoriosActivo(u.congregacionId);
  const lista = q ? filas.filter((p) => p.nombre.toLowerCase().includes(q)) : filas;
  const verUsuario = u.rol === "lector" || u.rol === "editor";

  // Columnas del listado: un complemento añade la suya con su visibilidad
  const columnas: ColumnaDatos<Fila>[] = [
    { clave: "nombre", cabecera: "Nombre", principal: true, celda: (p: Fila) => <Link href={`${ruta}/personas/${p.id}`} className="underline-offset-4 hover:underline">{p.nombre}</Link> },
  ];
  if (terrOn) {
    columnas.push({ clave: "territorios", cabecera: "Territorios", numerica: true, celda: (p: Fila) => p.actuales || "" });
    columnas.push({ clave: "ultima", cabecera: "Última actividad", celda: (p: Fila) => fmtFecha(p.ultima) });
  }
  columnas.push({
    clave: "usuario",
    cabecera: "Usuario vinculado",
    celda: (p: Fila) =>
      p.usuarioId ? (
        verUsuario ? p.usuario : <Link href={`${ruta}/usuarios/${p.usuarioId}`} className="underline-offset-4 hover:underline">{p.usuario}</Link>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  });

  return (
    <>
      <h1>Publicadores</h1>

      <form method="get" className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="grid gap-1.5 sm:w-80">
          <Label htmlFor="buscar-publicador">Buscar</Label>
          <Input id="buscar-publicador" name="q" defaultValue={q} className="h-11" />
        </div>
        <Button type="submit" variant="secondary" className="h-11">Filtrar</Button>
      </form>

      {gestionar && (
        <div className="mb-4">
          <FormularioEnModal
            etiqueta="Nuevo publicador"
            titulo="Nuevo publicador"
            descripcion="Escribe el nombre tal como debe aparecer en la lista."
            formulario={{
              url: `${api}/personas`,
              boton: "Añadir publicador",
              resetear: true,
              disposicion: "linea",
              campos: [{ tipo: "texto", nombre: "nombre", etiqueta: "Nombre", requerido: true, maxLength: 120 }],
            }}
          />
        </div>
      )}

      <p className="mb-3 text-sm text-muted-foreground">{lista.length} {lista.length === 1 ? "publicador" : "publicadores"}</p>

      <EliminarProvider>
        <TablaDatos<Fila>
          columnas={columnas}
          filas={lista}
          claveFila={(p) => p.id}
          vacia="No hay publicadores."
          acciones={
            gestionar
              ? (p) => (
                  <BotonEliminarFila
                    url={`${api}/personas/${p.id}`}
                    tipo="al publicador"
                    nombre={p.nombre}
                    variante="icono"
                    aviso={terrOn && p.total > 0 ? `Tiene ${p.total} asignaciones en el historial: se conservarán de forma anónima como Publicador eliminado nº ${p.id}.` : undefined}
                  />
                )
              : undefined
          }
        />
      </EliminarProvider>
    </>
  );
}
