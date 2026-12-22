import Link from "next/link";
import { notFound } from "next/navigation";
import { requerirSuperadmin } from "@/lib/sesion";
import { listarCongregaciones } from "@/lib/congregaciones";
import { AnadirCongregacion } from "@/components/AnadirCongregacion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";

type Fila = Awaited<ReturnType<typeof listarCongregaciones>>[number];

export default async function CongregacionesPage() {
  const u = await requerirSuperadmin();
  const filas = await listarCongregaciones();

  const columnas: ColumnaDatos<Fila>[] = [
    { clave: "nombre", cabecera: "Congregación", principal: true, celda: (c) => <Link href={`/congregacion/${c.slug}`} className="font-semibold underline-offset-4 hover:underline">{c.nombre}</Link> },
    { clave: "entrar", cabecera: "Acceso", celda: (c) => <Link href={`/congregacion/${c.slug}`} className="underline-offset-4 hover:underline">Entrar</Link> },
    { clave: "editar", cabecera: "Administrar", celda: (c) => <Link href={`/sistema/congregaciones/${c.id}`} className="underline-offset-4 hover:underline">Renombrar o borrar</Link> },
    { clave: "slug", cabecera: "Identificador", celda: (c) => <span className="font-mono text-sm">{c.slug}</span> },
    { clave: "publicadores", cabecera: "Publicadores", numerica: true, celda: (c) => c.publicadores },
    { clave: "territorios", cabecera: "Territorios", numerica: true, celda: (c) => c.territorios },
    { clave: "usuarios", cabecera: "Usuarios", numerica: true, celda: (c) => c.usuarios },
  ];

  return (
    <>
      <h1>Congregaciones</h1>
      <p className="mb-4 text-sm text-muted-foreground">Solo el superadministrador puede crear, editar o borrar congregaciones.</p>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle>Congregaciones</CardTitle>
          <AnadirCongregacion />
        </CardHeader>
        <CardContent>
          <TablaDatos<Fila> columnas={columnas} filas={filas} claveFila={(c) => c.id} vacia="No hay congregaciones." />
        </CardContent>
      </Card>
    </>
  );
}
