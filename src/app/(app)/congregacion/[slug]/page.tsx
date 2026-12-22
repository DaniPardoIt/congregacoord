import Link from "next/link";
import { eq } from "drizzle-orm";
import {
  Briefcase,
  History,
  Inbox,
  Layers,
  LayoutDashboard,
  List,
  Map,
  MapPinned,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { db, schema } from "@/db";
import { requerirEnCongregacion } from "@/lib/sesion";
import { leerComplemento } from "@/lib/complementos";
import { personaVinculada } from "@/lib/misTerritorios";
import { menuCongregacion, type OpcionMenu } from "@/lib/menuCongregacion";

const ICONOS: Record<string, LucideIcon> = {
  listado: List,
  historial: History,
  zonas: Layers,
  solicitudes: Inbox,
  "mis-territorios": MapPinned,
  publicadores: Briefcase,
  usuarios: Users,
  configuracion: Settings,
  sistema: LayoutDashboard,
};

function Caja({ titulo, icono: Icono, opciones }: { titulo: string; icono: LucideIcon; opciones: OpcionMenu[] }) {
  return (
    <section className="grid gap-4 rounded-2xl border border-white/10 bg-background/40 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Icono className="size-5" strokeWidth={1.75} aria-hidden="true" />
        {titulo}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {opciones.map((o) => {
          const Icono = ICONOS[o.clave] ?? LayoutDashboard;
          return (
            <li key={o.href}>
              <Link
                href={o.href}
                className="flex h-full min-h-28 flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-card p-4 text-center font-medium text-foreground transition-colors hover:bg-muted hover:no-underline"
              >
                <Icono className="size-8" strokeWidth={1.75} aria-hidden="true" />
                <span>{o.texto}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Entrada a la congregación: dos cajas (Territorios y Congregación) con las mismas opciones que el menú.
 * Si no tiene ninguna sección, lo dice.
 */
export default async function CongregacionInicio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const u = await requerirEnCongregacion(slug);
  const territorios = await leerComplemento(u.congregacionId, "territorios");
  const persona = await personaVinculada(u);
  const [congregacion] = await db.select({ nombre: schema.congregaciones.nombre, localidad: schema.congregaciones.localidad }).from(schema.congregaciones).where(eq(schema.congregaciones.id, u.congregacionId));

  const menu = menuCongregacion(u, territorios.activo, territorios.activo && persona !== null);
  // Sistema (solo superadministrador) va en su propia caja, la primera, no dentro de Congregación
  const sistema = menu.congregacion.filter((o) => o.clave === "sistema");
  const congregacionOpciones = menu.congregacion.filter((o) => o.clave !== "sistema");
  const hayAlgo = menu.territorios.length > 0 || menu.congregacion.length > 0;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Congregación: {congregacion?.nombre ?? u.congregacionSlug}{congregacion?.localidad ? `, ${congregacion.localidad}` : ""}</h1>
      {hayAlgo ? (
        <div className="grid gap-5">
          {sistema.length > 0 && <Caja titulo="Sistema" icono={LayoutDashboard} opciones={sistema} />}
          {congregacionOpciones.length > 0 && <Caja titulo="Congregación" icono={Users} opciones={congregacionOpciones} />}
          {menu.territorios.length > 0 && <Caja titulo="Territorios" icono={Map} opciones={menu.territorios} />}
        </div>
      ) : (
        <p className="text-muted-foreground">No tienes ninguna sección disponible en esta congregación con tu rol actual.</p>
      )}
    </>
  );
}
