import { EliminarProvider, BotonEliminarFila } from "@/components/EliminarProvider";
import type { Objetivo } from "@/components/DialogoEliminar";

/** Botón de eliminar para una ficha (un único elemento). Mantiene la misma API que antes. */
export function BotonEliminar(props: Objetivo & { variante?: "icono" | "boton" }) {
  return (
    <EliminarProvider>
      <BotonEliminarFila {...props} />
    </EliminarProvider>
  );
}
