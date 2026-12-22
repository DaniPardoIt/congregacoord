"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SelectorPersona, type ValorPersona } from "@/components/SelectorPersona";
import { cn } from "@/lib/utils";

type Base = {
  /** Nombre del campo en el cuerpo JSON que recibe la API. */
  nombre: string;
  etiqueta: string;
  ayuda?: string;
  requerido?: boolean;
  /** Ocupa las dos columnas en pantallas medianas. */
  ancho?: "completo";
};

/** Campo de un formulario de la aplicación. Cada tipo se pinta con su componente de shadcn. */
export type Campo =
  | (Base & {
      tipo: "texto" | "email" | "fecha" | "numero" | "password";
      defecto?: string;
      placeholder?: string;
      maxLength?: number;
      minLength?: number;
      autoComplete?: string;
      /** Sugerencias de un datalist nativo (p. ej. publicadores existentes). */
      sugerencias?: string[];
    })
  | (Base & { tipo: "textarea"; defecto?: string; filas?: number })
  | (Base & { tipo: "select"; defecto?: string; opciones: { valor: string; texto: string }[] })
  | (Base & { tipo: "checkbox"; defecto?: boolean })
  | (Omit<Base, "etiqueta" | "requerido" | "ayuda" | "ancho"> & { tipo: "oculto"; valor: string })
  | (Base & {
      tipo: "persona";
      /** Campo que recibe el texto de un publicador nuevo. */
      nombreNueva: string;
      personas: { id: number; nombre: string }[];
      valorInicial?: number | null;
    });

type Props = {
  url: string;
  method?: "POST" | "PATCH" | "DELETE";
  boton: string;
  campos?: Campo[];
  /** Pregunta de confirmación antes de enviar. */
  confirmar?: string;
  /** Vuelve a dejar el formulario vacío tras guardar. */
  resetear?: boolean;
  /** Mensaje de éxito (toast). */
  mensajeExito?: string;
  variante?: "principal" | "secundario" | "peligro";
  /** "columna": campos en cuadrícula. "linea": campos en una fila. */
  disposicion?: "columna" | "linea";
  /** Si se indica, navega ahí tras guardar (p. ej. al cerrar la sesión propia). */
  irA?: string;
  /** Se llama tras guardar con éxito (p. ej. para cerrar un modal). */
  alGuardar?: () => void;
  className?: string;
};

type Valores = Record<string, unknown>;

function valorInicial(c: Campo): unknown {
  switch (c.tipo) {
    case "checkbox":
      return c.defecto === true;
    case "persona":
      return { id: c.valorInicial ?? null, nueva: null } satisfies ValorPersona;
    case "oculto":
      return c.valor;
    default:
      return c.defecto ?? "";
  }
}

/** Convierte los valores del formulario en el cuerpo JSON que espera cada ruta API. */
function cuerpo(campos: Campo[], valores: Valores): Valores {
  const datos: Valores = {};
  for (const c of campos) {
    const v = valores[c.nombre];
    if (c.tipo === "persona") {
      const p = v as ValorPersona;
      datos[c.nombre] = p.id !== null ? String(p.id) : "";
      datos[c.nombreNueva] = p.nueva ?? "";
    } else if (c.tipo === "checkbox") {
      datos[c.nombre] = v === true;
    } else {
      datos[c.nombre] = v ?? "";
    }
  }
  return datos;
}

/**
 * Formulario genérico de la aplicación sobre react-hook-form. Envía JSON a una ruta API,
 * muestra el resultado con sonner y refresca la página. La validación final la hace el servidor (zod).
 */
export function ApiForm({
  url,
  method = "POST",
  boton,
  campos = [],
  confirmar,
  resetear,
  mensajeExito,
  variante = "principal",
  disposicion = "columna",
  irA,
  alGuardar,
  className,
}: Props) {
  const router = useRouter();
  const idBase = useId();
  const [enviando, setEnviando] = useState(false);
  const enviandoRef = useRef(false);
  const [pendiente, setPendiente] = useState<Valores | null>(null);
  const [valoresIniciales] = useState<Valores>(() => Object.fromEntries(campos.map((c) => [c.nombre, valorInicial(c)])));
  const form = useForm<Valores>({ defaultValues: valoresIniciales });

  async function enviar(valores: Valores) {
    // Referencia síncrona: un doble clic muy rápido no llega a enviar dos veces antes de redibujar
    if (enviandoRef.current) return;
    enviandoRef.current = true;
    setEnviando(true);
    try {
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "DELETE" ? undefined : JSON.stringify(cuerpo(campos, valores)),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      if (resetear) form.reset(valoresIniciales);
      if (mensajeExito) toast.success(mensajeExito);
      alGuardar?.();
      if (irA) {
        router.push(irA);
        return;
      }
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  const campoId = (c: Campo) => `${idBase}-${c.nombre}`;

  function pintar(c: Campo) {
    const id = campoId(c);
    switch (c.tipo) {
      case "oculto":
        return null;
      case "checkbox":
        return (
          <Controller
            key={c.nombre}
            name={c.nombre}
            control={form.control}
            render={({ field }) => (
              <Field orientation="horizontal" className={cn(c.ancho === "completo" && "sm:col-span-2")}>
                <Checkbox id={id} checked={field.value === true} onCheckedChange={(v) => field.onChange(v === true)} />
                <FieldLabel htmlFor={id} className="font-normal">{c.etiqueta}</FieldLabel>
              </Field>
            )}
          />
        );
      case "persona":
        return (
          <Controller
            key={c.nombre}
            name={c.nombre}
            control={form.control}
            render={({ field }) => (
              <Field className={cn(c.ancho === "completo" && "sm:col-span-2")}>
                <FieldLabel htmlFor={id}>{c.etiqueta}</FieldLabel>
                <SelectorPersona id={id} personas={c.personas} valor={field.value as ValorPersona} onChange={field.onChange} />
                {c.ayuda && <FieldDescription>{c.ayuda}</FieldDescription>}
              </Field>
            )}
          />
        );
      case "select":
        return (
          <Controller
            key={c.nombre}
            name={c.nombre}
            control={form.control}
            rules={{ required: c.requerido ? "Campo obligatorio" : false }}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className={cn(c.ancho === "completo" && "sm:col-span-2")}>
                <FieldLabel htmlFor={id}>{c.etiqueta}</FieldLabel>
                <Select value={String(field.value ?? "")} onValueChange={field.onChange}>
                  <SelectTrigger id={id} className="h-11 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {c.opciones.map((o) => (
                      <SelectItem key={o.valor} value={o.valor}>{o.texto}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {c.ayuda && <FieldDescription>{c.ayuda}</FieldDescription>}
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        );
      case "textarea":
        return (
          <Controller
            key={c.nombre}
            name={c.nombre}
            control={form.control}
            rules={{ required: c.requerido ? "Campo obligatorio" : false }}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className={cn(c.ancho === "completo" && "sm:col-span-2")}>
                <FieldLabel htmlFor={id}>{c.etiqueta}</FieldLabel>
                <Textarea id={id} rows={c.filas ?? 2} value={String(field.value ?? "")} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                {c.ayuda && <FieldDescription>{c.ayuda}</FieldDescription>}
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        );
      default: {
        const listId = `${id}-lista`;
        return (
          <Controller
            key={c.nombre}
            name={c.nombre}
            control={form.control}
            rules={{ required: c.requerido ? "Campo obligatorio" : false }}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid} className={cn(c.ancho === "completo" && "sm:col-span-2")}>
                <FieldLabel htmlFor={id}>{c.etiqueta}</FieldLabel>
                <Input
                  id={id}
                  type={c.tipo === "texto" ? "text" : c.tipo}
                  className="h-11"
                  value={String(field.value ?? "")}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  ref={field.ref}
                  required={c.requerido}
                  maxLength={c.tipo === "texto" || c.tipo === "email" || c.tipo === "password" ? c.maxLength : undefined}
                  minLength={c.tipo === "password" ? c.minLength : undefined}
                  autoComplete={c.tipo === "password" || c.tipo === "email" ? c.autoComplete : undefined}
                  placeholder={c.tipo === "texto" || c.tipo === "email" ? c.placeholder : undefined}
                  list={c.tipo === "texto" && c.sugerencias ? listId : undefined}
                />
                {c.tipo === "texto" && c.sugerencias && (
                  <datalist id={listId}>
                    {c.sugerencias.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                )}
                {c.ayuda && <FieldDescription>{c.ayuda}</FieldDescription>}
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        );
      }
    }
  }

  const visibles = campos.filter((c) => c.tipo !== "oculto");
  const botonVariante = variante === "peligro" ? "destructive" : variante === "secundario" ? "outline" : "default";

  return (
    <form
      className={cn("grid gap-4", disposicion === "linea" && "flex flex-wrap items-end gap-3", className)}
      onSubmit={form.handleSubmit((valores) => {
        if (confirmar) setPendiente(valores);
        else void enviar(valores);
      })}
    >
      {visibles.length > 0 && (
        <FieldGroup className={cn("gap-4", disposicion === "columna" && "sm:grid sm:grid-cols-2", disposicion === "linea" && "contents")}>
          {visibles.map((c) => pintar(c))}
        </FieldGroup>
      )}
      <div className={cn(disposicion === "linea" && "flex")}>
        <Button type="submit" variant={botonVariante} disabled={enviando} className="h-11 min-w-32">
          {enviando ? "Guardando…" : boton}
        </Button>
      </div>

      {confirmar && (
        <AlertDialog open={pendiente !== null} onOpenChange={(o) => !o && setPendiente(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Confirmar</AlertDialogTitle>
              <AlertDialogDescription>{confirmar}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant={botonVariante === "destructive" ? "destructive" : "default"}
                onClick={() => {
                  const v = pendiente;
                  setPendiente(null);
                  if (v) void enviar(v);
                }}
              >
                {boton}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </form>
  );
}
