"use client";

import { useState, type ComponentProps } from "react";
import { ApiForm } from "@/components/ApiForm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type Props = {
  /** Texto del botón que abre el modal. */
  etiqueta: string;
  titulo: string;
  descripcion?: string;
  formulario: Omit<ComponentProps<typeof ApiForm>, "alGuardar">;
};

/** Botón que abre un modal con un formulario de la aplicación. Se cierra al guardar con éxito. */
export function FormularioEnModal({ etiqueta, titulo, descripcion, formulario }: Props) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button className="h-11">{etiqueta}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descripcion && <DialogDescription>{descripcion}</DialogDescription>}
        </DialogHeader>
        <ApiForm {...formulario} alGuardar={() => setAbierto(false)} />
      </DialogContent>
    </Dialog>
  );
}
