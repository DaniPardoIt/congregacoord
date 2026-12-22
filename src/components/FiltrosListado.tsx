"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NOMBRE_ESTADO, type Estado } from "@/lib/estados";

type Props = {
  q: string;
  estado: string;
  zonaIds: number[];
  zonas: { id: number; nombre: string }[];
  /** Ruta del listado a la que se envía el filtro. */
  destino: string;
};

const TODOS = "__todos";
/** Pausa tras dejar de escribir en la búsqueda antes de aplicar el filtro. */
const PAUSA_BUSQUEDA_MS = 400;

/**
 * Filtros del listado. Cada cambio se aplica al momento: la búsqueda tras una breve pausa al escribir,
 * el estado y cada zona en cuanto se modifican. Las zonas se muestran plegadas por defecto.
 */
export function FiltrosListado({ q, estado, zonaIds, zonas, destino }: Props) {
  const router = useRouter();
  const [zonasAbiertas, setZonasAbiertas] = useState(false);
  const [texto, setTexto] = useState(q);
  const [estadoSel, setEstadoSel] = useState(estado || TODOS);
  const [zonasSel, setZonasSel] = useState<number[]>(zonaIds);
  const primeraVez = useRef(true);

  function aplicar(t: string, e: string, zs: number[]) {
    const p = new URLSearchParams();
    if (t.trim()) p.set("q", t.trim());
    if (e && e !== TODOS) p.set("estado", e);
    zs.forEach((z) => p.append("zona", String(z)));
    // Sin zonas marcadas: el listado debe salir vacío, no como "todas las zonas"
    if (zs.length === 0) p.set("ninguna", "1");
    router.replace(p.size ? `${destino}?${p}` : destino);
  }

  // Búsqueda: se aplica tras una pausa al escribir (no en la primera carga).
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false;
      return;
    }
    const t = setTimeout(() => aplicar(texto, estadoSel, zonasSel), PAUSA_BUSQUEDA_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto]);

  function cambiarZonas(nuevas: number[]) {
    setZonasSel(nuevas);
    aplicar(texto, estadoSel, nuevas);
  }

  const todasMarcadas = zonas.length > 0 && zonas.every((z) => zonasSel.includes(z.id));

  return (
    <div className="grid gap-3 rounded-lg border bg-card p-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem] sm:items-end">
        <Field className="min-w-0">
          <FieldLabel htmlFor="filtro-q" className="sr-only sm:not-sr-only">Buscar</FieldLabel>
          <Input id="filtro-q" className="h-10" placeholder="Código, nombre o publicador" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </Field>
        <Field className="min-w-0">
          <FieldLabel htmlFor="filtro-estado" className="sr-only sm:not-sr-only">Estado</FieldLabel>
          <Select
            value={estadoSel}
            onValueChange={(v) => {
              setEstadoSel(v);
              aplicar(texto, v, zonasSel);
            }}
          >
            <SelectTrigger id="filtro-estado" className="h-10 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos los estados</SelectItem>
              {(Object.keys(NOMBRE_ESTADO) as Estado[]).map((e) => (
                <SelectItem key={e} value={e}>{NOMBRE_ESTADO[e]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="grid gap-2">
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
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
              {zonas.map((z) => {
                const id = `filtro-zona-${z.id}`;
                return (
                  <div key={z.id} className="flex items-center gap-2">
                    <Checkbox
                      id={id}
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
    </div>
  );
}
