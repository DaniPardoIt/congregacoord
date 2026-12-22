import Link from "next/link";
import { FondoAnimado } from "@/components/FondoAnimado";
import { signOut } from "@/auth";
import { requerirEnCongregacion, NOMBRE_ROL } from "@/lib/sesion";
import { menuCongregacion } from "@/lib/menuCongregacion";
import { passwordActivo } from "@/lib/acceso";
import { cargarCongregacion } from "@/lib/territorios";
import { leerComplemento } from "@/lib/complementos";
import { personaVinculada } from "@/lib/misTerritorios";
import { Navegacion, type Enlace } from "@/components/Navegacion";
import { Button } from "@/components/ui/button";

export default async function CongregacionLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const u = await requerirEnCongregacion(slug);
  const base = `/congregacion/${u.congregacionSlug}`;
  // Consultas independientes entre sí: en paralelo
  const [cong, territorios, persona] = await Promise.all([
    cargarCongregacion(u.congregacionId),
    leerComplemento(u.congregacionId, "territorios"),
    personaVinculada(u),
  ]);
  // Mis territorios: complemento activo y el usuario con publicador vinculado
  const misTerritorios = territorios.activo && persona !== null;

  // Mismas opciones que la página de congregación (src/lib/menuCongregacion.ts)
  const menu = menuCongregacion(u, territorios.activo, misTerritorios);
  const opcionesTerritorios: Enlace[] = menu.territorios;
  const enlaces: Enlace[] = menu.congregacion;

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
      <Navegacion marca={{ href: base, texto: cong.nombre }} territorios={opcionesTerritorios} enlaces={enlaces} cuenta={cuenta} />
      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-6 pb-28">
        <div className="rounded-3xl border border-white/10 bg-pizarra-800/70 p-4 shadow-sm backdrop-blur-md sm:p-6">{children}</div>
      </main>
    </>
  );
}
