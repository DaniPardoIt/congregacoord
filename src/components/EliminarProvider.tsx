"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogoEliminar, type Objetivo } from "@/components/DialogoEliminar";

type Abrir = (objetivo: Objetivo) => void;
const ContextoEliminar = createContext<Abrir>(() => {});

/**
 * Envuelve una lista: los botones de eliminar de sus filas comparten un único diálogo,
 * en lugar de montar un diálogo (y sus componentes) en cada fila.
 */
export function EliminarProvider({ children }: { children: ReactNode }) {
  const [objetivo, setObjetivo] = useState<Objetivo | null>(null);
  return (
    <ContextoEliminar.Provider value={setObjetivo}>
      {children}
      <DialogoEliminar objetivo={objetivo} onCerrar={() => setObjetivo(null)} />
    </ContextoEliminar.Provider>
  );
}

/** Botón de eliminar de una fila (icono) o de una ficha (texto). Abre el diálogo compartido. */
export function BotonEliminarFila({ variante = "icono", ...objetivo }: Objetivo & { variante?: "icono" | "boton" }) {
  const abrir = useContext(ContextoEliminar);
  if (variante === "boton") {
    return (
      <Button variant="destructive" className="min-h-11" onClick={() => abrir(objetivo)}>
        Eliminar
      </Button>
    );
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
      aria-label={`Eliminar ${objetivo.tipo} ${objetivo.nombre}`}
      title={`Eliminar ${objetivo.tipo} ${objetivo.nombre}`}
      onClick={() => abrir(objetivo)}
    >
      <Trash2 />
    </Button>
  );
}
