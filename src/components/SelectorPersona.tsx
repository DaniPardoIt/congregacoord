"use client";

import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Valor del selector: id de un publicador existente, o texto de uno nuevo (se crea al guardar). */
export type ValorPersona = { id: number | null; nueva: string | null };

export const VALOR_PERSONA_VACIO: ValorPersona = { id: null, nueva: null };

/** Minúsculas, sin tildes y con espacios normalizados: para comparar nombres como el servidor. */
function plano(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

type Props = {
  id?: string;
  personas: { id: number; nombre: string }[];
  valor: ValorPersona;
  onChange: (valor: ValorPersona) => void;
  placeholder?: string;
};

/**
 * Selector con búsqueda de publicador (Popover + Command de shadcn).
 * Busca sin distinguir tildes ni mayúsculas. Si el texto no coincide con nadie, ofrece crear el publicador.
 */
export function SelectorPersona({ id, personas, valor, onChange, placeholder = "Buscar publicador…" }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");

  const etiqueta = valor.nueva ?? personas.find((p) => p.id === valor.id)?.nombre ?? "";
  const limpio = texto.replace(/\s+/g, " ").trim();
  const yaExiste = personas.some((p) => plano(p.nombre) === plano(limpio));
  const puedeCrear = limpio.length > 0 && limpio.length <= 120 && !yaExiste;
  const filtradas = personas.filter((p) => plano(p.nombre).includes(plano(texto)));

  function elegir(v: ValorPersona) {
    onChange(v);
    setAbierto(false);
    setTexto("");
  }

  return (
    <Popover
      open={abierto}
      onOpenChange={(o) => {
        setAbierto(o);
        if (!o) setTexto("");
      }}
    >
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={abierto} className="h-10 w-full justify-between font-normal">
          <span className={cn("truncate", !etiqueta && "text-muted-foreground")}>{etiqueta || placeholder}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Escribe para buscar…" value={texto} onValueChange={setTexto} />
          <CommandList>
            <CommandEmpty>Sin resultados</CommandEmpty>
            {(valor.id !== null || valor.nueva) && (
              <CommandGroup>
                <CommandItem value="__quitar" onSelect={() => elegir(VALOR_PERSONA_VACIO)}>
                  Sin publicador
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup>
              {filtradas.map((p) => (
                <CommandItem key={p.id} value={String(p.id)} onSelect={() => elegir({ id: p.id, nueva: null })}>
                  <Check className={cn("mr-2 size-4", valor.id === p.id && !valor.nueva ? "opacity-100" : "opacity-0")} />
                  {p.nombre}
                </CommandItem>
              ))}
            </CommandGroup>
            {puedeCrear && (
              <CommandGroup>
                <CommandItem value={`nueva-${limpio}`} onSelect={() => elegir({ id: null, nueva: limpio })}>
                  Crear publicador «{limpio}»
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
