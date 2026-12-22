"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { fmtFecha } from "@/lib/util";

export type TerritorioLibre = {
  id: number;
  codigo: string;
  nombre: string | null;
  zonaId: number;
  zona: string;
  /** "nunca": no se ha completado nunca; "disponible": completado por última vez en fechaRef. */
  estado: "disponible" | "nunca";
  fechaRef: string | null;
  dias: number | null;
};

type Zona = { id: number; nombre: string };

type Props = {
  /** URL de la petición, p. ej. /api/congregacion/[slug]/solicitudes/[id] */
  url: string;
  persona: string;
  /** Ya ordenados: primero los que más tiempo llevan sin asignar. */
  territorios: TerritorioLibre[];
  zonas: Zona[];
  /** Zonas marcadas por defecto: las del filtro por defecto de la configuración. */
  zonasDefecto: number[];
};

/**
 * Modal para asignar un territorio libre a la persona de una petición sin territorio.
 * Filtro de zonas igual que el del listado (desplegable con casillas), selección de un solo territorio
 * y botones Cancelar y Asignar fijos en la parte baja.
 */
export function AsignarSolicitudDialog({ url, persona, territorios, zonas, zonasDefecto }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [zonasAbiertas, setZonasAbiertas] = useState(false);
  const [zonasSel, setZonasSel] = useState<number[]>(zonasDefecto);
  const [seleccion, setSeleccion] = useState<number | null>(null);

  const visibles = useMemo(() => territorios.filter((t) => zonasSel.includes(t.zonaId)), [territorios, zonasSel]);
  const todasMarcadas = zonas.length > 0 && zonas.every((z) => zonasSel.includes(z.id));

  function cambiarZonas(ids: number[]) {
    setZonasSel(ids);
    setSeleccion(null);
  }

  function alAbrir(v: boolean) {
    if (enviando) return;
    setAbierto(v);
    if (v) {
      setZonasSel(zonasDefecto);
      setSeleccion(null);
      setZonasAbiertas(false);
    }
  }

  async function asignar() {
    if (seleccion === null) return;
    setEnviando(true);
    try {
      const r = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "asignar", territorioId: seleccion }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      toast.success("Territorio asignado. Petición atendida.");
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={alAbrir}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" className="h-9">
          Asignar territorio
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Asignar territorio a {persona}</DialogTitle>
          <DialogDescription>Primero los que más tiempo llevan sin asignar. Elige uno y pulsa Asignar.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 border-b px-6 py-3">
          <button
            type="button"
            onClick={() => setZonasAbiertas((v) => !v)}
            aria-expanded={zonasAbiertas}
            className="flex min-h-9 w-fit items-center gap-1.5 rounded-md text-sm font-medium hover:underline"
          >
            {zonasAbiertas ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            Zonas{zonasSel.length > 0 ? ` (${zonasSel.length} seleccionadas)` : ""}
          </button>
          {zonasAbiertas && (
            <div className="grid gap-2">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => cambiarZonas(zonas.map((z) => z.id))}
                  disabled={todasMarcadas}
                  className="text-sm text-primary underline-offset-4 hover:underline disabled:pointer-events-none disabled:opacity-50"
                >
                  Marcar todas
                </button>
                <button
                  type="button"
                  onClick={() => cambiarZonas([])}
                  disabled={zonasSel.length === 0}
                  className="text-sm text-primary underline-offset-4 hover:underline disabled:pointer-events-none disabled:opacity-50"
                >
                  No marcar ninguna
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                {zonas.map((z) => {
                  const id = `asignar-zona-${z.id}`;
                  return (
                    <div key={z.id} className="flex items-center gap-2">
                      <Checkbox
                        id={id}
                        disabled={enviando}
                        checked={zonasSel.includes(z.id)}
                        onCheckedChange={(c) => cambiarZonas(c === true ? [...zonasSel, z.id] : zonasSel.filter((x) => x !== z.id))}
                      />
                      <label htmlFor={id} className="text-sm">{z.nombre}</label>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="scroll-fino min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {visibles.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {zonasSel.length === 0 ? "Marca al menos una zona." : "No hay territorios disponibles en esas zonas."}
            </p>
          ) : (
            <ul className="grid gap-2">
              {visibles.map((t) => {
                const elegido = seleccion === t.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-pressed={elegido}
                      disabled={enviando}
                      onClick={() => setSeleccion(elegido ? null : t.id)}
                      className={cn(
                        "flex w-full flex-col items-start gap-0.5 rounded-lg border p-3 text-left transition-colors",
                        elegido ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted",
                      )}
                    >
                      <span>
                        <b>{t.codigo}</b>
                        {t.nombre ? ` · ${t.nombre}` : ""} <span className="text-muted-foreground">({t.zona})</span>
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {t.estado === "nunca" || !t.fechaRef
                          ? "Nunca completado"
                          : `Última vez completado el ${fmtFecha(t.fechaRef)} (hace ${t.dias} días)`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t px-6 py-4">
          <Button type="button" variant="outline" className="h-10" onClick={() => setAbierto(false)} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="button" className="h-10 min-w-28" onClick={() => void asignar()} disabled={seleccion === null || enviando}>
            {enviando ? "Asignando…" : "Asignar"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
