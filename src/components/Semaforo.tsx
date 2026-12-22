import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Semaforo as S } from "@/lib/util";
import { NOMBRE_ESTADO, type Estado } from "@/lib/estados";

const ESTILO_ESTADO: Record<Estado, string> = {
  asignado: "border-transparent bg-asignado-soft text-asignado",
  disponible: "border-transparent bg-ok-soft text-[oklch(0.85_0.12_155)]",
  revision: "border-transparent bg-warning-soft text-[oklch(0.9_0.12_85)]",
  nunca: "border-transparent bg-muted text-muted-foreground",
};

/** Estado del territorio como etiqueta de color. */
export function EtiquetaEstado({ estado }: { estado: Estado }) {
  return <Badge className={cn("font-medium", ESTILO_ESTADO[estado])}>{NOMBRE_ESTADO[estado]}</Badge>;
}

const TITULO: Record<S, string> = { ok: "OK", warning: "Aviso", ko: "Caducado" };
const COLOR: Record<S, string> = { ok: "bg-ok", warning: "bg-warning", ko: "bg-ko" };

/** Punto del semáforo: verde OK, amarillo aviso, rojo caducado. */
export function Punto({ s }: { s: S | null }) {
  if (!s) return null;
  return <span role="img" aria-label={TITULO[s]} title={TITULO[s]} className={cn("mr-1.5 inline-block size-2.5 rounded-full align-middle", COLOR[s])} />;
}
