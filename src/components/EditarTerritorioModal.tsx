"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { ApiForm } from "@/components/ApiForm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

type Props = {
  formulario: Omit<ComponentProps<typeof ApiForm>, "alGuardar">;
  /** Sección de plano (subir, cambiar o quitar), que se renderiza dentro del modal. */
  plano: ReactNode;
};

/**
 * Edición de un territorio en un modal a pantalla completa en móvil.
 * Datos arriba y plano debajo. El modal no se cierra al guardar, para poder seguir con el plano.
 */
export function EditarTerritorioModal({ formulario, plano }: Props) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11">Editar</Button>
      </DialogTrigger>
      <DialogContent className="max-h-dvh overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar territorio</DialogTitle>
          <DialogDescription className="sr-only">Datos del territorio y su plano</DialogDescription>
        </DialogHeader>
        <ApiForm {...formulario} />
        <Separator />
        <div className="grid gap-2">
          <h3 className="text-sm font-semibold">Plano</h3>
          {plano}
        </div>
      </DialogContent>
    </Dialog>
  );
}
