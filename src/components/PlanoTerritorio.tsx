"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Archivo = { nombreArchivo: string; tipo: string; tamano: number; version: number };

type Props = {
  territorioId: number;
  codigo: string;
  archivo: Archivo | null;
  puedeEditar: boolean;
  tiposAceptados: string;
  maxBytes: number;
};

function fmtTamano(b: number) {
  return b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}

/** Plano del territorio (PDF o imagen) en la ficha, con subida, cambio y retirada. */
export function PlanoTerritorio({ api, territorioId, codigo, archivo, puedeEditar, tiposAceptados, maxBytes }: Props & { api: string }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);
  const [seleccion, setSeleccion] = useState<File | null>(null);
  const base = `${api}/territorios/${territorioId}/archivo`;
  const url = archivo ? `${base}?v=${archivo.version}` : null;

  async function enviar(method: "PUT" | "DELETE", body?: FormData) {
    setEnviando(true);
    try {
      const r = await fetch(base, { method, body });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return toast.error(j.error ?? `Error ${r.status}`);
      setSeleccion(null);
      toast.success(method === "PUT" ? "Plano guardado." : "Plano quitado.");
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  function subir() {
    if (!seleccion) return toast.error("Elige un archivo");
    if (seleccion.size > maxBytes) return toast.error(`El archivo pesa ${fmtTamano(seleccion.size)}: el máximo es ${fmtTamano(maxBytes)}`);
    const datos = new FormData();
    datos.append("archivo", seleccion);
    void enviar("PUT", datos);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Plano</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {archivo && url ? (
          <>
            <p className="text-sm text-muted-foreground">
              {archivo.nombreArchivo} · {fmtTamano(archivo.tamano)} ·{" "}
              <a href={url} target="_blank" rel="noopener" className="underline">Ampliar en pestaña nueva</a> ·{" "}
              <a href={`${base}?descargar=1&v=${archivo.version}`} className="underline">Descargar</a>
            </p>
            {archivo.tipo === "application/pdf" ? (
              // Plano en PDF de la versión anterior: se muestra como enlace, sin incrustarlo
              <p className="text-sm">Este plano está en PDF (formato anterior). Ábrelo con el enlace de arriba.</p>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt={`Plano del territorio ${codigo}`} className="h-auto w-full max-w-full rounded-md border" />
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Este territorio todavía no tiene plano.</p>
        )}

        {puedeEditar && (
          <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
            <Field className="sm:max-w-md">
              <FieldLabel htmlFor="plano-archivo">{archivo ? "Cambiar por otro archivo" : "Subir plano"}</FieldLabel>
              <Input
                id="plano-archivo"
                type="file"
                accept={tiposAceptados}
                className="h-11 cursor-pointer file:mr-3 file:font-medium"
                onChange={(e) => setSeleccion(e.target.files?.[0] ?? null)}
              />
              <FieldDescription>PNG, JPG o WebP, máximo {fmtTamano(maxBytes)}</FieldDescription>
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="button" className="h-11" disabled={enviando || !seleccion} onClick={subir}>
                {enviando ? "Subiendo…" : archivo ? "Reemplazar" : "Subir"}
              </Button>
              {archivo && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="destructive" className="h-11" disabled={enviando}>Quitar plano</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>¿Quitar el plano?</AlertDialogTitle>
                      <AlertDialogDescription>Se quitará el plano de {codigo}. No se puede deshacer.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" onClick={() => void enviar("DELETE")}>Quitar</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
