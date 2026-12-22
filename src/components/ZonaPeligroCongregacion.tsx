"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

type Props = { slug: string; nombre: string; deshabilitada: boolean };

/** Zona de peligro de la congregación (solo superadministrador): deshabilitar y borrar, con confirmación escrita. */
export function ZonaPeligroCongregacion({ slug, nombre, deshabilitada }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState<"deshabilitar" | "borrar" | null>(null);
  const [escrito, setEscrito] = useState("");
  const [enviando, setEnviando] = useState(false);

  const frase = abierto === "borrar" ? `borrar permanentemente ${slug}` : `deshabilitar ${slug}`;
  const coincide = escrito.trim() === frase;

  async function ejecutar(e: React.MouseEvent) {
    e.preventDefault();
    if (!abierto || !coincide) return;
    setEnviando(true);
    try {
      const ruta = abierto === "borrar" ? "borrar" : "deshabilitar";
      const r = await fetch(`/api/congregacion/${slug}/${ruta}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacion: escrito }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      setAbierto(null);
      if (abierto === "borrar") {
        toast.success(`Congregación borrada: ${nombre}`);
        router.replace("/sistema/congregaciones");
      } else {
        toast.success("Congregación deshabilitada.");
        router.refresh();
      }
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  async function habilitar() {
    setEnviando(true);
    try {
      const r = await fetch(`/api/congregacion/${slug}/deshabilitar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "habilitar" }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      toast.success("Congregación habilitada.");
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle>Zona de peligro</CardTitle>
        <CardDescription>Solo el superadministrador. Cada acción pide escribir una frase para confirmar.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">{deshabilitada ? "Congregación deshabilitada" : "Deshabilitar congregación"}</p>
            <p className="text-sm text-muted-foreground">
              {deshabilitada
                ? "Solo tú puedes entrar. Los demás usuarios no ven la congregación."
                : "Nadie más podrá entrar hasta que la vuelvas a habilitar. No se borra nada."}
            </p>
          </div>
          {deshabilitada ? (
            <Button type="button" variant="outline" className="h-10" disabled={enviando} onClick={() => void habilitar()}>
              Habilitar congregación
            </Button>
          ) : (
            <Button type="button" variant="outline" className="h-10" onClick={() => setAbierto("deshabilitar")}>
              Deshabilitar congregación
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">Borrar permanentemente</p>
            <p className="text-sm text-muted-foreground">Borra la congregación con todos sus datos. No se puede deshacer.</p>
          </div>
          <Button type="button" variant="destructive" className="h-10" onClick={() => setAbierto("borrar")}>
            Borrar permanentemente
          </Button>
        </div>
      </CardContent>

      <AlertDialog open={abierto !== null} onOpenChange={(v) => { if (!v) { setAbierto(null); setEscrito(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{abierto === "borrar" ? `Borrar «${nombre}» para siempre` : `Deshabilitar «${nombre}»`}</AlertDialogTitle>
            <AlertDialogDescription>
              {abierto === "borrar"
                ? "Se borrarán todos sus datos. No se puede deshacer."
                : "Nadie más podrá entrar hasta que la habilites de nuevo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-2">
            <label htmlFor="confirmar-frase" className="text-sm">
              Escribe <span className="font-mono font-semibold">{frase}</span> para confirmar
            </label>
            <Input id="confirmar-frase" value={escrito} onChange={(e) => setEscrito(e.target.value)} autoComplete="off" />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={enviando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={!coincide || enviando} onClick={ejecutar}>
              {enviando ? "Procesando…" : abierto === "borrar" ? "Borrar permanentemente" : "Deshabilitar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
