import Link from "next/link";
import { FondoAnimado } from "@/components/FondoAnimado";
import { signOut } from "@/auth";
import { requerirSuperadmin, NOMBRE_ROL } from "@/lib/sesion";
import { passwordActivo } from "@/lib/acceso";
import { Navegacion, type Enlace } from "@/components/Navegacion";
import { Button } from "@/components/ui/button";

/** Sección de sistema: solo el superadministrador real. */
export default async function SistemaLayout({ children }: { children: React.ReactNode }) {
  const u = await requerirSuperadmin();

  const enlaces: Enlace[] = [
    { href: "/sistema/congregaciones", texto: "Congregaciones" },
    { href: "/sistema/superadministradores", texto: "Superadministradores" },
  ];

  async function salir() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  const cuenta = (
    <>
      <span className="text-pizarra-100">{u.nombre} · {NOMBRE_ROL[u.rolReal]}</span>
      {passwordActivo && (
        <Link href="/cambiar-password" className="text-pizarra-200 hover:text-white">Mi contraseña</Link>
      )}
      <form action={salir}>
        <Button type="submit" variant="outline" className="h-9 border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
          Salir
        </Button>
      </form>
    </>
  );

  return (
    <>
      <FondoAnimado />
      <Navegacion marca={{ href: "/sistema/congregaciones", texto: "Sistema" }} territorios={[]} enlaces={enlaces} cuenta={cuenta} />
      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-6 pb-28">
        <div className="rounded-3xl border border-white/10 bg-pizarra-800/70 p-4 shadow-sm backdrop-blur-md sm:p-6">{children}</div>
      </main>
    </>
  );
}
