import { requerirSuperadmin } from "@/lib/sesion";
import { db, schema } from "@/db";
import { asc, eq } from "drizzle-orm";
import { ApiForm } from "@/components/ApiForm";
import { TablaDatos, type ColumnaDatos } from "@/components/TablaDatos";

type Fila = { id: number; nombre: string; email: string; activo: boolean };

/** Superadministradores del sistema: no pertenecen a ninguna congregación. */
export default async function SuperadministradoresPage() {
  await requerirSuperadmin();
  const filas: Fila[] = await db
    .select({ id: schema.usuarios.id, nombre: schema.usuarios.nombre, email: schema.usuarios.email, activo: schema.usuarios.activo })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.rol, "superadmin"))
    .orderBy(asc(schema.usuarios.nombre));

  const columnas: ColumnaDatos<Fila>[] = [
    { clave: "nombre", cabecera: "Nombre", principal: true, celda: (f) => f.nombre },
    { clave: "email", cabecera: "Correo de Google", celda: (f) => f.email },
    { clave: "activo", cabecera: "Estado", celda: (f) => (f.activo ? "Activo" : "Inactivo") },
  ];

  return (
    <>
      <h1>Superadministradores</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Usuarios del sistema, sin congregación. Pueden entrar en cualquier congregación. Solo un superadministrador puede darlos de alta.
      </p>
      <div className="mb-6">
        <ApiForm
          url="/api/sistema/superadministradores"
          boton="Dar de alta superadministrador"
          resetear
          disposicion="linea"
          campos={[
            { tipo: "texto", nombre: "nombre", etiqueta: "Nombre", requerido: true, maxLength: 120 },
            { tipo: "texto", nombre: "email", etiqueta: "Correo de Google", requerido: true, maxLength: 200 },
          ]}
        />
      </div>
      <TablaDatos<Fila> columnas={columnas} filas={filas} claveFila={(f) => f.id} vacia="No hay superadministradores." />
    </>
  );
}
