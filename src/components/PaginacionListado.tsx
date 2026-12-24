import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const TAMANO_PAGINA = 30;

/** Número de página válido a partir del parámetro de la URL (mínimo 1). */
export function paginaDesdeParametro(v: string | string[] | undefined): number {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/**
 * Paginación para listados del servidor. Conserva el resto de parámetros de la URL
 * (filtros, orden) y cambia solo ?page=.
 */
export function PaginacionListado({
  pagina,
  total,
  urlBase,
  parametros,
}: {
  pagina: number;
  total: number;
  urlBase: string;
  parametros: URLSearchParams;
}) {
  const paginas = Math.max(1, Math.ceil(total / TAMANO_PAGINA));
  if (paginas <= 1) return null;

  const url = (p: number) => {
    const q = new URLSearchParams(parametros);
    if (p > 1) q.set("page", String(p));
    else q.delete("page");
    const s = q.toString();
    return s ? `${urlBase}?${s}` : urlBase;
  };

  return (
    <nav aria-label="Paginación" className="mt-4 flex items-center justify-between gap-2">
      <Button variant="outline" size="lg" asChild disabled={pagina <= 1}>
        {pagina <= 1 ? <span aria-disabled="true"><ChevronLeft aria-hidden="true" />Anterior</span> : <Link href={url(pagina - 1)} prefetch={false}><ChevronLeft aria-hidden="true" />Anterior</Link>}
      </Button>
      <span className="text-sm text-muted-foreground tabular-nums">Página {pagina} de {paginas}</span>
      <Button variant="outline" size="lg" asChild disabled={pagina >= paginas}>
        {pagina >= paginas ? <span aria-disabled="true">Siguiente<ChevronRight aria-hidden="true" /></span> : <Link href={url(pagina + 1)} prefetch={false}>Siguiente<ChevronRight aria-hidden="true" /></Link>}
      </Button>
    </nav>
  );
}
