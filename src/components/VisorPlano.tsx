"use client";

import { useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { Maximize2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Imagen del plano que se amplía a pantalla completa con pellizco, rueda o doble toque. */
export function VisorPlano({ src, alt, codigo }: { src: string; alt: string; codigo: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="group relative block w-full overflow-hidden rounded-md border bg-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        aria-label={`Ampliar el plano del territorio ${codigo}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} className="h-auto w-full" />
        <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs font-medium shadow-sm">
          <Maximize2 className="size-3.5" aria-hidden="true" />
          Ampliar
        </span>
      </button>

      <Dialog open={abierto} onOpenChange={setAbierto}>
        <DialogContent className="inset-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-black p-0 sm:max-w-none">
          <DialogHeader className="shrink-0 border-b border-white/10 bg-background px-4 py-3 text-left">
            <DialogTitle>Plano {codigo}</DialogTitle>
            <DialogDescription className="sr-only">Pellizca o usa la rueda para acercar el plano.</DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1">
            <TransformWrapper initialScale={1} minScale={1} maxScale={6} doubleClick={{ mode: "toggle" }} centerOnInit>
              <TransformComponent wrapperClass="!h-full !w-full" contentClass="!h-full !w-full flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={alt} className="max-h-full max-w-full object-contain" />
              </TransformComponent>
            </TransformWrapper>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
