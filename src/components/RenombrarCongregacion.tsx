"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { normalizarSlug } from "@/lib/slug";

type Props = { id: number; nombre: string; slug: string };

/**
 * Edita nombre y slug. Si cambia el nombre y el slug actual no es el que le correspondería,
 * pregunta antes si se renombra también el slug.
 */
export function RenombrarCongregacion({ id, nombre: nombreInicial, slug: slugInicial }: Props) {
  const router = useRouter();
  const [nombre, setNombre] = useState(nombreInicial);
  const [slug, setSlug] = useState(slugInicial);
  const [guardando, setGuardando] = useState(false);
  const [pregunta, setPregunta] = useState<{ nuevoSlug: string } | null>(null);

  async function guardar(slugAEnviar: string) {
    setGuardando(true);
    const r = await fetch(`/api/sistema/congregaciones/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre, slug: slugAEnviar }),
    });
    setGuardando(false);
    if (!r.ok) {
      const d = await r.json().catch(() => null);
      toast.error(d?.error ?? "No se ha podido guardar");
      return;
    }
    const d = (await r.json()) as { slug: string };
    setSlug(d.slug);
    toast.success("Guardado");
    router.refresh();
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const sugerido = normalizarSlug(nombre);
    // Cambió el nombre y el slug sigue siendo el del nombre anterior: preguntar
    if (nombre.trim() !== nombreInicial.trim() && slug === slugInicial && sugerido !== slugInicial) {
      setPregunta({ nuevoSlug: sugerido });
      return;
    }
    guardar(slug);
  }

  return (
    <>
      <form onSubmit={enviar} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="nombre-congregacion">Nombre</Label>
          <Input id="nombre-congregacion" value={nombre} maxLength={120} required onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="slug-congregacion">Identificador de la URL</Label>
          <Input id="slug-congregacion" value={slug} maxLength={80} required onChange={(e) => setSlug(e.target.value)} />
          <p className="text-sm text-muted-foreground">
            Las direcciones usan este identificador: /congregacion/{slug}/... Solo minúsculas, números y guiones.
          </p>
        </div>
        <div>
          <Button type="submit" disabled={guardando}>Guardar</Button>
        </div>
      </form>

      <AlertDialog open={pregunta !== null} onOpenChange={(o) => !o && setPregunta(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cambiar también el identificador de la URL?</AlertDialogTitle>
            <AlertDialogDescription>
              El nuevo nombre corresponde al identificador «{pregunta?.nuevoSlug}». Si lo cambias, las direcciones con el identificador actual («{slugInicial}») dejarán de funcionar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => guardar(slug)}>No, mantener «{slugInicial}»</AlertDialogCancel>
            <AlertDialogAction onClick={() => { const nuevo = pregunta?.nuevoSlug ?? slug; setSlug(nuevo); guardar(nuevo); }}>
              Sí, cambiar a «{pregunta?.nuevoSlug}»
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
