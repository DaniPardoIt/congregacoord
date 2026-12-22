import { auth } from "@/auth";
import { PanelSimulacion } from "@/components/PanelSimulacion";
import { simulacionPermitida } from "@/lib/simulacion";

/**
 * Barra "Ver como" (solo desarrollo). Se monta una vez, en el layout raíz, y solo para el
 * superadministrador real. Para cualquier otro usuario o sin sesión no se renderiza nada.
 */
export async function BarraSimulacion() {
  if (!simulacionPermitida()) return null;
  const s = await auth();
  if (s?.user?.rol !== "superadmin") return null;
  return <PanelSimulacion />;
}
