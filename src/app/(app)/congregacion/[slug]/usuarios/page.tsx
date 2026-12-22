import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede, NOMBRE_ROL } from "@/lib/sesion";
import { listarPersonas } from "@/lib/territorios";
import { ApiForm } from "@/components/ApiForm";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Rol } from "@/db/schema";

const ROLES: Rol[] = ["lector", "editor", "admin"];

type Fila = {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  personaId: number | null;
  persona: string | null;
};

export default async function UsuariosPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!puede(u.rol, "admin")) notFound();
  const [usuarios, personas] = await Promise.all([
    db
      .select({
        id: schema.usuarios.id,
        nombre: schema.usuarios.nombre,
        email: schema.usuarios.email,
        rol: schema.usuarios.rol,
        activo: schema.usuarios.activo,
        personaId: schema.personas.id,
        persona: schema.personas.nombre,
      })
      .from(schema.usuarios)
      .leftJoin(schema.personas, eq(schema.personas.id, schema.usuarios.personaId))
      .where(eq(schema.usuarios.congregacionId, u.congregacionId))
      .orderBy(asc(schema.usuarios.nombre)),
    listarPersonas(u.congregacionId),
  ]);

  const columnas: ColumnaDatos<Fila>[] = [
    { clave: "nombre", cabecera: "Nombre", principal: true, celda: (x) => <><Link href={`${ruta}/usuarios/${x.id}`} className="font-semibold underline-offset-4 hover:underline">{x.nombre}</Link>{x.id === u.id && <span className="text-muted-foreground"> (tú)</span>}</> },
    { clave: "email", cabecera: "Email", celda: (x) => x.email },
    { clave: "rol", cabecera: "Rol", celda: (x) => NOMBRE_ROL[x.rol] },
    { clave: "persona", cabecera: "Publicador vinculado", celda: (x) => (x.personaId ? <Link href={`${ruta}/personas/${x.personaId}`} className="underline-offset-4 hover:underline">{x.persona}</Link> : <span className="text-muted-foreground">—</span>) },
    { clave: "estado", cabecera: "Estado", celda: (x) => (x.activo ? "Activo" : "Desactivado") },
  ];

  return (
    <>
      <h1>Usuarios</h1>
      <div className="mt-2 grid gap-1 text-sm text-muted-foreground">
        <p>Publicador: solo consulta. Colaborador: asigna, devuelve y corrige el historial. Administrador: además crea, modifica y elimina territorios, publicadores y zonas, y gestiona la configuración y los usuarios. Solo el superadministrador puede dar o quitar el rol de administrador.</p>
        <p>Cada usuario entra con Google usando exactamente el email que pongas aquí. Nadie más puede entrar.</p>
      </div>

      <div className="mt-6">
        <TablaDatos<Fila> columnas={columnas} filas={usuarios} claveFila={(x) => x.id} vacia="No hay usuarios." />
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Nuevo usuario</CardTitle>
          <CardDescription>El email debe ser la cuenta de Google de la persona.</CardDescription>
        </CardHeader>
        <CardContent>
          <ApiForm
            url="/api/usuarios"
            boton="Crear usuario"
            resetear
            campos={[
              { tipo: "texto", nombre: "nombre", etiqueta: "Nombre", requerido: true, maxLength: 120 },
              { tipo: "email", nombre: "email", etiqueta: "Email de su cuenta de Google", requerido: true, maxLength: 254 },
              {
                tipo: "select",
                nombre: "rol",
                etiqueta: "Rol",
                defecto: "editor",
                opciones: ROLES.filter((r) => r !== "admin" || u.rol === "superadmin").map((r) => ({ valor: r, texto: NOMBRE_ROL[r] })),
              },
              { tipo: "persona", nombre: "personaId", nombreNueva: "personaNueva", etiqueta: "Publicador vinculado", personas, ancho: "completo" },
            ]}
          />
        </CardContent>
      </Card>
    </>
  );
}
