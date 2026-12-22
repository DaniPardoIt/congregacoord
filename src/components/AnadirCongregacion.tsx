"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const Esquema = z.object({
  nombre: z.string().trim().min(1, "Indica el nombre").max(120, "Máximo 120 caracteres"),
  pais: z.string().trim().min(1, "Indica el país").max(80, "Máximo 80 caracteres"),
  localidad: z.string().trim().min(1, "Indica la localidad").max(80, "Máximo 80 caracteres"),
  primerAdminEmail: z.union([z.literal(""), z.email("Correo no válido").max(200)]),
});

type Valores = z.infer<typeof Esquema>;
const VACIO: Valores = { nombre: "", pais: "", localidad: "", primerAdminEmail: "" };

/** Botón y diálogo para dar de alta una congregación (solo superadministrador). */
export function AnadirCongregacion() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const { control, handleSubmit, reset, formState } = useForm<Valores>({ resolver: zodResolver(Esquema), defaultValues: VACIO, mode: "onTouched" });
  const { isSubmitting } = formState;

  async function crear(v: Valores) {
    try {
      const r = await fetch("/api/sistema/congregaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(v),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast.error(j.error ?? `Error ${r.status}`);
        return;
      }
      toast.success("Congregación añadida.");
      reset(VACIO);
      setAbierto(false);
      router.refresh();
    } catch {
      toast.error("No se pudo conectar con el servidor");
    }
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(o) => {
        if (isSubmitting) return;
        setAbierto(o);
        if (!o) reset(VACIO);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" className="h-10">
          <Plus className="size-4" />
          Añadir congregación
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Añadir congregación</DialogTitle>
          <DialogDescription>Nombre, país y localidad son obligatorios.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(crear)} className="grid gap-4">
          <Controller
            name="nombre"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="nueva-congregacion-nombre">Nombre</FieldLabel>
                <Input id="nueva-congregacion-nombre" className="h-11" maxLength={120} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="pais"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="nueva-congregacion-pais">País</FieldLabel>
                <Input id="nueva-congregacion-pais" className="h-11" maxLength={80} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="localidad"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="nueva-congregacion-localidad">Localidad</FieldLabel>
                <Input id="nueva-congregacion-localidad" className="h-11" maxLength={80} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <Controller
            name="primerAdminEmail"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="nueva-congregacion-admin">Correo de Google del primer administrador</FieldLabel>
                <Input id="nueva-congregacion-admin" type="email" className="h-11" maxLength={200} value={field.value} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} />
                <FieldDescription>Opcional. Podrá entrar con esa cuenta de Google.</FieldDescription>
                {fieldState.error && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" className="h-10" disabled={isSubmitting}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" className="h-10 min-w-28" disabled={isSubmitting}>
              {isSubmitting ? "Añadiendo…" : "Añadir"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
