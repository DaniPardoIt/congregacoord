"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type Props = {
  url: string;
  /** Método HTTP; por defecto POST. */
  metodo?: "POST" | "PATCH";
  /** Datos fijos que se envían como JSON (ya conocidos al pintar la fila). */
  cuerpo: Record<string, string>;
  boton: string;
  /** Si se indica, pide confirmación antes de enviar. */
  confirmar?: string;
  mensajeExito?: string;
  variante?: "principal" | "secundario";
  /** Icono opcional delante del texto del botón. */
  icono?: ReactNode;
};

/**
 * Botón de acción para una fila de lista (sin formulario ni campos). Envía un JSON fijo.
 * Sustituye a los ApiForm por fila, que montaban un formulario completo en cada una.
 */
export function AccionFila({ url, metodo = "POST", cuerpo, boton, confirmar, mensajeExito, variante = "principal", icono }: Props) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setEnviando(true);
    try {
      const r = await fetch(url, {
        method: metodo,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      if (mensajeExito) toast.success(mensajeExito);
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  const estilo = variante === "secundario" ? "outline" : "default";

  if (!confirmar) {
    return (
      <Button type="button" variant={estilo} className="h-11 min-w-28" disabled={enviando} onClick={() => void enviar()}>
        {enviando ? "Enviando…" : <>{icono}{boton}</>}
      </Button>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant={estilo} className="h-11 min-w-28" disabled={enviando}>
          {enviando ? "Enviando…" : <>{icono}{boton}</>}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirmar</AlertDialogTitle>
          <AlertDialogDescription>{confirmar}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => void enviar()}>{icono}{boton}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
