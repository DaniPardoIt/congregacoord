"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ApiForm } from "@/components/ApiForm";

type Props = {
  api: string;
  asignacionId: number;
  persona: string | null;
  personaEliminada: string | null;
  fechaInicio: string;
  fechaFin: string | null;
  nombresPersonas: string[];
};

/** Corrige o borra una asignación del historial, en un modal con botón de cancelar. */
export function CorregirAsignacion({ api, asignacionId, persona, personaEliminada, fechaInicio, fechaFin, nombresPersonas }: Props) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <>
      <Button type="button" variant="ghost" className="h-11 px-3" onClick={() => setAbierto(true)}>
        Corregir
      </Button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Corregir asignación</DialogTitle>
            <DialogDescription>Cambia los datos de esta asignación o bórrala del historial.</DialogDescription>
          </DialogHeader>
          <ApiForm
            url={`${api}/asignaciones/${asignacionId}`}
            method="PATCH"
            boton="Guardar corrección"
            alGuardar={cerrar}
            campos={[
              { tipo: "texto", nombre: "persona", etiqueta: "Publicador", defecto: persona ?? "", sugerencias: nombresPersonas, ancho: "completo", placeholder: personaEliminada ?? undefined },
              { tipo: "fecha", nombre: "fechaInicio", etiqueta: "Inicio", defecto: fechaInicio, requerido: true },
              { tipo: "fecha", nombre: "fechaFin", etiqueta: "Fin (vacío = abierta)", defecto: fechaFin ?? "" },
            ]}
          />
          <ApiForm
            url={`${api}/asignaciones/${asignacionId}`}
            method="DELETE"
            boton="Borrar asignación"
            variante="peligro"
            confirmar="¿Borrar esta asignación del historial?"
            alGuardar={cerrar}
          />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-11" onClick={cerrar}>
              Cancelar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
