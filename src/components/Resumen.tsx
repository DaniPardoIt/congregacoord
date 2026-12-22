import type { ReactNode } from "react";

/** Caja de cifras de resumen (fila de totales en listados y zonas). */
export function Resumen({ valor, texto }: { valor: ReactNode; texto: string }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <div className="flex items-center text-xl font-semibold tabular-nums">{valor}</div>
      <div className="text-xs text-muted-foreground">{texto}</div>
    </div>
  );
}
