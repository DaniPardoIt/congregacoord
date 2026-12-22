"use client";

import { useState } from "react";
import { FileText, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Props = { url: string; tipo: string; nombre: string; codigo: string };

/** Miniatura del plano de un territorio. Las imágenes se amplían en un modal; los PDF se abren en otra pestaña. */
export function MiniaturaPlano({ url, tipo, nombre, codigo }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [zoom, setZoom] = useState(1);
  const MIN = 1;
  const MAX = 4;

  if (!tipo.startsWith("image/")) {
    return (
      <a href={url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline">
        <FileText className="size-4" aria-hidden />
        Ver plano
      </a>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={`Ampliar plano de ${codigo}`}
        className="block overflow-hidden rounded-md border bg-muted"
      >
        <img src={url} alt="" loading="lazy" className="h-14 w-20 object-cover" />
      </button>
      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="flex h-[90vh] w-[96vw] max-w-5xl flex-col gap-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <DialogTitle>Plano {codigo}</DialogTitle>
            <DialogDescription className="sr-only">{nombre}</DialogDescription>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Alejar" disabled={zoom <= MIN} onClick={() => setZoom((z) => Math.max(MIN, z - 0.5))}>
                <Minus className="size-4" aria-hidden />
              </Button>
              <span className="w-12 text-center text-sm tabular-nums">{Math.round(zoom * 100)}%</span>
              <Button type="button" variant="outline" size="icon" className="size-10" aria-label="Acercar" disabled={zoom >= MAX} onClick={() => setZoom((z) => Math.min(MAX, z + 0.5))}>
                <Plus className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
          {/* Desplazar con el dedo o la barra; pellizco nativo en móvil (touch-action) */}
          <div className="scroll-fino min-h-0 flex-1 overflow-auto rounded-md border bg-muted" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
            <img
              src={url}
              alt={`Plano del territorio ${codigo}`}
              className="block h-auto max-w-none"
              style={{ width: `${zoom * 100}%` }}
              draggable={false}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
