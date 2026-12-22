"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
  id: number;
  nombre: string;
  recuentos: { territorios: number; publicadores: number; usuarios: number; zonas: number };
};

/**
 * Borrado de congregación (solo superadministrador). Muestra lo que se perderá y exige escribir el nombre exacto.
 */
export function BorrarCongregacion({ id, nombre, recuentos }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [enviando, setEnviando] = useState(false);
  const coincide = escrito.trim() === nombre;

  async function borrar(e: React.MouseEvent) {
    e.preventDefault();
    if (!coincide) return;
    setEnviando(true);
    try {
      const r = await fetch(`/api/sistema/congregaciones/${id}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirmacion: escrito }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      toast.success(`Congregación eliminada: ${nombre}`);
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => setAbierto(true)}>Borrar congregación</Button>
      <AlertDialog open={abierto} onOpenChange={(v) => { setAbierto(v); if (!v) setEscrito(""); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Borrar la congregación «{nombre}»</AlertDialogTitle>
            <AlertDialogDescription>
              Se borrará de forma definitiva, junto con todos sus datos: {recuentos.territorios} territorios, {recuentos.publicadores} publicadores, {recuentos.zonas} zonas y {recuentos.usuarios} usuarios. No se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2">
            <label htmlFor="confirmar-nombre" className="text-sm">Escribe el nombre de la congregación para confirmar</label>
            <Input id="confirmar-nombre" value={escrito} onChange={(e) => setEscrito(e.target.value)} autoComplete="off" />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={enviando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={!coincide || enviando} onClick={borrar}>
              {enviando ? "Borrando…" : "Borrar definitivamente"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
