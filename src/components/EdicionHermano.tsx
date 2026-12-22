"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/**
 * Cabecera de la ficha de un publicador: nombre, botón Editar y Eliminar en la misma fila
 * (en móvil se apilan). Los paneles de edición solo se muestran al pulsar Editar.
 */
export function EdicionHermano({ nombre, eliminar, children }: { nombre: string; eliminar: ReactNode; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mb-0 text-2xl font-semibold tracking-tight">{nombre}</h1>
        <Button type="button" variant="outline" className="h-11" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
          {abierto ? "Cerrar" : "Editar"}
        </Button>
        {eliminar}
      </div>
      {abierto && <div className="mt-6 grid gap-4 md:grid-cols-2">{children}</div>}
    </>
  );
}
