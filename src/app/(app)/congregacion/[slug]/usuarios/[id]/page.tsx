import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirEnCongregacion, puede, idDePagina, NOMBRE_ROL } from "@/lib/sesion";
import { listarPersonas } from "@/lib/territorios";
import { ApiForm } from "@/components/ApiForm";
import { BotonEliminar } from "@/components/BotonEliminar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Rol } from "@/db/schema";

const ROLES: Rol[] = ["lector", "editor", "admin"];

export default async function UsuarioPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!puede(u.rol, "admin")) notFound();
  const id = idDePagina((await params).id);
  const [x] = await db
    .select()
    .from(schema.usuarios)
    .where(and(eq(schema.usuarios.id, id), eq(schema.usuarios.congregacionId, u.congregacionId)));
  if (!x) notFound();
  const personas = await listarPersonas(u.congregacionId);
  const vinculada = x.personaId ? personas.find((p) => p.id === x.personaId) : undefined;

  // Mismas reglas que la API: solo el superadministrador gestiona administradores,
  // el superadministrador no se toca, y nadie se modifica ni elimina a sí mismo en rol/estado.
  const soySuper = u.rol === "superadmin";
  const esSuper = x.rol === "superadmin";
  const esSelf = x.id === u.id;
  const esAdmin = x.rol === "admin";
  const datosEditables = esAdmin ? soySuper : esSuper ? esSelf && soySuper : true;
  const gestionable = !esSuper && !(esAdmin && !soySuper);
  const rolEditable = gestionable && !esSelf;
  const eliminable = gestionable && !esSelf;
  const rolesOfrecidos = ROLES.filter((r) => r !== "admin" || soySuper);

  return (
    <>
      <p className="mb-2"><Link href={`${ruta}/usuarios`} className="underline-offset-4 hover:underline">← Usuarios</Link></p>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mb-0">
          {x.nombre} {esSelf && <span className="text-base font-normal text-muted-foreground">(tú)</span>}
        </h1>
        {eliminable && (
          <div className="ml-auto">
            <BotonEliminar url={`${api}/usuarios/${x.id}`} tipo="al usuario" nombre={x.nombre} aviso="Dejará de poder entrar en la aplicación. Si vuelves a darlo de alta, tendrá que empezar de nuevo." />
          </div>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {x.email} · {NOMBRE_ROL[x.rol]} · {x.activo ? "Activo" : "Desactivado"}
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Datos</CardTitle>
            <CardDescription>El email no se puede modificar.</CardDescription>
          </CardHeader>
          <CardContent>
            {datosEditables ? (
              <ApiForm
                url={`${api}/usuarios/${x.id}`}
                method="PATCH"
                boton="Guardar datos"
                mensajeExito="Datos guardados."
                campos={[{ tipo: "texto", nombre: "nombre", etiqueta: "Nombre", defecto: x.nombre, requerido: true, maxLength: 120 }]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Solo el superadministrador puede modificar a este usuario.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rol y acceso</CardTitle>
          </CardHeader>
          <CardContent>
            {rolEditable ? (
              <ApiForm
                url={`${api}/usuarios/${x.id}`}
                method="PATCH"
                boton="Guardar rol y acceso"
                mensajeExito="Rol y acceso guardados."
                campos={[
                  { tipo: "select", nombre: "rol", etiqueta: "Rol", defecto: x.rol, opciones: rolesOfrecidos.map((r) => ({ valor: r, texto: NOMBRE_ROL[r] })) },
                  { tipo: "checkbox", nombre: "activo", etiqueta: "Activo (puede entrar)", defecto: x.activo, ancho: "completo" },
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {esSelf ? "No puedes cambiar tu propio rol ni desactivarte." : "Solo el superadministrador puede cambiar el rol de este usuario."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Publicador vinculado</CardTitle>
          <CardDescription>Si este usuario también recibe territorios, vincúlalo con su publicador. Cada publicador puede tener como mucho un usuario.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {datosEditables ? (
            <ApiForm
              url={`${api}/usuarios/${x.id}`}
              method="PATCH"
              boton="Guardar publicador"
              mensajeExito="Publicador vinculado guardado."
              disposicion="linea"
              campos={[{ tipo: "persona", nombre: "personaId", nombreNueva: "personaNueva", etiqueta: "Publicador", personas, valorInicial: x.personaId }]}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{vinculada ? `Vinculada a ${vinculada.nombre}.` : "Sin publicador vinculado."}</p>
          )}
          {vinculada && <Link href={`${ruta}/personas/${vinculada.id}`} className="text-sm underline-offset-4 hover:underline">Ver al publicador {vinculada.nombre}</Link>}
        </CardContent>
      </Card>
    </>
  );
}
