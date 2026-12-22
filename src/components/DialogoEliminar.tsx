"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** Elemento a eliminar. Son datos planos, así se pueden pasar desde componentes de servidor. */
export type Objetivo = {
  /** Ruta API que recibe el DELETE. */
  url: string;
  /** Tipo con su artículo, p. ej. "el territorio", "la zona". */
  tipo: string;
  /** Nombre del elemento, tal como se mostrará en el mensaje. */
  nombre: string;
  /** Consecuencias adicionales que se mostrarán en el diálogo. */
  aviso?: string;
};

type Props = { objetivo: Objetivo | null; onCerrar: () => void };

/** Único diálogo de confirmación de eliminar: se reutiliza para toda la lista o la ficha. */
export function DialogoEliminar({ objetivo, onCerrar }: Props) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);

  async function eliminar(e: React.MouseEvent) {
    e.preventDefault();
    if (!objetivo) return;
    setEnviando(true);
    try {
      const r = await fetch(objetivo.url, { method: "DELETE" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      onCerrar();
      toast.success(`Eliminado: ${objetivo.nombre}`);
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AlertDialog open={objetivo !== null} onOpenChange={(o) => !o && !enviando && onCerrar()}>
      {objetivo && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia className="bg-destructive/10 text-destructive">
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>Confirmar eliminación</AlertDialogTitle>
            <AlertDialogDescription>
              Se va a eliminar {objetivo.tipo} <b className="text-foreground">{objetivo.nombre}</b>.{" "}
              {objetivo.aviso && <span className="block pt-2">{objetivo.aviso}</span>}
              <span className="block pt-2">Esta acción no se puede deshacer.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={enviando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={enviando} onClick={eliminar}>
              {enviando ? "Eliminando…" : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
