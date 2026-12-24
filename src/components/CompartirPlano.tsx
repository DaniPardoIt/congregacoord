"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Comparte el plano como archivo (p. ej. A1.png) con la hoja de compartir del sistema.
 * Sin soporte, descarga el archivo.
 */
export function CompartirPlano({ src, codigo, tipo }: { src: string; codigo: string; tipo: string }) {
  const [ocupado, setOcupado] = useState(false);
  const extension = tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : "jpg";
  const nombre = `${codigo}.${extension}`;

  async function compartir() {
    setOcupado(true);
    try {
      const r = await fetch(src);
      if (!r.ok) throw new Error();
      const archivo = new File([await r.blob()], nombre, { type: tipo });
      if (navigator.canShare?.({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: codigo });
        return;
      }
      descargar(archivo);
      toast.success("Plano descargado.");
    } catch (e) {
      // Cancelar la hoja de compartir no es un error
      if (e instanceof DOMException && e.name === "AbortError") return;
      toast.error("No se pudo preparar el plano para compartir.");
    } finally {
      setOcupado(false);
    }
  }

  function descargar(archivo: File) {
    const url = URL.createObjectURL(archivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = archivo.name;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Button type="button" variant="outline" className="h-11" disabled={ocupado} onClick={compartir}>
      {typeof navigator.share === "function" ? <Share2 aria-hidden="true" /> : <Download aria-hidden="true" />}
      {ocupado ? "Preparando…" : "Compartir plano"}
    </Button>
  );
}
