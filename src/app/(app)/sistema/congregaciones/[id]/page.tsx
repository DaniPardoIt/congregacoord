import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requerirSuperadmin, idDePagina } from "@/lib/sesion";
import { recuentos } from "@/lib/congregaciones";
import { RenombrarCongregacion } from "@/components/RenombrarCongregacion";
import { BorrarCongregacion } from "@/components/BorrarCongregacion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function CongregacionPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirSuperadmin();
  const id = idDePagina((await params).id);
  const [c] = await db.select().from(schema.congregaciones).where(eq(schema.congregaciones.id, id));
  if (!c) notFound();
  const datos = await recuentos(c.id);

  return (
    <>
      <p className="mb-2"><Link href="/sistema/congregaciones" className="underline-offset-4 hover:underline">← Congregaciones</Link></p>
      <h1>{c.nombre}</h1>
      <p className="mb-4"><Link href={`/congregacion/${c.slug}/territorios`} className="underline-offset-4 hover:underline">Entrar en la congregación →</Link></p>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Nombre</CardTitle>
          </CardHeader>
          <CardContent>
            <RenombrarCongregacion id={c.id} nombre={c.nombre} slug={c.slug} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Datos</CardTitle>
            <CardDescription>{datos.publicadores} publicadores · {datos.territorios} territorios · {datos.zonas} zonas · {datos.usuarios} usuarios</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <BorrarCongregacion id={c.id} nombre={c.nombre} recuentos={datos} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}
