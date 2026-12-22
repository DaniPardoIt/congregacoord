import Link from "next/link";
import { requerirSuperadmin } from "@/lib/sesion";

/** Entrada de la sección Sistema: enlaces a sus apartados, sin redirigir. */
export default async function SistemaInicio() {
  await requerirSuperadmin();
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Sistema</h1>
      <ul className="grid gap-2">
        <li>
          <Link href="/sistema/congregaciones" className="underline underline-offset-4">Congregaciones</Link>
        </li>
        <li>
          <Link href="/sistema/superadministradores" className="underline underline-offset-4">Superadministradores</Link>
        </li>
      </ul>
    </>
  );
}
