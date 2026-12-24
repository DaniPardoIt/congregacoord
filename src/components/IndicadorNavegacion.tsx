"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LoaderCircle } from "lucide-react";

/** Tiempo máximo que se muestra el indicador si la navegación no llega a completarse. */
const TIEMPO_MAXIMO_MS = 10000;

/**
 * Indicador de carga a pantalla completa para la navegación entre páginas.
 * Aparece al pulsar un enlace interno y bloquea la página hasta que cambia la URL.
 */
export function IndicadorNavegacion() {
  return (
    <Suspense fallback={null}>
      <Indicador />
    </Suspense>
  );
}

function Indicador() {
  const [pendiente, setPendiente] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const clave = `${pathname}?${searchParams.toString()}`;

  // Al cambiar la URL la navegación ha terminado.
  useEffect(() => {
    setPendiente(false);
  }, [clave]);

  useEffect(() => {
    function alHacerClic(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const origen = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(origen instanceof HTMLAnchorElement)) return;
      if ((origen.target && origen.target !== "_self") || origen.hasAttribute("download")) return;

      const destino = new URL(origen.href, window.location.href);
      if (destino.origin !== window.location.origin) return;
      // Mismo sitio y misma página (o solo una ancla): no hay navegación que esperar.
      if (destino.pathname === window.location.pathname && destino.search === window.location.search) return;

      setPendiente(true);
    }

    // Fase de captura: se registra antes de que Link llame a preventDefault.
    document.addEventListener("click", alHacerClic, true);
    return () => document.removeEventListener("click", alHacerClic, true);
  }, []);

  useEffect(() => {
    if (!pendiente) return;
    const temporizador = setTimeout(() => setPendiente(false), TIEMPO_MAXIMO_MS);
    return () => clearTimeout(temporizador);
  }, [pendiente]);

  if (!pendiente) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Cargando"
      className="fixed inset-0 z-[100] flex cursor-wait items-center justify-center bg-background/40"
    >
      <div className="rounded-full bg-background p-3 shadow-md ring-1 ring-border">
        <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    </div>
  );
}
