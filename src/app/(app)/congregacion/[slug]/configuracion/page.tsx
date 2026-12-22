import { notFound } from "next/navigation";
import { requerirEnCongregacion, puede, congregacionPorSlug } from "@/lib/sesion";
import { ZonaPeligroCongregacion } from "@/components/ZonaPeligroCongregacion";
import { listarZonas } from "@/lib/territorios";
import { leerConfiguracion } from "@/lib/complementos";
import { FormularioConfiguracion } from "@/components/FormularioConfiguracion";

/** Solo administradores. Una única configuración global con un único Guardar. */
export default async function ConfiguracionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ruta = `/congregacion/${slug}`;
  const api = `/api/congregacion/${slug}`;
  const u = await requerirEnCongregacion(slug);
  if (!puede(u.rol, "admin")) notFound();
  const { nombre, pais, localidad, configuracion, version } = await leerConfiguracion(u.congregacionId);
  const territorios = configuracion.componentes.territorios;
  const zonas = territorios.activo ? await listarZonas(u.congregacionId) : [];
  const fila = await congregacionPorSlug(slug);
  const deshabilitada = (fila?.configuracion as { deshabilitada?: unknown } | null)?.deshabilitada === true;

  return (
    <div className="grid gap-4 pb-24">
      <h1>Configuración</h1>
      <FormularioConfiguracion
        api={api}
        inicial={{ nombre, pais: pais ?? "", localidad: localidad ?? "", territoriosActivo: territorios.activo, config: territorios.config }}
        version={version}
        zonas={zonas.map((z) => ({ id: z.id, nombre: z.nombre }))}
        editarIdentidad={u.rolReal === "superadmin"}
      />
      {u.rolReal === "superadmin" && <ZonaPeligroCongregacion slug={slug} nombre={nombre} deshabilitada={deshabilitada} />}
    </div>
  );
}
